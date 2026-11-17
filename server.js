'use strict';
const { seq } = require('./db');
const express = require('express');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const path = require('path');
const nodeFs = require('fs');
// Fiches de cours PDF (public/fiches/manifest.json : titre du cours → nom de fichier).
const FICHES = (() => { try { return JSON.parse(nodeFs.readFileSync(path.join(__dirname, 'public', 'fiches', 'manifest.json'), 'utf8')); } catch { return {}; } })();
const { open, syncContent, startBackups } = require('./db');
const plans = require('./plans');
const { createBilling } = require('./billing');
const { hashPassword, verifyPassword, genPassword } = require('./auth');
const classOrder = require('./classorder');
const programmes = require('./programmes');
const modmap = require('./public/modmap.js');
// Spécialité (domaine) d'une classe : elle ne voit que les cours de ce grand module.
const DOMAINS = { cyber: 'Cybersécurité', iadata: 'IA & Data', dev: 'Développement' };
const ctf = require('./ctf');
const labs = require('./labs');
const report = require('./report');
const { createMailer } = require('./mailer');
const { company, publicInfo } = require('./company');
const invoice = require('./invoice');
const purge = require('./purge');
const { createVault } = require('./vault');
const sec = require('./security');

const LEVELS = ['superieur'];   // plateforme réservée à l'enseignement supérieur (BTS, Licence, BUT, Bachelor, Master)
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOGIN = /^[^\s]{3,80}$/;
const DAY = 86400000;
const norm = s => String(s ?? '').trim().toLowerCase();
const text = (s, max) => String(s ?? '').trim().slice(0, max);
const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');

function createApp(opts = {}) {
  const env = opts.env || process.env;
  const prod = env.NODE_ENV === 'production';
  const secret = env.JWT_SECRET || (prod ? '' : 'dev-secret-change-me');
  if (!secret || (prod && secret.length < 32)) throw new Error('JWT_SECRET manquant ou trop court (32 caractères minimum : openssl rand -hex 32). Voir DEPLOY.md.');
  const dbFile = env.DB_FILE || path.join(__dirname, 'data', 'data.db');
  // Fichiers déposés (PDF des cours) : sur le même disque persistant que la base, sauf réglage contraire.
  const uploadDir = env.UPLOAD_DIR || path.join(path.dirname(dbFile), 'uploads');
  const UPLOAD_MAX = Math.max(1, Number(env.UPLOAD_MAX_MB || 20)) * 1048576;
  // Espace de stockage d'un établissement : fixe si UPLOAD_QUOTA_MB est défini, sinon 1 Go + 100 Mo par étudiant
  // (cours en PDF, rendus de devoirs et comptes rendus de TP avec captures d'écran).
  const quotaOf = async schoolId => env.UPLOAD_QUOTA_MB ? Math.max(10, Number(env.UPLOAD_QUOTA_MB)) * 1048576
    : (1024 + 100 * (await db.prepare("SELECT COUNT(*) n FROM users WHERE school_id=? AND role='student'").get(schoolId)).n) * 1048576;
  const db = opts.db || open(dbFile);
  // Chiffrement au repos des fichiers déposés et des secrets (voir vault.js).
  const vault = createVault(env);
  if (prod && !vault.dedicatedKey) console.warn('ATTENTION : FILES_KEY non définie ; la clé de chiffrement des fichiers est dérivée de JWT_SECRET. Voir DEPLOY.md.');
  // Supprime du disque et de la base les fichiers « rendus » liés aux soumissions visées, avant de les effacer.
  // (la référence est d'abord détachée : clés étrangères actives)
  const rmRenduFiles = async (sqlWhere, ...params) => {
    for (const f of await db.prepare(`SELECT f.id,f.storage FROM files f WHERE f.kind='submission' AND f.id IN (SELECT file_id FROM submissions WHERE file_id IS NOT NULL AND ${sqlWhere})`).all(...params)) {
      try { require('fs').unlinkSync(require('path').join(uploadDir, f.storage)); } catch {}
      await db.prepare('UPDATE submissions SET file_id=NULL WHERE file_id=?').run(f.id);
      await db.prepare('DELETE FROM files WHERE id=?').run(f.id);
    }
  };
  // Idem pour les comptes rendus PDF des TP.
  const rmLabReports = async (sqlWhere, ...params) => {
    const files = await db.prepare(`SELECT f.id,f.storage FROM files f WHERE f.kind='lab-report' AND f.id IN (SELECT file_id FROM lab_reports WHERE ${sqlWhere})`).all(...params);
    await db.prepare(`DELETE FROM lab_reports WHERE ${sqlWhere}`).run(...params);
    for (const f of files) { try { require('fs').unlinkSync(require('path').join(uploadDir, f.storage)); } catch {} await db.prepare('DELETE FROM files WHERE id=?').run(f.id); }
  };
  // Démarrage : base prête (schéma créé ou mis à jour) puis catalogue de cours synchronisé. Les requêtes attendent.
  const ready = (async () => { await db.ready; await syncContent(db); })();
  ready.catch(e => console.error('Démarrage impossible :', e));
  const stripe = opts.stripe !== undefined ? opts.stripe : (env.STRIPE_SECRET_KEY ? new (require('stripe'))(env.STRIPE_SECRET_KEY) : null);
  const billing = createBilling({ db, stripe, appUrl: env.APP_URL });
  const mailer = opts.mailer || createMailer(env);
  // Adresse publique pour les liens envoyés par e-mail (réinitialisation, bienvenue). JAMAIS déduite de l'en-tête Host
  // fourni par le client (sinon un attaquant fait envoyer à sa victime un lien de réinitialisation vers son propre site) :
  // APP_URL est obligatoire en production ; en développement, seul un hôte local est accepté.
  if (prod && !/^https:\/\/[^/]+/.test(String(env.APP_URL || ''))) throw new Error('APP_URL manquante ou invalide (https://…) : obligatoire en production. Voir DEPLOY.md.');
  const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;
  const baseUrl = req => (env.APP_URL || (LOCAL_HOST.test(req.get('host') || '') ? `${req.protocol}://${req.get('host')}` : 'http://localhost:3000')).replace(/\/$/, '');

  /* ───── Limitation des tentatives (en mémoire) ───── */
  const buckets = new Map();
  const rate = (key, max, windowMs) => {   // compte une tentative ; vrai quand la limite est dépassée
    const now = Date.now(); let b = buckets.get(key);
    if (!b || b.reset < now) { b = { n: 0, reset: now + windowMs }; buckets.set(key, b); }
    return ++b.n > max;
  };
  const blocked = (key, max) => { const b = buckets.get(key); return !!b && b.reset > Date.now() && b.n >= max; };
  const sweep = setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k); }, 600000); sweep.unref();

  const app = express();
  app.locals.vault = vault; app.locals.db = db; app.locals.stripe = stripe; app.locals.billing = billing; app.locals.mailer = mailer; app.locals.dbFile = dbFile; app.locals.uploadDir = uploadDir; app.locals.sweep = sweep;
  app.disable('x-powered-by');
  app.locals.ready = ready;
  app.use((req, res, next) => { ready.then(() => next(), next); });   // aucune requête servie avant la fin du démarrage
  if (prod || env.TRUST_PROXY) app.set('trust proxy', Number(env.TRUST_PROXY ?? 1));

  // Politique de sécurité du contenu stricte : aucun script externe, aucun script en ligne sauf ceux des pages
  // livrées (autorisés par leur empreinte SHA-256, calculée au démarrage). Une injection HTML ne peut donc pas exécuter de code.
  const CSP_HASHES = [...new Set(['index.html', 'legal.html', 'owner.html'].flatMap(f => {
    try { return sec.inlineScriptHashes(nodeFs.readFileSync(path.join(__dirname, 'public', f), 'utf8')); } catch { return []; }
  }))].join(' ');
  const CSP = ["default-src 'self'", `script-src 'self' ${CSP_HASHES}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    "font-src 'self' data:", "connect-src 'self'", "frame-src 'self' blob:", "media-src 'self' blob:", "worker-src 'self' blob:", "manifest-src 'self'",
    "frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'", "form-action 'self'"].concat(prod ? ['upgrade-insecure-requests'] : []).join('; ');
  // Fichier déposé porteur de contenu actif (JavaScript dans un PDF, exécutable ou macro dans une archive) : refusé,
  // et tracé dans le journal de sécurité. Renvoie un message d'erreur, ou null si le fichier est sain.
  const ACTIVE_MSG = 'Ce fichier contient du contenu actif (script, programme ou macro) : il est refusé pour protéger ceux qui l\'ouvriraient. Enregistrez-le de nouveau en PDF « simple » ou retirez les exécutables de l\'archive.';
  const activeContent = async (req, buf, ext) => {
    const why = ext === 'pdf' ? sec.pdfThreat(buf) : ['zip', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'].includes(ext) ? sec.zipThreat(buf) : null;
    if (why) await audit(req, 'upload_blocked', { ok: false, detail: `${ext} : ${String(why).slice(0, 80)}` });
    return why ? ACTIVE_MSG : null;
  };
  app.locals.activeContent = async (req, buf, ext) => await activeContent(req, buf, ext);
  // RFC 9116 : où signaler une vulnérabilité.
  app.get('/.well-known/security.txt', (req, res) => {
    const contact = env.SECURITY_EMAIL || env.CONTACT_EMAIL;
    res.type('text/plain').send([contact ? `Contact: mailto:${contact}` : '# Contact : renseignez SECURITY_EMAIL ou CONTACT_EMAIL',
      `Expires: ${new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 19)}Z`, 'Preferred-Languages: fr, en',
      `Canonical: ${(env.APP_URL || '').replace(/\/$/, '')}/.well-known/security.txt`, `Policy: ${(env.APP_URL || '').replace(/\/$/, '')}/legal.html`].join('\n') + '\n');
  });
  const health = async (req, res) => { try { await db.prepare('SELECT 1').get(); res.json({ status: 'ok', uptime: Math.round(process.uptime()) }); } catch { res.status(500).json({ status: 'db_error' }); } };
  app.get(['/healthz', '/api/health'], health);
  app.use((req, res, next) => {
    if (prod && req.headers['x-forwarded-proto'] === 'http') return res.redirect(308, `${env.APP_URL.replace(/\/$/, "")}${req.originalUrl}`);   // jamais vers l'hôte fourni par le client
    res.set({
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
      'Content-Security-Policy': CSP, 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Permitted-Cross-Domain-Policies': 'none', 'Origin-Agent-Cluster': '?1'
    });
    if (prod) res.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
    next();
  });
  app.use(compression());

  /* ───── Webhook Stripe (corps brut, avant le JSON) ───── */
  app.post('/api/stripe/webhook', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res) => {
    if (!stripe || !env.STRIPE_WEBHOOK_SECRET) return res.status(503).json({ error: 'Webhook non configuré' });
    let event;
    try { event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET); }
    catch { return res.status(400).json({ error: 'Signature invalide' }); }
    try { await billing.handleEvent(event); } catch (e) { console.error('Webhook Stripe :', e.message); return res.status(500).json({ error: 'Erreur de traitement' }); }
    res.json({ received: true });
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  // Protection CSRF : toute requête qui modifie des données doit venir de nos propres pages.
  // Le navigateur envoie toujours Origin (ou Sec-Fetch-Site) : une page d'un autre site est refusée, même avec le cookie.
  const allowedOrigins = new Set([env.APP_URL && (() => { try { return new URL(env.APP_URL).origin; } catch { return null; } })()].filter(Boolean));
  app.use('/api', (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const site = req.get('sec-fetch-site');
    if (site && !['same-origin', 'none'].includes(site)) return res.status(403).json({ error: 'Requête refusée (origine externe).', code: 'csrf' });
    const origin = req.get('origin') || (() => { try { return new URL(req.get('referer')).origin; } catch { return null; } })();
    if (origin && origin !== 'null') {
      let host = null; try { host = new URL(origin).host; } catch {}
      if (host !== req.get('host') && !allowedOrigins.has(origin)) return res.status(403).json({ error: 'Requête refusée (origine externe).', code: 'csrf' });
    } else if (origin === 'null') return res.status(403).json({ error: 'Requête refusée (origine externe).', code: 'csrf' });
    next();
  });
  // Limite générale par session (ou par adresse sans session) : freine l'aspiration de données et les robots.
  const API_RATE = Number(env.API_RATE_LIMIT || 900);
  app.use('/api', (req, res, next) => {
    const t = req.cookies?.token, key = t ? 'api:s:' + sec.sha256(t).slice(0, 24) : 'api:ip:' + req.ip;
    if (rate(key, t ? API_RATE : API_RATE * 3, 60000)) return res.status(429).json({ error: 'Trop de requêtes. Patientez une minute.' });
    next();
  });

  /* ───── Journal de sécurité (qui a fait quoi, quand, d'où) ───── */
  // Journal inviolable : chaque entrée est scellée (HMAC) avec l'empreinte de la précédente du même établissement.
  // Modifier, supprimer ou insérer une ligne directement dans la base casse la chaîne, ce que /api/audit/verify détecte.
  const auditKey = Buffer.from(require('crypto').hkdfSync('sha256', Buffer.from(secret), Buffer.from('cybersafe-ecoles'), Buffer.from('audit-chain-v1'), 32));
  const auditSeal = (prev, r) => require('crypto').createHmac('sha256', auditKey)
    .update(JSON.stringify([prev || '', r.school_id, r.user_id, r.actor, r.role, r.action, r.target, r.detail, r.ip, r.ua, r.ok, r.at])).digest('hex');
  const audit = async (req, action, o = {}) => {
    const u = o.user || req.user || {};
    try {
      const r = { school_id: o.school_id ?? u.school_id ?? null, user_id: u.id ?? null, actor: u.name ?? null, role: u.role ?? null, action,
        target: o.target == null ? null : String(o.target).slice(0, 160), detail: o.detail == null ? null : String(o.detail).slice(0, 400),
        ip: String(req.ip || '').slice(0, 64), ua: String(req.get('user-agent') || '').slice(0, 200), ok: o.ok === false ? 0 : 1, at: new Date().toISOString() };
      await db.transaction(async () => {
        const prev = (await db.prepare('SELECT hash FROM audit_log WHERE school_id IS ? ORDER BY id DESC LIMIT 1').get(r.school_id))?.hash || null;
        await db.prepare('INSERT INTO audit_log (school_id,user_id,actor,role,action,target,detail,ip,ua,ok,at,prev,hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
          r.school_id, r.user_id, r.actor, r.role, r.action, r.target, r.detail, r.ip, r.ua, r.ok, r.at, prev, auditSeal(prev, r));
      })();
    } catch (e) { console.error('Journal de sécurité :', e.message); }
  };
  const auditVerify = async sid => {
    const rows = await db.prepare('SELECT * FROM audit_log WHERE school_id IS ? ORDER BY id').all(sid);
    let prev = null, bad = null;
    rows.forEach((r, i) => {
      if (bad || !r.hash) return;
      if ((i > 0 && r.prev !== prev) || auditSeal(r.prev, r) !== r.hash) bad = { id: r.id, at: r.at };
      prev = r.hash;
    });
    return { ok: !bad, entries: rows.length, first_broken: bad };
  };
  app.locals.audit = audit;
  // Conservation : 1 an, puis effacement automatique (minimisation des données).
  const auditSweep = setInterval(async () => { try { await db.prepare('DELETE FROM audit_log WHERE at < ?').run(new Date(Date.now() - 365 * 864e5).toISOString()); } catch {} }, 6 * 3600e3); auditSweep.unref();

  /* ───── Authentification ───── */
  // Jeton de session : signé (HS256 uniquement), 8 h maximum. « sv » = version de session du compte : la déconnexion,
  // un changement ou une réinitialisation de mot de passe l'incrémentent, ce qui invalide aussitôt toutes les sessions
  // ouvertes (y compris un cookie volé). « at » = heure de la dernière authentification (pour les actions sensibles).
  // « st » = début de session (durée absolue : 8 h), « act » = dernière activité (fermeture après inactivité).
  const SESSION_MAX = 8 * 3600e3;
  const IDLE = { staff: Math.max(5, Number(env.SESSION_IDLE_STAFF_MIN || 30)) * 60e3, student: Math.max(5, Number(env.SESSION_IDLE_STUDENT_MIN || 60)) * 60e3 };
  const sign = (u, at = Date.now(), st = Date.now()) => {
    const left = Math.max(60e3, SESSION_MAX - (Date.now() - st));
    return jwt.sign({ id: u.id, role: u.role, school_id: u.school_id, name: u.name, sv: u.session_version || 0, at, st, act: Date.now() }, secret, { expiresIn: Math.floor(left / 1000), algorithm: 'HS256' });
  };
  const setCookie = (res, u, at, st) => res.cookie('token', sign(u, at, st), { httpOnly: true, sameSite: 'strict', secure: prod, maxAge: Math.max(60e3, SESSION_MAX - (Date.now() - (st || Date.now()))), path: '/' });
  const JWT_OPTS = { algorithms: ['HS256'] };
  const PW_FREE = new Set(['/api/me', '/api/logout', '/api/password', '/api/change-password']);
  const TOTP_FREE = new Set(['/api/me', '/api/logout', '/api/2fa', '/api/2fa/setup', '/api/2fa/enable']);
  const STAFF = new Set(['admin', 'teacher']);
  const auth = roles => async (req, res, next) => {
    let u;
    try { u = jwt.verify(req.cookies.token, secret, JWT_OPTS); } catch { return res.status(401).json({ error: 'Non connecté' }); }
    // Un compte supprimé (ou son établissement) perd l'accès immédiatement, sans attendre l'expiration de la session.
    const cur = await db.prepare('SELECT u.role, u.school_id, u.name, u.must_change_password, u.session_version, u.totp_enabled, s.require_2fa FROM users u LEFT JOIN schools s ON s.id=u.school_id WHERE u.id=?').get(u.id);
    if (!cur || cur.school_id !== u.school_id || (u.sv || 0) !== (cur.session_version || 0)) return res.clearCookie('token').status(401).json({ error: 'Non connecté' });
    // Inactivité : 30 min pour le personnel, 60 min pour les étudiants (réglables). Durée totale : 8 h.
    const now = Date.now(), st = u.st || u.iat * 1000, act = u.act || u.iat * 1000;
    if (now - st > SESSION_MAX || now - act > (STAFF.has(cur.role) ? IDLE.staff : IDLE.student))
      return res.clearCookie('token').status(401).json({ error: 'Session expirée après inactivité : reconnectez-vous.', code: 'session_expired' });
    // Activité : jeton renouvelé au plus toutes les 2 minutes (même début de session, même authentification).
    if (now - act > 120e3 && req.path !== '/api/logout' && req.get('x-background') !== '1') setCookie(res, { id: u.id, role: cur.role, school_id: cur.school_id, name: cur.name, session_version: cur.session_version }, u.at, st);
    u.role = cur.role; u.name = cur.name;
    // Premier accès avec un mot de passe fourni par l'établissement : il faut d'abord le changer.
    if (cur.must_change_password && !PW_FREE.has(req.path)) return res.status(403).json({ error: 'Choisissez d\'abord votre propre mot de passe.', code: 'password_change_required' });
    // L'établissement impose la double authentification à son personnel : configuration obligatoire avant tout accès.
    if (cur.require_2fa && STAFF.has(cur.role) && !cur.totp_enabled && !TOTP_FREE.has(req.path) && !PW_FREE.has(req.path))
      return res.status(403).json({ error: 'Votre établissement impose la double authentification : activez-la pour continuer.', code: 'totp_setup_required' });
    if (roles && !roles.includes(u.role)) return res.status(403).json({ error: 'Accès refusé' });
    req.user = u; next();
  };
  // Bloque l'accès (code 402) quand l'abonnement de l'établissement n'est plus valide.
  const gate = async (req, res, next) => {
    const school = await billing.getSchool(req.user.school_id);
    if (!school) return res.status(401).json({ error: 'Non connecté' });
    const a = await billing.access(school);
    if (!a.allowed) return res.status(402).json({ error: 'L\'abonnement de l\'établissement n\'est plus actif.', code: 'subscription_required', state: a.state, role: req.user.role });
    req.school = school; req.access = a; next();
  };
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const seatCheck = async (req, adding) => {
    const limit = req.access.limit; if (limit == null) return null;
    const n = await billing.studentCount(req.school.id);
    if (n + adding > limit) return { status: 402, body: { code: 'seat_limit', error: `Limite de ${limit} étudiants atteinte (${n} actuellement). Passez à une formule supérieure dans l'onglet Facturation.` } };
    return null;
  };

  app.post('/api/register-school', wrap(async (req, res) => {
    if (rate('reg:' + req.ip, Number(env.REGISTER_LIMIT || 5), 3600000)) return res.status(429).json({ error: 'Trop d\'inscriptions depuis cette adresse. Réessayez plus tard.' });
    const b = req.body || {}, school = text(b.school, 150), name = text(b.name, 100), email = norm(b.email), password = String(b.password ?? '');
    if (!school || !name || !EMAIL.test(email)) return res.status(400).json({ error: 'Nom de l\'établissement, nom et adresse e-mail valides requis.' });
    const type = b.type || 'superieur'; if (!LEVELS.includes(type)) return res.status(400).json({ error: 'CyberSafe Écoles est réservé aux établissements d\'enseignement supérieur (BTS, Licence, BUT, Bachelor, Master).' });
    { const bad = sec.passwordProblem(password, { login: email, name }); if (bad) return res.status(400).json({ error: bad }); }
    if (await db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return res.status(409).json({ error: 'Cette adresse est déjà utilisée.' });
    const hash = await hashPassword(password);
    const trialEnd = new Date(Date.now() + plans.TRIAL_DAYS * DAY).toISOString();
    const u = await db.transaction(async () => {
      const sid = Number((await db.prepare("INSERT INTO schools (name,type,status,trial_ends_at,created_at) VALUES (?,?,'trial',?,?)").run(school, type, trialEnd, new Date().toISOString())).lastInsertRowid);
      const uid = Number((await db.prepare("INSERT INTO users (school_id,role,name,email,password_hash) VALUES (?,'admin',?,?,?)").run(sid, name, email, hash)).lastInsertRowid);
      return { id: uid, role: 'admin', school_id: sid, name };
    })();
    await audit(req, 'school_register', { user: u, target: school });
    setCookie(res, u).json(u);
    mailer.welcome(email, { name, school, type, url: baseUrl(req) + '/' }).catch(() => {});
  }));

  /* ───── Mot de passe oublié : lien à usage unique, valable 1 heure, envoyé par e-mail ───── */
  const sha = t => require('crypto').createHash('sha256').update(t).digest('hex');
  app.post('/api/password/forgot', wrap(async (req, res) => {
    const email = norm(req.body?.email).slice(0, 120);
    if (rate('forgot:' + req.ip, Number(env.FORGOT_IP_LIMIT || 200), 3600000) || rate('forgot-u:' + email, 3, 3600000)) return res.status(429).json({ error: 'Trop de demandes. Réessayez dans une heure.' });
    // On accepte l'identifiant-e-mail du compte OU l'adresse de récupération que l'étudiant a renseignée.
    const u = EMAIL.test(email) ? await db.prepare('SELECT id,name,email,recovery_email FROM users WHERE email=? OR recovery_email=?').get(email, email) : null;
    if (u) {
      const dest = EMAIL.test(u.email) ? u.email : (u.recovery_email || email);
      const token = require('crypto').randomBytes(32).toString('base64url');
      await db.transaction(async () => {
        await db.prepare('DELETE FROM password_resets WHERE user_id=? OR expires_at < ?').run(u.id, new Date().toISOString());
        await db.prepare('INSERT INTO password_resets (token_hash,user_id,expires_at) VALUES (?,?,?)').run(sha(token), u.id, new Date(Date.now() + 3600000).toISOString());
      })();
      mailer.reset(dest, { name: u.name, url: `${baseUrl(req)}/?reset=${token}` }).catch(() => {});
    }
    // Même réponse dans tous les cas : on ne révèle pas quels comptes existent.
    res.json({ ok: true });
  }));
  app.post('/api/password/reset', wrap(async (req, res) => {
    if (rate('reset:' + req.ip, Number(env.FORGOT_IP_LIMIT || 200), 3600000)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
    const token = String(req.body?.token || ''), password = String(req.body?.password ?? '');
    const r = token && (await db.prepare('SELECT * FROM password_resets WHERE token_hash=?').get(sha(token)));
    if (!r || r.used || r.expires_at < new Date().toISOString()) return res.status(400).json({ error: 'Ce lien n\'est plus valable. Faites une nouvelle demande.' });
    const who = await db.prepare('SELECT id,name,email,role,school_id FROM users WHERE id=?').get(r.user_id);
    { const bad = sec.passwordProblem(password, { login: who?.email, name: who?.name }); if (bad) return res.status(400).json({ error: bad }); }
    const hash = await hashPassword(password);
    await db.transaction(async () => {
      // Nouvelle version de session : toutes les sessions ouvertes (peut-être par un intrus) sont fermées.
      await db.prepare('UPDATE users SET password_hash=?, must_change_password=0, session_version=session_version+1 WHERE id=?').run(hash, r.user_id);
      await db.prepare('DELETE FROM password_resets WHERE user_id=?').run(r.user_id);
    })();
    if (who) { await audit(req, 'password_reset_link', { user: who }); const full = await db.prepare('SELECT * FROM users WHERE id=?').get(who.id); if (full) alertUser(req, full, 'Mot de passe réinitialisé par lien e-mail'); }
    res.json({ ok: true });
  }));

  const DUMMY = hashPassword('dummy-password');   // égalise le temps de réponse si l'identifiant n'existe pas
  // Un établissement entier sort souvent par UNE adresse IP (box, proxy) : la limite par IP doit tolérer
  // les fautes de frappe de centaines d'étudiants. La vraie protection contre la force brute reste la limite par compte (10).
  const LOGIN_IP_MAX = Math.max(60, Number(env.LOGIN_IP_LIMIT || 1000));
  const LOGIN_INFLIGHT = Math.max(4, Number(env.LOGIN_MAX_INFLIGHT || 24)); let hashing = 0;
  // Pulvérisation de mots de passe : le MÊME mot de passe essayé sur de nombreux comptes existants différents, depuis une
  // même adresse (« Bienvenue2026 » sur toute l'école). Des élèves qui se trompent chacun de leur propre mot de passe
  // derrière la box de l'établissement ne déclenchent rien. Seule une empreinte salée (en mémoire) du mot de passe est gardée.
  const SPRAY_MAX = Math.max(5, Number(env.LOGIN_SPRAY_LIMIT || 12));
  const spraySalt = require('crypto').randomBytes(16), spray = new Map();
  const sprayHit = ip => { const e = spray.get(ip); return !!e && e.reset > Date.now() && e.blocked; };
  const sprayAdd = (ip, login, password) => {
    let e = spray.get(ip); if (!e || e.reset < Date.now()) { e = { reset: Date.now() + 900000, byPw: new Map(), blocked: false }; spray.set(ip, e); }
    const h = require('crypto').createHmac('sha256', spraySalt).update(String(password)).digest('base64').slice(0, 16);
    const set = e.byPw.get(h) || new Set(); set.add(login); e.byPw.set(h, set);
    if (set.size >= SPRAY_MAX && !e.blocked) { e.blocked = true; console.warn(`Sécurité : pulvérisation de mots de passe depuis ${ip} (un même mot de passe sur ${set.size} comptes) : adresse bloquée 15 min.`); }
    if (spray.size > 50000) spray.clear();
  };
  app.post('/api/login', wrap(async (req, res) => {
    // Verrouillage par compte ET par adresse : 10 échecs bloquent ce compte depuis CETTE adresse seulement (un tiers ne
    // peut plus bloquer le compte d'un enseignant à distance) ; 50 échecs toutes adresses confondues bloquent le compte
    // (attaque distribuée).
    const b = req.body || {}, login = norm(b.email ?? b.login).slice(0, 120), ipKey = 'ip:' + req.ip, userKey = 'u:' + login + '|' + req.ip, acctKey = 'a:' + login;
    if (blocked(ipKey, LOGIN_IP_MAX) || blocked(userKey, 10) || blocked(acctKey, 50) || sprayHit(req.ip)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
    // Le hachage d'un mot de passe coûte volontairement cher (scrypt) : un déluge de connexions venant de nombreuses
    // adresses saturerait le processeur. Au-delà d'un nombre de vérifications simultanées, on répond « occupé ».
    if (hashing >= LOGIN_INFLIGHT) return res.status(503).set('Retry-After', '2').json({ error: 'Serveur très sollicité : réessayez dans quelques secondes.' });
    const u = await db.prepare('SELECT * FROM users WHERE email=?').get(login);
    hashing++;
    let ok; try { ok = await verifyPassword(String(b.password ?? ''), u ? u.password_hash : await DUMMY); } finally { hashing--; }
    if (!u || !ok) {
      rate(ipKey, LOGIN_IP_MAX, 900000); rate(userKey, 10, 900000); rate(acctKey, 50, 900000); if (u) sprayAdd(req.ip, login, b.password);
      if (u) await audit(req, 'login_failed', { user: u, ok: false, detail: 'mot de passe incorrect' });
      return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
    }
    // Double authentification : le mot de passe ne suffit pas, il faut aussi le code de l'application (ou un code de secours).
    if (u.totp_enabled) {
      const code = String(b.code ?? '').trim();
      if (!code) return res.status(401).json({ error: 'Saisissez le code à 6 chiffres de votre application d\'authentification.', code: 'totp_required' });
      if (blocked('totp:' + u.id, 5)) return res.status(429).json({ error: 'Trop de codes incorrects. Réessayez dans 15 minutes.' });
      const how = await checkSecondFactor(u, code);
      if (!how) {
        rate('totp:' + u.id, 5, 900000); rate(userKey, 10, 900000);
        await audit(req, 'login_failed', { user: u, ok: false, detail: 'code de double authentification incorrect' });
        return res.status(401).json({ error: 'Code incorrect ou expiré.', code: 'totp_required' });
      }
      buckets.delete('totp:' + u.id);
      if (how === 'recovery') await audit(req, '2fa_recovery_used', { user: u });
    }
    buckets.delete(userKey);
    // Connexion du personnel depuis une nouvelle adresse : le titulaire est prévenu par e-mail.
    if (STAFF.has(u.role) && u.last_login_ip && u.last_login_ip !== req.ip) alertUser(req, u, 'Nouvelle connexion depuis une autre adresse');
    await db.prepare('UPDATE users SET last_login_at=?, last_login_ip=? WHERE id=?').run(new Date().toISOString(), String(req.ip || '').slice(0, 64), u.id);
    await audit(req, 'login', { user: u });
    setCookie(res, u).json({ id: u.id, role: u.role, name: u.name, must_change_password: !!u.must_change_password });
  }));
  // Alerte e-mail au titulaire du compte (si son identifiant est une adresse e-mail, ou s'il a une adresse de récupération).
  const alertUser = (req, u, what) => {
    const to = EMAIL.test(u.email || '') ? u.email : (u.recovery_email && EMAIL.test(u.recovery_email) ? u.recovery_email : null);
    if (!to) return;
    mailer.securityAlert(to, { name: u.name, what, when: new Date().toLocaleString('fr-FR', { timeZone: env.TZ || 'Africa/Abidjan' }), ip: req.ip, ua: req.get('user-agent'), url: baseUrl(req) + '/' }).catch(() => {});
  };
  app.locals.alertUser = alertUser;
  // Vérifie un code TOTP (sans rejeu possible) ou consomme un code de secours. Renvoie 'totp', 'recovery' ou null.
  const totpLast = new Map();
  async function checkSecondFactor(u, code) {
    const secret = vault.openText(u.totp_secret);
    const step = sec.verifyTotp(secret, code, Date.now(), totpLast.get(u.id) ?? -1);
    if (step !== null) { totpLast.set(u.id, step); return 'totp'; }
    const left = sec.useRecoveryCode(u.recovery_codes, code);
    if (left) { await db.prepare('UPDATE users SET recovery_codes=? WHERE id=?').run(left, u.id); return 'recovery'; }
    return null;
  }
  // Déconnexion : ferme la session sur TOUS les appareils (la version de session change, les anciens jetons ne valent plus rien).
  app.post('/api/logout', async (req, res) => {
    try {
      const t = jwt.verify(req.cookies.token, secret, JWT_OPTS);
      const r = await db.prepare('UPDATE users SET session_version=session_version+1 WHERE id=? AND session_version=?').run(t.id, t.sv || 0);
      if (r.changes) await audit(req, 'logout', { user: t });
    } catch {}
    res.clearCookie('token', { path: '/' }).json({ ok: true });
  });
  // Ré-authentification pour les actions sensibles (export des données, suppression, sécurité) : valable 15 minutes.
  const FRESH_MS = 15 * 60000;
  const fresh = (req, res, next) => {
    if (Date.now() - Number(req.user.at || 0) < FRESH_MS) return next();
    res.status(403).json({ error: 'Pour cette action, confirmez votre identité.', code: 'reauth_required' });
  };
  app.post('/api/reauth', auth(), wrap(async (req, res) => {
    if (rate('reauth:' + req.user.id, 8, 900000)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' });
    const u = await db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    if (!u || !(await verifyPassword(String(req.body?.password ?? ''), u.password_hash))) { await audit(req, 'reauth_failed', { ok: false }); return res.status(400).json({ error: 'Mot de passe incorrect.' }); }
    if (u.totp_enabled && !(await checkSecondFactor(u, req.body?.code))) return res.status(400).json({ error: u.totp_enabled && req.body?.code ? 'Code incorrect ou expiré.' : 'Saisissez aussi le code de votre application.', code: 'totp_required' });
    buckets.delete('reauth:' + req.user.id);
    setCookie(res, u, Date.now(), req.user.st).json({ ok: true });
  }));

  /* ───── Double authentification (TOTP) ───── */
  const qrSvg = text => require('qrcode').toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  app.get('/api/2fa', auth(), async (req, res) => {
    const u = await db.prepare('SELECT u.totp_enabled, u.recovery_codes, s.require_2fa FROM users u LEFT JOIN schools s ON s.id=u.school_id WHERE u.id=?').get(req.user.id);
    let left = 0; try { left = JSON.parse(u.recovery_codes || '[]').length; } catch {}
    res.json({ enabled: !!u.totp_enabled, required: !!u.require_2fa && STAFF.has(req.user.role), recovery_left: u.totp_enabled ? left : 0 });
  });
  // Étape 1 : un secret est généré (stocké chiffré) et présenté sous forme de QR code à scanner.
  app.post('/api/2fa/setup', auth(), wrap(async (req, res) => {
    const u = await db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    if (u.totp_enabled) return res.status(409).json({ error: 'La double authentification est déjà active.' });
    if (rate('2fa-setup:' + u.id, 10, 3600000)) return res.status(429).json({ error: 'Trop de demandes. Réessayez plus tard.' });
    if (!(await verifyPassword(String(req.body?.password ?? ''), u.password_hash))) return res.status(400).json({ error: 'Mot de passe incorrect.' });
    const secret = sec.newTotpSecret(), url = sec.otpauthUrl(secret, u.email);
    await db.prepare('UPDATE users SET totp_secret=?, totp_enabled=0 WHERE id=?').run(vault.sealText(secret), u.id);
    res.json({ secret: secret.match(/.{1,4}/g).join(' '), otpauth: url, qr_svg: await qrSvg(url) });
  }));
  // Étape 2 : le premier code de l'application confirme le réglage ; 10 codes de secours sont remis (une seule fois).
  app.post('/api/2fa/enable', auth(), async (req, res) => {
    const u = await db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    if (u.totp_enabled) return res.status(409).json({ error: 'La double authentification est déjà active.' });
    if (!u.totp_secret) return res.status(400).json({ error: 'Commencez par scanner le QR code.' });
    if (rate('totp:' + u.id, 5, 900000)) return res.status(429).json({ error: 'Trop de codes incorrects. Réessayez dans 15 minutes.' });
    const step = sec.verifyTotp(vault.openText(u.totp_secret), req.body?.code);
    if (step === null) return res.status(400).json({ error: 'Code incorrect : vérifiez l\'heure de votre téléphone et saisissez le code affiché.' });
    totpLast.set(u.id, step); buckets.delete('totp:' + u.id);
    const rc = sec.newRecoveryCodes();
    await db.prepare('UPDATE users SET totp_enabled=1, recovery_codes=?, session_version=session_version+1 WHERE id=?').run(rc.stored, u.id);
    await audit(req, '2fa_enabled'); alertUser(req, u, 'Double authentification activée');
    // Les autres sessions sont fermées ; celle-ci est renouvelée.
    setCookie(res, { ...u, session_version: (u.session_version || 0) + 1 }, req.user.at, req.user.st).json({ ok: true, recovery_codes: rc.codes });
  });
  app.post('/api/2fa/recovery-codes', auth(), fresh, async (req, res) => {
    const u = await db.prepare('SELECT totp_enabled FROM users WHERE id=?').get(req.user.id);
    if (!u.totp_enabled) return res.status(400).json({ error: 'La double authentification n\'est pas active.' });
    const rc = sec.newRecoveryCodes();
    await db.prepare('UPDATE users SET recovery_codes=? WHERE id=?').run(rc.stored, req.user.id);
    await audit(req, '2fa_recovery_regenerated');
    res.json({ recovery_codes: rc.codes });
  });
  app.post('/api/2fa/disable', auth(), wrap(async (req, res) => {
    const u = await db.prepare('SELECT u.*, s.require_2fa FROM users u LEFT JOIN schools s ON s.id=u.school_id WHERE u.id=?').get(req.user.id);
    if (!u.totp_enabled) return res.json({ ok: true });
    if (u.require_2fa && STAFF.has(u.role)) return res.status(403).json({ error: 'Votre établissement impose la double authentification : elle ne peut pas être désactivée.' });
    if (rate('2fa-off:' + u.id, 5, 900000)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' });
    if (!(await verifyPassword(String(req.body?.password ?? ''), u.password_hash))) return res.status(400).json({ error: 'Mot de passe incorrect.' });
    if (!(await checkSecondFactor(u, req.body?.code))) return res.status(400).json({ error: 'Code incorrect ou expiré.' });
    await db.prepare('UPDATE users SET totp_enabled=0, totp_secret=NULL, recovery_codes=NULL WHERE id=?').run(u.id);
    await audit(req, '2fa_disabled'); alertUser(req, u, 'Double authentification désactivée');
    res.json({ ok: true });
  }));
  app.get('/api/me', auth(), async (req, res) => {
    const s = await billing.getSchool(req.user.school_id);
    const row = (await db.prepare('SELECT u.must_change_password, u.recovery_email, u.email, u.class_id, u.totp_enabled, s.require_2fa FROM users u LEFT JOIN schools s ON s.id=u.school_id WHERE u.id=?').get(req.user.id)) || {};
    // Parcours de l'étudiant (filière × spécialité de sa classe), affiché en tête de son espace.
    const cl = req.user.role === 'student' ? await db.prepare('SELECT c.programme, c.specialite FROM users u JOIN classes c ON c.id=u.class_id WHERE u.id=?').get(req.user.id) : null;
    const parcours = cl && (cl.programme || cl.specialite) ? { programme: cl.programme || null, specialite: cl.specialite || null, label: programmes.trackLabel(cl.programme, cl.specialite) } : null;
    const { at, sv, iat, exp, st, act, ...pub } = req.user;
    res.json({ ...pub, totp_enabled: !!row.totp_enabled, totp_setup_required: !!row.require_2fa && STAFF.has(req.user.role) && !row.totp_enabled, school: s ? s.name : '', school_type: s ? s.type : null, must_change_password: !!row.must_change_password, login: row.email, recovery_email: row.recovery_email || '', class_id: row.class_id || null, parcours });
  });
  // Adresse e-mail de récupération : l'étudiant (ou tout utilisateur) la renseigne lui-même pour pouvoir
  // réinitialiser son mot de passe en cas d'oubli, sans passer par la direction.
  app.put('/api/me/recovery-email', auth(), async (req, res) => {
    const raw = norm(req.body?.email).slice(0, 120);
    if (raw && !EMAIL.test(raw)) return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    if (raw && (await db.prepare('SELECT 1 FROM users WHERE email=? AND id<>?').get(raw, req.user.id))) return res.status(409).json({ error: 'Cette adresse sert déjà d\'identifiant à un autre compte.' });
    await db.prepare('UPDATE users SET recovery_email=? WHERE id=?').run(raw || null, req.user.id);
    res.json({ ok: true, recovery_email: raw });
  });
  app.post('/api/password', auth(), wrap(async (req, res) => {
    const { current, next } = req.body || {};
    const u = await db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    if (!u || !(await verifyPassword(String(current ?? ''), u.password_hash))) return res.status(400).json({ error: 'Mot de passe actuel incorrect.' });
    { const bad = sec.passwordProblem(next, { login: u.email, name: u.name }); if (bad) return res.status(400).json({ error: bad }); }
    if (await verifyPassword(String(next), u.password_hash)) return res.status(400).json({ error: 'Le nouveau mot de passe doit être différent de l\'actuel.' });
    await passwordChanged(req, res, u, await hashPassword(next));
  }));
  // Même opération, avec confirmation (format demandé : currentPassword, newPassword, confirmPassword).
  app.post('/api/change-password', auth(), wrap(async (req, res) => {
    const b = req.body || {}, cur = String(b.currentPassword ?? ''), next = String(b.newPassword ?? ''), conf = String(b.confirmPassword ?? '');
    if (rate('pw:' + req.user.id, 10, 900000)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' });
    const u = await db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    if (!u || !(await verifyPassword(cur, u.password_hash))) return res.status(400).json({ error: 'Mot de passe actuel incorrect.' });
    { const bad = sec.passwordProblem(next, { login: u.email, name: u.name }); if (bad) return res.status(400).json({ error: bad }); }
    if (next !== conf) return res.status(400).json({ error: 'La confirmation ne correspond pas au nouveau mot de passe.' });
    if (next === cur) return res.status(400).json({ error: 'Le nouveau mot de passe doit être différent de l\'actuel.' });
    await passwordChanged(req, res, u, await hashPassword(next));
  }));
  // Nouveau mot de passe : les autres sessions (autres appareils, éventuel intrus) sont fermées, celle-ci est renouvelée.
  async function passwordChanged(req, res, u, hash) {
    await db.prepare('UPDATE users SET password_hash=?, must_change_password=0, session_version=session_version+1 WHERE id=?').run(hash, u.id);
    await audit(req, 'password_changed'); alertUser(req, u, 'Mot de passe modifié');
    setCookie(res, { ...u, session_version: (u.session_version || 0) + 1 }, req.user.at, req.user.st).json({ ok: true });
  }

  /* ───── Abonnement ───── */
  app.get('/api/legal', (req, res) => res.set('Cache-Control', 'public, max-age=300').json(publicInfo(env)));
  app.get('/api/plans', (req, res) => res.json({
    plans: plans.PLANS.map(({ id, name, price_cents, students, description, features, popular, contact }) => ({ id, name, price_cents, students, description, features, popular: !!popular, contact: !!contact })),
    currency: plans.CURRENCY, trial_days: plans.TRIAL_DAYS, note: plans.PRICE_NOTE, contact_email: env.CONTACT_EMAIL || ''
  }));
  app.get('/api/billing', auth(['admin']), async (req, res) => {
    const s = await billing.getSchool(req.user.school_id);
    res.json({ ...(await billing.summary(s)), purge_at: purge.purgeAt(s, env), retention_days: purge.retentionDays(env) });
  });
  // Suppression définitive de l'établissement par sa direction (mot de passe + nom de l'établissement recopié).
  app.delete('/api/school', auth(['admin']), wrap(async (req, res) => {
    const s = await billing.getSchool(req.user.school_id), b = req.body || {};
    if (rate('del:' + req.user.id, 5, 900000)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' });
    const u = await db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
    if (!(await verifyPassword(String(b.password ?? ''), u.password_hash))) return res.status(400).json({ error: 'Mot de passe incorrect.' });
    if (norm(b.confirm) !== norm(s.name)) return res.status(400).json({ error: 'Recopiez exactement le nom de l\'établissement pour confirmer.' });
    if (s.stripe_subscription_id && (s.status === 'active' || s.status === 'past_due') && !s.cancel_at_period_end)
      return res.status(409).json({ error: 'Un abonnement par carte est en cours : résiliez-le d\'abord avec « Gérer l\'abonnement », puis revenez supprimer l\'établissement.' });
    const to = EMAIL.test(u.email) ? u.email : null;
    await purge.deleteSchool(db, s.id, { uploadDir });
    console.log(`Établissement n°${s.id} supprimé par sa direction.`);
    if (to) mailer.schoolDeleted(to, { name: u.name, school: s.name }).catch(() => {});
    res.clearCookie('token').json({ ok: true });
  }));
  app.post('/api/billing/checkout', auth(['admin']), wrap(async (req, res) => {
    const me = await db.prepare('SELECT email FROM users WHERE id=?').get(req.user.id);
    res.json({ url: await billing.checkout(await billing.getSchool(req.user.school_id), me.email, String(req.body?.plan || ''), baseUrl(req)) });
  }));
  app.post('/api/billing/portal', auth(['admin']), wrap(async (req, res) => {
    res.json({ url: await billing.portal(await billing.getSchool(req.user.school_id), baseUrl(req)) });
  }));

  /* ───── Paiement par virement / mandat administratif (établissements publics) ───── */
  const co = () => company(env);
  const eur = c => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const dfr = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const planOf = id => plans.PLANS.find(p => p.id === id);
  const orderView = o => ({ ...o, plan_name: planOf(o.plan)?.name || o.plan, amount: eur(o.amount_cents), has_invoice: !!o.invoice_number });
  const nextNumber = async (prefix, year) => {   // numérotation continue et sans trou par année (obligation légale pour les factures)
    const key = `seq_${prefix}_${year}`;
    const n = Number((await db.prepare('SELECT value FROM meta WHERE key=?').get(key))?.value || 0) + 1;
    await db.prepare('INSERT INTO meta (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, String(n));
    return `${prefix}-${year}-${String(n).padStart(4, '0')}`;
  };
  const SIRET = /^\d{14}$/;
  app.get('/api/billing/orders', auth(['admin']), async (req, res) => res.json({
    orders: (await db.prepare('SELECT * FROM orders WHERE school_id=? ORDER BY id DESC').all(req.user.school_id)).map(orderView),
    bank_ready: co().complete(), terms_days: co().paymentDays
  }));
  app.post('/api/billing/order', auth(['admin']), async (req, res) => {
    const b = req.body || {}, plan = planOf(String(b.plan || ''));
    if (!plan || !plan.price_cents) return res.status(400).json({ error: 'Formule inconnue. Pour la formule Académie, faites une demande de devis.' });
    const name = text(b.billing_name, 150), addr = text(b.billing_address, 400), siret = String(b.siret || '').replace(/\s/g, '');
    if (!name || !addr) return res.status(400).json({ error: 'Raison sociale et adresse de facturation requises.' });
    if (siret && !SIRET.test(siret)) return res.status(400).json({ error: 'Le SIRET compte 14 chiffres.' });
    const s = await billing.getSchool(req.user.school_id);
    if (s.stripe_subscription_id && s.status === 'active' && !s.cancel_at_period_end) return res.status(409).json({ error: 'Un abonnement par carte est déjà actif.' });
    const n = (await db.prepare("SELECT COUNT(*) n FROM users WHERE school_id=? AND role='student'").get(s.id)).n;
    if (plan.students != null && n > plan.students) return res.status(409).json({ error: `Votre établissement compte ${n} étudiants : la formule ${plan.name} en autorise ${plan.students}.` });
    if ((await db.prepare("SELECT COUNT(*) n FROM orders WHERE school_id=? AND status='pending'").get(s.id)).n >= 3) return res.status(409).json({ error: 'Trois devis sont déjà en attente : annulez-en un avant d\'en créer un autre.' });
    const me = await db.prepare('SELECT email FROM users WHERE id=?').get(req.user.id);
    const now = new Date(), id = Number((await db.prepare(`INSERT INTO orders (school_id,plan,amount_cents,billing_name,billing_address,siret,purchase_order,service_code,contact_email,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(s.id, plan.id, plan.price_cents, name, addr, siret || null, text(b.purchase_order, 80) || null, text(b.service_code, 40) || null, EMAIL.test(me.email) ? me.email : null, now.toISOString())).lastInsertRowid);
    await db.prepare('UPDATE orders SET number=? WHERE id=?').run(await nextNumber('D', now.getFullYear()), id);
    const o = orderView(await db.prepare('SELECT * FROM orders WHERE id=?').get(id));
    const notify = env.OWNER_EMAIL || env.CONTACT_EMAIL;
    if (notify) mailer.orderAlert(notify, o, baseUrl(req) + '/owner.html').catch(() => {});
    res.json(o);
  });
  const ownOrder = async req => await db.prepare('SELECT * FROM orders WHERE id=? AND school_id=?').get(Number(req.params.id), req.user.school_id);
  app.post('/api/billing/orders/:id/cancel', auth(['admin']), async (req, res) => {
    const o = await ownOrder(req); if (!o) return res.status(404).json({ error: 'Commande introuvable.' });
    if (o.status !== 'pending') return res.status(409).json({ error: 'Seul un devis en attente peut être annulé.' });
    await db.prepare("UPDATE orders SET status='canceled' WHERE id=?").run(o.id); res.json({ ok: true });
  });
  const pdfOrder = kind => async (req, res) => {
    const o = await ownOrder(req); if (!o) return res.status(404).json({ error: 'Commande introuvable.' });
    if (kind === 'invoice' && !o.invoice_number) return res.status(409).json({ error: 'La facture est émise à réception du paiement.' });
    invoice.sendDocument(res, { kind, order: o, school: await billing.getSchool(o.school_id), co: co(), planName: planOf(o.plan)?.name || o.plan });
  };
  app.get('/api/billing/orders/:id/quote.pdf', auth(['admin']), pdfOrder('quote'));
  app.get('/api/billing/orders/:id/invoice.pdf', auth(['admin']), pdfOrder('invoice'));

  /* ───── Classes et comptes (établissement) ───── */
  const ownClass = async (req, id) => id ? await db.prepare('SELECT * FROM classes WHERE id=? AND school_id=?').get(id, req.user.school_id) : null;
  const ownUser = async (req, id) => await db.prepare("SELECT * FROM users WHERE id=? AND school_id=? AND role<>'admin'").get(id, req.user.school_id);
  // Une classe peut avoir plusieurs enseignants (table class_teachers). TEACHES(alias) : condition SQL « l'utilisateur enseigne dans la classe ».
  const TEACHES = a => `EXISTS (SELECT 1 FROM class_teachers ct WHERE ct.class_id=${a}.id AND ct.user_id=?)`;
  const teachersOf = async cid => await db.prepare("SELECT u.id, u.name FROM class_teachers ct JOIN users u ON u.id=ct.user_id WHERE ct.class_id=? ORDER BY u.name").all(cid);
  // Liste d'enseignants envoyée par la direction : uniquement des enseignants de l'établissement.
  async function readTeachers(req) {
    const b = req.body || {};
    const raw = Array.isArray(b.teacher_ids) ? b.teacher_ids : b.teacher_id ? [b.teacher_id] : [];
    const ids = [...new Set(raw.map(Number).filter(Boolean))];
    if (ids.length > 50) return { error: '50 enseignants maximum par classe.' };
    for (const id of ids) if (!(await db.prepare("SELECT 1 FROM users WHERE id=? AND school_id=? AND role='teacher'").get(id, req.user.school_id))) return { error: 'Enseignant inconnu.' };
    return { ids };
  }
  const setTeachers = async (cid, ids) => {
    await db.prepare('DELETE FROM class_teachers WHERE class_id=?').run(cid);
    const ins = db.prepare('INSERT INTO class_teachers (class_id,user_id) VALUES (?,?)'); await seq(ids, async id => await ins.run(cid, id));
    await db.prepare('UPDATE classes SET teacher_id=? WHERE id=?').run(ids[0] || null, cid);   // premier enseignant = référent (compatibilité)
  };

  app.get('/api/programmes', auth(['admin', 'teacher']), gate, (req, res) => res.json({ programmes: programmes.PROGRAMMES, specialites: programmes.SPECIALITES, tracks: programmes.TRACKS }));
  app.get('/api/classes', auth(['admin', 'teacher']), gate, async (req, res) => {
    res.json(await seq(
      (await db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM users WHERE class_id=c.id AND role='student') students FROM classes c
        WHERE c.school_id=? AND (?='admin' OR ${TEACHES('c')}) ORDER BY c.name`).all(req.user.school_id, req.user.role, req.user.id))
        .sort((a, b) => classOrder.compare(a.name, b.name)),
      async c => { const t = await teachersOf(c.id), o = classOrder.rank(c.name); return { ...c, teachers: t, teacher_ids: t.map(x => x.id), formation_key: o.formation, year_rank: o.rank }; }
    ));
  });
  app.post('/api/classes', auth(['admin']), gate, async (req, res) => {
    // Toutes les classes relèvent du supérieur.
    const type = req.school.type, name = text(req.body?.name, 80), level = req.body?.level || type, T = await readTeachers(req);
    if (!name) return res.status(400).json({ error: 'Nom de la classe requis.' });
    if (level !== type) return res.status(400).json({ error: 'Les classes relèvent de l\'enseignement supérieur.' });
    if (T.error) return res.status(400).json(T);
    // Filière (BTS, Licence, BUT, Bachelor, Master) : seulement pour le supérieur. Devinée du nom si non fournie.
    let programme = type === 'superieur' ? (req.body?.programme ?? programmes.guessProgramme(name)) : null;
    if (programme && !programmes.IDS.includes(programme)) return res.status(400).json({ error: 'Filière inconnue.' });
    // Spécialité (Cyber, IA & Data, Dev) : devinée du nom pour le supérieur si non fournie (« BTS SIO SISR » → cyber).
    const specialite = (req.body?.specialite !== undefined ? req.body.specialite : (type === 'superieur' ? programmes.guessSpecialite(name) : null)) || null;
    if (specialite && !DOMAINS[specialite]) return res.status(400).json({ error: 'Spécialité inconnue.' });
    // Supérieur : chaque classe suit UNE formation (Cybersécurité, IA & Data ou Développement & vibe coding).
    if (type === 'superieur' && !specialite) return res.status(400).json({ error: 'Choisissez la formation de la classe : Cybersécurité, IA & Data ou Développement & vibe coding.', code: 'specialite_required' });
    const id = await db.transaction(async () => { const id = Number((await db.prepare('INSERT INTO classes (school_id,name,level,programme,specialite) VALUES (?,?,?,?,?)').run(req.user.school_id, name, level, programme, specialite)).lastInsertRowid); await setTeachers(id, T.ids); return id; })();
    res.json({ id, programme, specialite });
  });
  app.patch('/api/classes/:id', auth(['admin']), gate, async (req, res) => {
    const c = await ownClass(req, Number(req.params.id)); if (!c) return res.status(404).json({ error: 'Classe introuvable.' });
    const name = req.body?.name !== undefined ? text(req.body.name, 80) : null;
    if (req.body?.name !== undefined && !name) return res.status(400).json({ error: 'Nom de la classe requis.' });
    const T = await readTeachers(req); if (T.error) return res.status(400).json(T);
    let programme;
    if (req.body?.programme !== undefined) {
      programme = req.body.programme || null;
      if (programme && (c.level !== 'superieur' || !programmes.IDS.includes(programme))) return res.status(400).json({ error: 'Filière inconnue.' });
    }
    let specialite;
    if (req.body?.specialite !== undefined) {
      specialite = req.body.specialite || null;
      if (specialite && !DOMAINS[specialite]) return res.status(400).json({ error: 'Spécialité inconnue.' });
      if (!specialite && c.level === 'superieur') return res.status(400).json({ error: 'Une classe du supérieur suit forcément une formation : Cybersécurité, IA & Data ou Développement & vibe coding.', code: 'specialite_required' });
    }
    await db.transaction(async () => {
      if (name) await db.prepare('UPDATE classes SET name=? WHERE id=?').run(name, c.id);
      if (programme !== undefined) await db.prepare('UPDATE classes SET programme=? WHERE id=?').run(programme, c.id);
      if (specialite !== undefined) await db.prepare('UPDATE classes SET specialite=? WHERE id=?').run(specialite, c.id);
      if (req.body?.teacher_ids !== undefined || req.body?.teacher_id !== undefined) await setTeachers(c.id, T.ids);
    })();
    res.json({ ok: true, teachers: await teachersOf(c.id), ...(programme !== undefined ? { programme } : {}), ...(specialite !== undefined ? { specialite } : {}) });
  });
  app.delete('/api/classes/:id', auth(['admin']), gate, async (req, res) => {
    const c = await ownClass(req, Number(req.params.id)); if (!c) return res.status(404).json({ error: 'Classe introuvable.' });
    await db.transaction(async () => {
      await rmRenduFiles('assignment_id IN (SELECT id FROM assignments WHERE class_id=?)', c.id);
      await db.prepare('DELETE FROM submissions WHERE assignment_id IN (SELECT id FROM assignments WHERE class_id=?)').run(c.id);
      await db.prepare('DELETE FROM assignment_grades WHERE assignment_id IN (SELECT id FROM assignments WHERE class_id=?)').run(c.id);
      await db.prepare('DELETE FROM class_modules WHERE class_id=?').run(c.id);
      await db.prepare('DELETE FROM class_teachers WHERE class_id=?').run(c.id);
      await require('./chat').purgeClass(db, uploadDir, c.id);
      await db.prepare('DELETE FROM project_runs WHERE class_id=?').run(c.id);
      await db.prepare('DELETE FROM assignments WHERE class_id=?').run(c.id);
      await db.prepare('UPDATE users SET class_id=NULL WHERE class_id=?').run(c.id); await db.prepare('DELETE FROM classes WHERE id=?').run(c.id);
    })();
    res.json({ ok: true });
  });

  app.get('/api/users', auth(['admin']), gate, async (req, res) => {
    res.json(await db.prepare(`SELECT u.id,u.role,u.name,u.email,u.class_id, c.name class_name FROM users u LEFT JOIN classes c ON c.id=u.class_id
      WHERE u.school_id=? ORDER BY u.role,u.name`).all(req.user.school_id));
  });
  app.post('/api/users', auth(['admin']), gate, wrap(async (req, res) => {
    const b = req.body || {}, role = b.role, name = text(b.name, 100), login = norm(b.email ?? b.login);
    if (!['teacher', 'student'].includes(role) || !name || !LOGIN.test(login)) return res.status(400).json({ error: 'Rôle, nom et identifiant (3 caractères minimum, sans espace) requis.' });
    const given = String(b.password ?? ''); if (given) { const bad = sec.passwordProblem(given, { login, name }); if (bad) return res.status(400).json({ error: bad }); }
    const cid = Number(b.class_id) || null; if (cid && !(await ownClass(req, cid))) return res.status(400).json({ error: 'Classe inconnue.' });
    if (await db.prepare('SELECT 1 FROM users WHERE email=?').get(login)) return res.status(409).json({ error: 'Cet identifiant est déjà utilisé.' });
    if (role === 'student') { const f = await seatCheck(req, 1); if (f) return res.status(f.status).json(f.body); }
    const password = given || genPassword();
    const id = Number((await db.prepare('INSERT INTO users (school_id,role,name,email,password_hash,class_id,must_change_password) VALUES (?,?,?,?,?,?,1)').run(req.user.school_id, role, name, login, await hashPassword(password), cid)).lastInsertRowid);
    await audit(req, 'user_created', { target: `${role} ${login}` });
    res.json({ id, login, password: given ? undefined : password });
  }));
  // Import en masse : une ligne par étudiant, identifiant et mot de passe générés au besoin.
  // Chaque ligne peut porter sa propre classe (`classe`, issue des colonnes Formation/Niveau/Classe d'un tableur) :
  // les classes absentes sont créées, celles qui existent déjà (même nom, accents et casse ignorés) sont réutilisées.
  // `dry: true` renvoie seulement l'aperçu, sans rien enregistrer.
  const IMPORT_MAX = 1000;
  app.post('/api/users/import', auth(['admin']), gate, wrap(async (req, res) => {
    const def = req.body?.class_id ? await ownClass(req, Number(req.body.class_id)) : null;
    if (req.body?.class_id && !def) return res.status(400).json({ error: 'Classe inconnue.' });
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) return res.status(400).json({ error: 'Aucune ligne à importer.' });
    if (rows.length > IMPORT_MAX) return res.status(400).json({ error: `${IMPORT_MAX} étudiants maximum par import.` });
    const existing = await db.prepare('SELECT id,name FROM classes WHERE school_id=?').all(req.user.school_id);
    const byKey = new Map(existing.map(c => [classOrder.key(c.name), c]));
    const groups = new Map();                       // clé → { name, id|null, rows: [] }
    const groupFor = raw => {
      const name = text(raw, 80).replace(/\s+/g, ' ');
      if (!name) return def ? groupFor(def.name) : null;
      const key = classOrder.key(name);
      if (!groups.has(key)) { const c = byKey.get(key); groups.set(key, { name: c ? c.name : name, id: c ? c.id : null, rows: [] }); }
      return groups.get(key);
    };
    const taken = new Set(), isTaken = async l => taken.has(l) || !!(await db.prepare('SELECT 1 FROM users WHERE email=?').get(l));
    const seen = new Set(), todo = [], skipped = [], homonyms = [];
    await seq(rows, async (r, i) => {
      const line = Number(r?.line) || i + 1;
      const name = text(r?.name, 100).replace(/\s+/g, ' '); if (!name) return skipped.push({ line, name: '', reason: 'Nom manquant' });
      const g = groupFor(r?.classe); if (!g) return skipped.push({ line, name, reason: 'Classe manquante' });
      const dup = classOrder.plain(name) + '|' + classOrder.plain(g.name);   // homonymes : gardés (cela arrive), mais signalés dans l'aperçu
      if (seen.has(dup)) homonyms.push({ line, name, class: g.name }); seen.add(dup);
      if (g.id && (await db.prepare("SELECT 1 FROM users WHERE class_id=? AND role='student' AND lower(name)=lower(?)").get(g.id, name))) return skipped.push({ line, name, reason: 'Déjà inscrit dans cette classe' });
      let login = norm(r?.login);
      if (login) { if (!LOGIN.test(login)) return skipped.push({ line, name, reason: 'Identifiant invalide' }); if (await isTaken(login)) return skipped.push({ line, name, reason: 'Identifiant déjà utilisé' }); }
      else { const base = slug(name) || 'eleve'; login = base; for (let k = 2; await isTaken(login); k++) login = base + k; }
      taken.add(login); const t = { name, login, group: g }; g.rows.push(t); todo.push(t);
    });
    const summary = [...groups.values()].filter(g => g.rows.length).sort((a, b) => classOrder.compare(a.name, b.name))
      .map(g => ({ name: g.name, exists: !!g.id, count: g.rows.length, sample: g.rows.slice(0, 4).map(t => t.name) }));
    if (!todo.length) return res.status(400).json({ error: 'Aucune ligne valide.', skipped });
    if (req.body?.dry) return res.json({ dry: true, total: todo.length, classes: summary, skipped, homonyms });
    const f = await seatCheck(req, todo.length); if (f) return res.status(f.status).json(f.body);
    todo.forEach(t => t.password = genPassword());
    // Hachage par petits lots : laisse des fils libres pour les connexions des autres utilisateurs pendant un gros import.
    const hashes = [];
    for (let i = 0; i < todo.length; i += 3) hashes.push(...(await Promise.all(todo.slice(i, i + 3).map(t => hashPassword(t.password)))));
    const level = req.school.type;
    await db.transaction(async () => {
      const mk = db.prepare('INSERT INTO classes (school_id,name,level,programme,specialite) VALUES (?,?,?,?,?)');
      const sup = level === 'superieur';
      for (const g of groups.values()) if (g.rows.length && !g.id) g.id = Number((await mk.run(req.user.school_id, g.name, level, sup ? programmes.guessProgramme(g.name) : null, sup ? programmes.guessSpecialite(g.name) : null)).lastInsertRowid);
      const ins = db.prepare("INSERT INTO users (school_id,role,name,email,password_hash,class_id,must_change_password) VALUES (?,'student',?,?,?,?,1)");
      await seq(
        todo,
        async (t, i) => await ins.run(req.user.school_id, t.name, t.login, hashes[i], t.group.id)
      );
    })();
    const created = todo.map(t => ({ name: t.name, login: t.login, password: t.password, class: t.group.name }))
      .sort((a, b) => classOrder.compare(a.class, b.class) || a.name.localeCompare(b.name, 'fr'));
    if (created.length) await audit(req, 'users_imported', { detail: `${created.length} compte(s) créé(s)` });
    res.json({ created, skipped, classes: summary, new_classes: summary.filter(c => !c.exists).length });
  }));
  app.patch('/api/users/:id', auth(['admin']), gate, async (req, res) => {
    const u = await ownUser(req, Number(req.params.id)); if (!u) return res.status(404).json({ error: 'Compte introuvable.' });
    if (!req.body || !('class_id' in req.body)) return res.status(400).json({ error: 'Indiquez la classe (class_id, ou null pour retirer l\'étudiant de sa classe).' });
    const cid = Number(req.body.class_id) || null;
    if (u.role !== 'student') return res.status(400).json({ error: 'Seuls les étudiants ont une classe.' });
    if (cid && !(await ownClass(req, cid))) return res.status(400).json({ error: 'Classe inconnue.' });
    await db.prepare('UPDATE users SET class_id=? WHERE id=?').run(cid, u.id); res.json({ ok: true });
  });
  // Réinitialiser le mot de passe : la direction pour tout compte ; un enseignant pour les étudiants de ses classes
  // (ainsi, un étudiant qui a oublié son mot de passe n'a pas à attendre la direction).
  app.post('/api/users/:id/reset-password', auth(['admin', 'teacher']), gate, wrap(async (req, res) => {
    const u = await ownUser(req, Number(req.params.id)); if (!u) return res.status(404).json({ error: 'Compte introuvable.' });
    if (req.user.role === 'teacher') {
      const ok = u.role === 'student' && u.class_id && (await db.prepare(`SELECT 1 FROM class_teachers WHERE class_id=? AND user_id=?`).get(u.class_id, req.user.id));
      if (!ok) return res.status(403).json({ error: 'Vous ne pouvez réinitialiser que le mot de passe des étudiants de vos classes.' });
    }
    const password = genPassword();
    await db.prepare('UPDATE users SET password_hash=?, must_change_password=1, session_version=session_version+1 WHERE id=?').run(await hashPassword(password), u.id);
    await audit(req, 'password_reset_by_staff', { target: `${u.role} ${u.email}` });
    res.json({ login: u.email, password });
  }));
  // Téléphone perdu : la direction retire la double authentification d'un compte (identité à vérifier en personne).
  app.post('/api/users/:id/reset-2fa', auth(['admin']), fresh, async (req, res) => {
    const u = await ownUser(req, Number(req.params.id)); if (!u) return res.status(404).json({ error: 'Compte introuvable.' });
    await db.prepare('UPDATE users SET totp_enabled=0, totp_secret=NULL, recovery_codes=NULL, session_version=session_version+1 WHERE id=?').run(u.id);
    await audit(req, '2fa_reset_by_admin', { target: `${u.role} ${u.email}` });
    res.json({ ok: true });
  });
  // Suppression définitive du compte et de ses résultats (droit à l'effacement).
  app.delete('/api/users/:id', auth(['admin']), gate, async (req, res) => {
    const u = await ownUser(req, Number(req.params.id)); if (!u) return res.status(404).json({ error: 'Compte introuvable.' });
    if (u.id === req.user.id) return res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte ici.' });
    await audit(req, 'user_deleted', { target: `${u.role} ${u.email}` });
    await db.transaction(async () => {
      await db.prepare('DELETE FROM progress WHERE user_id=?').run(u.id);
      await db.prepare('DELETE FROM ctf_state WHERE user_id=?').run(u.id);
      await db.prepare('DELETE FROM exams WHERE user_id=?').run(u.id);
      await rmRenduFiles('user_id=?', u.id);
      await db.prepare('DELETE FROM submissions WHERE user_id=?').run(u.id);
      await rmLabReports('user_id=?', u.id);
      await db.prepare('DELETE FROM lab_state WHERE user_id=?').run(u.id);
      await db.prepare('DELETE FROM lab_report_grades WHERE user_id=?').run(u.id);
      await db.prepare('DELETE FROM password_resets WHERE user_id=?').run(u.id);
      await db.prepare('DELETE FROM appreciations WHERE user_id=?').run(u.id);
      for (const t of ['assignment_grades', 'report_comments', 'exercise_responses', 'grades_history']) await db.prepare(`DELETE FROM ${t} WHERE user_id=?`).run(u.id);
      await db.prepare('UPDATE classes SET teacher_id=NULL WHERE teacher_id=?').run(u.id);
      await db.prepare('DELETE FROM class_teachers WHERE user_id=?').run(u.id);
      await require('./chat').purgeUser(db, uploadDir, u.id);
      await db.prepare('DELETE FROM users WHERE id=?').run(u.id);
    })();
    res.json({ ok: true });
  });

  /* ───── Cours et quiz (étudiants) ───── */
  const levelOf = async uid => (await db.prepare('SELECT c.level FROM users u JOIN classes c ON c.id=u.class_id WHERE u.id=?').get(uid))?.level;
  // Défis CTF proposés à un étudiant : tronc commun + ceux de la formation de sa classe.
  const ctfListOf = async uid => { const c = await db.prepare('SELECT c.level, c.specialite FROM users u JOIN classes c ON c.id=u.class_id WHERE u.id=?').get(uid); return c ? ctf.forTrack(c.level, c.specialite) : []; };
  // Filière (programme) de la classe d'un étudiant ; null = pas de filière (catalogue complet).
  const programmeOf = async uid => (await db.prepare('SELECT c.programme p FROM users u JOIN classes c ON c.id=u.class_id WHERE u.id=?').get(uid))?.p || null;
  const inProg = (programmes, programme) => !programme || !programmes || programmes.split(',').includes(programme);
  const specialiteOf = async uid => (await db.prepare('SELECT c.specialite s FROM users u JOIN classes c ON c.id=u.class_id WHERE u.id=?').get(uid))?.s || null;
  const inDomain = (level, category, specialite) => !specialite || !DOMAINS[specialite] || modmap.groupOf(level, category) === DOMAINS[specialite];
  const classOf = async uid => (await db.prepare('SELECT class_id FROM users WHERE id=?').get(uid))?.class_id || null;
  // Cours que l'établissement peut voir (communs + ses propres cours publiés) pour un niveau donné.
  const VISIBLE_SQL = '(m.school_id IS NULL OR (m.school_id=? AND m.published=1))';
  // Un étudiant n'accède qu'aux cours de SA formation, publiés, et non masqués pour sa classe. Renvoie le module ou null.
  const studentModule = async (req, id) => {
    const m = await db.prepare('SELECT * FROM modules WHERE id=?').get(Number(id));
    if (!m || m.level !== (await levelOf(req.user.id))) return null;
    if (m.school_id && (m.school_id !== req.user.school_id || !m.published)) return null;
    if ((await report.hiddenFor(db, await classOf(req.user.id))).has(m.id)) return null;
    // Uniquement les cours de SA formation (filière × spécialité), comme dans la liste des cours.
    const sp = await specialiteOf(req.user.id);
    // (les cours créés par l'établissement restent visibles de toutes ses classes)
    if (!DOMAINS[sp] || (!m.school_id && (!inProg(m.programmes, await programmeOf(req.user.id)) || !inDomain(m.level, m.category, sp)))) return null;
    return m;
  };
  const NOT_AVAILABLE = { error: 'Ce cours n\'est pas disponible pour ta classe.' };

  app.get('/api/modules', auth(), gate, async (req, res) => {
    const student = req.user.role === 'student';
    const level = student ? await levelOf(req.user.id) : req.school.type;
    if (student && !level) return res.json([]);
    // Personnel : ?class_id= renvoie en plus l'état « visible / masqué » de chaque cours pour cette classe.
    const cls = !student && req.query.class_id ? await staffClass(req, req.query.class_id) : null;
    if (!student && req.query.class_id && !cls) return res.status(404).json({ error: 'Classe introuvable.' });
    const hidden = await report.hiddenFor(db, student ? await classOf(req.user.id) : cls?.id);
    const programme = student ? await programmeOf(req.user.id) : (cls ? cls.programme : null);
    const specialite = student ? await specialiteOf(req.user.id) : (cls ? cls.specialite : null);
    const lvl = cls ? cls.level : level;
    const rows = (await // Supérieur : un étudiant ne voit que les cours de SA formation (spécialité). Sans spécialité choisie : rien.
    db.prepare(`SELECT m.id,m.level,m.title,m.summary,m.icon,m.category,m.duration,m.school_id,m.programmes FROM modules m
      WHERE m.level=? AND ${VISIBLE_SQL} ORDER BY m.position`).all(lvl, req.user.school_id))
      .filter(m => student && lvl === 'superieur' && !DOMAINS[specialite] ? false : m.school_id ? true : inProg(m.programmes, programme) && inDomain(lvl, m.category, specialite))
      .filter(m => !student || !hidden.has(m.id))
      .map(({ school_id, programmes, ...m }) => ({ ...m, custom: !!school_id, ...(cls ? { visible: !hidden.has(m.id) } : {}) }));
    const prog = new Map((await db.prepare('SELECT module_id,score,total FROM progress WHERE user_id=?').all(req.user.id)).map(p => [p.module_id, p]));
    res.json(rows.map(m => ({ ...m, fiche: FICHES[m.title] ? "/fiches/" + FICHES[m.title] : null, progress: prog.get(m.id) || null })));
  });

  // Masquer / afficher un cours pour une classe (ou, sans class_id, pour toutes les classes concernées de l'utilisateur).
  app.patch('/api/modules/:id/visibility', auth(['admin', 'teacher']), gate, async (req, res) => {
    const m = await db.prepare(`SELECT m.* FROM modules m WHERE m.id=? AND ${VISIBLE_SQL}`).get(Number(req.params.id), req.user.school_id);
    if (!m) return res.status(404).json({ error: 'Cours introuvable.' });
    if (typeof req.body?.visible !== 'boolean') return res.status(400).json({ error: 'Indiquez visible : true ou false.' });
    let classes;
    if (req.body.class_id != null) {
      const c = await staffClass(req, req.body.class_id); if (!c) return res.status(404).json({ error: 'Classe introuvable.' });
      if (c.level !== m.level) return res.status(400).json({ error: 'Ce cours n\'est pas du niveau de cette classe.' });
      classes = [c];
    } else classes = await db.prepare(`SELECT * FROM classes c WHERE c.school_id=? AND c.level=? AND (?='admin' OR ${TEACHES('c')})`).all(req.user.school_id, m.level, req.user.role, req.user.id);
    const up = db.prepare(`INSERT INTO class_modules (class_id,module_id,visible,updated_by,updated_at) VALUES (?,?,?,?,?)
      ON CONFLICT(class_id,module_id) DO UPDATE SET visible=excluded.visible, updated_by=excluded.updated_by, updated_at=excluded.updated_at`);
    const now = new Date().toISOString();
    await db.transaction(async () => await seq(
      classes,
      async c => await up.run(c.id, m.id, req.body.visible ? 1 : 0, req.user.id, now)
    ))();
    res.json({ ok: true, visible: req.body.visible, classes: classes.map(c => c.id) });
  });

  // Les exercices sont corrigés côté serveur : l'étudiant ne reçoit ni les réponses ni les corrections à l'avance.
  const exercisesOf = m => JSON.parse(m.content).find(x => x.kind === 'exercises')?.items || [];
  const publicExercise = x => { const { answer, accept, tolerance, solution, ...rest } = x; return { ...rest, kind: x.kind || 'text' }; };
  app.get('/api/modules/:id', auth(), gate, async (req, res) => {
    let m;
    if (req.user.role === 'student') { m = await studentModule(req, req.params.id); if (!m) return res.status(403).json(NOT_AVAILABLE); }
    else {
      m = await db.prepare('SELECT * FROM modules WHERE id=?').get(Number(req.params.id));
      if (!m || (m.school_id && m.school_id !== req.user.school_id) || m.level !== req.school.type) return res.status(404).json({ error: 'Module introuvable.' });
    }
    const questions = (await db.prepare('SELECT id,text,options FROM questions WHERE module_id=? ORDER BY id').all(m.id)).map(x => ({ id: x.id, text: x.text, options: JSON.parse(x.options) }));
    let steps = JSON.parse(m.content);
    if (req.user.role === 'student') {
      const done = new Map((await db.prepare('SELECT idx, answer, correct FROM exercise_responses WHERE user_id=? AND module_id=?').all(req.user.id, m.id)).map(r => [r.idx, r]));
      steps = steps.map(st => st.kind !== 'exercises' ? st : { ...st, items: st.items.map((x, i) => {
        const r = done.get(i);
        return { ...publicExercise(x), saved: r ? { answer: r.answer, correct: r.correct == null ? null : !!r.correct, solution: r.correct !== 0 ? x.solution || '' : undefined } : null };
      }) });
    }
    const fiche = FICHES[m.title] ? '/fiches/' + FICHES[m.title] : null;
    res.json({ id: m.id, level: m.level, title: m.title, summary: m.summary, icon: m.icon, category: m.category, duration: m.duration, steps, questions, fiche });
  });
  const normTxt = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').replace(/[.;]+$/, '').trim();
  app.post('/api/modules/:id/exercises/:idx', auth(['student']), gate, async (req, res) => {
    const m = await studentModule(req, req.params.id); if (!m) return res.status(403).json(NOT_AVAILABLE);
    const i = Number(req.params.idx), x = exercisesOf(m)[i];
    if (!x) return res.status(404).json({ error: 'Exercice introuvable.' });
    const kind = x.kind || 'text', raw = req.body?.answer;
    if (req.body?.reveal) return res.json({ solution: x.solution || '' });
    // Pas d'essais automatisés en rafale (un étudiant réfléchit entre deux réponses).
    if (rate('exo:' + req.user.id, 40, 60000)) return res.status(429).json({ error: 'Trop de réponses en peu de temps. Prends le temps de relire le cours.' });   // « Voir la correction »
    const answer = text(raw, 4000); if (!answer && answer !== '0') return res.status(400).json({ error: 'Ta réponse est vide.' });
    let correct = null;   // questions ouvertes et études de cas : pas de correction automatique
    if (kind === 'num') { const n = parseFloat(answer.replace(',', '.').replace(/\s/g, '')); correct = !isNaN(n) && Math.abs(n - Number(x.answer)) <= (x.tolerance || 0); }
    else if (kind === 'choice') correct = Number(answer) === x.answer;
    else if (kind === 'text') correct = [x.answer, ...(x.accept || [])].map(normTxt).includes(normTxt(answer));
    await db.prepare(`INSERT INTO exercise_responses (user_id,module_id,idx,answer,correct,updated_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT(user_id,module_id,idx) DO UPDATE SET answer=excluded.answer, correct=excluded.correct, updated_at=excluded.updated_at`)
      .run(req.user.id, m.id, i, answer, correct == null ? null : correct ? 1 : 0, new Date().toISOString());
    res.json({ correct, solution: correct === false ? undefined : x.solution || '' });
  });
  app.post('/api/modules/:id/check', auth(['student']), gate, async (req, res) => {
    const m = await studentModule(req, req.params.id); if (!m) return res.status(403).json(NOT_AVAILABLE);
    const x = await db.prepare('SELECT answer,explanation FROM questions WHERE id=? AND module_id=?').get(Number(req.body?.question_id) || 0, m.id);
    if (!x) return res.status(404).json({ error: 'Question introuvable.' });
    res.json({ correct: Number(req.body?.choice) === x.answer, answer: x.answer, explanation: x.explanation });
  });
  app.post('/api/modules/:id/submit', auth(['student']), gate, async (req, res) => {
    const m = await studentModule(req, req.params.id); if (!m) return res.status(403).json(NOT_AVAILABLE);
    const qs = await db.prepare('SELECT id,answer,explanation FROM questions WHERE module_id=? ORDER BY id').all(m.id);
    const answers = req.body?.answers || {}; let score = 0;
    const results = qs.map(x => { const ok = Number(answers[x.id]) === x.answer; if (ok) score++; return { id: x.id, correct: ok, answer: x.answer, explanation: x.explanation }; });
    await db.prepare(`INSERT INTO progress (user_id,module_id,score,total) VALUES (?,?,?,?)
      ON CONFLICT(user_id,module_id) DO UPDATE SET score=excluded.score,total=excluded.total,updated_at=CURRENT_TIMESTAMP`).run(req.user.id, m.id, score, qs.length);
    await report.recordHistory(db, req.user.id);
    res.json({ score, total: qs.length, results });
  });

  // Documentation : fiches mémo construites à partir des cours (titres des pages et points « À retenir »).
  app.get('/api/docs', auth(), gate, async (req, res) => {
    const level = req.user.role === 'student' ? await levelOf(req.user.id) : req.school.type;
    if (!level) return res.json([]);
    const hidden = req.user.role === 'student' ? await report.hiddenFor(db, await classOf(req.user.id)) : new Set();
    res.json((await db.prepare(`SELECT m.id,m.title,m.category,m.summary,m.content FROM modules m WHERE m.level=? AND (m.school_id IS NULL OR (m.school_id=? AND m.published=1)) ORDER BY m.position`).all(level, req.user.school_id)).filter(m => !hidden.has(m.id)).map(m => {
      const steps = JSON.parse(m.content).filter(x => !x.kind);
      return { id: m.id, title: m.title, category: m.category, summary: m.summary, sections: steps.map(x => x.title), tips: steps.filter(x => x.tip).map(x => x.tip) };
    }));
  });

  // Résumé pour l'accueil étudiant : meilleur score au quiz final et points CTF.
  app.get('/api/summary', auth(['student']), gate, async (req, res) => {
    const level = await levelOf(req.user.id);
    const exam = (await db.prepare('SELECT best,total,attempts FROM exams WHERE user_id=?').get(req.user.id)) || null;
    const list = await ctfListOf(req.user.id);
    const solved = await db.prepare('SELECT COUNT(*) n, COALESCE(SUM(points),0) p FROM ctf_state WHERE user_id=? AND solved_at IS NOT NULL').get(req.user.id);
    const labList = labs.LABS.filter(l => l.level === level);
    const labDone = await db.prepare('SELECT COUNT(*) n FROM lab_state WHERE user_id=? AND lab_id IN (' + labList.map(() => '?').join(',') + ')').get(req.user.id, ...labList.map(l => l.id));
    res.json({ exam, ctf: { points: solved.p, solved: solved.n, count: list.length, max: list.reduce((a, c) => a + c.points, 0), goal: ctf.goal(list) }, labs: { done: labDone.n, count: labList.length } });
  });

  /* ───── Quiz final du niveau (questions tirées au hasard, jeton signé pour empêcher la triche) ───── */
  const EXAM_SIZE = 10;
  app.get('/api/exam', auth(['student']), gate, async (req, res) => {
    const level = await levelOf(req.user.id); if (!level) return res.status(400).json({ error: 'Ton compte n\'est rattaché à aucune classe.' });
    const hidden = await report.hiddenFor(db, await classOf(req.user.id));
    const programme = await programmeOf(req.user.id), specialite = await specialiteOf(req.user.id);
    const all = (await db.prepare(`SELECT q.id,q.text,q.options,q.module_id,m.programmes,m.category FROM questions q JOIN modules m ON m.id=q.module_id WHERE m.level=? AND (m.school_id IS NULL OR (m.school_id=? AND m.published=1))`).all(level, req.user.school_id)).filter(q => !hidden.has(q.module_id) && !(level === 'superieur' && !DOMAINS[specialite]) && inProg(q.programmes, programme) && inDomain(level, q.category, specialite));
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const pick = all.slice(0, EXAM_SIZE);
    const token = jwt.sign({ uid: req.user.id, ids: pick.map(q => q.id) }, secret, { expiresIn: '2h' });
    const best = (await db.prepare('SELECT best,total,last,attempts FROM exams WHERE user_id=?').get(req.user.id)) || null;
    res.json({ level, token, best, questions: pick.map(q => ({ id: q.id, text: q.text, options: JSON.parse(q.options) })) });
  });
  app.post('/api/exam', auth(['student']), gate, async (req, res) => {
    let t; try { t = jwt.verify(String(req.body?.token || ''), secret); } catch { return res.status(400).json({ error: 'Quiz expiré : recommence.' }); }
    if (t.uid !== req.user.id || !Array.isArray(t.ids)) return res.status(400).json({ error: 'Quiz invalide.' });
    const answers = req.body?.answers || {}, get = db.prepare('SELECT id,answer,explanation FROM questions WHERE id=?');
    let score = 0;
    const results = (await seq(t.ids, async id => await get.get(id))).filter(Boolean).map(x => { const ok = Number(answers[x.id]) === x.answer; if (ok) score++; return { id: x.id, correct: ok, answer: x.answer, explanation: x.explanation }; });
    const total = results.length;
    await db.prepare(`INSERT INTO exams (user_id,best,total,last) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET
      best=MAX(exams.best,excluded.best), total=excluded.total, last=excluded.last, attempts=exams.attempts+1, updated_at=CURRENT_TIMESTAMP`).run(req.user.id, score, total, score);
    await report.recordHistory(db, req.user.id);
    res.json({ score, total, results, best: await db.prepare('SELECT best,total,attempts FROM exams WHERE user_id=?').get(req.user.id) });
  });

  /* ───── Défis CTF ───── */
  const ctfRows = async uid => new Map((await db.prepare('SELECT challenge_id,hints,points,solved_at FROM ctf_state WHERE user_id=?').all(uid)).map(r => [r.challenge_id, r]));
  app.get('/api/ctf', auth(), gate, async (req, res) => {
    const student = req.user.role === 'student';
    const level = student ? await levelOf(req.user.id) : req.school.type;
    if (!level) return res.json({ level: null, challenges: [], points: 0, max: 0 });
    const st = await ctfRows(req.user.id);
    // Enseignant / direction : tout le catalogue, ou les défis d'une de leurs classes (?class_id=).
    const sc = !student && req.query.class_id ? await staffClass(req, req.query.class_id) : null;
    const source = student ? await ctfListOf(req.user.id) : sc ? ctf.forTrack(sc.level, sc.specialite) : ctf.CHALLENGES.filter(c => c.level === level);
    const list = source.map(c => {
      const r = st.get(c.id), h = r ? r.hints : 0;
      return { ...ctf.publicView(c), hints: c.hints.slice(0, h), hints_used: h, worth: ctf.worth(c, h), solved: !!(r && r.solved_at), earned: r && r.solved_at ? r.points : 0,
        lesson: r && r.solved_at ? c.lesson : null };
    });
    const points = list.reduce((a, c) => a + c.earned, 0), max = list.reduce((a, c) => a + c.points, 0), goal = ctf.goal(source);
    let rank = null, size = null;
    if (student) {   // rang dans la classe, sans afficher le nom des autres étudiants
      const cls = (await db.prepare('SELECT class_id FROM users WHERE id=?').get(req.user.id)).class_id;
      const pts = await db.prepare(`SELECT u.id, COALESCE((SELECT SUM(points) FROM ctf_state WHERE user_id=u.id AND solved_at IS NOT NULL),0) p FROM users u WHERE u.class_id=? AND u.role='student'`).all(cls);
      size = pts.length; rank = 1 + pts.filter(x => x.p > points).length;
    }
    res.json({ level, challenges: list, points, max, goal, rank, size, tracks: ctf.TRACKS });
  });
  const ownChallenge = async (req, res) => {
    const c = ctf.byId.get(String(req.params.id));
    if (!c || !(await ctfListOf(req.user.id)).includes(c)) { res.status(404).json({ error: 'Défi introuvable.' }); return null; }
    return c;
  };
  app.post('/api/ctf/:id/hint', auth(['student']), gate, async (req, res) => {
    const c = await ownChallenge(req, res); if (!c) return;
    const r = (await ctfRows(req.user.id)).get(c.id);
    if (r && r.solved_at) return res.json({ hints: c.hints, hints_used: r.hints, worth: r.points });
    const n = Math.min(c.hints.length, (r ? r.hints : 0) + 1);
    await db.prepare(`INSERT INTO ctf_state (user_id,challenge_id,hints) VALUES (?,?,?) ON CONFLICT(user_id,challenge_id) DO UPDATE SET hints=excluded.hints`).run(req.user.id, c.id, n);
    res.json({ hints: c.hints.slice(0, n), hints_used: n, worth: ctf.worth(c, n) });
  });
  app.post('/api/ctf/:id/flag', auth(['student']), gate, async (req, res) => {
    const c = await ownChallenge(req, res); if (!c) return;
    if (rate('flag:' + req.user.id, 30, 60000)) return res.status(429).json({ error: 'Doucement ! Attends une minute avant de réessayer.' });
    const r = (await ctfRows(req.user.id)).get(c.id);
    if (r && r.solved_at) return res.json({ correct: true, already: true, points: r.points, lesson: c.lesson });
    const input = String(req.body?.flag ?? '').slice(0, 200);
    if (!c.check(input)) return res.json({ correct: false });
    const pts = ctf.worth(c, r ? r.hints : 0);
    await db.prepare(`INSERT INTO ctf_state (user_id,challenge_id,hints,points,solved_at) VALUES (?,?,0,?,?) ON CONFLICT(user_id,challenge_id) DO UPDATE SET points=excluded.points, solved_at=excluded.solved_at`)
      .run(req.user.id, c.id, pts, new Date().toISOString());
    await report.recordHistory(db, req.user.id);
    res.json({ correct: true, points: pts, lesson: c.lesson });
  });

  /* ───── Travaux pratiques (TP) sur de vrais outils ─────
     Étudiant : énoncé, données et questions SANS réponses ; il soumet et voit son score, jamais le corrigé.
     Enseignant / direction : énoncé complet, réponses attendues et corrigé ; copies des étudiants par classe. */
  const labState = async uid => new Map((await db.prepare('SELECT lab_id,answers,score,total,submitted_at FROM lab_state WHERE user_id=?').all(uid)).map(r => [r.lab_id, r]));
  app.get('/api/labs', auth(), gate, async (req, res) => {
    const student = req.user.role === 'student';
    const level = student ? await levelOf(req.user.id) : req.school.type;
    if (!level) return res.json({ level: null, labs: [] });
    const st = student ? await labState(req.user.id) : null;
    const reps = new Set(student ? (await db.prepare('SELECT lab_id FROM lab_reports WHERE user_id=?').all(req.user.id)).map(r => r.lab_id) : []);
    const cidS = student ? await classOf(req.user.id) : null;
    const dues = new Map(cidS ? (await db.prepare("SELECT ref, MAX(due_at) d FROM assignments WHERE class_id=? AND kind='lab' GROUP BY ref").all(cidS)).map(r => [r.ref, r.d]) : []);
    const list = labs.LABS.filter(l => l.level === level).map(l => {
      const v = labs.publicView(l, !student);
      if (student) { const r = st.get(l.id); v.done = !!r; v.score = r ? r.score : null; v.answered = r ? JSON.parse(r.answers) : null; v.has_report = reps.has(l.id); const due = dues.get(l.id) || null; v.due_at = due; v.closed = !!(due && Date.parse(due) < Date.now()); }
      return v;
    });
    res.json({ level, labs: list });
  });
  const ownLab = async (req, res) => {
    const l = labs.byId.get(String(req.params.id));
    const level = req.user.role === 'student' ? await levelOf(req.user.id) : req.school.type;
    if (!l || l.level !== level) { res.status(404).json({ error: 'TP introuvable.' }); return null; }
    return l;
  };
  // Date limite d'un TP donné en devoir à la classe de l'étudiant (null si le TP n'a pas été donné en devoir).
  const labDue = async (uid, labId) => { const cid = await classOf(uid); return (cid && (await db.prepare("SELECT MAX(due_at) d FROM assignments WHERE class_id=? AND kind='lab' AND ref=?").get(cid, labId))?.d) || null; };
  const labReport = async (uid, labId) => (await db.prepare('SELECT f.name,f.size,r.submitted_at FROM lab_reports r JOIN files f ON f.id=r.file_id WHERE r.user_id=? AND r.lab_id=?').get(uid, labId)) || null;
  app.get('/api/labs/:id', auth(), gate, async (req, res) => {
    const l = await ownLab(req, res); if (!l) return;
    const teacher = req.user.role !== 'student';
    const v = labs.publicView(l, teacher);
    if (!teacher) {
      const r = (await labState(req.user.id)).get(l.id); if (r) { v.done = true; v.score = r.score; v.answered = JSON.parse(r.answers); }
      const due = await labDue(req.user.id, l.id); v.due_at = due; v.closed = !!(due && Date.parse(due) < Date.now()); v.report = await labReport(req.user.id, l.id);
      if (v.report) { const cid = await classOf(req.user.id); v.report.grade = await labGrade(req.user.id, l.id, cid ? await labAssign(cid, l.id) : null); }
    }
    res.json(v);
  });
  // Compte rendu PDF du TP (avec les captures d'écran demandées). Une seule tentative ; bloqué après la date limite.
  app.post('/api/labs/:id/report', auth(['student']), gate, express.raw({ type: () => true, limit: UPLOAD_MAX }), async (req, res) => {
    const l = await ownLab(req, res); if (!l) return;
    if (await labReport(req.user.id, l.id)) return res.status(409).json({ error: 'Tu as déjà déposé ton compte rendu : une seule tentative est autorisée.' });
    const due = await labDue(req.user.id, l.id);
    if (due && Date.parse(due) < Date.now()) return res.status(403).json({ error: 'La date limite de ce TP est dépassée : tu ne peux plus déposer ton compte rendu.' });
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || !buf.length) return res.status(400).json({ error: 'Envoie ton compte rendu au format PDF.' });
    if (buf.subarray(0, 4).toString('latin1') !== '%PDF') return res.status(415).json({ error: 'Le compte rendu doit être un fichier PDF (avec tes captures d\'écran à l\'intérieur).' });
    { const bad = await activeContent(req, buf, 'pdf'); if (bad) return res.status(422).json({ error: bad }); }
    let name = 'compte-rendu.pdf'; try { name = decodeURIComponent(String(req.get('x-file-name') || name)); } catch {}
    name = name.replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ').trim().slice(0, 150) || 'compte-rendu.pdf';
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    const used = (await db.prepare('SELECT COALESCE(SUM(size),0) n FROM files WHERE school_id=?').get(req.user.school_id)).n;
    if (used + buf.length > (await quotaOf(req.user.school_id))) return res.status(413).json({ error: 'Espace de stockage de l\'établissement plein.' });
    const stored = 'rendus/' + crypto.randomBytes(16).toString('hex') + '.pdf';
    fs.mkdirSync(path.join(uploadDir, String(req.user.school_id), 'rendus'), { recursive: true });
    fs.writeFileSync(path.join(uploadDir, String(req.user.school_id), stored), vault.seal(buf), { mode: 0o600 });
    const now = new Date().toISOString();
    await db.transaction(async () => {
      const fid = Number((await db.prepare("INSERT INTO files (school_id,author_id,name,size,sha256,storage,kind,created_at) VALUES (?,?,?,?,?,?,'lab-report',?)")
        .run(req.user.school_id, req.user.id, name, buf.length, crypto.createHash('sha256').update(buf).digest('hex'), `${req.user.school_id}/${stored}`, now)).lastInsertRowid);
      await db.prepare('INSERT INTO lab_reports (user_id,lab_id,file_id,submitted_at) VALUES (?,?,?,?)').run(req.user.id, l.id, fid, now);
    })();
    res.json({ name, size: buf.length, submitted_at: now });
  });
  // Téléchargement d'un compte rendu : l'étudiant (le sien) ou un enseignant de sa classe / la direction.
  app.get('/api/labs/:id/report/:studentId', auth(), gate, async (req, res) => {
    const l = await ownLab(req, res); if (!l) return;
    const sid = Number(req.params.studentId);
    if (req.user.role === 'student') { if (sid !== req.user.id) return res.status(403).json({ error: 'Accès refusé.' }); }
    else {
      const st = await db.prepare("SELECT u.class_id FROM users u WHERE u.id=? AND u.role='student' AND u.school_id=?").get(sid, req.user.school_id);
      if (!st) return res.status(404).json({ error: 'Étudiant introuvable.' });
      if (req.user.role === 'teacher' && !(st.class_id && (await db.prepare('SELECT 1 FROM class_teachers WHERE class_id=? AND user_id=?').get(st.class_id, req.user.id)))) return res.status(403).json({ error: 'Cet étudiant n\'est pas dans une de vos classes.' });
    }
    const row = await db.prepare('SELECT f.* FROM lab_reports r JOIN files f ON f.id=r.file_id WHERE r.user_id=? AND r.lab_id=?').get(sid, l.id);
    if (!row) return res.status(404).json({ error: 'Aucun compte rendu déposé.' });
    const abs = path.resolve(uploadDir, row.storage);
    if (!abs.startsWith(path.resolve(uploadDir) + path.sep) || !fs.existsSync(abs)) return res.status(404).json({ error: 'Fichier introuvable.' });
    res.set({ 'Content-Disposition': `attachment; filename="${row.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(row.name)}`, 'Content-Type': 'application/pdf', 'Cache-Control': 'private, max-age=60' });
    res.end(vault.open(fs.readFileSync(abs)));   // déchiffré à la volée (AES-256-GCM)
  });
  app.post('/api/labs/:id/submit', auth(['student']), gate, async (req, res) => {
    const l = await ownLab(req, res); if (!l) return;
    // Tentative unique : une fois les réponses envoyées, on ne peut plus les modifier.
    if (await db.prepare('SELECT 1 FROM lab_state WHERE user_id=? AND lab_id=?').get(req.user.id, l.id)) return res.status(409).json({ error: 'Tu as déjà rendu ce TP : une seule tentative est autorisée.' });
    // Si le TP a été donné en devoir avec une date limite dépassée, on bloque.
    const cid = await classOf(req.user.id);
    const due = cid && (await db.prepare("SELECT MAX(due_at) d FROM assignments WHERE class_id=? AND kind='lab' AND ref=?").get(cid, l.id))?.d;
    if (due && Date.parse(due) < Date.now()) return res.status(403).json({ error: 'La date limite de ce TP est dépassée : tu ne peux plus l\'envoyer.' });
    const answers = req.body?.answers; if (answers == null || typeof answers !== 'object') return res.status(400).json({ error: 'Réponses manquantes.' });
    const g = labs.grade(l, answers);
    await db.prepare('INSERT INTO lab_state (user_id,lab_id,answers,score,total,submitted_at) VALUES (?,?,?,?,?,?)')
      .run(req.user.id, l.id, JSON.stringify(answers), g.score, g.total, new Date().toISOString());
    await report.recordHistory(db, req.user.id);
    res.json({ score: g.score, total: g.total, results: g.results });   // results = juste/faux par question, jamais la bonne réponse
  });
  // Enseignant / direction : copies d'une classe pour un TP (score, date, réponses de chaque étudiant).
  app.get('/api/labs/:id/submissions', auth(['admin', 'teacher']), gate, async (req, res) => {
    const l = await ownLab(req, res); if (!l) return;
    const cid = Number(req.query.class_id) || null;
    const cls = (await db.prepare(`SELECT id FROM classes c WHERE c.school_id=? AND c.level=? AND (?='admin' OR ${TEACHES('c')})${cid ? ' AND c.id=?' : ''}`)
      .all(...[req.user.school_id, l.level, req.user.role, req.user.id, ...(cid ? [cid] : [])])).map(c => c.id);
    if (!cls.length) return res.json({ lab_id: l.id, submissions: [] });
    const ph = cls.map(() => '?').join(',');
    const rows = await db.prepare(`SELECT u.id,u.name,u.class_id,s.answers,s.score,s.total,s.submitted_at,f.name report_name,f.size report_size,r.submitted_at report_at
      FROM users u LEFT JOIN lab_state s ON s.user_id=u.id AND s.lab_id=?
      LEFT JOIN lab_reports r ON r.user_id=u.id AND r.lab_id=? LEFT JOIN files f ON f.id=r.file_id
      WHERE u.role='student' AND u.class_id IN (${ph}) ORDER BY u.name`).all(l.id, l.id, ...cls);
    res.json({ lab_id: l.id, submissions: rows.map(r => ({ id: r.id, name: r.name, class_id: r.class_id, done: !!r.submitted_at, score: r.score, total: r.total, submitted_at: r.submitted_at, answers: r.answers ? JSON.parse(r.answers) : null,
      report: r.report_at ? { name: r.report_name, size: r.report_size, submitted_at: r.report_at } : null })) });
  });

  /* ───── Établissement : coordonnées, direction et signature (relevés de notes) ───── */
  app.get('/api/school', auth(['admin']), async (req, res) => {
    const s = await db.prepare('SELECT name,city,director_name,director_title,school_year,signature,type,period_scheme FROM schools WHERE id=?').get(req.user.school_id);
    res.json({ ...s, school_year: s.school_year || report.schoolYear(), period_scheme: s.period_scheme || (s.type === 'superieur' ? 'semestres' : 'trimestres'), periods: report.periodsFor(s) });
  });
  app.put('/api/school', auth(['admin']), async (req, res) => {
    const b = req.body || {};
    const name = text(b.name, 150); if (!name) return res.status(400).json({ error: 'Le nom de l\'établissement est requis.' });
    let sig = b.signature;
    if (sig !== undefined && sig !== null) {
      sig = String(sig);
      if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(sig)) return res.status(400).json({ error: 'Signature : image PNG ou JPEG attendue.' });
      if (sig.length > 600000) return res.status(400).json({ error: 'Image de signature trop lourde (400 Ko maximum).' });
    }
    if (b.period_scheme !== undefined) {
      if (b.period_scheme !== null && !['trimestres', 'semestres'].includes(b.period_scheme)) return res.status(400).json({ error: 'Découpage : trimestres ou semestres.' });
      await db.prepare('UPDATE schools SET period_scheme=? WHERE id=?').run(b.period_scheme, req.user.school_id);
    }
    await db.prepare(`UPDATE schools SET name=?, city=?, director_name=?, director_title=?, school_year=?${sig !== undefined ? ', signature=?' : ''} WHERE id=?`)
      .run(...[name, text(b.city, 80), text(b.director_name, 100), text(b.director_title, 80), text(b.school_year, 20)], ...(sig !== undefined ? [sig] : []), req.user.school_id);
    res.json({ ok: true });
  });

  /* ───── Accès d'un membre du personnel à une classe / un étudiant ───── */
  const staffClass = async (req, id) => await db.prepare(`SELECT * FROM classes c WHERE c.id=? AND c.school_id=? AND (?='admin' OR ${TEACHES('c')})`).get(Number(id), req.user.school_id, req.user.role, req.user.id);
  const staffStudent = async (req, id) => {
    const u = await db.prepare("SELECT * FROM users WHERE id=? AND school_id=? AND role='student'").get(Number(id), req.user.school_id);
    if (!u) return null;
    if (req.user.role === 'admin') return u;
    return u.class_id && (await staffClass(req, u.class_id)) ? u : null;
  };

  /* ───── Notes et relevés ───── */
  app.get('/api/grades', auth(['student']), gate, async (req, res) => res.json(await report.grades(db, req.user.id)));
  app.get('/api/grades/:id', auth(['admin', 'teacher']), gate, async (req, res) => {
    const u = await staffStudent(req, req.params.id); if (!u) return res.status(404).json({ error: 'Étudiant introuvable.' });
    res.json(await report.grades(db, u.id));
  });
  app.put('/api/appreciations/:id', auth(['admin', 'teacher']), gate, async (req, res) => {
    const u = await staffStudent(req, req.params.id); if (!u) return res.status(404).json({ error: 'Étudiant introuvable.' });
    // Ancienne route conservée : écrit l'appréciation de la période demandée (« Année » par défaut).
    const period = req.body?.period && (await schoolPeriods(req)).includes(req.body.period) ? req.body.period : 'Année';
    const t = text(req.body?.text, 1500);
    if (!t) await db.prepare('DELETE FROM report_comments WHERE user_id=? AND period=?').run(u.id, period);
    else await db.prepare(`INSERT INTO report_comments (user_id,period,text,author_id,updated_at) VALUES (?,?,?,?,?)
      ON CONFLICT(user_id,period) DO UPDATE SET text=excluded.text, author_id=excluded.author_id, updated_at=excluded.updated_at`).run(u.id, period, t, req.user.id, new Date().toISOString());
    res.json({ ok: true });
  });
  app.get('/api/report/me.pdf', auth(['student']), gate, async (req, res) => {
    const g = report.withPeriod(await report.grades(db, req.user.id), req.query.period);
    report.sendPdf(res, [g], `releve-${report.fileSlug(g.student.name)}.pdf`);
  });
  app.get('/api/report/student/:id.pdf', auth(['admin', 'teacher']), gate, async (req, res) => {
    const u = await staffStudent(req, req.params.id); if (!u) return res.status(404).json({ error: 'Étudiant introuvable.' });
    const g = report.withPeriod(await report.grades(db, u.id), req.query.period);
    report.sendPdf(res, [g], `releve-${report.fileSlug(g.student.name)}.pdf`);
  });
  app.get('/api/report/class/:id.pdf', auth(['admin', 'teacher']), gate, async (req, res) => {
    const c = await staffClass(req, req.params.id); if (!c) return res.status(404).json({ error: 'Classe introuvable.' });
    const ids = await db.prepare("SELECT id FROM users WHERE class_id=? AND role='student' ORDER BY name").all(c.id);
    report.sendPdf(res, await seq(
      ids,
      async r => report.withPeriod(await report.grades(db, r.id), req.query.period)
    ), `releves-${report.fileSlug(c.name)}.pdf`);
  });

  /* ───── Devoirs ───── */
  const KINDS = ['module', 'exam', 'ctf', 'lab', 'text', 'file'];
  const assignmentOut = async a => ({
    id: a.id,
    class_id: a.class_id,
    class_name: a.class_name,
    title: a.title,
    instructions: a.instructions || '',
    kind: a.kind,
    ref: a.ref,
    due_at: a.due_at,
    created_at: a.created_at,
    max_score: a.max_score || 20,
    subject: await subjectOf(a),
    ref_title: a.kind === 'module' ? ((await db.prepare('SELECT title FROM modules WHERE id=?').get(Number(a.ref)))?.title || '') : a.kind === 'ctf' ? (ctf.byId.get(a.ref)?.title || '') : a.kind === 'lab' ? (labs.byId.get(a.ref)?.title || '') : ''
  });
  // Sujet PDF joint par l'enseignant (énoncé, document à analyser…).
  const subjectOf = async a => { if (!a.file_id) return null; const f = await db.prepare('SELECT name,size FROM files WHERE id=?').get(a.file_id); return f ? { name: f.name, size: f.size } : null; };
  const answerOf = async (a, uid) => ['text', 'file'].includes(a.kind) ? ((await db.prepare('SELECT text FROM submissions WHERE assignment_id=? AND user_id=?').get(a.id, uid))?.text || '') : undefined;
  const renduFile = async (a, uid) => a.kind === 'lab' ? ((await db.prepare('SELECT f.name,f.size FROM lab_reports r JOIN files f ON f.id=r.file_id WHERE r.user_id=? AND r.lab_id=?').get(uid, a.ref)) || null)
    : ((await db.prepare('SELECT f.name,f.size FROM submissions s JOIN files f ON f.id=s.file_id WHERE s.assignment_id=? AND s.user_id=?').get(a.id, uid)) || null);
  const studentView = async (a, uid) => { const file = await renduFile(a, uid); return { ...(await assignmentOut(a)), ...(await report.assignmentStatus(db, a, uid)), answer: await answerOf(a, uid), file, submitted: !!(await hasRendu(a.id, uid)), closed: Date.parse(a.due_at) < Date.now(), grade: await report.assignmentGrade(db, a, uid) }; };
  const myAssignment = async (req, id) => await db.prepare('SELECT a.*, c.name class_name FROM assignments a JOIN classes c ON c.id=a.class_id WHERE a.id=? AND a.class_id=?').get(Number(id), (await classOf(req.user.id)) || -1);
  app.get('/api/assignments', auth(), gate, async (req, res) => {
    if (req.user.role === 'student') {
      const cid = await classOf(req.user.id); if (!cid) return res.json([]);
      const list = await db.prepare('SELECT a.*, c.name class_name FROM assignments a JOIN classes c ON c.id=a.class_id WHERE a.class_id=? ORDER BY a.due_at').all(cid);
      return res.json(await seq(list, async a => await studentView(a, req.user.id)));
    }
    const list = await db.prepare(`SELECT a.*, c.name class_name FROM assignments a JOIN classes c ON c.id=a.class_id
      WHERE a.school_id=? AND (?='admin' OR ${TEACHES('c')}) ORDER BY a.due_at DESC`).all(req.user.school_id, req.user.role, req.user.id);
    res.json(await seq(list, async a => {
      const st = await seq(
        (await db.prepare("SELECT id FROM users WHERE class_id=? AND role='student'").all(a.class_id)),
        async u => await report.assignmentStatus(db, a, u.id)
      );
      const graded = (await db.prepare('SELECT COUNT(*) n FROM assignment_grades WHERE assignment_id=?').get(a.id)).n;
      return { ...(await assignmentOut(a)), students: st.length, done: st.filter(x => x.done).length, late: st.filter(x => x.status === 'late').length, graded };
    }));
  });
  // Missions professionnelles adaptées à une classe (niveau, filière et spécialité), à donner en devoir « travail à rendre ».
  app.get('/api/missions', auth(['admin', 'teacher']), gate, async (req, res) => {
    const c = await staffClass(req, req.query.class_id);
    if (!c) return res.status(400).json({ error: 'Choisissez une de vos classes.' });
    res.json(require('./missions').forClass(c));
  });
  // Projets de soutenance : un projet d'équipe par formation, lancé pour une classe en un clic (un devoir par jalon + la soutenance).
  const PJ = require('./projects');
  const runOf = async (cid, pid) => await db.prepare('SELECT * FROM project_runs WHERE class_id=? AND project_id=?').get(cid, pid);
  app.get('/api/projects', auth(['admin', 'teacher']), gate, async (req, res) => {
    const c = await staffClass(req, req.query.class_id);
    if (!c) return res.status(400).json({ error: 'Choisissez une de vos classes.' });
    res.json(await seq(
      PJ.forClass(c),
      async p => { const r = await runOf(c.id, p.id); return { ...p, run: r ? { start_at: r.start_at, created_at: r.created_at } : null }; }
    ));
  });
  app.post('/api/projects/launch', auth(['admin', 'teacher']), gate, async (req, res) => {
    const b = req.body || {}, c = await staffClass(req, b.class_id), p = PJ.byId.get(String(b.project_id || ''));
    if (!c) return res.status(400).json({ error: 'Choisissez une de vos classes.' });
    if (!p || !PJ.forClass(c).some(x => x.id === p.id)) return res.status(400).json({ error: 'Ce projet ne correspond pas à la formation de cette classe.' });
    if (await runOf(c.id, p.id)) return res.status(409).json({ error: 'Ce projet est déjà lancé pour cette classe.' });
    const start = Date.parse(b.start_at || '') || Date.now();
    const at = w => { const d = new Date(start + w * 7 * 864e5); d.setHours(18, 0, 0, 0); return d.toISOString(); };
    const ins = db.prepare('INSERT INTO assignments (school_id,class_id,author_id,title,instructions,kind,ref,due_at,max_score) VALUES (?,?,?,?,?,?,?,?,?)');
    const ids = await db.transaction(async () => {
      const out = await seq(
        p.milestones,
        async (m, i) => Number((await ins.run(req.user.school_id, c.id, req.user.id, `Projet · Jalon ${i + 1}/${p.milestones.length} · ${m.title}`.slice(0, 120), PJ.jalonInstructions(p, m, i), 'file', null, at(m.week), m.points)).lastInsertRowid)
      );
      out.push(Number((await ins.run(req.user.school_id, c.id, req.user.id, `Projet · Soutenance · ${p.title}`.slice(0, 120), PJ.defenseInstructions(p), 'file', null, at(p.duration + 1), 4)).lastInsertRowid));
      await db.prepare('INSERT INTO project_runs (school_id,class_id,project_id,author_id,start_at,assignment_ids,created_at) VALUES (?,?,?,?,?,?,?)')
        .run(req.user.school_id, c.id, p.id, req.user.id, new Date(start).toISOString(), JSON.stringify(out), new Date().toISOString());
      return out;
    })();
    res.json({ ok: true, assignments: ids.length });
  });
  // Étudiant : les projets lancés pour sa classe, avec le cahier des charges.
  app.get('/api/projects/mine', auth(['student']), gate, async (req, res) => {
    const u = await db.prepare('SELECT class_id FROM users WHERE id=?').get(req.user.id);
    const runs = u?.class_id ? await db.prepare('SELECT * FROM project_runs WHERE class_id=? ORDER BY id DESC').all(u.class_id) : [];
    res.json(runs.filter(r => PJ.byId.has(r.project_id)).map(r => ({ ...PJ.pub(PJ.byId.get(r.project_id)), start_at: r.start_at })));
  });
  app.post('/api/assignments', auth(['admin', 'teacher']), gate, async (req, res) => {
    const b = req.body || {}, c = await staffClass(req, b.class_id);
    if (!c) return res.status(400).json({ error: 'Choisissez une de vos classes.' });
    const title = text(b.title, 120), kind = b.kind, due = Date.parse(b.due_at);
    if (!title || !KINDS.includes(kind) || !due) return res.status(400).json({ error: 'Titre, type et date limite requis.' });
    const max = b.max_score == null || b.max_score === '' ? 20 : Number(b.max_score);
    if (!(max >= 1 && max <= 100)) return res.status(400).json({ error: 'Barème : de 1 à 100 points.' });
    let ref = null;
    if (kind === 'module') {
      const m = await db.prepare(`SELECT id,category,programmes,school_id FROM modules m WHERE id=? AND level=? AND ${VISIBLE_SQL}`).get(Number(b.ref), c.level, req.user.school_id);
      // Le cours doit appartenir à la formation de la classe (filière × spécialité), sinon les étudiants ne le verraient pas.
      if (!m || (!m.school_id && (!inProg(m.programmes, c.programme) || !inDomain(c.level, m.category, c.specialite)))) return res.status(400).json({ error: 'Ce cours ne fait pas partie de la formation de cette classe.' });
      if ((await report.hiddenFor(db, c.id)).has(m.id)) return res.status(400).json({ error: 'Ce cours est masqué pour cette classe : affichez-le d\'abord.' });
      ref = String(m.id);
    }
    if (kind === 'ctf') { const x = ctf.byId.get(String(b.ref)); if (!x || !ctf.forTrack(c.level, c.specialite).includes(x)) return res.status(400).json({ error: 'Ce défi ne fait pas partie de la formation de cette classe.' }); ref = x.id; }
    if (kind === 'lab') { const x = labs.byId.get(String(b.ref)); if (!x || x.level !== c.level) return res.status(400).json({ error: 'TP inconnu pour le niveau de cette classe.' }); ref = x.id; }
    const id = Number((await db.prepare('INSERT INTO assignments (school_id,class_id,author_id,title,instructions,kind,ref,due_at,max_score) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(req.user.school_id, c.id, req.user.id, title, text(b.instructions, 4000), kind, ref, new Date(due).toISOString(), max)).lastInsertRowid);
    res.json({ id });
  });
  const staffAssignment = async (req, id) => {
    const a = await db.prepare('SELECT a.*, c.name class_name FROM assignments a JOIN classes c ON c.id=a.class_id WHERE a.id=? AND a.school_id=?').get(Number(id), req.user.school_id);
    return a && (await staffClass(req, a.class_id)) ? a : null;
  };
  // Modifier un devoir : date limite (jour et heure), titre, consignes. Repousser la date rouvre le rendu.
  app.patch('/api/assignments/:id', auth(['admin', 'teacher']), gate, async (req, res) => {
    const a = await staffAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    const b = req.body || {}, up = {};
    if (b.due_at !== undefined) { const t = Date.parse(b.due_at); if (!t) return res.status(400).json({ error: 'Date limite invalide.' }); up.due_at = new Date(t).toISOString(); }
    if (b.title !== undefined) { const t = text(b.title, 120); if (!t) return res.status(400).json({ error: 'Titre requis.' }); up.title = t; }
    if (b.instructions !== undefined) up.instructions = text(b.instructions, 4000) || null;
    if (!Object.keys(up).length) return res.status(400).json({ error: 'Rien à modifier.' });
    await db.prepare(`UPDATE assignments SET ${Object.keys(up).map(k => k + '=?').join(',')} WHERE id=?`).run(...Object.values(up), a.id);
    res.json({ ok: true, ...up });
  });
  app.get('/api/assignments/:id', auth(), gate, async (req, res) => {
    if (req.user.role === 'student') {
      const a = await myAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
      return res.json(await studentView(a, req.user.id));
    }
    const a = await staffAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    const students = await seq(
      (await db.prepare("SELECT id,name FROM users WHERE class_id=? AND role='student' ORDER BY name").all(a.class_id)),
      async u => ({
        id: u.id,
        name: u.name,
        ...(await report.assignmentStatus(db, a, u.id)),
        answer: ['text', 'file'].includes(a.kind) ? ((await answerOf(a, u.id)) || null) : undefined,
        file: await renduFile(a, u.id),
        grade: await report.assignmentGrade(db, a, u.id)
      })
    );
    res.json({ ...(await assignmentOut(a)), closed: Date.parse(a.due_at) < Date.now(), students });
  });
  app.delete('/api/assignments/:id', auth(['admin', 'teacher']), gate, async (req, res) => {
    const a = await staffAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    const affected = (await db.prepare('SELECT user_id FROM assignment_grades WHERE assignment_id=?').all(a.id)).map(r => r.user_id);
    await db.transaction(async () => {
      await dropSubject(a);
      await rmRenduFiles('assignment_id=?', a.id);
      await db.prepare('DELETE FROM submissions WHERE assignment_id=?').run(a.id);
      await db.prepare('DELETE FROM assignment_grades WHERE assignment_id=?').run(a.id);
      await db.prepare('DELETE FROM assignments WHERE id=?').run(a.id);
    })();
    await seq(affected, async uid => await report.recordHistory(db, uid));
    res.json({ ok: true });
  });
  // Sujet du devoir : un PDF préparé par l'enseignant (10 Mo max par défaut), chiffré sur le disque, lisible par la classe.
  const dropSubject = async a => {
    if (!a.file_id) return;
    const f = await db.prepare('SELECT storage FROM files WHERE id=?').get(a.file_id);
    await db.prepare('UPDATE assignments SET file_id=NULL WHERE id=?').run(a.id);
    if (f) { try { fs.unlinkSync(path.join(uploadDir, f.storage)); } catch {} await db.prepare('DELETE FROM files WHERE id=?').run(a.file_id); }
  };
  app.post('/api/assignments/:id/subject', auth(['admin', 'teacher']), gate, express.raw({ type: () => true, limit: UPLOAD_MAX }), async (req, res) => {
    const a = await staffAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || !buf.length) return res.status(400).json({ error: 'Choisissez un fichier PDF.' });
    if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') return res.status(415).json({ error: 'Le sujet doit être un fichier PDF.' });
    { const bad = await activeContent(req, buf, 'pdf'); if (bad) return res.status(422).json({ error: bad }); }
    let name = 'sujet.pdf'; try { name = decodeURIComponent(String(req.get('x-file-name') || name)); } catch {}
    name = name.replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ').trim().slice(0, 150) || 'sujet.pdf';
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    const used = (await db.prepare('SELECT COALESCE(SUM(size),0) n FROM files WHERE school_id=?').get(req.user.school_id)).n;
    if (used + buf.length > (await quotaOf(req.user.school_id))) return res.status(413).json({ error: 'Espace de stockage de l\'établissement plein.' });
    const stored = `${req.user.school_id}/sujets/${crypto.randomBytes(16).toString('hex')}.pdf`;
    fs.mkdirSync(path.join(uploadDir, String(req.user.school_id), 'sujets'), { recursive: true });
    fs.writeFileSync(path.join(uploadDir, stored), vault.seal(buf), { mode: 0o600 });
    await db.transaction(async () => {
      await dropSubject(a);
      const fid = Number((await db.prepare("INSERT INTO files (school_id,author_id,name,size,sha256,storage,kind,created_at) VALUES (?,?,?,?,?,?,'subject',?)")
        .run(req.user.school_id, req.user.id, name, buf.length, crypto.createHash('sha256').update(buf).digest('hex'), stored, new Date().toISOString())).lastInsertRowid);
      await db.prepare('UPDATE assignments SET file_id=? WHERE id=?').run(fid, a.id);
    })();
    res.json({ ok: true, subject: { name, size: buf.length } });
  });
  app.delete('/api/assignments/:id/subject', auth(['admin', 'teacher']), gate, async (req, res) => {
    const a = await staffAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    await dropSubject(a); res.json({ ok: true });
  });
  // Lecture du sujet : étudiants de la classe, enseignants de la classe, direction. ?inline=1 pour l'aperçu intégré.
  app.get('/api/assignments/:id/subject', auth(), gate, async (req, res) => {
    const a = req.user.role === 'student' ? await myAssignment(req, req.params.id) : await staffAssignment(req, req.params.id);
    if (!a || !a.file_id) return res.status(404).json({ error: 'Aucun sujet joint.' });
    const f = await db.prepare('SELECT * FROM files WHERE id=? AND school_id=?').get(a.file_id, req.user.school_id);
    const abs = f && path.join(uploadDir, f.storage);
    if (!f || !abs.startsWith(path.resolve(uploadDir) + path.sep) || !fs.existsSync(abs)) return res.status(404).json({ error: 'Fichier introuvable.' });
    const inline = req.query.inline === '1';
    res.set({ 'Content-Type': 'application/pdf', 'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${f.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      ...(inline ? { 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "frame-ancestors 'self'" } : {}) });
    res.end(vault.open(fs.readFileSync(abs)));
  });
  // Date limite dépassée : plus aucun rendu possible. Tentative unique : une fois rendu, c'est verrouillé.
  const pastDue = a => Date.parse(a.due_at) < Date.now();
  const hasRendu = async (aid, uid) => await db.prepare('SELECT 1 FROM submissions WHERE assignment_id=? AND user_id=?').get(aid, uid);
  // Dépôt d'un fichier pour un devoir (PDF, archive, image…). Ne finalise pas le rendu : l'étudiant valide ensuite.
  app.post('/api/assignments/:id/upload', auth(['student']), gate, express.raw({ type: () => true, limit: UPLOAD_MAX }), async (req, res) => {
    const a = await myAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    if (pastDue(a)) return res.status(403).json({ error: 'La date limite est dépassée : tu ne peux plus rendre ce devoir.' });
    if (await hasRendu(a.id, req.user.id)) return res.status(409).json({ error: 'Tu as déjà rendu ce devoir : une seule tentative est autorisée.' });
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || !buf.length) return res.status(400).json({ error: 'Envoie un fichier.' });
    let name = 'rendu'; try { name = decodeURIComponent(String(req.get('x-file-name') || name)); } catch {}
    name = name.replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ').trim().slice(0, 150) || 'rendu';
    const ext = (name.match(/\.([a-z0-9]{1,8})$/i)?.[1] || '').toLowerCase();
    const ALLOWED = { pdf: '%PDF', zip: 'PK', docx: 'PK', xlsx: 'PK', pptx: 'PK', odt: 'PK', rar: 'Rar!', '7z': '7z\xbc\xaf', png: '\x89PNG', jpg: '\xff\xd8\xff', jpeg: '\xff\xd8\xff', gif: 'GIF8', txt: null, csv: null, md: null, pcap: null, pcapng: null, log: null };
    if (!(ext in ALLOWED)) return res.status(415).json({ error: 'Format non accepté. Utilise PDF, ZIP, RAR, 7z, DOCX, image (PNG/JPG) ou texte.' });
    const magic = ALLOWED[ext];
    if (magic && buf.subarray(0, magic.length).toString('latin1') !== magic) return res.status(400).json({ error: `Ce fichier ne semble pas être un ${ext.toUpperCase()} valide.` });
    { const bad = await activeContent(req, buf, ext); if (bad) return res.status(422).json({ error: bad }); }
    const used = (await db.prepare("SELECT COALESCE(SUM(size),0) n FROM files WHERE school_id=?").get(req.user.school_id)).n;
    if (used + buf.length > (await quotaOf(req.user.school_id))) return res.status(413).json({ error: `Espace de stockage de l'établissement plein.` });
    // Nettoie un éventuel fichier déposé mais non encore validé par cet étudiant pour ce devoir.
    for (const old of await db.prepare("SELECT id,storage FROM files WHERE author_id=? AND kind='submission' AND id NOT IN (SELECT file_id FROM submissions WHERE file_id IS NOT NULL)").all(req.user.id)) {
      try { fs.unlinkSync(path.join(uploadDir, old.storage)); } catch {}
      await db.prepare('DELETE FROM files WHERE id=?').run(old.id);
    }
    const dir = path.join(uploadDir, String(req.user.school_id), 'rendus'), stored = 'rendus/' + crypto.randomBytes(16).toString('hex') + (ext ? '.' + ext : '');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, String(req.user.school_id), stored), vault.seal(buf), { mode: 0o600 });
    const id = Number((await db.prepare("INSERT INTO files (school_id,author_id,name,size,sha256,storage,kind,created_at) VALUES (?,?,?,?,?,?,'submission',?)")
      .run(req.user.school_id, req.user.id, name, buf.length, crypto.createHash('sha256').update(buf).digest('hex'), `${req.user.school_id}/${stored}`, new Date().toISOString())).lastInsertRowid);
    res.json({ file_id: id, name, size: buf.length });
  });
  app.post('/api/assignments/:id/submit', auth(['student']), gate, async (req, res) => {
    const a = await myAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    if (pastDue(a)) return res.status(403).json({ error: 'La date limite est dépassée : tu ne peux plus rendre ce devoir.' });
    if (await hasRendu(a.id, req.user.id)) return res.status(409).json({ error: 'Tu as déjà rendu ce devoir : une seule tentative est autorisée.' });
    const t = text(req.body?.text ?? req.body?.content, 8000);
    let fileId = null;
    if (req.body?.file_id != null && req.body.file_id !== '') {
      const f = await db.prepare("SELECT id FROM files WHERE id=? AND author_id=? AND kind='submission' AND id NOT IN (SELECT file_id FROM submissions WHERE file_id IS NOT NULL)").get(Number(req.body.file_id), req.user.id);
      if (!f) return res.status(400).json({ error: 'Fichier introuvable : dépose-le à nouveau.' });
      fileId = f.id;
    }
    if (a.kind === 'text') { if (!t && !fileId) return res.status(400).json({ error: 'Ta réponse est vide.' }); }
    else if (!fileId) return res.status(400).json({ error: 'Ce devoir demande de déposer un fichier (ton travail, tes captures…).' });
    await db.prepare('INSERT INTO submissions (assignment_id,user_id,text,file_id,submitted_at) VALUES (?,?,?,?,?)').run(a.id, req.user.id, t, fileId, new Date().toISOString());
    res.json({ ok: true, ...(await report.assignmentStatus(db, a, req.user.id)) });
  });
  // Téléchargement du fichier rendu : par l'étudiant auteur, ou par un enseignant de la classe.
  app.get('/api/assignments/:id/file/:studentId', auth(), gate, async (req, res) => {
    const a = req.user.role === 'student' ? await myAssignment(req, req.params.id) : await staffAssignment(req, req.params.id);
    if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    const sid = Number(req.params.studentId);
    if (req.user.role === 'student' && sid !== req.user.id) return res.status(403).json({ error: 'Accès refusé.' });
    const row = a.kind === 'lab' ? await db.prepare('SELECT f.* FROM lab_reports r JOIN files f ON f.id=r.file_id WHERE r.user_id=? AND r.lab_id=?').get(sid, a.ref)
      : await db.prepare('SELECT f.* FROM submissions s JOIN files f ON f.id=s.file_id WHERE s.assignment_id=? AND s.user_id=?').get(a.id, sid);
    if (!row) return res.status(404).json({ error: 'Aucun fichier rendu.' });
    const abs = path.join(uploadDir, row.storage);
    if (!abs.startsWith(path.resolve(uploadDir) + path.sep) || !fs.existsSync(abs)) return res.status(404).json({ error: 'Fichier introuvable.' });
    res.set({ 'Content-Disposition': `attachment; filename="${row.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(row.name)}`, 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=60' });
    res.end(vault.open(fs.readFileSync(abs)));   // déchiffré à la volée (AES-256-GCM)
  });
  // Notation par l'enseignant : note (sur le barème du devoir) et commentaire. Une fois noté, la réponse est verrouillée.
  app.post('/api/assignments/:id/grade', auth(['admin', 'teacher']), gate, async (req, res) => {
    const a = await staffAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    const u = await db.prepare("SELECT id FROM users WHERE id=? AND class_id=? AND role='student'").get(Number(req.body?.student_id), a.class_id);
    if (!u) return res.status(404).json({ error: 'Étudiant introuvable dans cette classe.' });
    const max = a.max_score || 20, score = Number(String(req.body?.score ?? '').replace(',', '.'));
    if (req.body?.score === '' || req.body?.score == null || isNaN(score) || score < 0 || score > max) return res.status(400).json({ error: `Note entre 0 et ${max}.` });
    await db.prepare(`INSERT INTO assignment_grades (assignment_id,user_id,score,feedback,grader_id,graded_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT(assignment_id,user_id) DO UPDATE SET score=excluded.score, feedback=excluded.feedback, grader_id=excluded.grader_id, graded_at=excluded.graded_at`)
      .run(a.id, u.id, Math.round(score * 100) / 100, text(req.body?.feedback, 4000) || null, req.user.id, new Date().toISOString());
    await report.recordHistory(db, u.id);
    res.json({ ok: true, grade: await report.assignmentGrade(db, a, u.id) });
  });
  // Rouvrir : retire la note, l'étudiant peut de nouveau modifier sa réponse.
  app.delete('/api/assignments/:id/grade/:studentId', auth(['admin', 'teacher']), gate, async (req, res) => {
    const a = await staffAssignment(req, req.params.id); if (!a) return res.status(404).json({ error: 'Devoir introuvable.' });
    const r = await db.prepare('DELETE FROM assignment_grades WHERE assignment_id=? AND user_id=?').run(a.id, Number(req.params.studentId));
    if (!r.changes) return res.status(404).json({ error: 'Aucune note à retirer.' });
    await report.recordHistory(db, Number(req.params.studentId));
    res.json({ ok: true });
  });

  /* ───── Rendus à corriger ─────
     Une seule boîte de réception pour l'enseignant : comptes rendus PDF des TP et devoirs rendus (fichier ou texte)
     de ses classes, avec l'identité complète de l'étudiant, le jour et l'heure exacts du dépôt et l'écart à la date limite.
     Clé d'un rendu : « lab:<id du TP>:<id étudiant> » ou « hw:<id du devoir>:<id étudiant> ». */
  const staffClassIds = async req => (await db.prepare(`SELECT c.id FROM classes c WHERE c.school_id=? AND (?='admin' OR ${TEACHES('c')})`).all(req.user.school_id, req.user.role, req.user.id)).map(c => c.id);
  const words = s => classOrder.plain(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w.length >= 3);
  // Le nom du fichier désigne-t-il un autre étudiant de la classe ? (ex. « TP-nmap-Kone-Paul.pdf » déposé par Awa Traoré)
  function nameClash(fileName, own, mates) {
    const fw = new Set(words(String(fileName).replace(/\.[a-z0-9]+$/i, ''))); if (!fw.size) return null;
    const ownW = words(own); if (ownW.some(w => fw.has(w))) return null;
    const other = mates.find(m => { const mw = words(m.name); return mw.length && mw.filter(w => fw.has(w)).length >= Math.min(2, mw.length); });
    return other ? other.name : null;
  }
  const labAssign = async (cid, labId) => (await db.prepare("SELECT * FROM assignments WHERE class_id=? AND kind='lab' AND ref=? ORDER BY due_at DESC LIMIT 1").get(cid, labId)) || null;
  async function labGrade(uid, labId, a) {
    if (a) return await report.assignmentGrade(db, a, uid);
    const g = await db.prepare('SELECT score,max_score,feedback,graded_at FROM lab_report_grades WHERE user_id=? AND lab_id=?').get(uid, labId);
    return g ? { score: g.score, max_score: g.max_score, on20: Math.round(200 * g.score / g.max_score) / 10, feedback: g.feedback || '', graded_at: g.graded_at } : null;
  }
  async function renduItems(req, only) {
    const cls = await staffClassIds(req); if (!cls.length) return [];
    const ph = cls.map(() => '?').join(','), out = [];
    const mates = new Map(); const matesOf = async cid => { if (!mates.has(cid)) mates.set(cid, await db.prepare("SELECT id,name FROM users WHERE class_id=? AND role='student'").all(cid)); return mates.get(cid); };
    const base = async (r, type, key) => {
      const late = r.due_at ? Date.parse(r.submitted_at) - Date.parse(r.due_at) : null;
      return { key, type, student: { id: r.uid, name: r.uname, login: r.login }, class: { id: r.cid, name: r.cname }, submitted_at: r.submitted_at, due_at: r.due_at || null,
        late_ms: late != null && late > 0 ? late : 0, file: r.fname ? { name: r.fname, size: r.fsize, fingerprint: (r.sha || '').slice(0, 12), pdf: /\.pdf$/i.test(r.fname) } : null,
        clash: r.fname ? nameClash(r.fname, r.uname, (await matesOf(r.cid)).filter(m => m.id !== r.uid)) : null };
    };
    if (!only || only.type === 'lab') {
      const rows = await db.prepare(`SELECT r.lab_id, r.submitted_at, u.id uid, u.name uname, u.email login, c.id cid, c.name cname, f.name fname, f.size fsize, f.sha256 sha
        FROM lab_reports r JOIN users u ON u.id=r.user_id JOIN classes c ON c.id=u.class_id JOIN files f ON f.id=r.file_id
        WHERE u.school_id=? AND u.class_id IN (${ph})${only ? ' AND r.lab_id=? AND r.user_id=?' : ''}`).all(req.user.school_id, ...cls, ...(only ? [only.ref, only.uid] : []));
      for (const r of rows) {
        const l = labs.byId.get(r.lab_id); if (!l) continue;
        const a = await labAssign(r.cid, r.lab_id); r.due_at = a ? a.due_at : null;
        const st = await db.prepare('SELECT score,total,submitted_at FROM lab_state WHERE user_id=? AND lab_id=?').get(r.uid, r.lab_id);
        out.push({ ...(await base(r, 'lab', `lab:${r.lab_id}:${r.uid}`)), title: l.title, tool: l.tool, niveau: l.niveau || 1, assignment_id: a ? a.id : null, max_score: a ? (a.max_score || 20) : 20,
          in_report: true, auto: st ? { score: st.score, total: st.total, submitted_at: st.submitted_at } : null, grade: await labGrade(r.uid, r.lab_id, a) });
      }
    }
    if (!only || only.type === 'hw') {
      const rows = await db.prepare(`SELECT a.id aid, a.title, a.kind, a.due_at, a.max_score, s.submitted_at, s.text, u.id uid, u.name uname, u.email login, c.id cid, c.name cname, f.name fname, f.size fsize, f.sha256 sha
        FROM submissions s JOIN assignments a ON a.id=s.assignment_id JOIN users u ON u.id=s.user_id JOIN classes c ON c.id=a.class_id LEFT JOIN files f ON f.id=s.file_id
        WHERE a.school_id=? AND a.class_id IN (${ph}) AND a.kind IN ('text','file')${only ? ' AND a.id=? AND s.user_id=?' : ''}`).all(req.user.school_id, ...cls, ...(only ? [Number(only.ref), only.uid] : []));
      for (const r of rows) {
        const a = { id: r.aid, max_score: r.max_score };
        out.push({ ...(await base(r, 'hw', `hw:${r.aid}:${r.uid}`)), title: r.title, kind: r.kind, assignment_id: r.aid, max_score: r.max_score || 20, in_report: true,
          text: r.text || '', grade: await report.assignmentGrade(db, a, r.uid) });
      }
    }
    return out.sort((x, y) => y.submitted_at.localeCompare(x.submitted_at));
  }
  const parseKey = k => { const m = /^(lab|hw):([^:]{1,80}):(\d+)$/.exec(String(k || '')); return m ? { type: m[1], ref: m[2], uid: Number(m[3]) } : null; };
  const oneRendu = async (req, res) => {
    const k = parseKey(req.query.key ?? req.body?.key); const it = k && (await renduItems(req, k))[0];
    if (!it) { res.status(404).json({ error: 'Rendu introuvable ou hors de vos classes.' }); return null; }
    return { k, it };
  };
  app.get('/api/rendus', auth(['admin', 'teacher']), gate, async (req, res) => {
    const items = await renduItems(req);
    res.json({ items, classes: (await db.prepare(`SELECT id,name FROM classes WHERE id IN (${(await staffClassIds(req)).join(',') || 0})`).all()).sort((a, b) => classOrder.compare(a.name, b.name)) });
  });
  // Détails lus dans le fichier : auteur déclaré dans le PDF, nombre de pages, empreinte complète.
  app.get('/api/rendus/info', auth(['admin', 'teacher']), gate, async (req, res) => {
    const r = await oneRendu(req, res); if (!r) return;
    const f = await renduFileRow(r.k); if (!f) return res.status(404).json({ error: 'Fichier introuvable.' });
    let author = null, pages = null;
    try {
      const buf = vault.open(fs.readFileSync(path.join(uploadDir, f.storage))), txt = buf.toString('latin1');
      author = pdfAuthor(txt);
      const p = txt.match(/\/Type\s*\/Page(?!s)/g); pages = p ? p.length : null;
    } catch {}
    res.json({ sha256: f.sha256, author, pages });
  });
  // Champ /Author du PDF : chaîne littérale (échappements et octal) ou hexadécimale, en PDFDocEncoding ou UTF-16.
  function pdfAuthor(txt) {
    let raw = null, m = /\/Author\s*\(((?:\\[\s\S]|[^\\)])*)\)/.exec(txt);
    if (m) raw = m[1].replace(/\\([0-7]{1,3}|[\s\S])/g, (_, e) => /^[0-7]/.test(e) ? String.fromCharCode(parseInt(e, 8)) : ({ n: '\n', r: '', t: ' ', b: '', f: '' }[e] ?? e));
    else if ((m = /\/Author\s*<([0-9a-fA-F\s]*)>/.exec(txt))) raw = Buffer.from(m[1].replace(/\s+/g, ''), 'hex').toString('latin1');
    if (!raw) return null;
    if (raw.startsWith('\xfe\xff')) { const b = Buffer.from(raw.slice(2), 'latin1'); raw = Buffer.from(b.subarray(0, b.length & ~1)).swap16().toString('utf16le'); }
    return raw.replace(/[\x00-\x1f]/g, '').trim().slice(0, 120) || null;
  }
  const renduFileRow = async k => k.type === 'lab'
    ? await db.prepare('SELECT f.* FROM lab_reports r JOIN files f ON f.id=r.file_id WHERE r.user_id=? AND r.lab_id=?').get(k.uid, k.ref)
    : await db.prepare('SELECT f.* FROM submissions s JOIN files f ON f.id=s.file_id WHERE s.assignment_id=? AND s.user_id=?').get(Number(k.ref), k.uid);
  app.get('/api/rendus/file', auth(['admin', 'teacher']), gate, async (req, res) => {
    const r = await oneRendu(req, res); if (!r) return;
    const f = await renduFileRow(r.k); if (!f) return res.status(404).json({ error: 'Aucun fichier pour ce rendu.' });
    const abs = path.resolve(uploadDir, f.storage);
    if (!abs.startsWith(path.resolve(uploadDir) + path.sep) || !fs.existsSync(abs)) return res.status(404).json({ error: 'Fichier introuvable.' });
    const isPdf = /\.pdf$/i.test(f.name);
    res.set({ 'Content-Disposition': `${isPdf && req.query.inline ? 'inline' : 'attachment'}; filename="${f.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      'Content-Type': isPdf ? 'application/pdf' : 'application/octet-stream', 'Cache-Control': 'private, max-age=60', 'X-Content-Type-Options': 'nosniff' });
    res.end(vault.open(fs.readFileSync(abs)));   // déchiffré à la volée (AES-256-GCM)
  });
  // Noter un rendu. TP donné en devoir ou devoir : la note va au devoir (et donc au bulletin) ; TP libre : note propre au compte rendu.
  app.post('/api/rendus/grade', auth(['admin', 'teacher']), gate, async (req, res) => {
    const r = await oneRendu(req, res); if (!r) return;
    const { it, k } = r, max = it.max_score, raw = req.body?.score, score = Number(String(raw ?? '').replace(',', '.'));
    if (raw === '' || raw == null || isNaN(score) || score < 0 || score > max) return res.status(400).json({ error: `Note entre 0 et ${max}.` });
    const fb = text(req.body?.feedback, 4000) || null, now = new Date().toISOString(), sc = Math.round(score * 100) / 100;
    if (it.assignment_id) await db.prepare(`INSERT INTO assignment_grades (assignment_id,user_id,score,feedback,grader_id,graded_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT(assignment_id,user_id) DO UPDATE SET score=excluded.score, feedback=excluded.feedback, grader_id=excluded.grader_id, graded_at=excluded.graded_at`).run(it.assignment_id, k.uid, sc, fb, req.user.id, now);
    else await db.prepare(`INSERT INTO lab_report_grades (user_id,lab_id,score,max_score,feedback,grader_id,graded_at) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(user_id,lab_id) DO UPDATE SET score=excluded.score, max_score=excluded.max_score, feedback=excluded.feedback, grader_id=excluded.grader_id, graded_at=excluded.graded_at`).run(k.uid, k.ref, sc, max, fb, req.user.id, now);
    await report.recordHistory(db, k.uid);
    res.json({ ok: true, item: (await renduItems(req, k))[0] });
  });
  app.delete('/api/rendus/grade', auth(['admin', 'teacher']), gate, async (req, res) => {
    const r = await oneRendu(req, res); if (!r) return;
    const { it, k } = r;
    if (it.assignment_id) await db.prepare('DELETE FROM assignment_grades WHERE assignment_id=? AND user_id=?').run(it.assignment_id, k.uid);
    else await db.prepare('DELETE FROM lab_report_grades WHERE user_id=? AND lab_id=?').run(k.uid, k.ref);
    await report.recordHistory(db, k.uid);
    res.json({ ok: true, item: (await renduItems(req, k))[0] });
  });

  /* ───── Carnet de notes : saisie manuelle par l'enseignant ─────
     Pour une classe et une évaluation (devoir ou TP), l'enseignant saisit ou corrige la note de chaque étudiant,
     qu'il ait rendu son travail en ligne ou non (copie papier, oral…). La note part directement au bulletin. */
  const evalOf = async (req, c, ev) => {
    const m = /^(hw|lab):(.{1,80})$/.exec(String(ev || '')); if (!m) return null;
    if (m[1] === 'hw') { const a = await db.prepare('SELECT * FROM assignments WHERE id=? AND class_id=?').get(Number(m[2]), c.id); return a && a.kind !== 'lab' ? { type: 'hw', a, max: a.max_score || 20, title: a.title } : null; }
    const l = labs.byId.get(m[2]); if (!l || l.level !== c.level) return null;
    const a = await labAssign(c.id, l.id); return { type: 'lab', l, a, max: a ? (a.max_score || 20) : 20, title: l.title };
  };
  app.get('/api/gradebook', auth(['admin', 'teacher']), gate, async (req, res) => {
    const c = await staffClass(req, req.query.class_id); if (!c) return res.status(404).json({ error: 'Classe introuvable.' });
    const hw = (await db.prepare("SELECT id,title,kind,due_at,max_score FROM assignments WHERE class_id=? AND kind<>'lab' ORDER BY due_at DESC").all(c.id))
      .map(a => ({ key: 'hw:' + a.id, type: 'hw', title: a.title, kind: a.kind, due_at: a.due_at, max_score: a.max_score || 20 }));
    const tps = await seq(
      labs.LABS.filter(l => l.level === c.level),
      async l => { const a = await labAssign(c.id, l.id); return { key: 'lab:' + l.id, type: 'lab', title: l.title, niveau: l.niveau || 1, assigned: !!a, due_at: a ? a.due_at : null, max_score: a ? (a.max_score || 20) : 20 }; }
    );
    res.json({ class: { id: c.id, name: c.name }, evaluations: [...hw, ...tps] });
  });
  app.get('/api/gradebook/sheet', auth(['admin', 'teacher']), gate, async (req, res) => {
    const c = await staffClass(req, req.query.class_id); if (!c) return res.status(404).json({ error: 'Classe introuvable.' });
    const e = await evalOf(req, c, req.query.eval); if (!e) return res.status(404).json({ error: 'Évaluation introuvable pour cette classe.' });
    const students = (await db.prepare("SELECT id,name,email FROM users WHERE class_id=? AND role='student'").all(c.id)).sort((x, y) => x.name.localeCompare(y.name, 'fr'));
    res.json({ title: e.title, type: e.type, max_score: e.max, due_at: e.a ? e.a.due_at : null, students: await seq(students, async u => {
      let sub = null, grade = null, auto = null;
      if (e.type === 'hw') {
        const s = await db.prepare('SELECT submitted_at, file_id FROM submissions WHERE assignment_id=? AND user_id=?').get(e.a.id, u.id); if (s) sub = { at: s.submitted_at, file: !!s.file_id };
        grade = await report.assignmentGrade(db, e.a, u.id);
      } else {
        const r = await db.prepare('SELECT submitted_at FROM lab_reports WHERE user_id=? AND lab_id=?').get(u.id, e.l.id); if (r) sub = { at: r.submitted_at, file: true };
        const st = await db.prepare('SELECT score,total FROM lab_state WHERE user_id=? AND lab_id=?').get(u.id, e.l.id); if (st) auto = { score: st.score, total: st.total };
        grade = await labGrade(u.id, e.l.id, e.a);
      }
      return { id: u.id, name: u.name, login: u.email, submitted: sub, auto, grade, key: sub ? `${e.type}:${e.type === 'hw' ? e.a.id : e.l.id}:${u.id}` : null };
    }) });
  });
  app.post('/api/gradebook/grade', auth(['admin', 'teacher']), gate, async (req, res) => {
    const c = await staffClass(req, req.body?.class_id); if (!c) return res.status(404).json({ error: 'Classe introuvable.' });
    const e = await evalOf(req, c, req.body?.eval); if (!e) return res.status(404).json({ error: 'Évaluation introuvable pour cette classe.' });
    const u = await db.prepare("SELECT id FROM users WHERE id=? AND class_id=? AND role='student'").get(Number(req.body?.student_id), c.id);
    if (!u) return res.status(404).json({ error: 'Étudiant introuvable dans cette classe.' });
    const raw = req.body?.score, clear = raw === '' || raw == null;
    const score = Number(String(raw ?? '').replace(',', '.').trim());
    if (!clear && (isNaN(score) || score < 0 || score > e.max)) return res.status(400).json({ error: `Note entre 0 et ${String(e.max).replace('.', ',')}.` });
    const fb = text(req.body?.feedback, 4000) || null, now = new Date().toISOString(), sc = Math.round(score * 100) / 100;
    const aid = e.type === 'hw' ? e.a.id : e.a ? e.a.id : null;
    if (clear) {
      if (aid) await db.prepare('DELETE FROM assignment_grades WHERE assignment_id=? AND user_id=?').run(aid, u.id);
      else await db.prepare('DELETE FROM lab_report_grades WHERE user_id=? AND lab_id=?').run(u.id, e.l.id);
    } else if (aid) await db.prepare(`INSERT INTO assignment_grades (assignment_id,user_id,score,feedback,grader_id,graded_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT(assignment_id,user_id) DO UPDATE SET score=excluded.score, feedback=excluded.feedback, grader_id=excluded.grader_id, graded_at=excluded.graded_at`).run(aid, u.id, sc, fb, req.user.id, now);
    else await db.prepare(`INSERT INTO lab_report_grades (user_id,lab_id,score,max_score,feedback,grader_id,graded_at) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(user_id,lab_id) DO UPDATE SET score=excluded.score, max_score=excluded.max_score, feedback=excluded.feedback, grader_id=excluded.grader_id, graded_at=excluded.graded_at`).run(u.id, e.l.id, sc, e.max, fb, req.user.id, now);
    await report.recordHistory(db, u.id);
    const g = await report.grades(db, u.id);
    await audit(req, 'grade_changed', { target: `${u.name} (${u.email})`, detail: `${e.type === 'hw' ? 'devoir' : 'TP'} : ${String(req.body?.score ?? '').slice(0, 10)}` });
    res.json({ ok: true, grade: e.type === 'hw' ? await report.assignmentGrade(db, e.a, u.id) : await labGrade(u.id, e.l.id, e.a), general: g.averages.general });
  });

  /* ───── Bulletins : appréciations par période ───── */
  const schoolPeriods = async req => report.periodsFor(await db.prepare('SELECT type, period_scheme FROM schools WHERE id=?').get(req.user.school_id));
  app.get('/api/reports/periods', auth(), gate, async (req, res) => res.json({ periods: await schoolPeriods(req) }));
  app.post('/api/reports', auth(['admin', 'teacher']), gate, async (req, res) => {
    const b = req.body || {}, u = await staffStudent(req, b.student_id); if (!u) return res.status(404).json({ error: 'Étudiant introuvable.' });
    const period = String(b.period || ''); if (!(await schoolPeriods(req)).includes(period)) return res.status(400).json({ error: 'Période inconnue.' });
    const t = text(b.comment ?? b.text, 1500);
    if (!t) await db.prepare('DELETE FROM report_comments WHERE user_id=? AND period=?').run(u.id, period);
    else await db.prepare(`INSERT INTO report_comments (user_id,period,text,author_id,updated_at) VALUES (?,?,?,?,?)
      ON CONFLICT(user_id,period) DO UPDATE SET text=excluded.text, author_id=excluded.author_id, updated_at=excluded.updated_at`).run(u.id, period, t, req.user.id, new Date().toISOString());
    res.json({ ok: true });
  });
  app.get('/api/reports/student/:id', auth(['admin', 'teacher']), gate, async (req, res) => {
    const u = await staffStudent(req, req.params.id); if (!u) return res.status(404).json({ error: 'Étudiant introuvable.' });
    res.json(await report.grades(db, u.id));
  });
  app.get('/api/reports/me', auth(['student']), gate, async (req, res) => res.json(await report.grades(db, req.user.id)));

  /* ───── Demandes de devis (formule sur devis) ───── */
  app.post('/api/quote', async (req, res) => {
    if (rate('quote:' + req.ip, Number(env.QUOTE_LIMIT || 5), 3600000)) return res.status(429).json({ error: 'Trop de demandes depuis cette adresse. Réessayez plus tard.' });
    const b = req.body || {}, org = text(b.org, 150), name = text(b.name, 100), email = norm(b.email);
    if (!org || !name || !EMAIL.test(email)) return res.status(400).json({ error: 'Organisation, nom et adresse e-mail valides requis.' });
    const students = Math.max(0, Math.min(1e6, Math.round(Number(b.students) || 0))) || null;
    const id = Number((await db.prepare('INSERT INTO quotes (org,name,email,phone,type,students,message) VALUES (?,?,?,?,?,?,?)')
      .run(org, name, email, text(b.phone, 40), LEVELS.includes(b.type) ? b.type : (b.type === 'mixte' ? 'mixte' : null), students, text(b.message, 3000))).lastInsertRowid);
    console.log(`Nouvelle demande de devis n°${id} : ${org} (${email})`);
    const q = await db.prepare('SELECT * FROM quotes WHERE id=?').get(id), notify = env.OWNER_EMAIL || env.CONTACT_EMAIL;
    if (notify) mailer.quoteAlert(notify, q, baseUrl(req) + '/owner.html').catch(() => {});
    mailer.quoteConfirm(email, q).catch(() => {});
    res.json({ ok: true, id });
  });
  // Espace du propriétaire de la plateforme : protégé par le jeton OWNER_TOKEN (16 caractères minimum).
  const owner = (req, res, next) => {
    const t = env.OWNER_TOKEN || '', given = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (t.length < 16) return res.status(503).json({ error: 'Espace propriétaire non configuré (variable OWNER_TOKEN).' });
    // 10 essais erronés par adresse et par quart d'heure, puis blocage (la vérification n'est même plus tentée).
    if (blocked('owner:' + req.ip, 10)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' });
    const a = sec.sha256(given), b = sec.sha256(t);   // empreintes de même longueur : ni la longueur ni le contenu ne fuient par le temps de réponse
    if (!require('crypto').timingSafeEqual(Buffer.from(a), Buffer.from(b))) {
      rate('owner:' + req.ip, 10, 900000);
      console.warn(`Sécurité : jeton propriétaire invalide depuis ${req.ip} (${req.method} ${req.path}).`);
      return res.status(401).json({ error: 'Jeton invalide.' });
    }
    next();
  };
  app.get('/api/owner/quotes', owner, async (req, res) => res.json(await db.prepare('SELECT * FROM quotes ORDER BY id DESC LIMIT 500').all()));
  app.patch('/api/owner/quotes/:id', owner, async (req, res) => {
    const st = ['nouveau', 'contacté', 'gagné', 'perdu'].includes(req.body?.status) ? req.body.status : null;
    if (!st) return res.status(400).json({ error: 'Statut invalide.' });
    await db.prepare('UPDATE quotes SET status=? WHERE id=?').run(st, Number(req.params.id)); res.json({ ok: true });
  });
  app.get('/api/owner/stats', owner, async (req, res) => res.json({
    schools: await db.prepare('SELECT type, status, COUNT(*) n FROM schools GROUP BY type, status').all(),
    users: await db.prepare('SELECT role, COUNT(*) n FROM users GROUP BY role').all(),
    quotes: await db.prepare("SELECT status, COUNT(*) n FROM quotes GROUP BY status").all(),
    orders: await db.prepare("SELECT status, COUNT(*) n, SUM(amount_cents) cents FROM orders GROUP BY status").all()
  }));

  /* Établissements : pilotes, essais prolongés, accès offerts, notes internes */
  app.get('/api/owner/schools', owner, async (req, res) => {
    const rows = await db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM users u WHERE u.school_id=s.id AND u.role='student') students,
      (SELECT COUNT(*) FROM users u WHERE u.school_id=s.id AND u.role='teacher') teachers,
      (SELECT email FROM users u WHERE u.school_id=s.id AND u.role='admin' ORDER BY id LIMIT 1) admin_email
      FROM schools s WHERE s.status <> 'deleted' ORDER BY s.id DESC LIMIT 1000`).all();
    res.json(await seq(rows, async s => {
      const a = await billing.summary(s);
      return { id: s.id, name: s.name, type: s.type, created_at: s.created_at, students: s.students, teachers: s.teachers, admin_email: s.admin_email,
        state: a.state, allowed: a.allowed, ends_at: a.ends_at, plan: a.plan, plan_name: a.plan_name, limit: a.limit, auto_renew: a.auto_renew,
        trial_limit: s.trial_limit, note: s.owner_note || '', purge_at: purge.purgeAt(s, env) };
    }));
  });
  const ownerSchool = async req => { const s = await billing.getSchool(Number(req.params.id)); return s && s.status !== 'deleted' ? s : null; };
  // Prolonger (ou rouvrir) l'essai gratuit, et/ou changer le nombre d'étudiants autorisés pendant l'essai.
  app.post('/api/owner/schools/:id/trial', owner, async (req, res) => {
    const s = await ownerSchool(req); if (!s) return res.status(404).json({ error: 'Établissement introuvable.' });
    const days = Math.round(Number(req.body?.days) || 0), lim = req.body?.limit === '' || req.body?.limit == null ? undefined : Math.round(Number(req.body.limit));
    if (days < 0 || days > 365) return res.status(400).json({ error: 'Durée : de 0 à 365 jours.' });
    if (lim !== undefined && (!(lim >= 1) || lim > 100000)) return res.status(400).json({ error: 'Limite d\'étudiants invalide.' });
    if (!days && lim === undefined) return res.status(400).json({ error: 'Rien à modifier.' });
    if (s.status !== 'trial' && days) {
      const a = await billing.summary(s);
      if (a.allowed) return res.status(409).json({ error: 'Cet établissement a un abonnement en cours : utilisez « Accès offert » pour le prolonger.' });
    }
    const base = Math.max(Date.now(), Date.parse(s.trial_ends_at) || 0);
    if (days) await db.prepare("UPDATE schools SET status='trial', trial_ends_at=? WHERE id=?").run(new Date(base + days * DAY).toISOString(), s.id);
    if (lim !== undefined) await db.prepare('UPDATE schools SET trial_limit=? WHERE id=?').run(lim, s.id);
    res.json(await billing.summary(await billing.getSchool(s.id)));
  });
  // Accès offert (pilote, partenariat, geste commercial) : formule active pendant N mois, sans paiement ni facture.
  app.post('/api/owner/schools/:id/grant', owner, async (req, res) => {
    const s = await ownerSchool(req); if (!s) return res.status(404).json({ error: 'Établissement introuvable.' });
    const plan = plans.PLANS.find(p => p.id === req.body?.plan && p.students), months = Math.round(Number(req.body?.months) || 0);
    if (!plan) return res.status(400).json({ error: 'Formule inconnue.' });
    if (months < 1 || months > 36) return res.status(400).json({ error: 'Durée : de 1 à 36 mois.' });
    if (s.stripe_subscription_id && (s.status === 'active' || s.status === 'past_due') && !s.cancel_at_period_end)
      return res.status(409).json({ error: 'Cet établissement paie par carte (Stripe) : modifiez son abonnement depuis Stripe.' });
    const cur = (s.status === 'active' || s.status === 'past_due') ? Date.parse(s.period_end) || 0 : 0;
    const end = new Date(Math.max(Date.now(), cur)); end.setMonth(end.getMonth() + months);
    await db.prepare("UPDATE schools SET status='active', plan=?, period_end=?, cancel_at_period_end=0 WHERE id=?").run(plan.id, end.toISOString(), s.id);
    console.log(`Accès offert : établissement n°${s.id}, formule ${plan.id}, ${months} mois.`);
    res.json(await billing.summary(await billing.getSchool(s.id)));
  });
  app.put('/api/owner/schools/:id/note', owner, async (req, res) => {
    const s = await ownerSchool(req); if (!s) return res.status(404).json({ error: 'Établissement introuvable.' });
    await db.prepare('UPDATE schools SET owner_note=? WHERE id=?').run(text(req.body?.note, 2000) || null, s.id); res.json({ ok: true });
  });
  app.get('/api/owner/orders', owner, async (req, res) => res.json((await db.prepare(`SELECT o.*, s.name school_name, s.type school_type FROM orders o JOIN schools s ON s.id=o.school_id ORDER BY o.id DESC LIMIT 500`).all()).map(orderView)));
  // Encaissement constaté : l'accès est prolongé d'un an (à partir de l'échéance en cours si elle est future) et la facture est numérotée.
  app.post('/api/owner/orders/:id/paid', owner, async (req, res) => {
    const o = await db.prepare('SELECT * FROM orders WHERE id=?').get(Number(req.params.id));
    if (!o) return res.status(404).json({ error: 'Commande introuvable.' });
    if (o.status !== 'pending') return res.status(409).json({ error: 'Cette commande n\'est pas en attente.' });
    const paid = req.body?.paid_at && !isNaN(Date.parse(req.body.paid_at)) ? new Date(req.body.paid_at) : new Date();
    const s = await billing.getSchool(o.school_id);
    const cur = s.status === 'active' && s.period_end ? Date.parse(s.period_end) : 0;
    const start = new Date(Math.max(paid.getTime(), cur)), end = new Date(start); end.setFullYear(end.getFullYear() + 1);
    await db.exec('BEGIN');
    try {
      const inv = await nextNumber('F', paid.getFullYear());
      await db.prepare("UPDATE orders SET status='paid', paid_at=?, invoiced_at=?, invoice_number=?, period_start=?, period_end=? WHERE id=?")
        .run(paid.toISOString(), paid.toISOString(), inv, start.toISOString(), end.toISOString(), o.id);
      await db.prepare("UPDATE schools SET status='active', plan=?, period_end=?, cancel_at_period_end=0 WHERE id=?").run(o.plan, end.toISOString(), o.school_id);
      await db.exec('COMMIT');
    } catch (e) { await db.exec('ROLLBACK'); throw e; }
    const v = orderView(await db.prepare('SELECT * FROM orders WHERE id=?').get(o.id));
    const admin = await db.prepare("SELECT email FROM users WHERE school_id=? AND role='admin' ORDER BY id LIMIT 1").get(o.school_id);
    const to = o.contact_email || (admin && EMAIL.test(admin.email) ? admin.email : null);
    if (to) mailer.orderPaid(to, { ...v, until: dfr(end) }, baseUrl(req) + '/').catch(() => {});
    res.json(v);
  });
  app.post('/api/owner/orders/:id/cancel', owner, async (req, res) => {
    const r = await db.prepare("UPDATE orders SET status='canceled' WHERE id=? AND status='pending'").run(Number(req.params.id));
    if (!r.changes) return res.status(409).json({ error: 'Seule une commande en attente peut être annulée.' });
    res.json({ ok: true });
  });
  app.get('/api/owner/orders/:id/:kind.pdf', owner, async (req, res) => {
    const o = await db.prepare('SELECT * FROM orders WHERE id=?').get(Number(req.params.id)), kind = req.params.kind === 'invoice' ? 'invoice' : 'quote';
    if (!o) return res.status(404).json({ error: 'Commande introuvable.' });
    if (kind === 'invoice' && !o.invoice_number) return res.status(409).json({ error: 'Pas encore de facture.' });
    invoice.sendDocument(res, { kind, order: o, school: await billing.getSchool(o.school_id), co: co(), planName: planOf(o.plan)?.name || o.plan });
  });

  /* ───── Fichiers PDF des cours ───── */
  const fs = require('fs'), crypto = require('crypto');
  const fileRow = async (req, id) => await db.prepare("SELECT * FROM files WHERE id=? AND school_id=? AND kind='course'").get(Number(id), req.user.school_id);
  // Dépôt : corps brut application/pdf, nom du fichier dans l'en-tête X-File-Name (encodé).
  app.post('/api/files', auth(['admin', 'teacher']), gate, express.raw({ type: 'application/pdf', limit: UPLOAD_MAX }), async (req, res) => {
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || !buf.length) return res.status(400).json({ error: 'Envoyez un fichier PDF.' });
    if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') return res.status(400).json({ error: 'Ce fichier n\'est pas un PDF valide.' });
    { const bad = await activeContent(req, buf, 'pdf'); if (bad) return res.status(422).json({ error: bad }); }
    const used = (await db.prepare('SELECT COALESCE(SUM(size),0) n FROM files WHERE school_id=?').get(req.user.school_id)).n;
    if (used + buf.length > (await quotaOf(req.user.school_id))) return res.status(413).json({ error: `Espace de stockage de l'établissement plein (${Math.round((await quotaOf(req.user.school_id)) / 1048576)} Mo). Supprimez des cours inutilisés.` });
    let name = 'document.pdf'; try { name = decodeURIComponent(String(req.get('x-file-name') || name)); } catch {}
    name = name.replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ').trim().slice(0, 150) || 'document.pdf';
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    const dir = path.join(uploadDir, String(req.user.school_id)), stored = crypto.randomBytes(16).toString('hex') + '.pdf';
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, stored), vault.seal(buf), { mode: 0o600 });
    const id = Number((await db.prepare("INSERT INTO files (school_id,author_id,name,size,sha256,storage,kind,created_at) VALUES (?,?,?,?,?,?,'course',?)")
      .run(req.user.school_id, req.user.id, name, buf.length, crypto.createHash('sha256').update(buf).digest('hex'), `${req.user.school_id}/${stored}`, new Date().toISOString())).lastInsertRowid);
    res.json({ id, name, size: buf.length });
  });
  // Lecture : le personnel de l'établissement, ou un étudiant qui a accès à un cours contenant ce fichier.
  app.get('/api/files/:id', auth(), gate, async (req, res) => {
    const f = await fileRow(req, req.params.id); if (!f) return res.status(404).json({ error: 'Fichier introuvable.' });
    if (req.user.role === 'student') {
      const mods = await db.prepare('SELECT module_id FROM course_files WHERE file_id=?').all(f.id);
      let visible = false; for (const r of mods) if (await studentModule(req, r.module_id)) { visible = true; break; }
      if (!visible) return res.status(403).json(NOT_AVAILABLE);
    }
    const abs = path.join(uploadDir, f.storage);
    if (!abs.startsWith(path.resolve(uploadDir) + path.sep) || !fs.existsSync(abs)) return res.status(404).json({ error: 'Fichier introuvable.' });
    const disp = req.query.download ? 'attachment' : 'inline';
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `${disp}; filename="${f.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      'Cache-Control': 'private, max-age=300', 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "frame-ancestors 'self'" });
    res.end(vault.open(fs.readFileSync(abs)));   // déchiffré à la volée (AES-256-GCM)
  });
  app.delete('/api/files/:id', auth(['admin', 'teacher']), gate, async (req, res) => {
    const f = await fileRow(req, req.params.id); if (!f) return res.status(404).json({ error: 'Fichier introuvable.' });
    if (req.user.role === 'teacher' && f.author_id !== req.user.id) return res.status(403).json({ error: 'Seul l\'auteur du fichier ou la direction peut le supprimer.' });
    if (await db.prepare('SELECT 1 FROM course_files WHERE file_id=?').get(f.id)) return res.status(409).json({ error: 'Ce fichier est utilisé dans un cours : retirez-le d\'abord du cours.' });
    await db.prepare('DELETE FROM files WHERE id=?').run(f.id);
    fs.rmSync(path.join(uploadDir, f.storage), { force: true });
    res.json({ ok: true });
  });

  /* ───── Cours créés par l'établissement (éditeur) ───── */
  const ownCourse = async (req, id) => {
    const m = await db.prepare('SELECT * FROM modules WHERE id=? AND school_id=?').get(Number(id), req.user.school_id);
    if (!m) return null;
    if (req.user.role === 'teacher' && m.author_id !== req.user.id) return false;   // un enseignant ne modifie que ses cours
    return m;
  };
  async function readCourse(b, schoolId) {
    const title = text(b.title, 120), summary = text(b.summary, 300), category = text(b.category, 60) || 'Cours de l\'établissement';
    const duration = Math.max(5, Math.min(600, Math.round(Number(b.duration) || 20)));
    const pages = (Array.isArray(b.pages) ? b.pages : []).map(x => x?.kind === 'pdf'
      ? { kind: 'pdf', icon: '📄', title: text(x?.title, 120), text: String(x?.text ?? '').trim().slice(0, 2000), file_id: Number(x?.file_id) || 0, name: '' }
      : { icon: '📜', title: text(x?.title, 120), text: String(x?.text ?? '').trim().slice(0, 12000), tip: text(x?.tip, 400) || undefined });
    const questions = (Array.isArray(b.questions) ? b.questions : []).map(q => ({
      text: text(q?.text, 400), options: (Array.isArray(q?.options) ? q.options : []).map(o => text(o, 200)).filter(Boolean), answer: Number(q?.answer), explanation: text(q?.explanation, 600) }));
    if (!title) return { error: 'Le titre du cours est requis.' };
    if (!pages.length || pages.length > 40) return { error: 'Un cours contient de 1 à 40 pages.' };
    if (pages.some(x => !x.title || (!x.text && x.kind !== 'pdf'))) return { error: 'Chaque page doit avoir un titre et un contenu.' };
    for (const pg of pages.filter(x => x.kind === 'pdf')) {
      const f = await db.prepare('SELECT name FROM files WHERE id=? AND school_id=?').get(pg.file_id, schoolId);
      if (!f) return { error: `Page « ${pg.title} » : fichier PDF introuvable, déposez-le de nouveau.` };
      pg.name = f.name;
    }
    if (questions.length > 40) return { error: '40 questions maximum.' };
    for (const [i, q] of questions.entries()) {
      if (!q.text || q.options.length < 2 || q.options.length > 6) return { error: `Question ${i + 1} : un énoncé et 2 à 6 réponses sont requis.` };
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) return { error: `Question ${i + 1} : indiquez la bonne réponse.` };
    }
    return { title, summary, category, duration, pages, questions, published: b.published ? 1 : 0 };
  }
  // Fichiers utilisés par le cours (pour les droits de lecture des étudiants).
  const linkFiles = async (id, pages) => {
    await db.prepare('DELETE FROM course_files WHERE module_id=?').run(id);
    const ins = db.prepare('INSERT OR IGNORE INTO course_files (module_id,file_id) VALUES (?,?)');
    await seq(
      pages.filter(p => p.kind === 'pdf'),
      async p => await ins.run(id, p.file_id)
    );
  };
  const writeQuestions = async (id, qs) => {
    await db.prepare('DELETE FROM questions WHERE module_id=?').run(id);
    const ins = db.prepare('INSERT INTO questions (module_id,text,options,answer,explanation) VALUES (?,?,?,?,?)');
    await seq(
      qs,
      async q => await ins.run(id, q.text, JSON.stringify(q.options), q.answer, q.explanation)
    );
  };
  app.get('/api/courses', auth(['admin', 'teacher']), gate, async (req, res) => {
    res.json((await db.prepare(`SELECT m.id,m.title,m.summary,m.category,m.duration,m.published,m.updated_at,m.author_id,u.name author,
      (SELECT COUNT(*) FROM questions WHERE module_id=m.id) questions, (SELECT COUNT(*) FROM progress WHERE module_id=m.id) done
      FROM modules m LEFT JOIN users u ON u.id=m.author_id WHERE m.school_id=? ORDER BY m.updated_at DESC`).all(req.user.school_id))
      .map(c => ({ ...c, published: !!c.published, editable: req.user.role === 'admin' || c.author_id === req.user.id })));
  });
  app.get('/api/courses/:id', auth(['admin', 'teacher']), gate, async (req, res) => {
    const m = await db.prepare('SELECT * FROM modules WHERE id=? AND school_id=?').get(Number(req.params.id), req.user.school_id);
    if (!m) return res.status(404).json({ error: 'Cours introuvable.' });
    res.json({ id: m.id, title: m.title, summary: m.summary, category: m.category, duration: m.duration, published: !!m.published,
      pages: JSON.parse(m.content).map(({ kind, title, text, tip, file_id, name }) => kind === 'pdf' ? { kind, title, text: text || '', file_id, name } : { title, text, tip: tip || '' }),
      questions: (await db.prepare('SELECT text,options,answer,explanation FROM questions WHERE module_id=? ORDER BY id').all(m.id)).map(q => ({ ...q, options: JSON.parse(q.options) })) });
  });
  app.post('/api/courses', auth(['admin', 'teacher']), gate, async (req, res) => {
    const c = await readCourse(req.body || {}, req.user.school_id); if (c.error) return res.status(400).json(c);
    if ((await db.prepare('SELECT COUNT(*) n FROM modules WHERE school_id=?').get(req.user.school_id)).n >= 200) return res.status(400).json({ error: '200 cours maximum par établissement.' });
    const id = await db.transaction(async () => {
      const id = Number((await db.prepare(`INSERT INTO modules (level,title,summary,icon,content,position,category,duration,school_id,author_id,published,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(req.school.type, c.title, c.summary, '📜', JSON.stringify(c.pages), 100000, c.category, c.duration, req.user.school_id, req.user.id, c.published, new Date().toISOString())).lastInsertRowid);
      await db.prepare('UPDATE modules SET position=? WHERE id=?').run(100000 + id, id);
      await writeQuestions(id, c.questions); await linkFiles(id, c.pages); return id;
    })();
    res.json({ id });
  });
  app.put('/api/courses/:id', auth(['admin', 'teacher']), gate, async (req, res) => {
    const m = await ownCourse(req, req.params.id);
    if (m === null) return res.status(404).json({ error: 'Cours introuvable.' });
    if (m === false) return res.status(403).json({ error: 'Seul l\'auteur du cours ou la direction peut le modifier.' });
    const c = await readCourse(req.body || {}, req.user.school_id); if (c.error) return res.status(400).json(c);
    await db.transaction(async () => {
      await db.prepare('UPDATE modules SET title=?, summary=?, content=?, category=?, duration=?, published=?, updated_at=? WHERE id=?')
        .run(c.title, c.summary, JSON.stringify(c.pages), c.category, c.duration, c.published, new Date().toISOString(), m.id);
      await writeQuestions(m.id, c.questions); await linkFiles(m.id, c.pages);
    })();
    res.json({ ok: true });
  });
  app.delete('/api/courses/:id', auth(['admin', 'teacher']), gate, async (req, res) => {
    const m = await ownCourse(req, req.params.id);
    if (m === null) return res.status(404).json({ error: 'Cours introuvable.' });
    if (m === false) return res.status(403).json({ error: 'Seul l\'auteur du cours ou la direction peut le supprimer.' });
    await db.transaction(async () => {
      const as = await db.prepare("SELECT id FROM assignments WHERE kind='module' AND ref=?").all(String(m.id));
      await seq(
        as,
        async a => { await db.prepare('DELETE FROM submissions WHERE assignment_id=?').run(a.id); await db.prepare('DELETE FROM assignment_grades WHERE assignment_id=?').run(a.id); await db.prepare('DELETE FROM assignments WHERE id=?').run(a.id); }
      );
      await db.prepare('DELETE FROM class_modules WHERE module_id=?').run(m.id); await db.prepare('DELETE FROM exercise_responses WHERE module_id=?').run(m.id);
      await db.prepare('DELETE FROM course_files WHERE module_id=?').run(m.id);   // les fichiers devenus inutiles sont effacés par la maintenance quotidienne
      await db.prepare('DELETE FROM progress WHERE module_id=?').run(m.id); await db.prepare('DELETE FROM questions WHERE module_id=?').run(m.id); await db.prepare('DELETE FROM modules WHERE id=?').run(m.id);
    })();
    res.json({ ok: true });
  });

  /* ───── Export complet des données de l'établissement (réversibilité, droit d'accès) ───── */
  /* ───── Sécurité de l'établissement : journal, double authentification du personnel ───── */
  const AUDIT_LABELS = {
    login: 'Connexion', login_failed: 'Connexion refusée', logout: 'Déconnexion', password_changed: 'Mot de passe modifié',
    password_reset_link: 'Mot de passe réinitialisé (lien e-mail)', password_reset_by_staff: 'Mot de passe réinitialisé par l\'établissement',
    '2fa_enabled': 'Double authentification activée', '2fa_disabled': 'Double authentification désactivée', '2fa_reset_by_admin': 'Double authentification retirée par la direction',
    '2fa_recovery_used': 'Code de secours utilisé', '2fa_recovery_regenerated': 'Nouveaux codes de secours', reauth_failed: 'Confirmation d\'identité refusée',
    user_created: 'Compte créé', users_imported: 'Import de comptes', user_deleted: 'Compte supprimé', data_export: 'Export des données',
    security_policy: 'Politique de sécurité modifiée', school_register: 'Inscription de l\'établissement', grade_changed: 'Note saisie ou modifiée',
    file_download: 'Fichier consulté', upload_blocked: 'Fichier piégé refusé'
  };
  app.get('/api/security', auth(['admin']), async (req, res) => {
    const sid = req.user.school_id, since = new Date(Date.now() - 864e5).toISOString();
    const s = await db.prepare('SELECT require_2fa FROM schools WHERE id=?').get(sid);
    const staff = (await db.prepare("SELECT id,name,role,email AS login,totp_enabled,last_login_at FROM users WHERE school_id=? AND role IN ('admin','teacher') ORDER BY role,name").all(sid))
      .map(u => ({ ...u, totp_enabled: !!u.totp_enabled }));
    const failed = (await db.prepare("SELECT COUNT(*) n FROM audit_log WHERE school_id=? AND action='login_failed' AND at>=?").get(sid, since)).n;
    const studentsWith2fa = (await db.prepare("SELECT COUNT(*) n FROM users WHERE school_id=? AND role='student' AND totp_enabled=1").get(sid)).n;
    res.json({ require_2fa: !!s.require_2fa, staff, journal: await auditVerify(sid), failed_logins_24h: failed, students_with_2fa: studentsWith2fa, encryption: vault.dedicatedKey ? 'dedicated' : 'derived' });
  });
  app.put('/api/security', auth(['admin']), fresh, async (req, res) => {
    const want = !!req.body?.require_2fa;
    const me2 = await db.prepare('SELECT totp_enabled FROM users WHERE id=?').get(req.user.id);
    if (want && !me2.totp_enabled) return res.status(400).json({ error: 'Activez d\'abord la double authentification sur votre propre compte.' });
    await db.prepare('UPDATE schools SET require_2fa=? WHERE id=?').run(want ? 1 : 0, req.user.school_id);
    await audit(req, 'security_policy', { detail: want ? 'double authentification obligatoire pour le personnel' : 'double authentification facultative' });
    res.json({ ok: true, require_2fa: want });
  });
  app.get('/api/audit/verify', auth(['admin']), async (req, res) => res.json(await auditVerify(req.user.school_id)));
  app.get('/api/audit', auth(['admin']), async (req, res) => {
    const kind = String(req.query.kind || ''), where = ['school_id=?'], args = [req.user.school_id];
    if (kind === 'alerts') where.push("(ok=0 OR action IN ('upload_blocked','2fa_disabled','2fa_reset_by_admin','2fa_recovery_used','security_policy','data_export','user_deleted','password_reset_by_staff'))");
    else if (kind === 'logins') where.push("action IN ('login','login_failed','logout')");
    const rows = await db.prepare(`SELECT id,actor,role,action,target,detail,ip,ua,ok,at FROM audit_log WHERE ${where.join(' AND ')} ORDER BY at DESC, id DESC LIMIT 500`).all(...args);
    res.json({ items: rows.map(r => ({ ...r, ok: !!r.ok, label: AUDIT_LABELS[r.action] || r.action })) });
  });

  app.get('/api/export', auth(['admin']), fresh, async (req, res) => {
    await audit(req, 'data_export');
    const sid = req.user.school_id, q = async (sql, ...a) => await db.prepare(sql).all(sid, ...a);
    const school = await db.prepare('SELECT id,name,type,city,director_name,director_title,school_year,status,plan,trial_ends_at,period_end,created_at FROM schools WHERE id=?').get(sid);
    const data = {
      format: 'cybersafe-ecoles-export', version: 1, exported_at: new Date().toISOString(), school,
      classes: await seq(
        (await q('SELECT id,name,level,teacher_id FROM classes WHERE school_id=?')),
        async c => ({
          ...c,
          teacher_ids: (await teachersOf(c.id)).map(t => t.id)
        })
      ),
      users: await q('SELECT id,role,name,email AS login,class_id FROM users WHERE school_id=?'),
      progress: await q('SELECT p.user_id,p.module_id,m.title module,p.score,p.total,p.updated_at FROM progress p JOIN users u ON u.id=p.user_id JOIN modules m ON m.id=p.module_id WHERE u.school_id=?'),
      final_quiz: await q('SELECT e.user_id,e.best,e.total,e.last,e.attempts,e.updated_at FROM exams e JOIN users u ON u.id=e.user_id WHERE u.school_id=?'),
      ctf: await q('SELECT c.user_id,c.challenge_id,c.hints,c.points,c.solved_at FROM ctf_state c JOIN users u ON u.id=c.user_id WHERE u.school_id=?'),
      assignments: await q('SELECT id,class_id,author_id,title,instructions,kind,ref,due_at,created_at FROM assignments WHERE school_id=?'),
      submissions: await q('SELECT s.assignment_id,s.user_id,s.text,s.submitted_at FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE a.school_id=?'),
      appreciations: await q('SELECT a.user_id,a.text,a.updated_at FROM appreciations a JOIN users u ON u.id=a.user_id WHERE u.school_id=?'),
      report_comments: await q('SELECT r.user_id,r.period,r.text,r.author_id,r.updated_at FROM report_comments r JOIN users u ON u.id=r.user_id WHERE u.school_id=?'),
      homework_grades: await q('SELECT g.assignment_id,g.user_id,g.score,a.max_score,g.feedback,g.graded_at FROM assignment_grades g JOIN assignments a ON a.id=g.assignment_id WHERE a.school_id=?'),
      exercise_responses: await q('SELECT e.user_id,e.module_id,e.idx,e.answer,e.correct,e.updated_at FROM exercise_responses e JOIN users u ON u.id=e.user_id WHERE u.school_id=?'),
      grades_history: await q('SELECT h.user_id,h.day,h.general,h.courses,h.homework FROM grades_history h JOIN users u ON u.id=h.user_id WHERE u.school_id=?'),
      files: await q('SELECT id,name,size,sha256,author_id,created_at FROM files WHERE school_id=?'),
      course_visibility: await q('SELECT cm.class_id,cm.module_id,cm.visible,cm.updated_at FROM class_modules cm JOIN classes c ON c.id=cm.class_id WHERE c.school_id=?'),
      orders: await q('SELECT number,invoice_number,plan,amount_cents,status,billing_name,billing_address,siret,purchase_order,service_code,created_at,paid_at,period_start,period_end FROM orders WHERE school_id=?'),
      courses: await seq(
        (await q('SELECT id,title,summary,category,duration,published,author_id,content,updated_at FROM modules WHERE school_id=?')),
        async m => ({
          ...m,
          published: !!m.published,
          pages: JSON.parse(m.content),
          content: undefined,
          questions: (await db.prepare('SELECT text,options,answer,explanation FROM questions WHERE module_id=? ORDER BY id').all(m.id)).map(x => ({ ...x, options: JSON.parse(x.options) }))
        })
      )
    };
    const name = `export-${report.fileSlug(school.name)}-${new Date().toISOString().slice(0, 10)}.json`;
    res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"` }).send(JSON.stringify(data, null, 2));
  });

  /* ───── Tableau de bord ───── */
  app.get('/api/dashboard', auth(['admin', 'teacher']), gate, async (req, res) => {
    // Liste des cours de la plateforme : total exact par classe, selon sa filière (programme) ET sa spécialité (domaine).
    const allMods = await db.prepare(`SELECT level, category, programmes FROM modules m WHERE (m.school_id IS NULL OR (m.school_id=? AND m.published=1))`).all(req.user.school_id);
    const totalFor = (level, programme, specialite) => level === 'superieur' && !DOMAINS[specialite] ? 0 : allMods.filter(m => m.level === level && inProg(m.programmes, programme) && inDomain(level, m.category, specialite)).length;
    const rows = await db.prepare(`SELECT c.id cid, c.name cname, c.level, c.programme cprog, c.specialite cspec, u.id uid, u.name uname, COUNT(p.id) done, COALESCE(SUM(p.score),0) sc, COALESCE(SUM(p.total),0) tot,
      (SELECT ROUND(100.0*best/total) FROM exams WHERE user_id=u.id) exam, (SELECT COALESCE(SUM(points),0) FROM ctf_state WHERE user_id=u.id AND solved_at IS NOT NULL) ctf
      FROM classes c LEFT JOIN users u ON u.class_id=c.id AND u.role='student' LEFT JOIN progress p ON p.user_id=u.id
      WHERE c.school_id=? AND (?='admin' OR ${TEACHES('c')}) GROUP BY c.id, u.id ORDER BY c.name, u.name`).all(req.user.school_id, req.user.role, req.user.id);
    const out = new Map(), hiddenN = new Map();
    for (const r of rows) {
      if (!out.has(r.cid)) { out.set(r.cid, { id: r.cid, name: r.cname, level: r.level, programme: r.cprog, specialite: r.cspec, students: [] }); hiddenN.set(r.cid, (await report.hiddenFor(db, r.cid)).size); }
      if (r.uid) {
        const g = await report.grades(db, r.uid);   // moyennes sur 20 (cours, devoirs, général)
        out.get(r.cid).students.push({ id: r.uid, name: r.uname, modulesDone: r.done, modulesTotal: Math.max(0, totalFor(r.level, r.cprog, r.cspec) - hiddenN.get(r.cid)), avgScore: r.tot ? Math.round(100 * r.sc / r.tot) : null, exam: r.exam == null ? null : Number(r.exam), ctf: r.ctf || 0,
          average: g?.averages.general ?? null, homework: g?.averages.homework ?? null });
      }
    }
    res.json([...out.values()].sort((a, b) => classOrder.compare(a.name, b.name)).map(c => {
      const scored = c.students.filter(s => s.avgScore !== null), n = Math.max(0, totalFor(c.level, c.programme, c.specialite) - hiddenN.get(c.id));
      const avgs = c.students.map(s => s.average).filter(x => x != null);
      c.average = avgs.length ? Math.round(10 * avgs.reduce((a, b) => a + b, 0) / avgs.length) / 10 : null;
      return { ...c, avgScore: scored.length ? Math.round(scored.reduce((a, s) => a + s.avgScore, 0) / scored.length) : null,
        completion: c.students.length && n ? Math.round(100 * c.students.reduce((a, s) => a + s.modulesDone, 0) / (c.students.length * n)) : 0 };
    }));
  });

  /* ───── Messagerie ───── */
  require('./chat').mount({ app, db, auth, gate, text, uploadDir, quotaOf, UPLOAD_MAX, express, rate, vault });

  /* ───── Site ───── */
  app.use('/api', (req, res) => res.status(404).json({ error: 'Introuvable.' }));
  // Liens directs vers la fenêtre de connexion / d'inscription (à partager, à mettre sur une affiche…).
  app.get(['/connexion', '/inscription'], (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(__dirname, 'public', 'index.html')));
  app.use(express.static(path.join(__dirname, 'public'), {
    setHeaders: (res, file) => res.set('Cache-Control', /[\\/](fonts|vendor|img|data)[\\/]/.test(file) ? 'public, max-age=604800' : 'no-cache')
  }));
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Requête invalide.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: `Fichier trop volumineux (${Math.round(UPLOAD_MAX / 1048576)} Mo maximum).` });
    if (err.expose && err.status) return res.status(err.status).json({ error: err.message, code: err.code });
    if (/UNIQUE/.test(err.message || '')) return res.status(409).json({ error: 'Cet identifiant est déjà utilisé.' });
    if (err.type && /^stripe|Stripe/.test(err.type)) { console.error('Stripe :', err.message); return res.status(502).json({ error: 'Le service de paiement est momentanément indisponible. Réessayez dans un instant.' }); }
    console.error(err); res.status(500).json({ error: 'Erreur serveur.' });
  });
  return app;
}

if (require.main === module) {
  // Une erreur dans une tâche de fond (maintenance, journal…) est consignée sans arrêter le serveur.
  process.on('unhandledRejection', e => console.error('Erreur asynchrone non traitée :', e));
  const env = process.env;
  const app = createApp();
  const { db, dbFile } = app.locals;
  if (env.NODE_ENV === 'production') {   // rappel au démarrage : ce qui manque encore (voir « npm run check »)
    const { errors, warnings } = require('./scripts/check-config').checkConfig(env);
    for (const m of [...errors, ...warnings]) console.warn('Configuration : ' + m);
  }
  const stopBackups = startBackups(db, env.BACKUP_DIR || path.join(path.dirname(dbFile), 'backups'), require('./vault').createVault(env));
  const stopMaintenance = purge.startMaintenance({ db, env, mailer: app.locals.mailer, stripe: app.locals.stripe, uploadDir: app.locals.uploadDir, appUrl: (env.APP_URL || '').replace(/\/$/, '') });
  const server = app.listen(Number(env.PORT) || 3000, () => console.log(`CyberSafe Écoles prête sur le port ${server.address().port}`));
  // Connexions persistantes : plus longues que celles du navigateur et du reverse proxy (Caddy, Nginx),
  // sinon le serveur coupe une connexion au moment où le client la réutilise (ECONNRESET sous forte charge).
  server.keepAliveTimeout = 65000; server.headersTimeout = 66000;
  const bye = () => { stopBackups(); stopMaintenance(); server.close(async () => { try { await db.close(); } catch {} process.exit(0); }); setTimeout(() => process.exit(0), 8000).unref(); };
  process.on('SIGTERM', bye); process.on('SIGINT', bye);
}
module.exports = { createApp };
