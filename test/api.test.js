'use strict';
// Tests de bout en bout de l'API (node --test). Aucune dépendance, aucune connexion à Stripe : le client Stripe est simulé,
// mais les webhooks sont vraiment signés et vérifiés par la bibliothèque officielle.
const testDb = require('./testdb');
const { testS3 } = testDb;
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Stripe = require('stripe');
const { createApp } = require('../server');
const { open, syncContent, backupNow } = require('../server/core/db');
const plans = require('../server/services/plans');

const WHSEC = 'whsec_test_secret';
const realStripe = new Stripe('sk_test_dummy');

function boot(extra = {}) {
  const calls = { checkout: [], portal: [], retrieve: [] };
  const subs = {};
  const stripe = {
    webhooks: realStripe.webhooks,
    checkout: { sessions: { create: async p => { calls.checkout.push(p); return { url: 'https://checkout.stripe.test/s/1' }; } } },
    billingPortal: { sessions: { create: async p => { calls.portal.push(p); return { url: 'https://portal.stripe.test/p/1' }; } } },
    subscriptions: { retrieve: async id => { calls.retrieve.push(id); return subs[id]; } }
  };
  const env = { JWT_SECRET: 'test-secret-test-secret', STRIPE_WEBHOOK_SECRET: WHSEC, REGISTER_LIMIT: '1000', CONTACT_EMAIL: 'contact@test.fr', UPLOAD_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'cs-up-')), ...testS3(), ...extra };
  const app = createApp({ env, db: testDb(), stripe });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const db = app.locals.db;
  // keepFirstLogin : garder l'obligation de changer le mot de passe (sinon le client de test la lève à la connexion).
  function client({ keepFirstLogin = false } = {}) {
    let cookie = '';
    const call = async (method, url, body, headers = {}) => {
      const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
      const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
      let data = null; try { data = await r.json(); } catch {}
      if (!keepFirstLogin && url === '/api/login' && r.ok && data?.must_change_password) await db.prepare('UPDATE users SET must_change_password=0 WHERE id=?').run(data.id);
      return { status: r.status, data, headers: r.headers };
    };
    const raw = async (method, url, body, headers = {}) => {
      const r = await fetch(base + url, { method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...headers }, body });
      const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
      const ct = r.headers.get('content-type') || '';
      if (ct.includes('json')) { let data = null; try { data = await r.json(); } catch {} return { status: r.status, data, headers: r.headers }; }
      const buf = Buffer.from(await r.arrayBuffer()); return { status: r.status, length: buf.length, body: buf, headers: r.headers };
    };
    return { get: async u => await call('GET', u), post: async (u, b = {}) => await call('POST', u, b), patch: async (u, b = {}) => await call('PATCH', u, b), del: async u => await call('DELETE', u), put: async (u, b = {}) => await call('PUT', u, b),
      postRaw: async (u, buf, headers) => await raw('POST', u, buf, headers), getRaw: async u => await raw('GET', u), cookie: () => cookie, clear: () => { cookie = ''; } };
  }
  async function webhook(event, { secret = WHSEC, sign = true } = {}) {
    const payload = JSON.stringify(event);
    const sig = sign ? Stripe.webhooks.generateTestHeaderString({ payload, secret }) : 'bad';
    const r = await fetch(base + '/api/stripe/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'stripe-signature': sig }, body: payload });
    return r.status;
  }
  const close = () => { clearInterval(app.locals.sweep); server.close(); };
  return { app, db, base, client, webhook, calls, subs, close };
}

async function school(ctx, tag = 'a', type = 'superieur') {
  const admin = ctx.client();
  // Supérieur : la formation est obligatoire ; par défaut, les classes créées par les tests sont en Cybersécurité.
  if (type === 'superieur') { const post = admin.post; admin.post = async (u, b = {}) => await post(u, u === '/api/classes' && !('specialite' in b) ? { ...b, specialite: 'cyber' } : b); }
  const r = await admin.post('/api/register-school', { school: `Établissement ${tag}`, type, name: 'Direction', email: `dir-${tag}@test.fr`, password: 'Phrase-solide-42' });
  assert.equal(r.status, 200);
  return { admin, schoolId: r.data.school_id };
}
const subEvent = (type, sub, created) => ({ id: 'evt_' + created + type, object: 'event', type, created, data: { object: sub } });
const makeSub = (id, schoolId, o = {}) => ({ id, object: 'subscription', status: 'active', customer: 'cus_1', cancel_at_period_end: false, metadata: { school_id: String(schoolId), plan: 'ecole' },
  items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 365 * 86400 }] }, ...o });

test('inscription, essai, connexion et déconnexion', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    const me = await admin.get('/api/me'); assert.equal(me.data.role, 'admin'); assert.equal(me.data.school, 'Établissement a'); assert.equal(me.data.school_type, 'superieur');
    const b = await admin.get('/api/billing'); assert.equal(b.data.state, 'trial'); assert.equal(b.data.allowed, true); assert.equal(b.data.limit, plans.TRIAL_MAX_STUDENTS);
    assert.equal((await ctx.client().post('/api/register-school', { school: 'X', type: 'superieur', name: 'Y', email: 'dir-a@test.fr', password: 'Phrase-solide-42' })).status, 409);
    assert.equal((await ctx.client().post('/api/register-school', { school: 'X', type: 'superieur', name: 'Y', email: 'pas-un-email', password: 'Phrase-solide-42' })).status, 400);
    assert.equal((await ctx.client().post('/api/register-school', { school: 'X', type: 'superieur', name: 'Y', email: 'z@test.fr', password: 'court' })).status, 400);
    const other = ctx.client();
    assert.equal((await other.post('/api/login', { email: 'DIR-A@test.fr ', password: 'Phrase-solide-42' })).status, 200, 'identifiant insensible à la casse');
    assert.equal((await ctx.client().post('/api/login', { email: 'dir-a@test.fr', password: 'faux' })).status, 401);
    assert.equal((await ctx.client().get('/api/me')).status, 401);
    await admin.post('/api/logout');
  } finally { ctx.close(); }
});

test('limitation des tentatives de connexion', async () => {
  const ctx = boot();
  try {
    await school(ctx);
    const c = ctx.client(); let last;
    for (let i = 0; i < 11; i++) last = await c.post('/api/login', { email: 'dir-a@test.fr', password: 'faux' + i });
    assert.equal(last.status, 429);
    assert.equal((await ctx.client().post('/api/login', { email: 'dir-a@test.fr', password: 'Phrase-solide-42' })).status, 429, 'même le bon mot de passe est refusé pendant le blocage');
  } finally { ctx.close(); }
});

test('parcours complet : classe, comptes, élève, quiz, tableau de bord', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'M. Durand', email: 'prof@test.fr', password: 'Phrase-solide-42' })).data;
    const cls = (await admin.post('/api/classes', { name: 'BTS SIO 1', level: 'superieur', teacher_id: teacher.id })).data;
    assert.equal((await admin.post('/api/classes', { name: 'X', level: 'inconnu' })).status, 400);
    const st = (await admin.post('/api/users', { role: 'student', name: 'Léa Martin', email: 'lea', class_id: cls.id })).data;
    assert.equal(st.login, 'lea'); assert.match(st.password, /^[A-Za-z2-9]{10}$/, 'mot de passe provisoire généré');
    assert.equal((await admin.post('/api/users', { role: 'student', name: 'Doublon', email: 'LEA' })).status, 409);

    const s = ctx.client();
    assert.equal((await s.post('/api/login', { email: 'lea', password: st.password })).status, 200);
    const P = require('../content/programmes'); const mods = (await s.get('/api/modules')).data; const NL = P.TRACKS.bts.cyber.length; assert.ok(NL >= 5); assert.equal(mods.length, NL); assert.ok(mods.every(m => m.level === 'superieur' && m.category));
    const m = (await s.get('/api/modules/' + mods[0].id)).data; assert.ok(m.steps.length >= 4); assert.equal(m.questions.length, require('../content').find(x => x.title === m.title).questions.length); assert.ok(m.steps.some(x => x.kind), 'le module contient un défi interactif');
    assert.ok(!JSON.stringify(m.questions).includes('"answer"'), 'les bonnes réponses du quiz ne sont pas envoyées avec la leçon');
    const other = async db => (await db.prepare('SELECT id FROM modules WHERE title=?').get(P.TRACKS.bts.iadata[0])).id;
    assert.equal((await s.get('/api/modules/' + (await other(ctx.db)))).status, 403, 'module d\'une autre formation refusé');
    assert.equal((await s.post(`/api/modules/${await other(ctx.db)}/submit`, { answers: {} })).status, 403);
    const q = m.questions[0]; const chk = (await s.post(`/api/modules/${m.id}/check`, { question_id: q.id, choice: 0 })).data;
    assert.equal(typeof chk.correct, 'boolean'); assert.ok(chk.explanation);
    const right = {}; for (const x of m.questions) right[x.id] = (await s.post(`/api/modules/${m.id}/check`, { question_id: x.id, choice: 0 })).data.answer;
    const sub = (await s.post(`/api/modules/${m.id}/submit`, { answers: right })).data; assert.equal(sub.score, m.questions.length);
    assert.equal((await s.get('/api/users')).status, 403, 'un élève n\'accède pas à l\'espace établissement');
    assert.equal((await s.get('/api/dashboard')).status, 403);

    const t = ctx.client(); await t.post('/api/login', { email: 'prof@test.fr', password: 'Phrase-solide-42' });
    const dash = (await t.get('/api/dashboard')).data; assert.equal(dash.length, 1);
    assert.deepEqual(dash[0].students.map(x => [x.name, x.modulesDone, x.modulesTotal, x.avgScore]), [['Léa Martin', 1, NL, 100]]);
    assert.equal(dash[0].completion, Math.round(100 / NL));
    await admin.post('/api/classes', { name: 'Classe sans prof', level: 'superieur' });
    assert.equal((await t.get('/api/dashboard')).data.length, 1, 'un enseignant ne voit que ses classes');
    assert.equal((await admin.get('/api/dashboard')).data.length, 2);
  } finally { ctx.close(); }
});

test('niveaux : plateforme réservée au supérieur', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    assert.equal((await ctx.client().post('/api/register-school', { school: 'X', name: 'Y', email: 'x@test.fr', password: 'Phrase-solide-42' })).status, 200, 'type facultatif : supérieur');
    for (const bad of ['lycee', 'college']) assert.equal((await ctx.client().post('/api/register-school', { school: 'X', type: bad, name: 'Y', email: bad + '@test.fr', password: 'Phrase-solide-42' })).status, 400, 'refusé : ' + bad);
    for (const bad of ['primaire', 'college', 'lycee']) assert.equal((await admin.post('/api/classes', { name: 'X', level: bad })).status, 400, 'niveau refusé : ' + bad);
    const l1 = (await admin.post('/api/classes', { name: 'Licence 1' })).data;
    assert.equal((await ctx.db.prepare('SELECT level FROM classes WHERE id=?').get(l1.id)).level, 'superieur');
    const levels = (await ctx.db.prepare('SELECT DISTINCT level FROM modules ORDER BY level').all()).map(r => r.level);
    assert.deepEqual(levels, ['superieur']);
    // une base existante avec d'anciens lycées et classes de lycée passe entièrement dans le supérieur au démarrage
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cs-')), 'old.db');
    const d = open(f); await d.prepare("INSERT INTO schools (name,type) VALUES ('Old','lycee')").run();
    await d.prepare("INSERT INTO classes (school_id,name,level) VALUES (1,'CE2','primaire'),(1,'Seconde','lycee'),(1,'L3','superieur')").run();
    await d.prepare("DELETE FROM meta WHERE key='superieur_only_v1'").run(); await d.close();
    const d2 = open(f);
    assert.deepEqual((await d2.prepare('SELECT level FROM classes ORDER BY id').all()).map(r => r.level), ['superieur', 'superieur', 'superieur']);
    assert.equal((await d2.prepare('SELECT type FROM schools').get()).type, 'superieur');
    await d2.close();
  } finally { ctx.close(); }
});
test('isolation entre établissements', async () => {
  const ctx = boot();
  try {
    const a = await school(ctx, 'a'), b = await school(ctx, 'b');
    const clsA = (await a.admin.post('/api/classes', { name: 'A1', level: 'superieur' })).data;
    const stA = (await a.admin.post('/api/users', { role: 'student', name: 'Élève A', email: 'eleve.a', class_id: clsA.id })).data;
    assert.equal((await b.admin.post('/api/users', { role: 'student', name: 'Intrus', email: 'intrus', class_id: clsA.id })).status, 400, 'classe d\'un autre établissement');
    assert.equal((await b.admin.del('/api/users/' + stA.id)).status, 404);
    assert.equal((await b.admin.post(`/api/users/${stA.id}/reset-password`)).status, 404);
    assert.equal((await b.admin.del('/api/classes/' + clsA.id)).status, 404);
    assert.equal((await b.admin.get('/api/classes')).data.length, 0);
  } finally { ctx.close(); }
});

test('import en masse, mots de passe, suppression', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    const cls = (await admin.post('/api/classes', { name: 'L1 A', level: 'superieur' })).data;
    const rows = [{ name: 'Léa Martin' }, { name: 'Léa Martin' }, { name: 'Noah Bernard', login: 'noah.b' }, { name: '' }, { name: 'Inès Petit', login: 'noah.b' }, { name: 'Zoé Éclair', login: 'ab' }];
    const r = (await admin.post('/api/users/import', { class_id: cls.id, rows })).data;
    assert.deepEqual(r.created.map(x => x.login), ['lea.martin', 'lea.martin2', 'noah.b']);
    assert.deepEqual(r.skipped.map(x => x.reason), ['Nom manquant', 'Identifiant déjà utilisé', 'Identifiant invalide']);
    assert.equal(new Set(r.created.map(x => x.password)).size, 3);
    const s = ctx.client(); assert.equal((await s.post('/api/login', { email: 'lea.martin2', password: r.created[1].password })).status, 200, 'les identifiants importés fonctionnent');
    assert.equal((await admin.post('/api/users/import', { class_id: cls.id, rows: [] })).status, 400);
    assert.equal((await admin.post('/api/users/import', { class_id: 999, rows: [{ name: 'X' }] })).status, 400);

    const users = (await admin.get('/api/users')).data; const lea = users.find(u => u.email === 'lea.martin');
    const reset = (await admin.post(`/api/users/${lea.id}/reset-password`)).data; assert.equal(reset.login, 'lea.martin');
    assert.equal((await ctx.client().post('/api/login', { email: 'lea.martin', password: r.created[0].password })).status, 401, 'ancien mot de passe invalide');
    const s2 = ctx.client(); assert.equal((await s2.post('/api/login', { email: 'lea.martin', password: reset.password })).status, 200);
    assert.equal((await s2.post('/api/password', { current: 'faux', next: 'nouveaumdp1' })).status, 400);
    assert.equal((await s2.post('/api/password', { current: reset.password, next: 'nouveaumdp1' })).status, 200);
    assert.equal((await ctx.client().post('/api/login', { email: 'lea.martin', password: 'nouveaumdp1' })).status, 200);

    const mod = (await s2.get('/api/modules')).data[0].id;
    await s2.post(`/api/modules/${mod}/submit`, { answers: {} });
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM progress WHERE user_id=?').get(lea.id)).n, 1);
    assert.equal((await admin.patch('/api/users/' + lea.id, { class_id: null })).status, 200);
    assert.equal((await admin.del('/api/users/' + lea.id)).status, 200);
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM progress WHERE user_id=?').get(lea.id)).n, 0, 'résultats supprimés avec le compte');
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM users WHERE id=?').get(lea.id)).n, 0);
    assert.equal((await admin.del('/api/classes/' + cls.id)).status, 200);
    const adminId = users.find(u => u.role === 'admin').id;
    assert.equal((await admin.del('/api/users/' + adminId)).status, 404, 'le compte établissement ne se supprime pas');
  } finally { ctx.close(); }
});

test('import d\'une liste de classe : classes créées et rangées par formation et niveau', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'u', 'superieur');
    const ex = (await admin.post('/api/classes', { name: 'Informatique Licence 2', level: 'superieur' })).data;
    const rows = [
      { name: 'KOUASSI Aya', classe: 'Informatique Licence 2' }, { name: 'Bamba Ali', classe: 'informatique licence 2' },
      { name: 'Traoré Awa', classe: 'Réseaux Master 1' }, { name: 'Yao Jean', classe: 'Informatique Licence 1', login: 'yjean' },
      { name: 'Koné Paul', classe: '' }, { name: 'Traoré Awa', classe: 'Réseaux Master 1' }];
    const dry = (await admin.post('/api/users/import', { rows, dry: true })).data;
    assert.deepEqual(dry.classes.map(c => [c.name, c.exists, c.count]), [['Informatique Licence 1', false, 1], ['Informatique Licence 2', true, 2], ['Réseaux Master 1', false, 2]]);
    assert.deepEqual(dry.skipped.map(s => s.reason), ['Classe manquante']); assert.equal(dry.homonyms.length, 1);
    assert.equal((await ctx.db.prepare("SELECT COUNT(*) n FROM users WHERE role='student'").get()).n, 0, 'l\'aperçu n\'enregistre rien');
    const r = (await admin.post('/api/users/import', { rows })).data;
    assert.equal(r.created.length, 5); assert.equal(r.new_classes, 2);
    const cls = (await admin.get('/api/classes')).data;
    assert.deepEqual(cls.map(c => c.name), ['Informatique Licence 1', 'Informatique Licence 2', 'Réseaux Master 1']);
    assert.equal(cls.find(c => c.id === ex.id).students, 2, 'classe existante réutilisée');
    assert.ok(cls.every(c => c.level === 'superieur'));
    const again = (await admin.post('/api/users/import', { rows: [{ name: 'Bamba Ali', classe: 'Informatique Licence 2' }] }));
    assert.equal(again.status, 400); assert.equal(again.data.skipped[0].reason, 'Déjà inscrit dans cette classe');
    assert.equal((await admin.post('/api/users/import', { rows: [{ name: 'Sans classe' }] })).status, 400);
  } finally { ctx.close(); }
});

test('limite d\'élèves pendant l\'essai', async () => {
  const old = plans.TRIAL_MAX_STUDENTS; plans.TRIAL_MAX_STUDENTS = 3;
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    const cls = (await admin.post('/api/classes', { name: 'C', level: 'superieur' })).data;
    assert.equal((await admin.post('/api/users', { role: 'student', name: 'A', email: 'aaa', class_id: cls.id })).status, 200);
    const r = await admin.post('/api/users/import', { class_id: cls.id, rows: [{ name: 'B' }, { name: 'C' }, { name: 'D' }] });
    assert.equal(r.status, 402); assert.equal(r.data.code, 'seat_limit');
    assert.equal((await ctx.db.prepare("SELECT COUNT(*) n FROM users WHERE role='student'").get()).n, 1, 'import refusé en entier');
    assert.equal((await admin.post('/api/users/import', { class_id: cls.id, rows: [{ name: 'B' }, { name: 'C' }] })).status, 200);
    assert.equal((await admin.post('/api/users', { role: 'student', name: 'Z', email: 'zzz', class_id: cls.id })).status, 402);
    assert.equal((await admin.post('/api/users', { role: 'teacher', name: 'Prof', email: 'prof1' })).status, 200, 'les enseignants ne comptent pas dans la limite');
  } finally { plans.TRIAL_MAX_STUDENTS = old; ctx.close(); }
});

test('fin d\'essai : accès bloqué, facturation toujours accessible', async () => {
  const ctx = boot();
  try {
    const { admin, schoolId } = await school(ctx);
    const cls = (await admin.post('/api/classes', { name: 'C', level: 'superieur' })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Léa', email: 'lea', class_id: cls.id })).data;
    const s = ctx.client(); await s.post('/api/login', { email: 'lea', password: st.password });
    assert.equal((await s.get('/api/modules')).status, 200);
    await ctx.db.prepare('UPDATE schools SET trial_ends_at=? WHERE id=?').run(new Date(Date.now() - 1000).toISOString(), schoolId);
    for (const r of [await s.get('/api/modules'), await admin.get('/api/dashboard'), await admin.get('/api/users'), await admin.post('/api/classes', { name: 'N', level: 'superieur' })]) {
      assert.equal(r.status, 402); assert.equal(r.data.code, 'subscription_required');
    }
    assert.equal((await admin.get('/api/me')).status, 200);
    const b = (await admin.get('/api/billing')).data; assert.equal(b.state, 'trial_expired'); assert.equal(b.allowed, false);
  } finally { ctx.close(); }
});

test('paiement Stripe : session, webhooks signés, renouvellement, annulation', async () => {
  const ctx = boot({ APP_URL: 'https://ecoles.example.com/' });
  try {
    const { admin, schoolId } = await school(ctx);
    const cls = (await admin.post('/api/classes', { name: 'C', level: 'superieur' })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Léa', email: 'lea', class_id: cls.id })).data;
    const s = ctx.client(); await s.post('/api/login', { email: 'lea', password: st.password });

    assert.equal((await ctx.client().post('/api/billing/checkout', { plan: 'ecole' })).status, 401);
    assert.equal((await s.post('/api/billing/checkout', { plan: 'ecole' })).status, 403, 'réservé à l\'établissement');
    assert.equal((await admin.post('/api/billing/checkout', { plan: 'inconnue' })).status, 400);
    assert.equal((await admin.post('/api/billing/checkout', { plan: 'academie' })).status, 400, 'formule sur devis : pas de paiement en ligne');
    assert.equal((await admin.post('/api/billing/portal')).status, 409, 'rien à gérer avant le premier abonnement');
    const co = await admin.post('/api/billing/checkout', { plan: 'ecole' }); assert.equal(co.status, 200); assert.equal(co.data.url, 'https://checkout.stripe.test/s/1');
    const p = ctx.calls.checkout[0];
    assert.equal(p.mode, 'subscription'); assert.equal(p.client_reference_id, String(schoolId)); assert.equal(p.customer_email, 'dir-a@test.fr');
    assert.equal(p.line_items[0].price_data.unit_amount, 39000); assert.equal(p.line_items[0].price_data.recurring.interval, 'year'); assert.equal(p.line_items[0].price_data.currency, 'eur');
    assert.equal(p.subscription_data.metadata.school_id, String(schoolId)); assert.equal(p.success_url, 'https://ecoles.example.com/?billing=success');

    // Webhooks : signature obligatoire
    const sub = makeSub('sub_1', schoolId); ctx.subs.sub_1 = sub;
    const completed = { id: 'evt_c', object: 'event', type: 'checkout.session.completed', created: 1000, data: { object: { mode: 'subscription', subscription: 'sub_1', customer: 'cus_1', client_reference_id: String(schoolId), metadata: { school_id: String(schoolId), plan: 'ecole' } } } };
    assert.equal(await ctx.webhook(completed, { sign: false }), 400, 'signature invalide refusée');
    assert.equal(await ctx.webhook(completed, { secret: 'whsec_autre' }), 400, 'mauvais secret refusé');
    assert.equal((await ctx.db.prepare('SELECT status FROM schools WHERE id=?').get(schoolId)).status, 'trial');
    assert.equal(await ctx.webhook(completed), 200);
    let b = (await admin.get('/api/billing')).data;
    assert.equal(b.state, 'active'); assert.equal(b.plan, 'ecole'); assert.equal(b.plan_name, 'École'); assert.equal(b.limit, 300); assert.equal(b.can_manage, true);
    assert.equal((await s.get('/api/modules')).status, 200);
    assert.equal((await admin.post('/api/billing/checkout', { plan: 'ecole' })).status, 409, 'déjà abonné');
    const po = await admin.post('/api/billing/portal'); assert.equal(po.status, 200); assert.equal(ctx.calls.portal[0].customer, 'cus_1');

    // Un événement plus ancien que le dernier appliqué est ignoré
    assert.equal(await ctx.webhook(subEvent('customer.subscription.updated', makeSub('sub_1', schoolId, { status: 'past_due' }), 500)), 200);
    assert.equal((await admin.get('/api/billing')).data.state, 'active');
    // Paiement en retard puis rétabli
    assert.equal(await ctx.webhook(subEvent('customer.subscription.updated', makeSub('sub_1', schoolId, { status: 'past_due' }), 2000)), 200);
    b = (await admin.get('/api/billing')).data; assert.equal(b.state, 'past_due'); assert.equal(b.allowed, true, 'accès conservé pendant la relance');
    assert.equal(await ctx.webhook(subEvent('customer.subscription.updated', makeSub('sub_1', schoolId, { cancel_at_period_end: true }), 3000)), 200);
    b = (await admin.get('/api/billing')).data; assert.equal(b.state, 'active'); assert.equal(b.cancel_at_period_end, true);
    assert.equal((await admin.post('/api/billing/checkout', { plan: 'etablissement' })).status, 200, 'on peut se réabonner quand l\'arrêt est programmé');

    // La fin d'un ANCIEN abonnement ne coupe pas l'actuel
    assert.equal(await ctx.webhook(subEvent('customer.subscription.deleted', makeSub('sub_ancien', schoolId, { status: 'canceled' }), 4000)), 200);
    assert.equal((await admin.get('/api/billing')).data.allowed, true);
    // Fin de l'abonnement actuel
    assert.equal(await ctx.webhook(subEvent('customer.subscription.deleted', makeSub('sub_1', schoolId, { status: 'canceled' }), 5000)), 200);
    b = (await admin.get('/api/billing')).data; assert.equal(b.state, 'canceled'); assert.equal(b.allowed, false);
    assert.equal((await s.get('/api/modules')).status, 402);
    // Nouvel abonnement identifié par le client Stripe, même sans métadonnées
    assert.equal(await ctx.webhook(subEvent('customer.subscription.created', makeSub('sub_2', schoolId, { metadata: {} }), 6000)), 200);
    assert.equal((await s.get('/api/modules')).status, 200);
    // Événement d'un autre type, ou pour un établissement inconnu : accepté sans effet
    assert.equal(await ctx.webhook(subEvent('invoice.paid', {}, 7000)), 200);
    assert.equal(await ctx.webhook(subEvent('customer.subscription.updated', makeSub('sub_x', 9999, { metadata: { school_id: '9999' }, customer: 'cus_inconnu' }), 8000)), 200);
  } finally { ctx.close(); }
});

test('accès après l\'échéance : délai de grâce puis blocage', async () => {
  const ctx = boot();
  try {
    const { admin, schoolId } = await school(ctx);
    const set = async end => await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', period_end=? WHERE id=?").run(new Date(end).toISOString(), schoolId);
    await set(Date.now() - 2 * 86400000); assert.equal((await admin.get('/api/dashboard')).status, 200, 'dans le délai de grâce');
    await set(Date.now() - (plans.GRACE_DAYS + 1) * 86400000); assert.equal((await admin.get('/api/dashboard')).status, 402);
    assert.equal((await admin.get('/api/billing')).data.state, 'expired');
  } finally { ctx.close(); }
});

test('formule : un établissement trop grand ne peut pas la choisir', async () => {
  const old = plans.PLANS[0].students; plans.PLANS[0].students = 1;
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    const cls = (await admin.post('/api/classes', { name: 'C', level: 'superieur' })).data;
    await admin.post('/api/users/import', { class_id: cls.id, rows: [{ name: 'A' }, { name: 'B' }] });
    const r = await admin.post('/api/billing/checkout', { plan: 'ecole' }); assert.equal(r.status, 409); assert.match(r.data.error, /2 étudiants/);
    assert.equal(ctx.calls.checkout.length, 0);
  } finally { plans.PLANS[0].students = old; ctx.close(); }
});

test('paiement non configuré : message clair, pas d\'accès gratuit', async () => {
  const ctx = (() => { const app = createApp({ env: { JWT_SECRET: 'test-secret-test-secret', REGISTER_LIMIT: '100' }, db: testDb(), stripe: null }); const server = app.listen(0); return { app, server, base: `http://127.0.0.1:${server.address().port}` }; })();
  try {
    const c = (() => { let cookie = ''; return async (m, u, b) => { const r = await fetch(ctx.base + u, { method: m, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: b ? JSON.stringify(b) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0]; return { status: r.status, data: await r.json().catch(() => null) }; }; })();
    await c('POST', '/api/register-school', { school: 'S', type: 'superieur', name: 'N', email: 'a@b.fr', password: 'Phrase-solide-42' });
    const r = await c('POST', '/api/billing/checkout', { plan: 'ecole' }); assert.equal(r.status, 503);
    assert.equal((await c('GET', '/api/billing')).data.can_pay, false);
    const w = await fetch(ctx.base + '/api/stripe/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); assert.equal(w.status, 503);
  } finally { clearInterval(ctx.app.locals.sweep); ctx.server.close(); }
});

test('page publique des tarifs', async () => {
  const ctx = boot();
  try {
    const d = (await ctx.client().get('/api/plans')).data;
    assert.deepEqual(d.plans.map(p => p.id), ['ecole', 'etablissement', 'academie']);
    assert.equal(d.plans[2].price_cents, null); assert.equal(d.plans[2].contact, true); assert.equal(d.trial_days, 30); assert.equal(d.contact_email, 'contact@test.fr');
    assert.ok(!JSON.stringify(d).includes('stripe'));
  } finally { ctx.close(); }
});

test('en-têtes de sécurité, santé, 404 et JSON invalide', async () => {
  const ctx = boot();
  try {
    const r = await fetch(ctx.base + '/api/plans');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.equal(r.headers.get('x-frame-options'), 'DENY'); assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.headers.get('x-powered-by'), null);
    assert.equal((await fetch(ctx.base + '/healthz')).status, 200);
    assert.equal((await (await fetch(ctx.base + '/api/health')).json()).status, 'ok');
    assert.equal((await ctx.client().get('/api/nimporte')).status, 404);
    const bad = await fetch(ctx.base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{pas du json' }); assert.equal(bad.status, 400);
    const home = await fetch(ctx.base + '/'); assert.equal(home.status, 200); assert.match(await home.text(), /CyberSafe/);
  } finally { ctx.close(); }
});

test('production : secret obligatoire', () => {
  assert.throws(() => createApp({ env: { NODE_ENV: 'production' }, db: testDb() }), /JWT_SECRET/);
  assert.throws(() => createApp({ env: { NODE_ENV: 'production', JWT_SECRET: 'court' }, db: testDb() }), /JWT_SECRET/);
  assert.throws(() => createApp({ env: { NODE_ENV: 'production', JWT_SECRET: 'un-secret-assez-long-1234-et-meme-plus' }, db: testDb() }), /APP_URL/, 'APP_URL obligatoire (liens des e-mails)');
  assert.throws(() => createApp({ env: { NODE_ENV: 'production', JWT_SECRET: 'un-secret-assez-long-1234-et-meme-plus', APP_URL: 'http://ecole.test' }, db: testDb() }), /APP_URL/, 'https exigé');
  const app = createApp({ env: { NODE_ENV: 'production', JWT_SECRET: 'un-secret-assez-long-1234-et-meme-plus', APP_URL: 'https://ecole.test' }, db: testDb() }); clearInterval(app.locals.sweep);
});

test('mise à jour des cours sans perdre les résultats, sauvegarde', async () => {
  const db = testDb();
  const mk = title => [{ level: 'superieur', title, summary: 's', icon: 'i', steps: [{ title: 'a', text: 'b' }], questions: [['Q ?', ['a', 'b'], 1, 'e']] },
    { level: 'superieur', title: 'Deux', summary: 's', icon: 'i', steps: [], questions: [['Q2 ?', ['a', 'b'], 0, 'e']] }];
  assert.equal(await syncContent(db, await mk('Un')), true); assert.equal(await syncContent(db, await mk('Un')), false, 'contenu inchangé : rien à faire');
  await db.exec("INSERT INTO schools (name) VALUES ('S'); INSERT INTO users (school_id,role,name,email,password_hash) VALUES (1,'student','E','e','x')");
  const m1 = (await db.prepare("SELECT id FROM modules WHERE position=1").get()).id, m2 = (await db.prepare("SELECT id FROM modules WHERE position=2").get()).id;
  await db.prepare('INSERT INTO progress (user_id,module_id,score,total) VALUES (1,?,1,1),(1,?,1,1)').run(m1, m2);
  assert.equal(await syncContent(db, await mk('Un (corrigé)')), true);
  assert.equal((await db.prepare('SELECT title FROM modules WHERE id=?').get(m1)).title, 'Un (corrigé)');
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM progress').get()).n, 2, 'résultats conservés');
  await syncContent(db, (await mk('Un')).slice(0, 1));
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM modules').get()).n, 1); assert.equal((await db.prepare('SELECT COUNT(*) n FROM progress').get()).n, 1, 'résultats du module retiré supprimés');
  if (db.kind !== 'sqlite') { assert.deepEqual(await backupNow(db, '/tmp'), { target: null, created: false }, 'PostgreSQL : sauvegardes de l\'hébergeur'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-'));
  const r1 = await backupNow(db, dir); assert.equal(r1.created, true); assert.equal((await backupNow(db, dir)).created, false);
  const copy = open(r1.target); assert.equal((await copy.prepare('SELECT COUNT(*) n FROM modules').get()).n, 1); await copy.close();
  for (let i = 1; i <= 9; i++) fs.writeFileSync(path.join(dir, `data-2020-01-0${i}.db`), 'x');
  await backupNow(db, dir, 7); assert.equal(fs.readdirSync(dir).length, 7, 'les 7 plus récentes sont conservées');
  fs.rmSync(dir, { recursive: true });
});

test('quiz final du niveau : tirage, correction, meilleur score, anti-triche', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'a', 'superieur');
    const cls = (await admin.post('/api/classes', { name: 'L1', level: 'superieur' })).data; assert.ok(cls.id, 'classe du supérieur créée');
    const st = (await admin.post('/api/users', { role: 'student', name: 'Zoé', email: 'zoe', class_id: cls.id })).data;
    const s = ctx.client(); await s.post('/api/login', { email: 'zoe', password: st.password });
    const ex = (await s.get('/api/exam')).data;
    assert.equal(ex.questions.length, 10); assert.equal(ex.best, null);
    assert.ok(!JSON.stringify(ex.questions).includes('"answer"'));
    const lv = await ctx.db.prepare('SELECT DISTINCT m.level FROM questions q JOIN modules m ON m.id=q.module_id WHERE q.id IN (' + ex.questions.map(q => q.id).join(',') + ')').all();
    assert.deepEqual(lv.map(r => r.level), ['superieur'], 'questions du niveau de la classe uniquement');
    const right = {}; for (const q of ex.questions) right[q.id] = (await ctx.db.prepare('SELECT answer FROM questions WHERE id=?').get(q.id)).answer;
    const r1 = (await s.post('/api/exam', { token: ex.token, answers: right })).data; assert.equal(r1.score, 10); assert.equal(r1.results.length, 10);
    const ex2 = (await s.get('/api/exam')).data;
    const r2 = (await s.post('/api/exam', { token: ex2.token, answers: {} })).data; assert.equal(r2.score, 0);
    assert.deepEqual([r2.best.best, r2.best.attempts], [10, 2], 'le meilleur score est conservé');
    assert.equal((await s.post('/api/exam', { token: 'faux', answers: right })).status, 400);
    const other = (await admin.post('/api/users', { role: 'student', name: 'Tom', email: 'tom', class_id: cls.id })).data;
    const t = ctx.client(); await t.post('/api/login', { email: 'tom', password: other.password });
    assert.equal((await t.post('/api/exam', { token: ex.token, answers: right })).status, 400, 'jeton d\'un autre élève refusé');
    assert.equal((await admin.get('/api/exam')).status, 403);
    const dash = (await admin.get('/api/dashboard')).data[0].students.find(x => x.name === 'Zoé');
    assert.equal(dash.exam, 100);
  } finally { ctx.close(); }
});

test('défis CTF : niveau, indices, drapeau, points, rang, jamais de solution envoyée', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    const cls = (await admin.post('/api/classes', { name: '2nde', level: 'superieur' })).data;
    const mk = async n => { const u = (await admin.post('/api/users', { role: 'student', name: n, email: n.toLowerCase(), class_id: cls.id })).data; const c = ctx.client(); await c.post('/api/login', { email: n.toLowerCase(), password: u.password }); return c; };
    const a = await mk('Alice'), b = await mk('Bruno');
    const list = (await a.get('/api/ctf')).data;
    const CT = require('../content/ctf'), cyberList = CT.forTrack('superieur', 'cyber');
    assert.equal(list.level, 'superieur'); assert.equal(list.challenges.length, cyberList.length, 'tronc commun + défis Cybersécurité'); assert.ok(list.challenges.every(c => c.level === 'superieur' && (c.tracks.includes('all') || c.tracks.includes('cyber'))));
    assert.ok(list.challenges.length >= 35); assert.equal(list.goal, 1200);
    const raw = JSON.stringify(list); assert.ok(!raw.includes('force_brute') && !raw.includes('check') && !raw.includes('solution'), 'aucun drapeau dans la réponse');
    assert.equal((await a.post('/api/ctf/d-xss/flag', { flag: '9' })).status, 404, 'défi d\'une autre formation (Développement) : inaccessible');
    assert.equal((await a.post('/api/ctf/l-cesar/flag', { flag: 'CS{x}' })).status, 404, 'les anciens défis du lycée n\'existent plus');
    assert.deepEqual((await a.post('/api/ctf/s-rot/flag', { flag: 'CS{mauvais}' })).data, { correct: false });
    const h = (await a.post('/api/ctf/s-chaine/hint')).data; assert.equal(h.hints.length, 1); assert.equal(h.worth, 80);
    const ok1 = (await a.post('/api/ctf/s-rot/flag', { flag: ' cs{FORCE_BRUTE_25_ESSAIS} ' })).data; assert.deepEqual([ok1.correct, ok1.points], [true, 75]); assert.ok(ok1.lesson);
    const ok2 = (await a.post('/api/ctf/s-chaine/flag', { flag: 'deux_couches_zero_secret' })).data; assert.equal(ok2.points, 80, 'un indice coûte 20 %');
    assert.equal((await a.post('/api/ctf/s-rot/flag', { flag: 'x' })).data.already, true);
    const after = (await a.get('/api/ctf')).data; assert.equal(after.points, 155); assert.equal(after.rank, 1); assert.equal(after.size, 2);
    assert.equal((await b.get('/api/ctf')).data.rank, 2);
    assert.equal((await a.get('/api/dashboard')).status, 403);
    const dash = (await admin.get('/api/dashboard')).data[0].students.find(x => x.name === 'Alice'); assert.equal(dash.ctf, 155);
    const preview = (await admin.get('/api/ctf?level=lycee')).data; assert.equal(preview.level, 'superieur', 'un seul parcours de défis'); assert.equal(preview.challenges.length, require('../content/ctf').CHALLENGES.length, 'la direction voit tout le catalogue');
    const pDev = (await admin.get('/api/ctf?class_id=' + cls.id)).data; assert.equal(pDev.challenges.length, require('../content/ctf').forTrack('superieur', 'cyber').length, 'catalogue filtré par classe');
    assert.equal((await admin.post('/api/ctf/s-rot/flag', { flag: 'x' })).status, 403, 'seuls les étudiants soumettent');
    for (let i = 0; i < 30; i++) await b.post('/api/ctf/s-ssh/flag', { flag: 'x' + i });
    assert.equal((await b.post('/api/ctf/s-ssh/flag', { flag: 'y' })).status, 429, 'limitation des tentatives');
    const all = require('../content/ctf').CHALLENGES; assert.ok(all.filter(c => c.level === 'superieur').length >= 60);
  } finally { ctx.close(); }
});

test('devoirs : création, statuts automatiques, réponse écrite, droits enseignant', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    const prof = (await admin.post('/api/users', { role: 'teacher', name: 'Prof', email: 'prof-d@test.fr', password: 'Phrase-solide-42' })).data;
    const cA = (await admin.post('/api/classes', { name: 'BTS A', level: 'superieur', teacher_id: prof.id })).data;
    const cB = (await admin.post('/api/classes', { name: 'B' })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Inès', email: 'ines', class_id: cA.id })).data;
    const t = ctx.client(); await t.post('/api/login', { email: 'prof-d@test.fr', password: 'Phrase-solide-42' });
    const s = ctx.client(); await s.post('/api/login', { email: 'ines', password: st.password });
    const P = require('../content/programmes');
    const mod = (await ctx.db.prepare('SELECT id FROM modules WHERE title=?').get(P.TRACKS.bts.cyber[0])).id;
    const supMod = (await ctx.db.prepare('SELECT id FROM modules WHERE title=?').get(P.TRACKS.bts.iadata[0])).id;
    const future = new Date(Date.now() + 7 * 864e5).toISOString(), past = new Date(Date.now() - 864e5).toISOString();
    assert.equal((await t.post('/api/assignments', { class_id: cB.id, title: 'X', kind: 'exam', due_at: future })).status, 400, 'pas la classe de ce prof');
    assert.equal((await t.post('/api/assignments', { class_id: cA.id, title: 'X', kind: 'module', ref: supMod, due_at: future })).status, 400, 'cours d\'une autre formation');
    const a1 = (await t.post('/api/assignments', { class_id: cA.id, title: 'Cours 1', kind: 'module', ref: mod, due_at: future })).data;
    await t.post('/api/assignments', { class_id: cA.id, title: 'Rédaction', kind: 'text', instructions: 'Explique le phishing', due_at: future });
    await t.post('/api/assignments', { class_id: cA.id, title: 'CTF César', kind: 'ctf', ref: 's-rot', due_at: past });
    let mine = (await s.get('/api/assignments')).data;
    assert.deepEqual(mine.map(a => a.status).sort(), ['late', 'todo', 'todo']);
    // faire le cours
    const m = (await s.get('/api/modules/' + mod)).data; await s.post(`/api/modules/${mod}/submit`, { answers: {} });
    const txt = mine.find(a => a.kind === 'text');
    assert.equal((await s.post(`/api/assignments/${txt.id}/submit`, { text: '' })).status, 400);
    assert.equal((await s.post(`/api/assignments/${txt.id}/submit`, { text: 'Le phishing est…' })).data.status, 'done');
    assert.equal((await s.post(`/api/assignments/${a1.id}/submit`, { text: 'x' })).status, 400, 'pas de texte pour un cours');
    await s.post('/api/ctf/s-rot/flag', { flag: 'CS{force_brute_25_essais}' });
    mine = (await s.get('/api/assignments')).data;
    assert.deepEqual(mine.map(a => [a.kind, a.status]).sort(), [['ctf', 'late_done'], ['module', 'done'], ['text', 'done']]);
    const list = (await t.get('/api/assignments')).data; assert.equal(list.length, 3); assert.ok(list.every(a => a.done === 1 && a.students === 1));
    const det = (await t.get('/api/assignments/' + txt.id)).data; assert.equal(det.students[0].answer, 'Le phishing est…');
    assert.equal((await s.get('/api/assignments/' + txt.id)).status, 200, 'un élève consulte un devoir de sa classe');
    assert.equal((await t.del('/api/assignments/' + a1.id)).status, 200);
    assert.equal((await s.get('/api/assignments')).data.length, 2);
    assert.ok(m.category);
  } finally { ctx.close(); }
});

test('notes, appréciation, signature et relevés PDF', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    const c = (await admin.post('/api/classes', { name: 'Terminale', level: 'superieur' })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Hugo Blanc', email: 'hugo', class_id: c.id })).data;
    const other = (await admin.post('/api/users', { role: 'student', name: 'Autre', email: 'autre', class_id: c.id })).data;
    const s = ctx.client(); await s.post('/api/login', { email: 'hugo', password: st.password });
    const mod = (await ctx.db.prepare("SELECT id FROM modules WHERE level='superieur' ORDER BY position LIMIT 1").get()).id;
    const qs = await ctx.db.prepare('SELECT id,answer FROM questions WHERE module_id=?').all(mod);
    const answers = {}; qs.forEach((q, i) => answers[q.id] = i < qs.length / 2 ? q.answer : 99);
    await s.post(`/api/modules/${mod}/submit`, { answers });
    let g = (await s.get('/api/grades')).data;
    assert.equal(g.courses.find(x => x.id === mod).note, 10); assert.equal(g.averages.courses, 10); assert.equal(g.averages.general, 10);
    assert.equal(g.averages.ctf, null, 'CTF non tenté : non noté');
    // réglages établissement + signature
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    assert.equal((await admin.put('/api/school', { name: 'Lycée Test', signature: 'data:text/html;base64,AAAA' })).status, 400);
    assert.equal((await admin.put('/api/school', { name: 'Lycée Test', city: 'Lyon', director_name: 'Mme Proviseure', director_title: 'La proviseure', signature: png })).status, 200);
    const sch = (await admin.get('/api/school')).data; assert.equal(sch.city, 'Lyon'); assert.ok(sch.signature.startsWith('data:image/png')); assert.match(sch.school_year, /^\d{4}-\d{4}$/);
    assert.equal((await s.get('/api/school')).status, 403);
    // appréciation
    assert.equal((await admin.put('/api/appreciations/' + st.id, { text: 'Bon début, à poursuivre.' })).status, 200);
    g = (await s.get('/api/grades')).data; assert.equal(g.appreciation, 'Bon début, à poursuivre.'); assert.equal(g.school.director_name, 'Mme Proviseure');
    // PDF élève, élève par le personnel, classe entière
    const pdf = async (cl, url) => { const r = await fetch(ctx.base + url, { headers: { Cookie: cl.cookie() } }); return { status: r.status, type: r.headers.get('content-type'), head: Buffer.from(await r.arrayBuffer()).subarray(0, 5).toString() }; };
    const p1 = await pdf(s, '/api/report/me.pdf'); assert.deepEqual([p1.status, p1.type, p1.head], [200, 'application/pdf', '%PDF-']);
    assert.equal((await pdf(admin, `/api/report/student/${st.id}.pdf`)).head, '%PDF-');
    assert.equal((await pdf(admin, `/api/report/class/${c.id}.pdf`)).head, '%PDF-');
    assert.equal((await pdf(s, `/api/report/student/${other.id}.pdf`)).status, 403, 'un élève ne télécharge pas le relevé d\'un autre');
    const prof = (await admin.post('/api/users', { role: 'teacher', name: 'P', email: 'p-x@test.fr', password: 'Phrase-solide-42' })).data;
    const t = ctx.client(); await t.post('/api/login', { email: 'p-x@test.fr', password: 'Phrase-solide-42' });
    assert.equal((await pdf(t, `/api/report/class/${c.id}.pdf`)).status, 404, 'enseignant non référent');
    assert.equal((await t.put('/api/appreciations/' + st.id, { text: 'x' })).status, 404);
    assert.ok(prof.id);
  } finally { ctx.close(); }
});

test('demandes de devis et espace propriétaire', async () => {
  const ctx = boot({ OWNER_TOKEN: 'jeton-proprietaire-1234567890' });
  try {
    const c = ctx.client();
    assert.equal((await c.post('/api/quote', { org: '', name: 'X', email: 'x@y.fr' })).status, 400);
    assert.equal((await c.post('/api/quote', { org: 'Région Test', name: 'Mme A', email: 'pas-un-mail' })).status, 400);
    const r = await c.post('/api/quote', { org: 'Rectorat de Test', name: 'Mme Achat', email: 'achat@rectorat.fr', phone: '01 02 03 04 05', type: 'mixte', students: '12000', message: '40 lycées et 2 universités' });
    assert.equal(r.status, 200); assert.ok(r.data.id);
    assert.equal((await c.get('/api/owner/quotes')).status, 401);
    const get = (tok) => fetch(ctx.base + '/api/owner/quotes', { headers: { Authorization: 'Bearer ' + tok } });
    assert.equal((await get('mauvais-jeton-mauvais-jeton')).status, 401);
    const list = await (await get('jeton-proprietaire-1234567890')).json();
    assert.equal(list.length, 1); assert.deepEqual([list[0].org, list[0].students, list[0].type, list[0].status], ['Rectorat de Test', 12000, 'mixte', 'nouveau']);
    const p = await fetch(ctx.base + '/api/owner/quotes/' + list[0].id, { method: 'PATCH', headers: { Authorization: 'Bearer jeton-proprietaire-1234567890', 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'contacté' }) });
    assert.equal(p.status, 200);
    const sinToken = boot(); try { assert.equal((await fetch(sinToken.base + '/api/owner/quotes')).status, 503); } finally { sinToken.close(); }
  } finally { ctx.close(); }
});

test('cours créés par l\'établissement : édition, publication, visibilité, droits', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx);
    const other = await school(ctx, 'b');
    const t1 = (await admin.post('/api/users', { role: 'teacher', name: 'Prof 1', email: 'p1@test.fr', password: 'Phrase-solide-42' })).data;
    await admin.post('/api/users', { role: 'teacher', name: 'Prof 2', email: 'p2@test.fr', password: 'Phrase-solide-42' });
    const cls = (await admin.post('/api/classes', { name: '2nde', teacher_id: t1.id })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Eva', email: 'eva', class_id: cls.id })).data;
    const login = async (e, p) => { const c = ctx.client(); await c.post('/api/login', { email: e, password: p }); return c; };
    const p1 = await login('p1@test.fr', 'Phrase-solide-42'), p2 = await login('p2@test.fr', 'Phrase-solide-42'), s = await login('eva', st.password);
    const base = (await s.get('/api/modules')).data.length;
    const course = { title: 'Le tableur au service de la classe', summary: 'Formules et graphiques', category: 'Bureautique', duration: 30,
      pages: [{ title: 'Les cellules', text: 'Une **cellule** se repère par sa colonne et sa ligne : `B3`.' }, { title: 'Les formules', text: '`=SOMME(B2:B10)`', tip: 'Une formule commence par =' }],
      questions: [{ text: 'Comment commence une formule ?', options: ['=', '#', '@'], answer: 0, explanation: 'Toujours par =.' }], published: false };
    assert.equal((await p1.post('/api/courses', { ...course, pages: [] })).status, 400);
    assert.equal((await p1.post('/api/courses', { ...course, questions: [{ text: 'Q', options: ['a'], answer: 0 }] })).status, 400);
    const id = (await p1.post('/api/courses', course)).data.id;
    assert.equal((await s.get('/api/modules')).data.length, base, 'brouillon invisible pour les élèves');
    assert.equal((await s.get('/api/modules/' + id)).status, 403);
    assert.equal((await p2.put('/api/courses/' + id, { ...course, published: true })).status, 403, 'un autre enseignant ne modifie pas');
    assert.equal((await p1.put('/api/courses/' + id, { ...course, published: true })).status, 200);
    const mods = (await s.get('/api/modules')).data; assert.equal(mods.length, base + 1);
    const mine = mods.find(m => m.id === id); assert.ok(mine.custom); assert.equal(mine.category, 'Bureautique');
    const m = (await s.get('/api/modules/' + id)).data; assert.equal(m.steps.length, 2); assert.ok(!JSON.stringify(m.questions).includes('"answer"'));
    const qid = m.questions[0].id; const sub = (await s.post(`/api/modules/${id}/submit`, { answers: { [qid]: 0 } })).data; assert.equal(sub.score, 1);
    const g = (await s.get('/api/grades')).data; assert.equal(g.courses.find(c => c.id === id).note, 20);
    // autre établissement : rien de visible
    assert.equal((await other.admin.get('/api/courses/' + id)).status, 404);
    const oMods = (await other.admin.get('/api/modules')).data; assert.ok(!oMods.some(x => x.id === id));
    // la direction peut tout gérer ; devoir sur ce cours puis suppression
    const list = (await admin.get('/api/courses')).data; assert.equal(list.length, 1); assert.equal(list[0].done, 1); assert.ok(list[0].editable);
    assert.equal((await admin.post('/api/assignments', { class_id: cls.id, title: 'Tableur', kind: 'module', ref: id, due_at: new Date(Date.now() + 864e5).toISOString() })).status, 200);
    assert.equal((await p2.del('/api/courses/' + id)).status, 403);
    assert.equal((await admin.del('/api/courses/' + id)).status, 200);
    assert.equal((await s.get('/api/modules')).data.length, base); assert.equal((await s.get('/api/assignments')).data.length, 0);
    // une resynchronisation du contenu commun ne touche pas aux cours d'établissement
    const id2 = (await p1.post('/api/courses', { ...course, published: true })).data.id;
    await ctx.db.prepare("DELETE FROM meta WHERE key='content_sig'").run(); await syncContent(ctx.db);
    assert.ok(await ctx.db.prepare('SELECT 1 FROM modules WHERE id=?').get(id2));
  } finally { ctx.close(); }
});

test('e-mails : bienvenue, mot de passe oublié, devis ; export des données', async () => {
  const { createMailer } = require('../server/core/mailer');
  const outbox = [];
  const transport = { sendMail: async m => { outbox.push(m); return { messageId: 'x' }; } };
  const env = { JWT_SECRET: 'test-secret-test-secret', REGISTER_LIMIT: '1000', APP_URL: 'https://ecoles.test', OWNER_EMAIL: 'moi@cybersafe.test' };
  const app = createApp({ env, db: testDb(), stripe: null, mailer: createMailer(env, { transport }) });
  const server = app.listen(0), base = `http://127.0.0.1:${server.address().port}`;
  const wait = () => new Promise(r => setTimeout(r, 30));
  const post = (u, b, ck) => fetch(base + u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(ck ? { Cookie: ck } : {}) }, body: JSON.stringify(b) });
  try {
    const r = await post('/api/register-school', { school: 'Lycée Mail', type: 'superieur', name: 'Mme Dir', email: 'dir@mail.test', password: 'Phrase-solide-42' });
    const ck = r.headers.get('set-cookie').split(';')[0]; await wait();
    assert.equal(outbox.length, 1); assert.equal(outbox[0].to, 'dir@mail.test'); assert.match(outbox[0].subject, /Bienvenue/); assert.match(outbox[0].html, /https:\/\/ecoles\.test\//);
    // mot de passe oublié : même réponse pour un compte inconnu, aucun e-mail
    assert.equal((await (await post('/api/password/forgot', { email: 'inconnu@mail.test' })).json()).ok, true); await wait();
    assert.equal(outbox.length, 1);
    await post('/api/password/forgot', { email: 'DIR@mail.test' }); await wait();
    const mail = outbox[1]; assert.match(mail.subject, /Réinitialisation/);
    const token = mail.text.match(/\?reset=([\w-]+)/)[1];
    assert.equal((await app.locals.db.prepare('SELECT token_hash FROM password_resets').get()).token_hash.length, 64, 'seule l\'empreinte du jeton est stockée');
    assert.equal((await post('/api/password/reset', { token: 'faux', password: 'nouveau-mdp-1' })).status, 400);
    assert.equal((await post('/api/password/reset', { token, password: 'court' })).status, 400);
    assert.equal((await post('/api/password/reset', { token, password: 'nouveau-mdp-1' })).status, 200);
    assert.equal((await post('/api/password/reset', { token, password: 'encore-un-mdp' })).status, 400, 'lien à usage unique');
    assert.equal((await post('/api/login', { email: 'dir@mail.test', password: 'Phrase-solide-42' })).status, 401);
    assert.equal((await post('/api/login', { email: 'dir@mail.test', password: 'nouveau-mdp-1' })).status, 200);
    // jeton expiré
    await post('/api/password/forgot', { email: 'dir@mail.test' }); await wait();
    const t2 = outbox[outbox.length - 1].text.match(/\?reset=([\w-]+)/)[1];
    await app.locals.db.prepare("UPDATE password_resets SET expires_at='2000-01-01T00:00:00.000Z'").run();
    assert.equal((await post('/api/password/reset', { token: t2, password: 'nouveau-mdp-2' })).status, 400, 'lien expiré');
    // devis : alerte au propriétaire + confirmation au demandeur
    const n = outbox.length;
    await post('/api/quote', { org: 'Rectorat', name: 'M. X', email: 'x@rectorat.test', message: '30 lycées' }); await wait();
    assert.deepEqual(outbox.slice(n).map(m => m.to).sort(), ['moi@cybersafe.test', 'x@rectorat.test']);
    assert.equal(outbox.slice(n).find(m => m.to === 'moi@cybersafe.test').replyTo, 'x@rectorat.test');
    // export
    const ck2 = (await post('/api/login', { email: 'dir@mail.test', password: 'nouveau-mdp-1' })).headers.get('set-cookie').split(';')[0];
    await post('/api/classes', { name: 'BTS SIO 1', specialite: 'cyber' }, ck2);
    await post('/api/users', { role: 'student', name: 'Léo', email: 'leo', class_id: 1 }, ck2);
    const ex = await fetch(base + '/api/export', { headers: { Cookie: ck2 } });
    assert.match(ex.headers.get('content-disposition'), /attachment; filename="export-Lycee-Mail-/);
    const data = await ex.json();
    assert.equal(data.format, 'cybersafe-ecoles-export'); assert.equal(data.classes.length, 1); assert.equal(data.users.length, 2);
    assert.ok(!JSON.stringify(data).includes('scrypt$'), 'aucune empreinte de mot de passe exportée');
    assert.equal((await fetch(base + '/api/export')).status, 401);
    assert.ok(ck);
  } finally { clearInterval(app.locals.sweep); server.close(); await app.locals.db.close(); }
});

test('e-mails : sans SMTP, rien ne casse', async () => {
  const { createMailer } = require('../server/core/mailer');
  const m = createMailer({});
  const log = console.log; console.log = () => {};
  try { assert.equal(m.configured, false); assert.deepEqual(await m.welcome('a@b.c', { name: 'A', school: 'S', type: 'superieur', url: 'http://x' }), { skipped: true }); }
  finally { console.log = log; }
  assert.equal(m.sent.length, 1);
});

test('paiement par virement : devis, PDF, encaissement, facture numérotée, accès d\'un an', async () => {
  const TOK = 'jeton-proprietaire-1234567890';
  const ctx = boot({ OWNER_TOKEN: TOK, COMPANY_NAME: 'CyberSafe Test SAS', COMPANY_SIREN: '123456789', COMPANY_ADDRESS: '1 rue du Test, 75000 Paris', BANK_IBAN: 'FR76 0000 0000 0000 0000 0000 000', COMPANY_VAT_EXEMPT: '1' });
  const own = (method, u, b) => fetch(ctx.base + u, { method, headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  try {
    const { admin, schoolId } = await school(ctx, 'vir');
    const other = await school(ctx, 'autre');
    // validations
    assert.equal((await admin.post('/api/billing/order', { plan: 'academie', billing_name: 'X', billing_address: 'Y' })).status, 400);
    assert.equal((await admin.post('/api/billing/order', { plan: 'ecole', billing_name: '', billing_address: 'Y' })).status, 400);
    assert.equal((await admin.post('/api/billing/order', { plan: 'ecole', billing_name: 'Lycée', billing_address: 'Y', siret: '123' })).status, 400);
    const r = await admin.post('/api/billing/order', { plan: 'ecole', billing_name: 'Lycée Jean Test', billing_address: '2 av. de l\'École\n69000 Lyon', siret: '123 456 789 00012', purchase_order: 'BC-2026-77', service_code: 'GESTIONNAIRE' });
    assert.equal(r.status, 200);
    const year = new Date().getFullYear();
    assert.equal(r.data.number, `D-${year}-0001`); assert.equal(r.data.status, 'pending'); assert.equal(r.data.amount_cents, 39000); assert.equal(r.data.siret, '12345678900012'); assert.equal(r.data.service_code, 'GESTIONNAIRE');
    // pas d'accès tant que le paiement n'est pas reçu ; la facture n'existe pas encore
    assert.equal((await admin.get('/api/billing')).data.state, 'trial');
    assert.equal((await admin.get(`/api/billing/orders/${r.data.id}/invoice.pdf`)).status, 409);
    const pdf = await fetch(ctx.base + `/api/billing/orders/${r.data.id}/quote.pdf`, { headers: { Cookie: admin.cookie() } });
    assert.equal(pdf.status, 200); assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.match(pdf.headers.get('content-disposition'), /devis-D-\d{4}-0001\.pdf/);
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
    // isolation : un autre établissement ne voit ni la commande ni ses documents
    assert.equal((await other.admin.get(`/api/billing/orders/${r.data.id}/quote.pdf`)).status, 404);
    assert.equal((await other.admin.get('/api/billing/orders')).data.orders.length, 0);
    // enseignant : pas d'accès à la facturation
    const t = (await admin.post('/api/users', { role: 'teacher', name: 'Prof', email: 'prof.vir' })).data;
    const tc = ctx.client(); await tc.post('/api/login', { email: 'prof.vir', password: t.password });
    assert.equal((await tc.get('/api/billing/orders')).status, 403);
    // deuxième devis puis annulation
    const r2 = await admin.post('/api/billing/order', { plan: 'etablissement', billing_name: 'Lycée Jean Test', billing_address: 'Lyon' });
    assert.equal(r2.data.number, `D-${year}-0002`);
    assert.equal((await admin.post(`/api/billing/orders/${r2.data.id}/cancel`)).status, 200);
    assert.equal((await admin.post(`/api/billing/orders/${r2.data.id}/cancel`)).status, 409);
    // propriétaire : liste, encaissement
    assert.equal((await fetch(ctx.base + '/api/owner/orders')).status, 401);
    const list = await (await own('GET', '/api/owner/orders')).json();
    assert.equal(list.length, 2); assert.equal(list[1].school_name, 'Établissement vir');
    const paid = await own('POST', `/api/owner/orders/${r.data.id}/paid`, {});
    assert.equal(paid.status, 200); const pd = await paid.json();
    assert.equal(pd.invoice_number, `F-${year}-0001`); assert.equal(pd.status, 'paid');
    assert.equal((await own('POST', `/api/owner/orders/${r.data.id}/paid`, {})).status, 409, 'pas de double encaissement');
    assert.equal((await own('POST', `/api/owner/orders/${r2.data.id}/paid`, {})).status, 409, 'commande annulée');
    const b = (await admin.get('/api/billing')).data;
    assert.equal(b.state, 'active'); assert.equal(b.plan, 'ecole'); assert.equal(b.limit, 300);
    const days = (Date.parse(b.ends_at) - Date.now()) / 864e5; assert.ok(days > 364 && days < 367, 'accès pour un an');
    const inv = await fetch(ctx.base + `/api/billing/orders/${r.data.id}/invoice.pdf`, { headers: { Cookie: admin.cookie() } });
    assert.equal(inv.status, 200); assert.match(inv.headers.get('content-disposition'), /facture-F-\d{4}-0001\.pdf/);
    assert.equal((await own('GET', `/api/owner/orders/${r.data.id}/invoice.pdf`)).status, 200);
    // renouvellement anticipé : la nouvelle année s'ajoute à l'échéance en cours
    const r3 = await admin.post('/api/billing/order', { plan: 'ecole', billing_name: 'Lycée Jean Test', billing_address: 'Lyon' });
    await own('POST', `/api/owner/orders/${r3.data.id}/paid`, {});
    const b2 = (await admin.get('/api/billing')).data;
    assert.ok((Date.parse(b2.ends_at) - Date.parse(b.ends_at)) / 864e5 > 364, 'année ajoutée à la suite');
    const ords = (await admin.get('/api/billing/orders')).data.orders;
    assert.equal(ords.find(o => o.id === r3.data.id).invoice_number, `F-${year}-0002`, 'numérotation continue');
    // export : les commandes y figurent
    assert.equal((await admin.get('/api/export')).data.orders.length, 3);
    const st = await (await own('GET', '/api/owner/stats')).json();
    assert.equal(st.orders.find(x => x.status === 'paid').cents, 78000);
  } finally { ctx.close(); }
});

test('pages légales : informations publiques configurables, jamais le RIB', async () => {
  const vide = boot();
  try {
    const L = (await vide.client().get('/api/legal')).data;
    assert.equal(L.complete, false); assert.equal(L.name, undefined); assert.equal(L.retentionDays, 30);
  } finally { vide.close(); }
  const env = { COMPANY_NAME: 'CyberSafe SAS', COMPANY_LEGAL_FORM: 'SAS', COMPANY_SIREN: '123456789', COMPANY_ADDRESS: 'Paris', COMPANY_DIRECTOR: 'M. X',
    CONTACT_EMAIL: 'c@x.fr', HOSTING_PROVIDER: 'Hébergeur', HOSTING_ADDRESS: 'Roubaix', DATA_LOCATION: 'France', COMPANY_COURT: 'Tribunal de commerce de Paris',
    BANK_IBAN: 'FR76SECRET', COMPANY_VAT_EXEMPT: 'oui', DATA_RETENTION_DAYS: '60' };
  const ctx = boot(env);
  try {
    const L = (await ctx.client().get('/api/legal')).data;
    assert.equal(L.complete, true); assert.equal(L.name, 'CyberSafe SAS'); assert.equal(L.vatExempt, true); assert.equal(L.retentionDays, 60);
    assert.ok(!JSON.stringify(L).includes('SECRET'), 'le RIB n\'est jamais public');
  } finally { ctx.close(); }
});

test('vérification de la configuration de production', () => {
  const { checkConfig } = require('../scripts/exploitation/check-config');
  const os2 = require('os');
  const vide = checkConfig({});
  assert.ok(vide.errors.some(e => /JWT_SECRET/.test(e)) && vide.errors.some(e => /APP_URL/.test(e)));
  const full = checkConfig({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(64), APP_URL: 'https://ecoles.exemple.fr', DB_FILE: path.join(os2.tmpdir(), 'cs-check', 'data.db'),
    STRIPE_SECRET_KEY: 'sk_live_abc', STRIPE_WEBHOOK_SECRET: 'whsec_abc', SMTP_HOST: 'smtp.exemple.fr', MAIL_FROM: 'a <a@b.fr>', CONTACT_EMAIL: 'c@b.fr', OWNER_TOKEN: 'o'.repeat(40),
    COMPANY_NAME: 'X', COMPANY_LEGAL_FORM: 'SAS', COMPANY_SIREN: '123 456 789', COMPANY_ADDRESS: 'Paris', COMPANY_DIRECTOR: 'M. X', HOSTING_PROVIDER: 'H', HOSTING_ADDRESS: 'A',
    DATA_LOCATION: 'France', COMPANY_COURT: 'Paris', COMPANY_VAT_EXEMPT: 'oui', BANK_IBAN: 'FR76 3000 6000 0112 3456 7890 189', FILES_KEY: 'a'.repeat(64) });
  assert.deepEqual(full.errors, []); assert.deepEqual(full.warnings, []);
  assert.ok(checkConfig({ STRIPE_SECRET_KEY: 'sk_live_x' }).errors.some(e => /vont ensemble/.test(e)));
  assert.ok(checkConfig({ APP_URL: 'http://x.fr' }).errors.some(e => /https/.test(e)));
  assert.ok(checkConfig({ BANK_IBAN: 'pas un iban' }).errors.some(e => /IBAN/.test(e)));
});

test('suppression d\'un établissement par sa direction : tout est effacé sauf les factures, les autres intacts', async () => {
  const TOK = 'jeton-proprietaire-1234567890';
  const ctx = boot({ OWNER_TOKEN: TOK });
  const own = (method, u, b) => fetch(ctx.base + u, { method, headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  try {
    const A = await school(ctx, 'supp'), B = await school(ctx, 'garde');
    const fill = async adm => {
      const c = (await adm.post('/api/classes', { name: 'C1', level: 'superieur' })).data;
      const st = (await adm.post('/api/users', { role: 'student', name: 'Élève', email: 'e' + Math.random().toString(36).slice(2, 8), class_id: c.id })).data;
      await adm.post('/api/assignments', { class_id: c.id, title: 'Devoir', kind: 'text', due_at: new Date(Date.now() + 864e5).toISOString() });
      await adm.post('/api/courses', { title: 'Mon cours', summary: 's', category: 'X', duration: 10, published: true, pages: [{ title: 'P', text: 'Texte' }], questions: [{ text: 'Q ?', options: ['a', 'b'], answer: 0 }] });
      const s = ctx.client(); await s.post('/api/login', { email: st.login || st.email, password: st.password });
      const m = (await s.get('/api/modules')).data[0]; await s.post(`/api/modules/${m.id}/submit`, { answers: {} });
      return { c, st };
    };
    const a = await fill(A.admin); await fill(B.admin);
    const o = (await A.admin.post('/api/billing/order', { plan: 'ecole', billing_name: 'Lycée supp', billing_address: 'Lyon' })).data;
    await own('POST', `/api/owner/orders/${o.id}/paid`, {});
    const count = async (t, sid) => (await ctx.db.prepare(`SELECT COUNT(*) n FROM ${t} WHERE school_id=?`).get(sid)).n;
    // contrôles
    assert.equal((await A.admin.del('/api/school')).status, 400, 'mot de passe requis');
    const del = (b) => fetch(ctx.base + '/api/school', { method: 'DELETE', headers: { 'Content-Type': 'application/json', Cookie: A.admin.cookie() }, body: JSON.stringify(b) });
    assert.equal((await del({ password: 'Phrase-solide-42', confirm: 'Autre nom' })).status, 400, 'nom à recopier');
    assert.equal((await del({ password: 'mauvais', confirm: 'Établissement supp' })).status, 400);
    const t = ctx.client(); const prof = (await A.admin.post('/api/users', { role: 'teacher', name: 'P', email: 'prof.supp' })).data;
    await t.post('/api/login', { email: 'prof.supp', password: prof.password });
    assert.equal((await t.del('/api/school')).status, 403, 'réservé à la direction');
    const r = await del({ password: 'Phrase-solide-42', confirm: '  établissement SUPP ' });
    assert.equal(r.status, 200);
    for (const tb of ['users', 'classes', 'assignments', 'modules']) assert.equal(await count(tb, A.schoolId), 0, tb + ' vidé');
    assert.equal((await ctx.db.prepare("SELECT COUNT(*) n FROM progress p WHERE p.user_id NOT IN (SELECT id FROM users)").get()).n, 0, 'aucune progression orpheline');
    assert.equal((await ctx.db.prepare("SELECT COUNT(*) n FROM submissions WHERE user_id NOT IN (SELECT id FROM users)").get()).n, 0);
    const sch = await ctx.db.prepare('SELECT * FROM schools WHERE id=?').get(A.schoolId);
    assert.equal(sch.status, 'deleted'); assert.equal(sch.director_name, null);
    const ord = await ctx.db.prepare('SELECT * FROM orders WHERE school_id=?').get(A.schoolId);
    assert.ok(ord.invoice_number, 'facture conservée'); assert.equal(ord.contact_email, null, 'e-mail de contact effacé');
    assert.equal((await own('GET', `/api/owner/orders/${o.id}/invoice.pdf`)).status, 200, 'facture toujours téléchargeable par le propriétaire');
    assert.equal((await ctx.client().post('/api/login', { email: 'dir-supp@test.fr', password: 'Phrase-solide-42' })).status, 401);
    assert.equal((await t.get('/api/modules')).status, 401, 'sessions des comptes supprimés invalides');
    assert.equal((await A.admin.get('/api/me')).status, 401, 'session de la direction invalide');
    // l'autre établissement est intact
    assert.ok((await count('users', B.schoolId)) >= 2); assert.equal(await count('modules', B.schoolId), 1); assert.equal((await B.admin.get('/api/dashboard')).status, 200);
    // l'adresse peut resservir
    assert.equal((await ctx.client().post('/api/register-school', { school: 'Nouveau', type: 'superieur', name: 'D', email: 'dir-supp@test.fr', password: 'Phrase-solide-42' })).status, 200);
    const owners = await (await own('GET', '/api/owner/schools')).json();
    assert.ok(!owners.some(x => x.id === A.schoolId), 'établissement supprimé absent de la liste');
  } finally { ctx.close(); }
});

test('suppression refusée tant qu\'un abonnement carte est en cours', async () => {
  const ctx = boot();
  try {
    const { admin, schoolId } = await school(ctx, 'carte');
    await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', stripe_subscription_id='sub_1', period_end=? WHERE id=?").run(new Date(Date.now() + 1e10).toISOString(), schoolId);
    const r = await fetch(ctx.base + '/api/school', { method: 'DELETE', headers: { 'Content-Type': 'application/json', Cookie: admin.cookie() }, body: JSON.stringify({ password: 'Phrase-solide-42', confirm: 'Établissement carte' }) });
    assert.equal(r.status, 409);
    assert.equal((await admin.get('/api/billing')).data.auto_renew, true);
  } finally { ctx.close(); }
});

test('maintenance : avertissement 7 jours avant, suppression après le délai, abonnés et payeurs Stripe épargnés', async () => {
  const { runMaintenance } = require('../server/services/purge');
  const ctx = boot();
  const sent = [];
  const mailer = { purgeWarning: async (to, o) => { sent.push({ to, ...o }); } };
  const DAY = 864e5, iso = ms => new Date(ms).toISOString();
  try {
    const old = await school(ctx, 'vieux'), soon = await school(ctx, 'bientot'), fresh = await school(ctx, 'actif'), stripeS = await school(ctx, 'stripe');
    const set = async (id, sql, ...a) => await ctx.db.prepare(`UPDATE schools SET ${sql} WHERE id=?`).run(...a, id);
    await set(old.schoolId, 'trial_ends_at=?', iso(Date.now() - 40 * DAY));                 // essai fini il y a 40 j → supprimé
    await set(soon.schoolId, 'trial_ends_at=?', iso(Date.now() - 26 * DAY));                // fin il y a 26 j → avertissement (suppression dans 4 j)
    await set(fresh.schoolId, "status='active', plan='ecole', period_end=?", iso(Date.now() + 100 * DAY));
    await set(stripeS.schoolId, "status='active', plan='ecole', period_end=?, stripe_subscription_id='sub_vivant'", iso(Date.now() - 60 * DAY));
    const stripe = { subscriptions: { retrieve: async () => ({ status: 'active' }) } };
    const r = await runMaintenance({ db: ctx.db, env: {}, mailer, stripe, appUrl: 'https://x.fr' });
    assert.deepEqual(r.deleted, [old.schoolId]);
    assert.deepEqual(r.warned, [soon.schoolId]); assert.equal(sent[0].to, 'dir-bientot@test.fr');
    assert.deepEqual(r.skipped, [stripeS.schoolId], 'abonné Stripe actif jamais supprimé');
    assert.equal((await ctx.db.prepare("SELECT status FROM schools WHERE id=?").get(old.schoolId)).status, 'deleted');
    assert.equal((await ctx.db.prepare("SELECT status FROM schools WHERE id=?").get(fresh.schoolId)).status, 'active');
    // pas de second avertissement pour la même date
    const r2 = await runMaintenance({ db: ctx.db, env: {}, mailer, stripe });
    assert.deepEqual(r2.warned, []); assert.equal(sent.length, 1);
    // la direction voit la date de suppression
    const b = (await soon.admin.get('/api/billing')).data;
    assert.ok(b.purge_at && Math.abs(Date.parse(b.purge_at) - (Date.now() + 4 * DAY)) < DAY);
    // désactivable
    await set(soon.schoolId, 'trial_ends_at=?', iso(Date.now() - 90 * DAY));
    assert.deepEqual((await runMaintenance({ db: ctx.db, env: { AUTO_PURGE: 'off' }, mailer, stripe })).deleted, []);
    // devis de plus de 3 ans sans suite effacés, gagnés conservés
    await ctx.db.prepare("INSERT INTO quotes (org,name,email,status,created_at) VALUES ('A','a','a@a.fr','perdu','2022-01-01 10:00:00'),('B','b','b@b.fr','gagné','2022-01-01 10:00:00'),('C','c','c@c.fr','nouveau',CURRENT_TIMESTAMP)").run();
    const r3 = await runMaintenance({ db: ctx.db, env: {}, mailer, stripe });
    assert.equal(r3.quotes, 1); assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM quotes').get()).n, 2);
  } finally { ctx.close(); }
});

test('propriétaire : pilotes (essai prolongé, limite d\'élèves), accès offert, note', async () => {
  const TOK = 'jeton-proprietaire-1234567890';
  const ctx = boot({ OWNER_TOKEN: TOK });
  const own = (method, u, b) => fetch(ctx.base + u, { method, headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  try {
    const { admin, schoolId } = await school(ctx, 'pilote');
    assert.equal((await fetch(ctx.base + '/api/owner/schools')).status, 401);
    let list = await (await own('GET', '/api/owner/schools')).json();
    assert.equal(list.length, 1); assert.equal(list[0].state, 'trial'); assert.equal(list[0].limit, 50); assert.equal(list[0].admin_email, 'dir-pilote@test.fr');
    // essai terminé → rouvert pour 60 jours avec 120 élèves
    await ctx.db.prepare('UPDATE schools SET trial_ends_at=? WHERE id=?').run(new Date(Date.now() - 1000).toISOString(), schoolId);
    assert.equal((await admin.get('/api/dashboard')).status, 402);
    assert.equal((await own('POST', `/api/owner/schools/${schoolId}/trial`, { days: 400 })).status, 400);
    assert.equal((await own('POST', `/api/owner/schools/${schoolId}/trial`, {})).status, 400);
    const t = await own('POST', `/api/owner/schools/${schoolId}/trial`, { days: 60, limit: 120 });
    assert.equal(t.status, 200); const tb = await t.json();
    assert.equal(tb.state, 'trial'); assert.equal(tb.limit, 120);
    assert.ok(Math.abs(Date.parse(tb.ends_at) - Date.now() - 60 * 864e5) < 864e5);
    assert.equal((await admin.get('/api/dashboard')).status, 200, 'accès rétabli');
    const c = (await admin.post('/api/classes', { name: 'Pilote', level: 'superieur' })).data;
    const imp = await admin.post('/api/users/import', { class_id: c.id, rows: Array.from({ length: 60 }, (_, i) => ({ name: `Élève Pilote ${i}` })) });
    assert.equal(imp.status, 200, 'plus de 50 élèves autorisés pendant le pilote');
    // accès offert 3 mois
    assert.equal((await own('POST', `/api/owner/schools/${schoolId}/grant`, { plan: 'academie', months: 3 })).status, 400);
    const g = await (await own('POST', `/api/owner/schools/${schoolId}/grant`, { plan: 'etablissement', months: 3 })).json();
    assert.equal(g.state, 'active'); assert.equal(g.plan, 'etablissement'); assert.equal(g.auto_renew, false);
    assert.equal((await own('POST', `/api/owner/schools/${schoolId}/trial`, { days: 10 })).status, 409, 'pas d\'essai par-dessus un abonnement');
    const b = (await admin.get('/api/billing')).data; assert.equal(b.auto_renew, false); assert.equal(b.purge_at, null);
    // un virement payé ensuite s'ajoute à la suite de l'accès offert
    const o = (await admin.post('/api/billing/order', { plan: 'etablissement', billing_name: 'Lycée pilote', billing_address: 'Paris' })).data;
    await own('POST', `/api/owner/orders/${o.id}/paid`, {});
    const b2 = (await admin.get('/api/billing')).data;
    assert.ok((Date.parse(b2.ends_at) - Date.parse(b.ends_at)) / 864e5 > 364);
    // note interne
    assert.equal((await own('PUT', `/api/owner/schools/${schoolId}/note`, { note: 'Pilote SNT, Mme X' })).status, 200);
    list = await (await own('GET', '/api/owner/schools')).json(); assert.equal(list[0].note, 'Pilote SNT, Mme X');
    assert.equal((await own('POST', '/api/owner/schools/9999/grant', { plan: 'ecole', months: 1 })).status, 404);
  } finally { ctx.close(); }
});

test('un compte supprimé perd sa session immédiatement', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'sess');
    const c = (await admin.post('/api/classes', { name: 'C', level: 'superieur' })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Léo', email: 'leo.sess', class_id: c.id })).data;
    const s = ctx.client(); await s.post('/api/login', { email: 'leo.sess', password: st.password });
    assert.equal((await s.get('/api/modules')).status, 200);
    assert.equal((await admin.del('/api/users/' + st.id)).status, 200);
    assert.equal((await s.get('/api/modules')).status, 401);
  } finally { ctx.close(); }
});

/* ═════════ Itération « comme Moodle » ═════════ */
async function classe(ctx, tag, type = 'superieur') {
  const A = await school(ctx, tag, type);
  const tRes = (await A.admin.post('/api/users', { role: 'teacher', name: 'Prof ' + tag, email: 'prof.' + tag })).data;
  const c = (await A.admin.post('/api/classes', { name: 'Classe ' + tag, level: type, teacher_id: tRes.id })).data;
  const st = (await A.admin.post('/api/users', { role: 'student', name: 'Élève ' + tag, email: 'eleve.' + tag, class_id: c.id })).data;
  const t = ctx.client(); await t.post('/api/login', { email: 'prof.' + tag, password: tRes.password });
  const s = ctx.client(); await s.post('/api/login', { email: 'eleve.' + tag, password: st.password });
  return { ...A, t, s, classId: c.id, studentId: st.id, teacherId: tRes.id };
}

test('mot de passe : changement obligatoire à la première connexion, puis à tout moment', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'mdp');
    assert.equal((await admin.get('/api/me')).data.must_change_password, false, 'la direction a choisi son mot de passe');
    const c = (await admin.post('/api/classes', { name: 'C', level: 'superieur' })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Inès', email: 'ines.mdp', class_id: c.id })).data;
    const s = ctx.client({ keepFirstLogin: true });
    const lg = await s.post('/api/login', { email: 'ines.mdp', password: st.password });
    assert.equal(lg.data.must_change_password, true);
    const blocked = await s.get('/api/modules');
    assert.equal(blocked.status, 403); assert.equal(blocked.data.code, 'password_change_required');
    assert.equal((await s.get('/api/me')).data.must_change_password, true);
    const ch = async b => await s.post('/api/change-password', b);
    assert.equal((await ch({ currentPassword: 'faux', newPassword: 'nouveau-mdp-1', confirmPassword: 'nouveau-mdp-1' })).status, 400);
    assert.equal((await ch({ currentPassword: st.password, newPassword: 'court', confirmPassword: 'court' })).status, 400);
    assert.match((await ch({ currentPassword: st.password, newPassword: 'nouveau-mdp-1', confirmPassword: 'autre-mdp-1' })).data.error, /confirmation/);
    assert.equal((await ch({ currentPassword: st.password, newPassword: st.password, confirmPassword: st.password })).status, 400, 'doit être différent');
    assert.equal((await ch({ currentPassword: st.password, newPassword: 'nouveau-mdp-1', confirmPassword: 'nouveau-mdp-1' })).status, 200);
    assert.equal((await s.get('/api/modules')).status, 200, 'accès libéré');
    assert.equal((await s.get('/api/me')).data.must_change_password, false);
    // la direction réinitialise : nouvelle obligation
    const r = (await admin.post(`/api/users/${st.id}/reset-password`)).data;
    const s2 = ctx.client({ keepFirstLogin: true }); await s2.post('/api/login', { email: 'ines.mdp', password: r.password });
    assert.equal((await s2.get('/api/assignments')).status, 403);
    // import en masse : aussi obligatoire
    const imp = (await admin.post('/api/users/import', { class_id: c.id, rows: [{ name: 'Paul Import' }] })).data.created[0];
    const s3 = ctx.client({ keepFirstLogin: true }); assert.equal((await s3.post('/api/login', { email: imp.login, password: imp.password })).data.must_change_password, true);
  } finally { ctx.close(); }
});

test('visibilité des cours par classe (style Moodle) et séparation stricte des niveaux', async () => {
  const ctx = boot();
  try {
    const L = await classe(ctx, 'vis');
    const other = await classe(ctx, 'vis2');   // autre établissement
    const mods = (await L.s.get('/api/modules')).data, m = mods[0];
    assert.ok(mods.every(x => x.level === 'superieur'));
    // l'enseignant masque le cours pour sa classe
    assert.equal((await L.t.patch(`/api/modules/${m.id}/visibility`, { visible: 'non', class_id: L.classId })).status, 400);
    assert.equal((await other.t.patch(`/api/modules/${m.id}/visibility`, { visible: false, class_id: L.classId })).status, 404, 'pas la classe d\'un autre établissement');
    const r = await L.t.patch(`/api/modules/${m.id}/visibility`, { visible: false, class_id: L.classId });
    assert.equal(r.status, 200); assert.deepEqual(r.data.classes, [L.classId]);
    const staffView = (await L.t.get('/api/modules?class_id=' + L.classId)).data;
    assert.equal(staffView.find(x => x.id === m.id).visible, false);
    assert.ok(!(await L.s.get('/api/modules')).data.some(x => x.id === m.id), 'absent de la liste élève');
    assert.equal((await L.s.get('/api/modules/' + m.id)).status, 403);
    assert.equal((await L.s.post(`/api/modules/${m.id}/submit`, { answers: {} })).status, 403);
    assert.equal((await L.s.post(`/api/modules/${m.id}/exercises/0`, { answer: 'x' })).status, 403);
    assert.ok(!(await L.s.get('/api/docs')).data.some(x => x.id === m.id));
    const qids = new Set((await ctx.db.prepare('SELECT id FROM questions WHERE module_id=?').all(m.id)).map(q => q.id));
    for (let i = 0; i < 5; i++) assert.ok(!(await L.s.get('/api/exam')).data.questions.some(q => qids.has(q.id)), 'quiz final sans le cours masqué');
    assert.equal((await L.t.post('/api/assignments', { class_id: L.classId, title: 'D', kind: 'module', ref: m.id, due_at: '2030-01-01' })).status, 400);
    // la direction peut tout réafficher d'un coup (toutes les classes du niveau)
    const a = await L.admin.patch(`/api/modules/${m.id}/visibility`, { visible: true });
    assert.equal(a.status, 200); assert.ok(a.data.classes.includes(L.classId));
    assert.equal((await L.s.get('/api/modules/' + m.id)).status, 200);
    // formations : un étudiant en cybersécurité n'accède jamais à un cours d'une autre formation
    const P = require('../content/programmes');
    const autre = (await ctx.db.prepare('SELECT id FROM modules WHERE title=? AND school_id IS NULL').get(P.TRACKS.master.iadata[0])).id;
    assert.equal((await L.s.get('/api/modules/' + autre)).status, 403);
    assert.equal((await L.s.post(`/api/modules/${autre}/exercises/0`, { answer: '1' })).status, 403);
    assert.equal((await L.s.post(`/api/modules/${autre}/submit`, { answers: {} })).status, 403);
    assert.equal((await L.t.post('/api/assignments', { class_id: L.classId, title: 'D', kind: 'module', ref: autre, due_at: '2030-01-01' })).status, 400, 'devoir hors formation refusé');
  } finally { ctx.close(); }
});

test('exercices sous chaque cours : corrigés côté serveur, réponses enregistrées', async () => {
  const ctx = boot();
  try {
    const S = await classe(ctx, 'exo', 'superieur');
    const m = (await S.s.get('/api/modules')).data.find(x => /Réseaux 1/.test(x.title));
    const det = (await S.s.get('/api/modules/' + m.id)).data;
    const ex = det.steps.find(x => x.kind === 'exercises');
    assert.ok(ex.items.length >= 3);
    assert.ok(ex.items.every(x => x.answer === undefined && x.solution === undefined), 'ni réponse ni correction envoyées à l\'avance');
    const i = ex.items.findIndex(x => x.kind === 'num' && /\/27/.test(x.q));
    const ko = (await S.s.post(`/api/modules/${m.id}/exercises/${i}`, { answer: '32' })).data;
    assert.equal(ko.correct, false); assert.equal(ko.solution, undefined);
    const ok = (await S.s.post(`/api/modules/${m.id}/exercises/${i}`, { answer: '30' })).data;
    assert.equal(ok.correct, true); assert.ok(ok.solution.length > 10);
    const t = ex.items.findIndex(x => x.kind === 'text' && /diffusion/.test(x.q));
    assert.equal((await S.s.post(`/api/modules/${m.id}/exercises/${t}`, { answer: ' 192.168.10.127. ' })).data.correct, true, 'texte normalisé');
    assert.ok((await S.s.post(`/api/modules/${m.id}/exercises/0`, { reveal: true })).data.solution);
    assert.equal((await S.s.post(`/api/modules/${m.id}/exercises/99`, { answer: '1' })).status, 404);
    assert.equal((await S.s.post(`/api/modules/${m.id}/exercises/0`, { answer: '' })).status, 400);
    const again = (await S.s.get('/api/modules/' + m.id)).data.steps.find(x => x.kind === 'exercises').items;
    assert.equal(again[i].saved.correct, true); assert.equal(again[i].saved.answer, '30');
    assert.equal((await S.t.get('/api/modules/' + m.id)).data.steps.find(x => x.kind === 'exercises').items[i].answer, 30, 'l\'enseignant voit le corrigé');
    const g = (await S.t.get('/api/reports/student/' + S.studentId)).data;
    assert.equal(g.courses.find(c => c.id === m.id).exercises, 2);
  } finally { ctx.close(); }
});

test('devoirs : barème, notation avec commentaire, verrouillage, réouverture, moyennes et évolution', async () => {
  const ctx = boot();
  try {
    const L = await classe(ctx, 'dev');
    const autre = await classe(ctx, 'dev2');
    assert.equal((await L.t.post('/api/assignments', { class_id: L.classId, title: 'Exposé', kind: 'text', due_at: '2030-01-01', max_score: 0 })).status, 400);
    const a = (await L.t.post('/api/assignments', { class_id: L.classId, title: 'Exposé phishing', kind: 'text', due_at: '2030-01-01', max_score: 10 })).data;
    assert.equal((await L.s.post(`/api/assignments/${a.id}/submit`, { content: 'Ma réponse' })).status, 200);
    const mine = (await L.s.get('/api/assignments/' + a.id)).data;
    assert.equal(mine.answer, 'Ma réponse'); assert.equal(mine.grade, null); assert.equal(mine.max_score, 10);
    assert.equal((await L.t.post(`/api/assignments/${a.id}/grade`, { student_id: L.studentId, score: 11 })).status, 400, 'au-dessus du barème');
    assert.equal((await autre.t.post(`/api/assignments/${a.id}/grade`, { student_id: L.studentId, score: 5 })).status, 404, 'pas son devoir');
    assert.equal((await L.t.post(`/api/assignments/${a.id}/grade`, { student_id: autre.studentId, score: 5 })).status, 404, 'élève hors classe');
    const g = await L.t.post(`/api/assignments/${a.id}/grade`, { student_id: L.studentId, score: '7,5', feedback: 'Bonne structure, sources à citer.' });
    assert.equal(g.status, 200); assert.equal(g.data.grade.on20, 15);
    const seen = (await L.s.get('/api/assignments')).data[0];
    assert.equal(seen.grade.score, 7.5); assert.equal(seen.grade.feedback, 'Bonne structure, sources à citer.');
    // tentative unique : l'élève ne peut pas renvoyer sa réponse
    assert.equal((await L.s.post(`/api/assignments/${a.id}/submit`, { text: 'modif' })).status, 409, 'une seule tentative');
    const rep = (await L.s.get('/api/reports/me')).data;
    assert.equal(rep.averages.homework, 15); assert.equal(rep.averages.general, 15);
    assert.equal(rep.homework[0].feedback, 'Bonne structure, sources à citer.');
    assert.equal(rep.history.length, 1); assert.equal(rep.history[0].general, 15);
    assert.equal((await L.t.get('/api/assignments')).data[0].graded, 1);
    const dash = (await L.t.get('/api/dashboard')).data[0];
    assert.equal(dash.students[0].average, 15); assert.equal(dash.students[0].homework, 15); assert.equal(dash.average, 15);
    // réouverture de la note par l'enseignant : la moyenne redevient vide, mais l'élève reste verrouillé (tentative unique)
    assert.equal((await L.t.del(`/api/assignments/${a.id}/grade/${L.studentId}`)).status, 200);
    assert.equal((await L.s.post(`/api/assignments/${a.id}/submit`, { text: 'Version corrigée' })).status, 409, 'toujours une seule tentative après réouverture');
    assert.equal((await L.s.get('/api/reports/me')).data.averages.homework, null);
  } finally { ctx.close(); }
});

test('bulletins : appréciations par période (trimestres / semestres), PDF par période', async () => {
  const ctx = boot();
  try {
    const L = await classe(ctx, 'bul'), S = await classe(ctx, 'bulsup', 'superieur'), X = await classe(ctx, 'bulx');
    assert.deepEqual((await S.t.get('/api/reports/periods')).data.periods, ['Semestre 1', 'Semestre 2', 'Année'], 'semestres par défaut');
    await L.admin.put('/api/school', { name: 'Établissement bul', period_scheme: 'trimestres' });
    assert.deepEqual((await L.t.get('/api/reports/periods')).data.periods, ['Trimestre 1', 'Trimestre 2', 'Trimestre 3', 'Année'], 'trimestres au choix');
    assert.equal((await L.t.post('/api/reports', { student_id: L.studentId, period: 'Semestre 9', comment: 'x' })).status, 400);
    assert.equal((await X.t.post('/api/reports', { student_id: L.studentId, period: 'Trimestre 1', comment: 'x' })).status, 404, 'pas son élève');
    assert.equal((await L.s.post('/api/reports', { student_id: L.studentId, period: 'Trimestre 1', comment: 'x' })).status, 403);
    await L.t.post('/api/reports', { student_id: L.studentId, period: 'Trimestre 2', comment: 'Progrès nets ce trimestre.' });
    await L.t.post('/api/reports', { student_id: L.studentId, period: 'Trimestre 1', comment: 'Bon début.' });
    const me = (await L.s.get('/api/reports/me')).data;
    assert.deepEqual(me.comments.map(c => c.period), ['Trimestre 1', 'Trimestre 2'], 'triées dans l\'ordre des périodes');
    assert.equal(me.appreciation, 'Progrès nets ce trimestre.'); assert.equal(me.appreciation_period, 'Trimestre 2');
    await L.t.post('/api/reports', { student_id: L.studentId, period: 'Trimestre 1', comment: '' });
    assert.equal((await L.t.get('/api/reports/student/' + L.studentId)).data.comments.length, 1, 'commentaire vide = supprimé');
    // ancienne route : période « Année »
    await L.t.put('/api/appreciations/' + L.studentId, { text: 'Bilan annuel.' });
    assert.ok((await L.s.get('/api/reports/me')).data.comments.some(c => c.period === 'Année' && c.text === 'Bilan annuel.'));
    const pdf = await fetch(ctx.base + `/api/report/student/${L.studentId}.pdf?period=${encodeURIComponent('Trimestre 2')}`, { headers: { Cookie: L.t.cookie() } });
    assert.equal(pdf.status, 200); assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
    // la direction choisit les semestres
    assert.equal((await L.admin.put('/api/school', { name: 'Établissement bul', period_scheme: 'quinzaines' })).status, 400);
    await L.admin.put('/api/school', { name: 'Établissement bul', period_scheme: 'semestres' });
    assert.deepEqual((await L.t.get('/api/reports/periods')).data.periods, ['Semestre 1', 'Semestre 2', 'Année']);
    assert.equal((await L.admin.get('/api/school')).data.period_scheme, 'semestres');
  } finally { ctx.close(); }
});

test('migration : les anciennes appréciations deviennent l\'appréciation « Année »', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cs-mig-')), 'data.db');
  const db = open(file);
  await db.exec("INSERT INTO schools (id,name) VALUES (1,'S'); INSERT INTO users (id,school_id,role,name,email,password_hash) VALUES (5,1,'student','E','e','h'); INSERT INTO appreciations (user_id,text) VALUES (5,'Ancienne appréciation');");
  await db.exec("DELETE FROM meta WHERE key='report_comments_v1'"); await db.close();
  const db2 = open(file);
  assert.deepEqual({ ...(await db2.prepare('SELECT period,text FROM report_comments WHERE user_id=5').get()) }, { period: 'Année', text: 'Ancienne appréciation' });
  await db2.close();
});

/* ═════════ Plusieurs enseignants par classe, cours PDF ═════════ */
test('classes : plusieurs enseignants, droits de chacun, compatibilité teacher_id', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'multi');
    const mk = async n => { const r = (await admin.post('/api/users', { role: 'teacher', name: 'Prof ' + n, email: 'prof.' + n })).data; const c = ctx.client(); await c.post('/api/login', { email: 'prof.' + n, password: r.password }); return { id: r.id, c }; };
    const [A, B, C] = [await mk('a'), await mk('b'), await mk('c')];
    assert.equal((await admin.post('/api/classes', { name: 'X', level: 'superieur', teacher_ids: [999] })).status, 400);
    const cls = (await admin.post('/api/classes', { name: 'Terminale 1', level: 'superieur', teacher_ids: [A.id, B.id] })).data;
    const list = (await admin.get('/api/classes')).data.find(x => x.id === cls.id);
    assert.deepEqual(list.teachers.map(t => t.id).sort(), [A.id, B.id].sort());
    for (const T of [A, B]) {
      assert.equal((await T.c.get('/api/classes')).data.length, 1, 'chaque enseignant voit la classe');
      assert.equal((await T.c.post('/api/assignments', { class_id: cls.id, title: 'Devoir', kind: 'text', due_at: '2030-01-01' })).status, 200);
    }
    assert.equal((await C.c.get('/api/classes')).data.length, 0);
    assert.equal((await C.c.post('/api/assignments', { class_id: cls.id, title: 'Devoir', kind: 'text', due_at: '2030-01-01' })).status, 400);
    assert.equal((await B.c.get('/api/assignments')).data.length, 2, 'tous les devoirs de la classe');
    // la direction change l'équipe
    const p = await admin.patch('/api/classes/' + cls.id, { teacher_ids: [B.id, C.id] });
    assert.equal(p.status, 200); assert.equal(p.data.teachers.length, 2);
    assert.equal((await A.c.get('/api/classes')).data.length, 0, 'A retiré');
    assert.equal((await C.c.get('/api/dashboard')).data.length, 1, 'C ajouté');
    // ancien format : un seul enseignant
    const old = (await admin.post('/api/classes', { name: 'Seconde 2', level: 'superieur', teacher_id: A.id })).data;
    assert.equal((await A.c.get('/api/classes')).data[0].id, old.id);
    // enseignant supprimé : retiré des classes
    await admin.del('/api/users/' + C.id);
    assert.deepEqual((await admin.get('/api/classes')).data.find(x => x.id === cls.id).teacher_ids, [B.id]);
    assert.equal((await admin.get('/api/export')).data.classes.find(x => x.id === cls.id).teacher_ids[0], B.id);
  } finally { ctx.close(); }
});

const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n');
const upload = (ctx, cl, buf, name = 'Cours réseau.pdf', type = 'application/pdf') => fetch(ctx.base + '/api/files', { method: 'POST', headers: { 'Content-Type': type, 'X-File-Name': encodeURIComponent(name), Cookie: cl.cookie() }, body: buf });

test('cours PDF : dépôt vérifié, page Document, accès élève selon le cours, cours sans quiz', async () => {
  const ctx = boot({ UPLOAD_MAX_MB: '1' });
  try {
    const L = await classe(ctx, 'pdf'), X = await classe(ctx, 'pdfx');
    assert.equal((await upload(ctx, L.t, Buffer.from('pas un pdf'))).status, 400);
    assert.equal((await upload(ctx, L.t, Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(1.5 * 1048576)]))).status, 413);
    assert.equal((await upload(ctx, L.s, PDF)).status, 403, 'les élèves ne déposent pas');
    const up = await upload(ctx, L.t, PDF, '../../Cours réseau.pdf');
    assert.equal(up.status, 200); const f = await up.json();
    assert.ok(!/[\/\\]/.test(f.name), 'nom de fichier nettoyé'); assert.equal(f.size, PDF.length);
    const stored = (await ctx.db.prepare('SELECT storage FROM files WHERE id=?').get(f.id)).storage;
    assert.ok(await ctx.app.locals.store.get(stored), 'fichier stocké');
    // l'élève n'y a pas accès tant qu'aucun cours publié ne l'utilise
    assert.equal((await L.s.get('/api/files/' + f.id)).status, 403);
    assert.equal((await L.t.post('/api/courses', { title: 'Réseau', pages: [{ kind: 'pdf', title: 'Support', file_id: 99999 }] })).status, 400, 'fichier inconnu');
    assert.equal((await X.t.post('/api/courses', { title: 'Vol', pages: [{ kind: 'pdf', title: 'Support', file_id: f.id }] })).status, 400, 'fichier d\'un autre établissement');
    const c = (await L.t.post('/api/courses', { title: 'Le réseau du lycée', category: 'Réseaux', pages: [{ kind: 'pdf', title: 'Support de cours', text: 'Lisez les pages 1 à 4.', file_id: f.id }], published: false })).data;
    assert.equal((await L.s.get('/api/files/' + f.id)).status, 403, 'brouillon : pas encore visible');
    const full = (await L.t.get('/api/courses/' + c.id)).data;
    assert.deepEqual([full.pages[0].kind, full.pages[0].file_id, full.pages[0].name], ['pdf', f.id, f.name]);
    await L.t.put('/api/courses/' + c.id, { ...full, published: true });
    const r = await fetch(ctx.base + '/api/files/' + f.id, { headers: { Cookie: L.s.cookie() } });
    assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'application/pdf');
    assert.match(r.headers.get('content-disposition'), /^inline/); assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
    assert.match((await fetch(ctx.base + `/api/files/${f.id}?download=1`, { headers: { Cookie: L.s.cookie() } })).headers.get('content-disposition'), /^attachment/);
    assert.equal((await X.s.get('/api/files/' + f.id)).status, 404, 'autre établissement');
    assert.equal((await X.t.get('/api/files/' + f.id)).status, 404);
    // l'élève voit la page Document et termine un cours sans quiz
    const m = (await L.s.get('/api/modules/' + c.id)).data;
    assert.equal(m.steps[0].kind, 'pdf'); assert.equal(m.steps[0].file_id, f.id); assert.equal(m.questions.length, 0);
    const sub = (await L.s.post(`/api/modules/${c.id}/submit`, { answers: {} })).data; assert.equal(sub.total, 0);
    // cours masqué pour la classe : plus d'accès au fichier
    await L.t.patch(`/api/modules/${c.id}/visibility`, { visible: false, class_id: L.classId });
    assert.equal((await L.s.get('/api/files/' + f.id)).status, 403);
    // suppression : refusée tant que le fichier sert, nettoyage des orphelins après le retrait du cours
    assert.equal((await L.t.del('/api/files/' + f.id)).status, 409);
    await L.t.del('/api/courses/' + c.id);
    const { runMaintenance } = require('../server/services/purge');
    assert.equal((await runMaintenance({ db: ctx.db, env: {}, store: ctx.app.locals.store })).files, 0, 'moins de 24 h : conservé');
    const r2 = await runMaintenance({ db: ctx.db, env: {}, store: ctx.app.locals.store, now: Date.now() + 2 * 864e5 });
    assert.equal(r2.files, 1); assert.equal(await ctx.app.locals.store.get(stored), null, 'fichier effacé du stockage');
  } finally { ctx.close(); }
});

test('cours PDF : quota de l\'établissement et effacement avec l\'établissement', async () => {
  const ctx = boot({ UPLOAD_QUOTA_MB: '10', UPLOAD_MAX_MB: '6' });
  try {
    const L = await classe(ctx, 'quota');
    const big = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(5 * 1048576)]);
    assert.equal((await upload(ctx, L.t, big)).status, 200);
    assert.equal((await upload(ctx, L.t, big)).status, 413, 'quota de 10 Mo dépassé');
    const keys = (await ctx.db.prepare('SELECT storage FROM files WHERE school_id=?').all(L.schoolId)).map(r => r.storage);
    assert.ok(keys.length); for (const k of keys) assert.ok(await ctx.app.locals.store.get(k));
    const del = await fetch(ctx.base + '/api/school', { method: 'DELETE', headers: { 'Content-Type': 'application/json', Cookie: L.admin.cookie() }, body: JSON.stringify({ password: 'Phrase-solide-42', confirm: 'Établissement quota' }) });
    assert.equal(del.status, 200);
    for (const k of keys) assert.equal(await ctx.app.locals.store.get(k), null, 'PDF effacés avec l\'établissement');
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM files WHERE school_id=?').get(L.schoolId)).n, 0);
  } finally { ctx.close(); }
});

test('TP : énoncé et données pour l\'élève, réponses et corrigé réservés aux enseignants', async () => {
  const ctx = boot(); const labs = require('../content/labs');
  try {
    const { admin, schoolId } = await school(ctx, 'tp', 'superieur');
    await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', period_end=? WHERE id=?").run(new Date(Date.now() + 1e10).toISOString(), schoolId);
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'Prof Réseau', email: 'prof' })).data;
    const cls = (await admin.post('/api/classes', { name: 'BTS SIO 1', level: 'superieur', teacher_id: teacher.id })).data;
    const stu = (await admin.post('/api/users', { role: 'student', name: 'Sacha Él', email: 'sacha', class_id: cls.id })).data;

    const sc = ctx.client(); await sc.post('/api/login', { login: 'sacha', password: stu.password });
    const list = (await sc.get('/api/labs')).data;
    assert.equal(list.level, 'superieur');
    assert.ok(list.labs.length >= 4, 'TP du supérieur listés');
    const ws = list.labs.find(l => l.id === 'tp-s-wireshark');
    assert.ok(ws.files.some(f => f.src === '/labs/tp-wireshark-intranet.pcap'), 'données téléchargeables');
    // l'élève ne doit JAMAIS voir la bonne réponse ni le corrigé
    assert.ok(ws.questions.every(q => !('answer' in q) && !('solution' in q)), 'aucune réponse côté élève');
    assert.ok(!('correction' in ws), 'aucun corrigé côté élève');

    // l'élève répond (3 bonnes, 2 fausses) et voit seulement son score
    const sub = (await sc.post('/api/labs/tp-s-wireshark/submit', { answers: { 0: '203.0.113.42', 1: 8, 2: 'User-Agent', 3: 1, 4: 1 } })).data;
    assert.equal(sub.total, 5); assert.equal(sub.score, 3);
    assert.ok(sub.results.every(r => !('answer' in r)), 'la correction ne renvoie pas les bonnes réponses');

    // l'enseignant voit réponses, corrigé et la copie de l'élève
    const tc = ctx.client(); await tc.post('/api/login', { login: 'prof', password: teacher.password });
    const tdetail = (await tc.get('/api/labs/tp-s-wireshark')).data;
    assert.ok(tdetail.correction && tdetail.questions[0].answer === '203.0.113.42', 'corrigé visible pour l\'enseignant');
    const subs = (await tc.get('/api/labs/tp-s-wireshark/submissions?class_id=' + cls.id)).data;
    const mine = subs.submissions.find(s => s.id === stu.id);
    assert.ok(mine.done && mine.score === 3 && mine.answers, 'copie de l\'élève visible pour l\'enseignant');

    // les anciens TP du lycée n'existent plus
    assert.equal((await sc.get('/api/labs/tp-l-motdepasse')).status, 404);

    // le TP compte dans le bulletin (catégorie Travaux pratiques)
    const rep = (await sc.get('/api/reports/me')).data;
    assert.ok(rep.labs && rep.labs.done === 1 && rep.averages.labs != null, 'moyenne TP dans le bulletin');

    // un TP peut être donné en devoir
    const hw = await tc.post('/api/assignments', { class_id: cls.id, kind: 'lab', ref: 'tp-s-wireshark', title: 'TP Wireshark', due_at: new Date(Date.now() + 7 * 864e5).toISOString(), max_score: 20 });
    assert.equal(hw.status, 200);
    const mine2 = (await sc.get('/api/assignments')).data.find(a => a.kind === 'lab');
    assert.ok(mine2 && mine2.done, 'le TP déjà rendu est marqué fait dans le devoir');
  } finally { ctx.close(); }
});

test('rendu : date limite bloquante, tentative unique, dépôt de fichier, mot de passe par l\'enseignant', async () => {
  const ctx = boot(); const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200, 32)]);
  try {
    const { admin, schoolId } = await school(ctx, 'rd', 'superieur');
    await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', period_end=? WHERE id=?").run(new Date(Date.now() + 1e10).toISOString(), schoolId);
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'Prof', email: 'prof' })).data;
    const cls = (await admin.post('/api/classes', { name: 'BTS 1', level: 'superieur', teacher_id: teacher.id })).data;
    const stu = (await admin.post('/api/users', { role: 'student', name: 'Eve', email: 'eve', class_id: cls.id })).data;
    const sc = ctx.client(); await sc.post('/api/login', { email: 'eve', password: stu.password });
    const tc = ctx.client(); await tc.post('/api/login', { email: 'prof', password: teacher.password });
    const future = new Date(Date.now() + 7 * 864e5).toISOString(), past = new Date(Date.now() - 864e5).toISOString();

    // --- date limite dépassée : plus de rendu possible ---
    const late = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'text', title: 'Devoir échu', due_at: past })).data;
    assert.equal((await sc.post(`/api/assignments/${late.id}/submit`, { text: 'trop tard' })).status, 403, 'date limite dépassée');
    assert.ok((await sc.get('/api/assignments')).data.find(a => a.id === late.id).closed, 'devoir marqué fermé');

    // --- devoir texte : une seule tentative ---
    const dt = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'text', title: 'Analyse', due_at: future })).data;
    assert.equal((await sc.post(`/api/assignments/${dt.id}/submit`, { text: 'Ma réponse' })).status, 200);
    assert.equal((await sc.post(`/api/assignments/${dt.id}/submit`, { text: 'encore' })).status, 409, 'une seule tentative');

    // --- devoir « fichier à rendre » : dépôt PDF, une seule tentative, visible par l'enseignant ---
    const df = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'file', title: 'Rapport de TP', due_at: future })).data;
    assert.equal((await sc.post(`/api/assignments/${df.id}/submit`, {})).status, 400, 'fichier obligatoire');
    const up = await sc.postRaw(`/api/assignments/${df.id}/upload`, PDF, { 'Content-Type': 'application/pdf', 'x-file-name': 'rapport.pdf' });
    assert.equal(up.status, 200); assert.ok(up.data.file_id);
    assert.equal((await sc.post(`/api/assignments/${df.id}/submit`, { file_id: up.data.file_id })).status, 200);
    // une 2e tentative (upload ou submit) est refusée
    assert.equal((await sc.postRaw(`/api/assignments/${df.id}/upload`, PDF, { 'Content-Type': 'application/pdf', 'x-file-name': 'bis.pdf' })).status, 409);
    // l'enseignant voit le fichier rendu et peut le télécharger
    const detail = (await tc.get(`/api/assignments/${df.id}`)).data;
    const mine = detail.students.find(s => s.id === stu.id);
    assert.ok(mine.done && mine.file && mine.file.name === 'rapport.pdf', 'fichier rendu visible par l\'enseignant');
    const dl = await tc.getRaw(`/api/assignments/${df.id}/file/${stu.id}`);
    assert.equal(dl.status, 200); assert.ok(dl.length >= PDF.length - 1);
    // un format interdit est refusé (sur un devoir encore ouvert, non rendu)
    const dbad = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'file', title: 'Autre', due_at: future })).data;
    assert.equal((await sc.postRaw(`/api/assignments/${dbad.id}/upload`, Buffer.from('MZ...'), { 'Content-Type': 'application/octet-stream', 'x-file-name': 'virus.exe' })).status, 415);

    // --- l'enseignant réinitialise le mot de passe d'un élève de sa classe ---
    const rp = await tc.post(`/api/users/${stu.id}/reset-password`);
    assert.equal(rp.status, 200); assert.ok(rp.data.password && rp.data.login === 'eve');
    // mais pas un élève d'une autre classe
    const cls2 = (await admin.post('/api/classes', { name: 'BTS 2', level: 'superieur' })).data;
    const stu2 = (await admin.post('/api/users', { role: 'student', name: 'Zoe', email: 'zoe', class_id: cls2.id })).data;
    assert.equal((await tc.post(`/api/users/${stu2.id}/reset-password`)).status, 403, 'pas les élèves d\'une autre classe');

    // --- e-mail de récupération + mot de passe oublié ---
    assert.equal((await sc.post('/api/login', { email: 'eve', password: rp.data.password })).status, 200);
    assert.equal((await sc.put('/api/me/recovery-email', { email: 'eve.perso@exemple.fr' })).status, 200);
    assert.equal((await sc.get('/api/me')).data.recovery_email, 'eve.perso@exemple.fr');
    assert.equal((await ctx.client().post('/api/password/forgot', { email: 'eve.perso@exemple.fr' })).status, 200);
    assert.ok(await ctx.db.prepare('SELECT 1 FROM password_resets WHERE user_id=?').get(stu.id), 'jeton de réinitialisation créé pour l\'élève');
  } finally { ctx.close(); }
});

test('TP : compte rendu PDF déposé dans le TP, tentative unique, date limite, accès enseignant, suppressions', async () => {
  const ctx = boot(); const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(300, 32)]);
  const { runMaintenance, deleteSchool } = require('../server/services/purge');
  try {
    const { admin, schoolId } = await school(ctx, 'cr', 'superieur');
    await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', period_end=? WHERE id=?").run(new Date(Date.now() + 1e10).toISOString(), schoolId);
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'Prof', email: 'prof-cr' })).data;
    const other = (await admin.post('/api/users', { role: 'teacher', name: 'Autre prof', email: 'autre-cr' })).data;
    const cls = (await admin.post('/api/classes', { name: 'BUT 2', level: 'superieur', teacher_id: teacher.id })).data;
    const stu = (await admin.post('/api/users', { role: 'student', name: 'Eva', email: 'eva-cr', class_id: cls.id })).data;
    const stu2 = (await admin.post('/api/users', { role: 'student', name: 'Ilan', email: 'ilan-cr', class_id: cls.id })).data;
    const login = async (email, password) => { const c = ctx.client(); await c.post('/api/login', { email, password }); return c; };
    const sc = await login('eva-cr', stu.password), sc2 = await login('ilan-cr', stu2.password), tc = await login('prof-cr', teacher.password), oc = await login('autre-cr', other.password);
    const lab = 'tp-s-nmap', lab2 = 'tp-s-dig', lab3 = 'tp-s-ssh';

    // le TP annonce un espace de dépôt vide
    let v = (await sc.get(`/api/labs/${lab}`)).data;
    assert.equal(v.report, null); assert.equal(v.closed, false);
    // dépôt du PDF
    const up = await sc.postRaw(`/api/labs/${lab}/report`, PDF, { 'Content-Type': 'application/pdf', 'x-file-name': encodeURIComponent('compte-rendu nmap.pdf') });
    assert.equal(up.status, 200); assert.equal(up.data.name, 'compte-rendu nmap.pdf');
    v = (await sc.get(`/api/labs/${lab}`)).data; assert.ok(v.report && v.report.size === PDF.length);
    assert.ok((await sc.get('/api/labs')).data.labs.find(l => l.id === lab).has_report);
    // une seule tentative
    assert.equal((await sc.postRaw(`/api/labs/${lab}/report`, PDF, { 'Content-Type': 'application/pdf', 'x-file-name': 'bis.pdf' })).status, 409);
    // PDF uniquement
    assert.equal((await sc.postRaw(`/api/labs/${lab2}/report`, Buffer.from('\x89PNG....'), { 'Content-Type': 'image/png', 'x-file-name': 'capture.png' })).status, 415);
    // téléchargement : l'élève (le sien), l'enseignant de la classe, la direction ; pas un autre élève ni un autre enseignant
    const mine = await sc.getRaw(`/api/labs/${lab}/report/${stu.id}`); assert.equal(mine.status, 200); assert.equal(mine.body.subarray(0, 4).toString(), '%PDF');
    assert.equal((await sc2.getRaw(`/api/labs/${lab}/report/${stu.id}`)).status, 403);
    assert.equal((await tc.getRaw(`/api/labs/${lab}/report/${stu.id}`)).status, 200);
    assert.equal((await admin.getRaw(`/api/labs/${lab}/report/${stu.id}`)).status, 200);
    assert.equal((await oc.getRaw(`/api/labs/${lab}/report/${stu.id}`)).status, 403);
    // l'enseignant voit les comptes rendus dans les copies du TP
    const subs = (await tc.get(`/api/labs/${lab}/submissions?class_id=${cls.id}`)).data.submissions;
    assert.equal(subs.find(s => s.id === stu.id).report.name, 'compte-rendu nmap.pdf'); assert.equal(subs.find(s => s.id === stu2.id).report, null);
    // TP donné en devoir : le compte rendu apparaît comme fichier rendu ; date limite dépassée → dépôt refusé
    const past = new Date(Date.now() - 864e5).toISOString(), future = new Date(Date.now() + 864e5).toISOString();
    const a = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'lab', ref: lab, title: 'TP Nmap', due_at: future })).data;
    assert.equal((await tc.get(`/api/assignments/${a.id}`)).data.students.find(s => s.id === stu.id).file.name, 'compte-rendu nmap.pdf');
    assert.equal((await tc.getRaw(`/api/assignments/${a.id}/file/${stu.id}`)).status, 200);
    await tc.post('/api/assignments', { class_id: cls.id, kind: 'lab', ref: lab3, title: 'TP SSH', due_at: past });
    assert.ok((await sc.get(`/api/labs/${lab3}`)).data.closed);
    assert.equal((await sc.postRaw(`/api/labs/${lab3}/report`, PDF, { 'Content-Type': 'application/pdf', 'x-file-name': 'ssh.pdf' })).status, 403);
    // la maintenance quotidienne ne supprime pas les rendus validés, même anciens
    await ctx.db.prepare("UPDATE files SET created_at='2020-01-01T00:00:00.000Z'").run();
    await runMaintenance({ db: ctx.db, env: { AUTO_PURGE: 'off' }, store: ctx.app.locals.store });
    assert.equal((await tc.getRaw(`/api/labs/${lab}/report/${stu.id}`)).status, 200, 'compte rendu conservé');
    // suppression d'un élève qui a fait un TP et déposé un compte rendu
    await sc2.post(`/api/labs/${lab}/submit`, { answers: { 0: 4 } });
    await sc2.postRaw(`/api/labs/${lab}/report`, PDF, { 'Content-Type': 'application/pdf', 'x-file-name': 'ilan.pdf' });
    assert.equal((await admin.del(`/api/users/${stu2.id}`)).status, 200);
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM lab_reports WHERE user_id=?').get(stu2.id)).n, 0);
    // suppression complète de l'établissement (données de TP et fichiers compris)
    await sc.post(`/api/labs/${lab}/submit`, { answers: { 0: 4 } });
    await deleteSchool(ctx.db, schoolId, {});
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM lab_reports').get()).n, 0);
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM files WHERE school_id=?').get(schoolId)).n, 0);
  } finally { ctx.close(); }
});

test('TP : date limite (jour et heure) fixée puis modifiée par l\'enseignant, rendu bloqué après l\'heure', async () => {
  const ctx = boot(); const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(100, 32)]);
  try {
    const { admin, schoolId } = await school(ctx, 'dl', 'superieur');
    await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', period_end=? WHERE id=?").run(new Date(Date.now() + 1e10).toISOString(), schoolId);
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'Prof', email: 'prof-dl' })).data;
    const other = (await admin.post('/api/users', { role: 'teacher', name: 'Autre', email: 'autre-dl' })).data;
    const cls = (await admin.post('/api/classes', { name: 'BTS SIO', level: 'superieur', teacher_id: teacher.id })).data;
    const stu = (await admin.post('/api/users', { role: 'student', name: 'Lina', email: 'lina-dl', class_id: cls.id })).data;
    const login = async (email, password) => { const c = ctx.client(); await c.post('/api/login', { email, password }); return c; };
    const sc = await login('lina-dl', stu.password), tc = await login('prof-dl', teacher.password), oc = await login('autre-dl', other.password);
    const lab = 'tp-s-fail2ban';
    // l'enseignant fixe une date limite à 18 h dans 2 jours
    const due = new Date(Date.now() + 2 * 864e5); due.setHours(18, 0, 0, 0);
    const a = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'lab', ref: lab, title: 'TP Fail2ban', due_at: due.toISOString() })).data;
    let card = (await sc.get('/api/labs')).data.labs.find(l => l.id === lab);
    assert.equal(card.due_at, due.toISOString()); assert.equal(card.closed, false);
    // il avance la date limite à il y a une minute : tout est bloqué (questions et compte rendu)
    const r = await tc.patch(`/api/assignments/${a.id}`, { due_at: new Date(Date.now() - 60000).toISOString() });
    assert.equal(r.status, 200);
    assert.ok((await sc.get(`/api/labs/${lab}`)).data.closed);
    assert.ok((await sc.get('/api/labs')).data.labs.find(l => l.id === lab).closed);
    assert.equal((await sc.post(`/api/labs/${lab}/submit`, { answers: { 0: 5 } })).status, 403);
    assert.equal((await sc.postRaw(`/api/labs/${lab}/report`, PDF, { 'Content-Type': 'application/pdf', 'x-file-name': 'cr.pdf' })).status, 403);
    // il repousse la date : le rendu est rouvert
    assert.equal((await tc.patch(`/api/assignments/${a.id}`, { due_at: new Date(Date.now() + 3600e3).toISOString() })).status, 200);
    assert.equal((await sc.get(`/api/labs/${lab}`)).data.closed, false);
    assert.equal((await sc.postRaw(`/api/labs/${lab}/report`, PDF, { 'Content-Type': 'application/pdf', 'x-file-name': 'cr.pdf' })).status, 200);
    // contrôles : date invalide, enseignant d'une autre classe, élève
    assert.equal((await tc.patch(`/api/assignments/${a.id}`, { due_at: 'demain' })).status, 400);
    assert.equal((await oc.patch(`/api/assignments/${a.id}`, { due_at: due.toISOString() })).status, 404);
    assert.equal((await sc.patch(`/api/assignments/${a.id}`, { due_at: due.toISOString() })).status, 403);
  } finally { ctx.close(); }
});

test('connexion : un établissement derrière une seule IP n\'est pas bloqué par les fautes de frappe, un compte attaqué l\'est', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'ip');
    const cls = (await admin.post('/api/classes', { name: '2nde A' })).data;
    const eleves = [];
    for (let i = 0; i < 3; i++) eleves.push((await admin.post('/api/users', { role: 'student', name: 'É' + i, email: 'nat' + i, class_id: cls.id })).data);
    const c = ctx.client();
    // 70 fautes de frappe sur 70 identifiants différents, depuis la même adresse
    for (let i = 0; i < 70; i++) await c.post('/api/login', { email: 'inconnu' + i, password: 'faux' });
    const ok = await ctx.client().post('/api/login', { email: 'nat0', password: eleves[0].password });
    assert.equal(ok.status, 200, 'les autres élèves peuvent toujours se connecter');
    // mais un même compte est verrouillé après 10 échecs, même avec le bon mot de passe ensuite
    for (let i = 0; i < 10; i++) await c.post('/api/login', { email: 'nat1', password: 'mauvais' });
    assert.equal((await ctx.client().post('/api/login', { email: 'nat1', password: eleves[1].password })).status, 429);
  } finally { ctx.close(); }
});

test('rendus à corriger : boîte de l\'enseignant, identité, heure, retard, notation, nom de fichier suspect', async () => {
  const ctx = boot();
  const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Page >> endobj 2 0 obj << /Type /Page >> endobj 3 0 obj << /Type /Pages >> endobj\n4 0 obj << /Author (Awa Traore) >> endobj\n');
  try {
    const { admin, schoolId } = await school(ctx, 'rd', 'superieur');
    await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', period_end=? WHERE id=?").run(new Date(Date.now() + 1e10).toISOString(), schoolId);
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'Prof', email: 'prof-rd' })).data;
    const other = (await admin.post('/api/users', { role: 'teacher', name: 'Autre', email: 'autre-rd' })).data;
    const cls = (await admin.post('/api/classes', { name: 'Informatique Licence 1', teacher_id: teacher.id })).data;
    const cls2 = (await admin.post('/api/classes', { name: 'Réseaux Master 1', teacher_id: other.id })).data;
    const awa = (await admin.post('/api/users', { role: 'student', name: 'TRAORÉ Awa', email: 'awa-rd', class_id: cls.id })).data;
    const paul = (await admin.post('/api/users', { role: 'student', name: 'KONÉ Paul', email: 'paul-rd', class_id: cls.id })).data;
    const zoe = (await admin.post('/api/users', { role: 'student', name: 'Zoé', email: 'zoe-rd', class_id: cls2.id })).data;
    const login = async (email, password) => { const c = ctx.client(); await c.post('/api/login', { email, password }); return c; };
    const [sa, sp, sz, tc, oc] = await Promise.all([await login('awa-rd', awa.password), await login('paul-rd', paul.password), await login('zoe-rd', zoe.password), await login('prof-rd', teacher.password), await login('autre-rd', other.password)]);
    const H = n => ({ 'Content-Type': 'application/pdf', 'x-file-name': encodeURIComponent(n) });
    // Devoir avec date limite passée de peu : on simule un rendu en retard en reculant la date après coup
    const hw = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'file', title: 'Rapport pare-feu', due_at: new Date(Date.now() + 864e5).toISOString(), max_score: 10 })).data;
    const f = (await sp.postRaw(`/api/assignments/${hw.id}/upload`, PDF, H('rapport.pdf'))).data;
    await sp.post(`/api/assignments/${hw.id}/submit`, { file_id: f.file_id });
    await ctx.db.prepare('UPDATE assignments SET due_at=? WHERE id=?').run(new Date(Date.now() - 3600e3).toISOString(), hw.id);
    // Comptes rendus de TP (TP libre) ; Paul nomme son fichier avec le nom d'Awa
    assert.equal((await sa.postRaw('/api/labs/tp-s-nmap/report', PDF, H('TP nmap Traore Awa.pdf'))).status, 200);
    assert.equal((await sp.postRaw('/api/labs/tp-s-dig/report', PDF, H('cr-dig-traore-awa.pdf'))).status, 200);
    assert.equal((await sz.postRaw('/api/labs/tp-s-nmap/report', PDF, H('zoe.pdf'))).status, 200);

    const box = (await tc.get('/api/rendus')).data;
    assert.equal(box.items.length, 3, 'uniquement les rendus de ses classes'); assert.deepEqual(box.classes.map(c => c.name), ['Informatique Licence 1']);
    const it = k => box.items.find(x => x.key === k);
    const a1 = it(`lab:tp-s-nmap:${awa.id}`), p1 = it(`lab:tp-s-dig:${paul.id}`), h1 = it(`hw:${hw.id}:${paul.id}`);
    assert.equal(a1.student.name, 'TRAORÉ Awa'); assert.equal(a1.student.login, 'awa-rd'); assert.equal(a1.class.name, 'Informatique Licence 1');
    assert.ok(Date.parse(a1.submitted_at) > Date.now() - 60e3); assert.equal(a1.file.fingerprint.length, 12); assert.equal(a1.clash, null);
    assert.equal(p1.clash, 'TRAORÉ Awa', 'fichier au nom d\'un autre élève signalé');
    assert.ok(h1.late_ms > 3500e3 && h1.late_ms < 3700e3, 'retard calculé'); assert.equal(h1.max_score, 10);
    assert.equal((await oc.get('/api/rendus')).data.items.length, 1);
    // aperçu du PDF et informations lues dans le fichier
    const file = await tc.getRaw('/api/rendus/file?inline=1&key=' + encodeURIComponent(a1.key)); assert.equal(file.status, 200); assert.equal(file.body.subarray(0, 4).toString(), '%PDF');
    assert.equal((await oc.getRaw('/api/rendus/file?key=' + encodeURIComponent(a1.key))).status, 404, 'pas l\'enseignant d\'une autre classe');
    const info = (await tc.get('/api/rendus/info?key=' + encodeURIComponent(a1.key))).data; assert.equal(info.author, 'Awa Traore'); assert.equal(info.pages, 2);
    // notation
    assert.equal((await tc.post('/api/rendus/grade', { key: a1.key, score: 25 })).status, 400);
    const g = (await tc.post('/api/rendus/grade', { key: a1.key, score: '15,5', feedback: 'Captures claires.' })).data;
    assert.equal(g.item.grade.score, 15.5);
    const seen = (await sa.get('/api/labs/tp-s-nmap')).data.report.grade; assert.equal(seen.score, 15.5); assert.equal(seen.feedback, 'Captures claires.');
    assert.equal((await tc.post('/api/rendus/grade', { key: h1.key, score: 8 })).data.item.grade.on20, 16);
    assert.equal((await sp.get(`/api/assignments/${hw.id}`)).data.grade.score, 8, 'la note du devoir est celle du bulletin');
    assert.equal((await tc.del('/api/rendus/grade?key=' + encodeURIComponent(a1.key))).status, 200);
    assert.equal((await sa.get('/api/labs/tp-s-nmap')).data.report.grade, null);
    assert.equal((await tc.post('/api/rendus/grade', { key: `lab:tp-s-nmap:${zoe.id}`, score: 10 })).status, 404);
  } finally { ctx.close(); }
});

test('carnet de notes : saisie manuelle, modification, bulletin par module', async () => {
  const ctx = boot();
  try {
    const { admin, schoolId } = await school(ctx, 'cn', 'superieur');
    await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', period_end=? WHERE id=?").run(new Date(Date.now() + 1e10).toISOString(), schoolId);
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'Prof', email: 'prof-cn' })).data;
    const cls = (await admin.post('/api/classes', { name: 'Informatique Licence 1', teacher_id: teacher.id })).data;
    const other = (await admin.post('/api/classes', { name: 'Réseaux Master 1' })).data;
    const awa = (await admin.post('/api/users', { role: 'student', name: 'Awa', email: 'awa-cn', class_id: cls.id })).data;
    const out = (await admin.post('/api/users', { role: 'student', name: 'Hors', email: 'hors-cn', class_id: other.id })).data;
    const login = async (email, password) => { const c = ctx.client(); await c.post('/api/login', { email, password }); return c; };
    const tc = await login('prof-cn', teacher.password), sa = await login('awa-cn', awa.password);
    const hw = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'text', title: 'Exposé oral', due_at: new Date(Date.now() + 864e5).toISOString(), max_score: 10 })).data;
    const book = (await tc.get('/api/gradebook?class_id=' + cls.id)).data;
    assert.ok(book.evaluations.find(e => e.key === 'hw:' + hw.id)); assert.ok(book.evaluations.find(e => e.key === 'lab:tp-s-nmap' && !e.assigned));
    assert.equal((await tc.get('/api/gradebook?class_id=' + other.id)).status, 404, 'pas une de ses classes');
    // note saisie sans rendu en ligne (exposé oral), puis modifiée
    assert.equal((await tc.post('/api/gradebook/grade', { class_id: cls.id, eval: 'hw:' + hw.id, student_id: awa.id, score: 11 })).status, 400);
    assert.equal((await tc.post('/api/gradebook/grade', { class_id: cls.id, eval: 'hw:' + hw.id, student_id: awa.id, score: '7,5' })).data.grade.on20, 15);
    assert.equal((await tc.post('/api/gradebook/grade', { class_id: cls.id, eval: 'hw:' + hw.id, student_id: awa.id, score: 9, feedback: 'Très clair.' })).data.grade.score, 9);
    assert.equal((await tc.post('/api/gradebook/grade', { class_id: cls.id, eval: 'hw:' + hw.id, student_id: out.id, score: 5 })).status, 404);
    // TP libre noté à la main : compte dans le bulletin
    await tc.post('/api/gradebook/grade', { class_id: cls.id, eval: 'lab:tp-s-nmap', student_id: awa.id, score: 14 });
    const sheet = (await tc.get(`/api/gradebook/sheet?class_id=${cls.id}&eval=lab:tp-s-nmap`)).data;
    assert.equal(sheet.students[0].grade.score, 14); assert.equal(sheet.students[0].submitted, null);
    let g = (await sa.get('/api/reports/me')).data;
    assert.equal(g.averages.homework, 18); assert.equal(g.averages.labs, 14);
    assert.equal(g.labs.list[0].by, 'enseignant');
    // bulletin par module : 5 modules au lieu de 22 cours ; un cours fait donne la note de son module
    assert.deepEqual(g.modules.map(m => m.name), ['Cybersécurité'], 'formation Cyber : un seul module au bulletin'); assert.equal(g.modules.reduce((a, m) => a + m.total, 0), g.courses.length);
    const mod = (await ctx.db.prepare("SELECT id FROM modules WHERE level='superieur' AND category='Cryptographie' LIMIT 1").get()).id;
    const qs = (await sa.get('/api/modules/' + mod)).data.questions;
    await sa.post(`/api/modules/${mod}/submit`, { answers: {} });
    g = (await sa.get('/api/reports/me')).data;
    const sec = g.modules.find(m => m.name === 'Cybersécurité'); assert.equal(sec.done, 1); assert.equal(g.averages.courses, sec.note);
    // effacer une note
    await tc.post('/api/gradebook/grade', { class_id: cls.id, eval: 'lab:tp-s-nmap', student_id: awa.id, score: '' });
    assert.equal((await sa.get('/api/reports/me')).data.averages.labs, null);
    // le PDF du bulletin se génère
    assert.equal((await sa.getRaw('/api/report/me.pdf')).status, 200);
    void qs;
  } finally { ctx.close(); }
});

test('filières : chaque niveau (BTS, Licence…) a son propre catalogue de cours', async () => {
  const prog = require('../content/programmes');
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'fil', 'superieur');
    // Filière devinée du nom de la classe ; la formation (spécialité) est obligatoire au supérieur
    assert.equal((await admin.post('/api/classes', { name: 'BTS SIO 2', specialite: '' })).status, 400, 'formation obligatoire');
    const bts = (await admin.post('/api/classes', { name: 'BTS SIO 2', specialite: 'cyber' })).data;
    assert.equal(bts.programme, 'bts', 'filière devinée « BTS » du nom');
    const lic = (await admin.post('/api/classes', { name: 'Licence 3 Informatique', specialite: 'cyber' })).data;
    assert.equal(lic.programme, 'licence');
    const cls = (await admin.get('/api/classes')).data;
    assert.equal(cls.find(c => c.id === bts.id).programme, 'bts');
    const mk = async (email, cid) => { const u = (await admin.post('/api/users', { role: 'student', name: email, email, class_id: cid })).data; const c = ctx.client(); await c.post('/api/login', { email, password: u.password }); return c; };
    const sBts = await mk('etu-bts', bts.id), sLic = await mk('etu-lic', lic.id);
    const titles = async c => (await c.get('/api/modules')).data.map(m => m.title);
    const tBts = await titles(sBts), tLic = await titles(sLic);
    assert.deepEqual([...tBts].sort(), [...prog.TRACKS.bts.cyber].sort());
    assert.deepEqual([...tLic].sort(), [...prog.TRACKS.licence.cyber].sort());
    assert.equal(tBts.filter(t => tLic.includes(t)).length, 0, 'aucun cours commun entre BTS et Licence');
    const seen = {}; for (const id of prog.IDS) for (const t of prog.CATALOG[id]) { assert.ok(!seen[t], 'cours partagé : ' + t); seen[t] = id; }
    assert.equal((await sBts.get('/api/reports/me')).data.progress.total, prog.TRACKS.bts.cyber.length);
    // Changer la filière d'une classe
    assert.equal((await admin.patch('/api/classes/' + bts.id, { programme: 'master' })).data.programme, 'master');
    assert.equal((await titles(sBts)).length, prog.TRACKS.master.cyber.length);
    // Sans filière → la formation sur tous les niveaux
    const libre = (await admin.post('/api/classes', { name: 'Groupe projet', programme: '', specialite: 'cyber' })).data;
    const sLibre = await mk('etu-libre', libre.id);
    assert.equal((await titles(sLibre)).length, prog.IDS.reduce((n, p) => n + prog.TRACKS[p].cyber.length, 0));
    assert.equal((await admin.post('/api/classes', { name: 'X', programme: 'doctorat', specialite: 'cyber' })).status, 400);
  } finally { ctx.close(); }
});

test('spécialité : une classe « IA & Data » ne voit que les cours de ce domaine', async () => {
  const mm = require('../public/js/modmap');
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'spe', 'superieur');
    const cData = (await admin.post('/api/classes', { name: 'Parcours Data', specialite: 'iadata' })).data;
    assert.equal(cData.specialite, 'iadata');
    const cCyber = (await admin.post('/api/classes', { name: 'Parcours Cyber', specialite: 'cyber' })).data;
    const cDev = (await admin.post('/api/classes', { name: 'Parcours Dev', specialite: 'dev' })).data;
    const mk = async (email, cid) => { const u = (await admin.post('/api/users', { role: 'student', name: email, email, class_id: cid })).data; const c = ctx.client(); await c.post('/api/login', { email, password: u.password }); return c; };
    const sData = await mk('etu-data', cData.id), sCyber = await mk('etu-cyber', cCyber.id), sDev = await mk('etu-dev', cDev.id);
    const mods = async c => (await c.get('/api/modules')).data;
    const td = await mods(sData), tc = await mods(sCyber), tv = await mods(sDev);
    assert.ok(td.length && td.every(m => mm.groupOf('superieur', m.category) === 'IA & Data'), 'IA & Data : uniquement IA & Data');
    assert.ok(tc.length && tc.every(m => mm.groupOf('superieur', m.category) === 'Cybersécurité'), 'Cyber : uniquement cyber');
    assert.ok(tv.length && tv.every(m => mm.groupOf('superieur', m.category) === 'Développement'), 'Dev : uniquement développement');
    assert.ok(tv.some(m => /vibe coding|agents IA/i.test(m.title)), 'le vibe coding fait partie de la formation Dev');
    const ids = x => new Set(x.map(m => m.id));
    for (const [a, b] of [[td, tc], [td, tv], [tc, tv]]) assert.equal([...ids(a)].filter(i => ids(b).has(i)).length, 0, 'formations étanches');
    assert.equal((await sData.get('/api/reports/me')).data.progress.total, td.length);
    // Pas de « toutes les spécialités » au supérieur
    assert.equal((await admin.patch('/api/classes/' + cData.id, { specialite: '' })).status, 400);
    assert.equal((await admin.post('/api/classes', { name: 'X', specialite: 'bio' })).status, 400);
  } finally { ctx.close(); }
});

test('parcours : filière × formation = des cours propres, aucun en commun entre parcours', async () => {
  const P = require('../content/programmes');
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'parc', 'superieur');
    const mk = async (email, cid) => { const u = (await admin.post('/api/users', { role: 'student', name: email, email, class_id: cid })).data; const c = ctx.client(); await c.post('/api/login', { email, password: u.password }); return c; };
    const titles = async c => (await c.get('/api/modules')).data.map(m => m.title);
    // Spécialité devinée du nom : SISR → cyber, SLAM → dev
    const sisr = (await admin.post('/api/classes', { name: 'BTS SIO 2 SISR', specialite: undefined, guess: 1 })).data;
    assert.equal(sisr.programme, 'bts'); assert.equal(sisr.specialite, 'cyber');
    const slam = (await admin.post('/api/classes', { name: 'BTS SIO 2 SLAM', specialite: undefined, guess: 1 })).data;
    assert.equal(slam.specialite, 'dev');
    const ldata = (await admin.post('/api/classes', { name: 'Licence 3', specialite: 'iadata' })).data;
    const seen = {};
    for (const [c, p, s] of [[sisr, 'bts', 'cyber'], [slam, 'bts', 'dev'], [ldata, 'licence', 'iadata']]) {
      const st = await mk('etu-' + c.id, c.id), t = await titles(st);
      assert.deepEqual([...t].sort(), [...P.TRACKS[p][s]].sort(), `${p}/${s} : exactement les cours du parcours`);
      for (const x of t) { assert.ok(!seen[x], 'cours commun entre parcours : ' + x); seen[x] = 1; }
      // l'élève voit son parcours dans /api/me
      const me = (await st.get('/api/me')).data;
      assert.equal(me.parcours.label, P.trackLabel(p, s));
      // le bulletin compte 6 cours
      assert.equal((await st.get('/api/reports/me')).data.progress.total, P.TRACKS[p][s].length);
    }
    // Changer la spécialité change les 6 cours
    await admin.patch('/api/classes/' + sisr.id, { specialite: 'iadata' });
    const s2 = await mk('etu-bis', sisr.id);
    assert.deepEqual([...(await titles(s2))].sort(), [...P.TRACKS.bts.iadata].sort());
  } finally { ctx.close(); }
});

test('messagerie : fil de classe, messages privés, pièces jointes et règles d\'accès', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'chat');
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'M. Koné', email: 'kone@test.fr', password: 'Phrase-solide-42' })).data;
    const cls = (await admin.post('/api/classes', { name: '1re A', level: 'superieur', teacher_id: teacher.id })).data;
    const cls2 = (await admin.post('/api/classes', { name: '1re B', level: 'superieur' })).data;
    const mk = async (login, cid) => { const u = (await admin.post('/api/users', { role: 'student', name: 'Élève ' + login, email: login, class_id: cid })).data; const c = ctx.client(); assert.equal((await c.post('/api/login', { email: login, password: u.password })).status, 200); return { ...u, c }; };
    const a = await mk('awa', cls.id), b = await mk('yao', cls.id), z = await mk('zoe', cls2.id);
    const t = ctx.client(); await t.post('/api/login', { email: 'kone@test.fr', password: 'Phrase-solide-42' });

    // Fil de classe : l'élève voit le fil de sa classe uniquement.
    const la = (await a.c.get('/api/chat')).data;
    assert.equal(la.conversations.length, 1); assert.equal(la.conversations[0].kind, 'class'); assert.equal(la.dm_students, true, 'supérieur : messages privés entre étudiants de la classe');
    const conv = la.conversations[0].id;
    assert.equal((await a.c.post(`/api/chat/${conv}/messages`, { body: 'Bonjour la classe' })).status, 200);
    assert.equal((await z.c.get(`/api/chat/${conv}/messages`)).status, 404, 'élève d\'une autre classe');
    assert.equal((await z.c.post(`/api/chat/${conv}/messages`, { body: 'intrus' })).status, 404);
    assert.equal((await b.c.get('/api/chat/unread')).data.unread, 1);
    const tm = (await t.get(`/api/chat/${conv}/messages`)).data; assert.equal(tm.messages[0].body, 'Bonjour la classe');
    assert.equal((await t.get('/api/chat/unread')).data.unread, 0, 'lu après ouverture');
    assert.equal((await a.c.post(`/api/chat/${conv}/messages`, { body: '   ' })).status, 400);

    // Contacts : ses enseignants, la direction et ses camarades de classe ; pas les étudiants d'une autre classe.
    const ca = (await a.c.get('/api/chat/contacts')).data.map(x => x.id);
    assert.ok(ca.includes(teacher.id)); assert.ok(ca.includes(b.id)); assert.ok(!ca.includes(z.id), 'pas d\'étudiant d\'une autre classe');
    assert.equal((await a.c.post('/api/chat/direct', { user_id: z.id })).status, 403);
    const dm = (await a.c.post('/api/chat/direct', { user_id: teacher.id })).data;
    assert.equal((await a.c.post(`/api/chat/${dm.id}/messages`, { body: 'Question sur le devoir' })).status, 200);
    assert.equal((await a.c.post('/api/chat/direct', { user_id: teacher.id })).data.id, dm.id, 'une seule conversation par paire');
    assert.equal((await b.c.get(`/api/chat/${dm.id}/messages`)).status, 404, 'conversation privée inaccessible aux autres');
    assert.ok((await t.get('/api/chat')).data.conversations.some(c => c.id === dm.id && c.unread === 1));

    // Pièce jointe : format vérifié, accès réservé aux participants.
    const pdf = Buffer.from('%PDF-1.4\n%test\n');
    assert.equal((await a.c.postRaw(`/api/chat/${dm.id}/upload`, Buffer.from('MZ....'), { 'X-File-Name': 'virus.exe' })).status, 415);
    assert.equal((await a.c.postRaw(`/api/chat/${dm.id}/upload`, Buffer.from('pas un pdf'), { 'X-File-Name': 'faux.pdf' })).status, 400);
    const up = (await a.c.postRaw(`/api/chat/${dm.id}/upload`, pdf, { 'X-File-Name': encodeURIComponent('Compte rendu.pdf') })).data;
    assert.equal(up.name, 'Compte rendu.pdf');
    assert.equal((await b.c.post(`/api/chat/${conv}/messages`, { file_id: up.file_id })).status, 400, 'fichier d\'un autre auteur');
    const fm = (await a.c.post(`/api/chat/${dm.id}/messages`, { file_id: up.file_id })).data; assert.equal(fm.file.name, 'Compte rendu.pdf');
    const dl = await t.getRaw(`/api/chat/files/${up.file_id}`); assert.equal(dl.status, 200); assert.equal(dl.length, pdf.length);
    assert.equal((await b.c.getRaw(`/api/chat/files/${up.file_id}`)).status, 403);
    assert.equal((await admin.get(`/api/files/${up.file_id}`)).status, 404, 'pas exposé comme fichier de cours');

    // Suppression : l'auteur, ou l'enseignant dans le fil de classe ; pas un autre élève.
    const msg = (await b.c.post(`/api/chat/${conv}/messages`, { body: 'hors sujet' })).data;
    assert.equal((await a.c.del(`/api/chat/messages/${msg.id}`)).status, 403);
    assert.equal((await t.del(`/api/chat/messages/${msg.id}`)).status, 200);
    const after = (await a.c.get(`/api/chat/${conv}/messages`)).data.messages.find(m => m.id === msg.id);
    assert.equal(after.deleted, true); assert.equal(after.body, null);

    // Effacement d'un élève : ses conversations privées et ses fichiers disparaissent.
    assert.equal((await admin.del('/api/users/' + a.id)).status, 200);
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM chat_conversations WHERE id=?').get(dm.id)).n, 0);
    assert.equal((await ctx.db.prepare("SELECT COUNT(*) n FROM files WHERE kind='chat'").get()).n, 0);
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM chat_messages WHERE user_id=?').get(a.id)).n, 0);
  } finally { ctx.close(); }
});

test('messagerie : dans le supérieur, les étudiants d\'une même classe s\'écrivent en privé', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'chat-sup', 'superieur');
    const cls = (await admin.post('/api/classes', { name: 'Licence 2 Cyber', level: 'superieur' })).data;
    const cls2 = (await admin.post('/api/classes', { name: 'Master 1 Data', level: 'superieur', specialite: 'iadata' })).data;
    const mk = async (login, cid) => { const u = (await admin.post('/api/users', { role: 'student', name: 'Étudiant ' + login, email: login, class_id: cid })).data; const c = ctx.client(); await c.post('/api/login', { email: login, password: u.password }); return { ...u, c }; };
    const a = await mk('ama', cls.id), b = await mk('ben', cls.id), z = await mk('zed', cls2.id);
    assert.equal((await a.c.get('/api/chat')).data.dm_students, true);
    const dm = await a.c.post('/api/chat/direct', { user_id: b.id }); assert.equal(dm.status, 200);
    assert.equal((await a.c.post(`/api/chat/${dm.data.id}/messages`, { body: 'On révise ensemble ?' })).status, 200);
    assert.equal((await b.c.get('/api/chat/unread')).data.unread, 1);
    assert.equal((await a.c.post('/api/chat/direct', { user_id: z.id })).status, 403, 'pas d\'étudiant d\'une autre classe');
  } finally { ctx.close(); }
});

test('missions professionnelles : adaptées à la formation et données en devoir', async () => {
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'mis', 'superieur');
    const cyber = (await admin.post('/api/classes', { name: 'BTS SIO 2', level: 'superieur', programme: 'bts', specialite: 'cyber' })).data;
    const data = (await admin.post('/api/classes', { name: 'Master 2 Data', level: 'superieur', programme: 'master', specialite: 'iadata' })).data;
    const M = require('../content/missions');
    const mc = (await admin.get('/api/missions?class_id=' + cyber.id)).data, md = (await admin.get('/api/missions?class_id=' + data.id)).data;
    assert.ok(mc.length >= 2 && mc.every(m => m.specialite === 'cyber' && m.programme === 'bts'));
    assert.ok(md.length >= 2 && md.every(m => m.specialite === 'iadata' && m.programme === 'master'));
    assert.ok(!mc.some(m => md.some(x => x.id === m.id)), 'pas de mission commune entre formations');
    assert.equal((await admin.get('/api/missions')).status, 400);
    const m = mc[0];
    assert.ok(m.instructions.length < 4000 && m.instructions.includes('Grille de notation'));
    const r = await admin.post('/api/assignments', { class_id: cyber.id, kind: 'file', title: m.title, instructions: m.instructions, due_at: new Date(Date.now() + 864e5 * 14).toISOString(), max_score: 20 });
    assert.equal(r.status, 200);
    // Toutes les grilles font 20 points, chaque formation a au moins deux missions.
    for (const x of M.MISSIONS) assert.equal(x.rubric.reduce((a, b) => a + b[1], 0), 20, x.id);
    const P = require('../content/programmes');
    for (const p of Object.keys(P.TRACKS)) for (const s of Object.keys(P.TRACKS[p])) assert.ok(M.forClass({ level: 'superieur', programme: p, specialite: s }).length >= 2, `${p} × ${s}`);
    assert.equal(M.forClass({ level: 'superieur' }).length, 0, 'aucune mission sans formation');
  } finally { ctx.close(); }
});

test('projets de soutenance : un par formation, lancés en jalons + soutenance', async () => {
  const PJ = require('../content/projects'), P = require('../content/programmes');
  for (const p of Object.keys(P.TRACKS)) for (const s of Object.keys(P.TRACKS[p])) assert.ok(PJ.forClass({ level: 'superieur', programme: p, specialite: s }).length >= 1, `${p} × ${s}`);
  for (const p of PJ.PROJECTS) {
    assert.equal(p.milestones.reduce((a, m) => a + m.points, 0), 16, p.id + ' : jalons sur 16');
    assert.ok(p.milestones.every(m => m.week <= p.duration), p.id + ' : jalons dans la durée');
    assert.ok(p.milestones.every((m, i) => PJ.jalonInstructions(p, m, i).length < 4000) && PJ.defenseInstructions(p).length < 4000);
    assert.ok(require('fs').existsSync(require('path').join(__dirname, '..', 'public', 'projets', p.id + '.pdf')), p.id + ' : cahier des charges PDF');
  }
  assert.equal(PJ.forClass({ level: 'superieur' }).length, 0);
  const ctx = boot();
  try {
    const { admin } = await school(ctx, 'pj', 'superieur');
    const cls = (await admin.post('/api/classes', { name: 'Licence 3 Cyber', level: 'superieur', programme: 'licence', specialite: 'cyber' })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Awa', email: 'awa', class_id: cls.id })).data;
    const list = (await admin.get('/api/projects?class_id=' + cls.id)).data;
    assert.ok(list.length >= 1 && list.every(p => p.specialite === 'cyber' && p.programme === 'licence' && !p.run));
    const p = list[0];
    assert.equal((await admin.post('/api/projects/launch', { class_id: cls.id, project_id: 'pj-bts-dev-centre-sante' })).status, 400, 'projet d\'une autre formation');
    const r = await admin.post('/api/projects/launch', { class_id: cls.id, project_id: p.id, start_at: '2027-01-04T08:00:00.000Z' });
    assert.equal(r.status, 200); assert.equal(r.data.assignments, p.milestones.length + 1);
    assert.equal((await admin.post('/api/projects/launch', { class_id: cls.id, project_id: p.id })).status, 409);
    const s = ctx.client(); await s.post('/api/login', { email: 'awa', password: st.password });
    const hw = (await s.get('/api/assignments')).data.filter(a => a.title.startsWith('Projet'));
    assert.equal(hw.length, p.milestones.length + 1);
    assert.equal(hw.reduce((a, x) => a + x.max_score, 0), 20, 'jalons + soutenance = 20 points');
    const mine = (await s.get('/api/projects/mine')).data; assert.equal(mine[0].id, p.id); assert.ok(mine[0].pdf && mine[0].context);
    assert.ok((await admin.get('/api/projects?class_id=' + cls.id)).data.find(x => x.id === p.id).run);
    assert.equal((await admin.del('/api/classes/' + cls.id)).status, 200);
    assert.equal((await ctx.db.prepare('SELECT COUNT(*) n FROM project_runs').get()).n, 0);
  } finally { ctx.close(); }
});

/* ───────── Sécurité de bout en bout ───────── */
const sec = require('../server/core/security');
const crypto = require('crypto');

test('sécurité : en-têtes stricts (CSP sans script en ligne non autorisé), CSRF refusé', async () => {
  const ctx = boot();
  try {
    const r = await fetch(ctx.base + '/');
    const csp = r.headers.get('content-security-policy');
    const scriptSrc = csp.split(';').map(x => x.trim()).find(x => x.startsWith('script-src'));
    assert.ok(scriptSrc && !scriptSrc.includes('unsafe-inline') && !scriptSrc.includes('unsafe-eval'), 'aucun script en ligne arbitraire');
    assert.match(csp, /default-src 'self'/); assert.match(csp, /object-src 'none'/); assert.match(csp, /frame-ancestors 'none'/);
    // le script en ligne de la page d'accueil est autorisé par son empreinte, et aucune page n'a de gestionnaire on…=
    const html = await r.text();
    for (const h of sec.inlineScriptHashes(html)) assert.ok(scriptSrc.includes(h), 'empreinte du script de la page');
    const pub = path.join(__dirname, '..', 'public');
    const pages = [...fs.readdirSync(pub).filter(f => f.endsWith('.html')), ...fs.readdirSync(path.join(pub, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f)];
    assert.ok(pages.length >= 18, 'pages et scripts du site introuvables');
    for (const f of pages)
      assert.ok(!/\son(click|load|error|submit|change|input)=/.test(fs.readFileSync(path.join(pub, f), 'utf8')), `gestionnaire en ligne dans ${f}`);
    assert.equal(r.headers.get('cross-origin-opener-policy'), 'same-origin');
    assert.equal(r.headers.get('x-frame-options'), 'DENY');

    const { admin } = await school(ctx, 'csrf');
    const cookie = admin.cookie();
    const post = (headers) => fetch(ctx.base + '/api/classes', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie, ...headers }, body: JSON.stringify({ name: 'X', level: 'superieur', specialite: 'cyber' }) });
    assert.equal((await post({ Origin: 'https://site-pirate.example' })).status, 403, 'origine étrangère');
    assert.equal((await post({ 'Sec-Fetch-Site': 'cross-site' })).status, 403, 'requête inter-sites');
    assert.equal((await post({ Origin: 'null' })).status, 403, 'origine opaque');
    assert.equal((await post({ Origin: ctx.base, 'Sec-Fetch-Site': 'same-origin' })).status, 200, 'nos propres pages passent');
    // cookie de session : HttpOnly + SameSite=Strict
    const lr = await fetch(ctx.base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'dir-csrf@test.fr', password: 'Phrase-solide-42' }) });
    assert.match(lr.headers.get('set-cookie'), /HttpOnly/i); assert.match(lr.headers.get('set-cookie'), /SameSite=Strict/i);
  } finally { ctx.close(); }
});

test('sécurité : politique de mot de passe, sessions révoquées (déconnexion, changement, réinitialisation)', async () => {
  const ctx = boot();
  try {
    const reg = async p => await ctx.client().post('/api/register-school', { school: 'École P', name: 'Awa Kone', email: 'awa.kone@test.fr', password: p });
    assert.equal((await reg('court')).status, 400);
    assert.match((await reg('azerty123456')).data.error, /plus utilisés|trop simple/);
    assert.match((await reg('Azerty123')).data.error, /10 caractères/);
    assert.match((await reg('awakone-2026!')).data.error, /identifiant ou votre nom/);
    assert.equal((await reg('aaaaaaaaaaaa')).status, 400);
    assert.equal((await reg('Le baobab de Bouaké')).status, 200);

    const { admin } = await school(ctx, 'sess');
    const other = ctx.client(); await other.post('/api/login', { email: 'dir-sess@test.fr', password: 'Phrase-solide-42' });
    assert.equal((await other.get('/api/me')).status, 200);
    // Déconnexion sur un appareil = toutes les sessions fermées (un cookie volé ne sert plus à rien).
    const stolen = other.cookie();
    await other.post('/api/logout');
    assert.equal((await admin.get('/api/me')).status, 401, 'autre session fermée');
    assert.equal((await fetch(ctx.base + '/api/me', { headers: { Cookie: stolen } })).status, 401, 'cookie copié inutilisable');
    // Changement de mot de passe : la session courante continue, les autres sont fermées.
    const a = ctx.client(), b = ctx.client();
    await a.post('/api/login', { email: 'dir-sess@test.fr', password: 'Phrase-solide-42' }); await b.post('/api/login', { email: 'dir-sess@test.fr', password: 'Phrase-solide-42' });
    assert.equal((await a.post('/api/change-password', { currentPassword: 'Phrase-solide-42', newPassword: 'Nouvelle phrase 2026', confirmPassword: 'Nouvelle phrase 2026' })).status, 200);
    assert.equal((await a.get('/api/me')).status, 200); assert.equal((await b.get('/api/me')).status, 401);
    // Jeton forgé avec un autre algorithme (« none ») ou une autre clé : refusé.
    const fake = (h, p) => Buffer.from(JSON.stringify(h)).toString('base64url') + '.' + Buffer.from(JSON.stringify(p)).toString('base64url');
    const me = (await a.get('/api/me')).data;
    const none = fake({ alg: 'none', typ: 'JWT' }, { id: me.id, role: 'admin', school_id: me.school_id, sv: 2 }) + '.';
    assert.equal((await fetch(ctx.base + '/api/me', { headers: { Cookie: 'token=' + none } })).status, 401);
    // Réinitialisation par l'enseignant : mot de passe provisoire de 10 caractères, sessions de l'étudiant fermées.
    const cls = (await a.post('/api/classes', { name: 'L1', level: 'superieur', specialite: 'cyber' })).data;
    const st = (await a.post('/api/users', { role: 'student', name: 'Jean', email: 'jean-s', class_id: cls.id })).data;
    assert.match(st.password, /^[A-Za-z2-9]{10}$/);
    const sc = ctx.client(); await sc.post('/api/login', { email: 'jean-s', password: st.password });
    assert.equal((await sc.get('/api/me')).status, 200);
    assert.equal((await a.post(`/api/users/${st.id}/reset-password`)).status, 200);
    assert.equal((await sc.get('/api/me')).status, 401, 'session de l\'étudiant fermée après réinitialisation');
  } finally { ctx.close(); }
});

test('sécurité : double authentification (TOTP), codes de secours, rejeu refusé, politique d\'établissement', async () => {
  const ctx = boot();
  try {
    const { admin, schoolId } = await school(ctx, 'tfa');
    const login = async (c, extra = {}) => await c.post('/api/login', { email: 'dir-tfa@test.fr', password: 'Phrase-solide-42', ...extra });
    assert.equal((await admin.post('/api/2fa/setup', { password: 'faux' })).status, 400);
    const s = (await admin.post('/api/2fa/setup', { password: 'Phrase-solide-42' })).data;
    assert.match(s.qr_svg, /^<svg/); assert.match(s.otpauth, /^otpauth:\/\/totp\//);
    const secret = s.secret.replace(/\s/g, '');
    const stored = (await ctx.db.prepare("SELECT totp_secret FROM users WHERE email='dir-tfa@test.fr'").get()).totp_secret;
    assert.ok(stored.startsWith('v1:') && !stored.includes(secret), 'secret chiffré en base');
    assert.equal((await admin.post('/api/2fa/enable', { code: '000000' })).status, 400);
    const en = await admin.post('/api/2fa/enable', { code: sec.totpAt(secret) });
    assert.equal(en.status, 200); assert.equal(en.data.recovery_codes.length, 10);
    assert.equal((await admin.get('/api/me')).status, 200, 'session courante renouvelée');
    const codesStored = (await ctx.db.prepare("SELECT recovery_codes FROM users WHERE email='dir-tfa@test.fr'").get()).recovery_codes;
    assert.ok(!codesStored.includes(en.data.recovery_codes[0]), 'codes de secours stockés sous forme d\'empreinte');

    // Connexion : mot de passe seul insuffisant
    const c = ctx.client();
    const r1 = await login(c); assert.equal(r1.status, 401); assert.equal(r1.data.code, 'totp_required');
    assert.equal((await c.get('/api/me')).status, 401, 'aucune session ouverte sans le code');
    assert.equal((await login(c, { code: '123456' })).status, 401);
    // le code de l'activation a déjà servi : le rejouer est refusé
    const next = sec.totpAt(secret, Date.now() + 30000);
    assert.equal((await login(c, { code: next })).status, 200, 'code valide (pas suivant toléré)');
    assert.equal((await login(ctx.client(), { code: next })).status, 401, 'même code rejoué : refusé');
    // code de secours : une seule fois
    const rc = en.data.recovery_codes[0];
    assert.equal((await login(ctx.client(), { code: rc.toLowerCase() })).status, 200);
    assert.equal((await login(ctx.client(), { code: rc })).status, 401, 'code de secours à usage unique');
    // force brute du code bloquée
    const bf = ctx.client(); for (let i = 0; i < 5; i++) await login(bf, { code: String(100000 + i) });
    assert.equal((await login(bf, { code: sec.totpAt(secret, Date.now() + 60000) })).status, 429);

    // Politique : 2FA obligatoire pour le personnel
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'Prof T', email: 'prof-t' })).data;
    assert.equal((await admin.put('/api/security', { require_2fa: true })).status, 200);
    const tc = ctx.client(); await tc.post('/api/login', { email: 'prof-t', password: teacher.password });
    const blockedCall = await tc.get('/api/classes'); assert.equal(blockedCall.status, 403); assert.equal(blockedCall.data.code, 'totp_setup_required');
    assert.equal((await tc.get('/api/me')).data.totp_setup_required, true);
    const ts = (await tc.post('/api/2fa/setup', { password: teacher.password })).data;
    assert.equal((await tc.post('/api/2fa/enable', { code: sec.totpAt(ts.secret.replace(/\s/g, '')) })).status, 200);
    assert.equal((await tc.get('/api/classes')).status, 200, 'accès rendu après activation');
    assert.equal((await tc.post('/api/2fa/disable', { password: teacher.password, code: 'x' })).status, 403, 'désactivation interdite par la politique');
    // Téléphone perdu : la direction retire la 2FA (sessions fermées)
    assert.equal((await admin.post(`/api/users/${teacher.id}/reset-2fa`)).status, 200);
    assert.equal((await tc.get('/api/me')).status, 401);
    const sv = (await admin.get('/api/security')).data;
    assert.equal(sv.require_2fa, true); assert.equal(sv.staff.find(u => u.login === 'prof-t').totp_enabled, false);

    // Journal de sécurité : événements enregistrés, réservé à l'établissement
    const log = (await admin.get('/api/audit')).data.items.map(i => i.action);
    for (const a of ['login', 'login_failed', '2fa_enabled', '2fa_recovery_used', 'security_policy', '2fa_reset_by_admin', 'user_created']) assert.ok(log.includes(a), 'journal : ' + a);
    assert.ok((await admin.get('/api/audit?kind=alerts')).data.items.every(i => !i.ok || i.action !== 'login'));
    const other = await school(ctx, 'tfa2');
    assert.equal((await other.admin.get('/api/audit')).data.items.filter(i => i.action === 'login_failed').length, 0, 'journal cloisonné par établissement');
    assert.equal((await tc.get('/api/audit')).status, 401);
    assert.ok((await ctx.db.prepare('SELECT COUNT(*) n FROM audit_log WHERE school_id=?').get(schoolId)).n > 5);
  } finally { ctx.close(); }
});

test('sécurité : confirmation d\'identité pour l\'export, fichiers chiffrés au repos, sauvegarde chiffrée', async () => {
  const ctx = boot({ FILES_KEY: 'ab'.repeat(32) });
  try {
    const { admin, schoolId } = await school(ctx, 'exp');
    assert.equal((await admin.getRaw('/api/export')).status, 200, 'connexion récente : export direct');
    // Session ancienne (connectée il y a 1 h) : confirmation exigée
    const u = await ctx.db.prepare("SELECT * FROM users WHERE email='dir-exp@test.fr'").get();
    const jwt = require('jsonwebtoken');
    const old = jwt.sign({ id: u.id, role: 'admin', school_id: u.school_id, name: u.name, sv: u.session_version, at: Date.now() - 3600e3 }, 'test-secret-test-secret', { expiresIn: '8h' });
    const oldGet = await fetch(ctx.base + '/api/export', { headers: { Cookie: 'token=' + old } });
    assert.equal(oldGet.status, 403); assert.equal((await oldGet.json()).code, 'reauth_required');
    const bad = await fetch(ctx.base + '/api/reauth', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: 'token=' + old }, body: JSON.stringify({ password: 'faux' }) });
    assert.equal(bad.status, 400);
    const ok = await fetch(ctx.base + '/api/reauth', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: 'token=' + old }, body: JSON.stringify({ password: 'Phrase-solide-42' }) });
    assert.equal(ok.status, 200);
    const fresh = ok.headers.get('set-cookie').split(';')[0];
    assert.equal((await fetch(ctx.base + '/api/export', { headers: { Cookie: fresh } })).status, 200);

    // Fichier déposé : chiffré sur le disque (AES-256-GCM), restitué en clair à la personne autorisée
    await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', period_end=? WHERE id=?").run(new Date(Date.now() + 1e10).toISOString(), schoolId);
    const cls = (await admin.post('/api/classes', { name: 'L2', level: 'superieur' })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Ana', email: 'ana-x', class_id: cls.id })).data;
    const sc = ctx.client(); await sc.post('/api/login', { email: 'ana-x', password: st.password });
    const hw = (await admin.post('/api/assignments', { class_id: cls.id, kind: 'file', title: 'Rapport', due_at: new Date(Date.now() + 864e5).toISOString() })).data;
    const PDF = Buffer.concat([Buffer.from('%PDF-1.4\nDonnées personnelles de test\n'), Buffer.alloc(200, 32)]);
    const up = await sc.postRaw(`/api/assignments/${hw.id}/upload`, PDF, { 'Content-Type': 'application/pdf', 'x-file-name': 'rapport.pdf' });
    assert.equal(up.status, 200);
    const f = await ctx.db.prepare('SELECT storage FROM files WHERE id=?').get(up.data.file_id);
    const onDisk = await ctx.app.locals.store.get(f.storage);
    assert.equal(onDisk.subarray(0, 4).toString(), 'CSE1'); assert.ok(!onDisk.includes(Buffer.from('Données personnelles')), 'contenu illisible sur le disque');
    await sc.post(`/api/assignments/${hw.id}/submit`, { file_id: up.data.file_id });
    const dl = await admin.getRaw(`/api/assignments/${hw.id}/file/${st.id}`);
    assert.equal(dl.status, 200); assert.ok(dl.body.equals(PDF), 'fichier restitué intact');
    // altération du fichier chiffré : détectée (pas de contenu falsifié servi)
    onDisk[onDisk.length - 1] ^= 1; await ctx.app.locals.store.put(f.storage, onDisk);
    assert.notEqual((await admin.getRaw(`/api/assignments/${hw.id}/file/${st.id}`)).status, 200);

    // Sauvegarde chiffrée, restaurable avec la clé (SQLite ; sous PostgreSQL, sauvegardes de l'hébergeur)
    if (ctx.db.kind !== 'sqlite') return;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cs-bk-'));
    const { target } = await backupNow(ctx.db, dir, 7, ctx.app.locals.vault);
    const enc = fs.readFileSync(target);
    assert.equal(enc.subarray(0, 4).toString(), 'CSE1'); assert.ok(!enc.includes(Buffer.from('SQLite format')));
    const plain = ctx.app.locals.vault.open(enc); assert.equal(plain.subarray(0, 15).toString(), 'SQLite format 3');
  } finally { ctx.close(); }
});

test('devoir avec sujet PDF de l\'enseignant : dépôt chiffré, lecture par la classe seulement, remplacement, suppression', async () => {
  const ctx = boot();
  try {
    const { admin, schoolId } = await school(ctx, 'sj');
    await ctx.db.prepare("UPDATE schools SET status='active', plan='ecole', period_end=? WHERE id=?").run(new Date(Date.now() + 1e10).toISOString(), schoolId);
    const teacher = (await admin.post('/api/users', { role: 'teacher', name: 'Prof S', email: 'prof-s' })).data;
    const other = (await admin.post('/api/users', { role: 'teacher', name: 'Prof O', email: 'prof-o' })).data;
    const cls = (await admin.post('/api/classes', { name: 'M1 Cyber', level: 'superieur', teacher_id: teacher.id })).data;
    const cls2 = (await admin.post('/api/classes', { name: 'M1 Autre', level: 'superieur', teacher_id: other.id })).data;
    const st = (await admin.post('/api/users', { role: 'student', name: 'Kofi', email: 'kofi-s', class_id: cls.id })).data;
    const st2 = (await admin.post('/api/users', { role: 'student', name: 'Ines', email: 'ines-s', class_id: cls2.id })).data;
    const tc = ctx.client(); await tc.post('/api/login', { email: 'prof-s', password: teacher.password });
    const oc = ctx.client(); await oc.post('/api/login', { email: 'prof-o', password: other.password });
    const sc = ctx.client(); await sc.post('/api/login', { email: 'kofi-s', password: st.password });
    const sc2 = ctx.client(); await sc2.post('/api/login', { email: 'ines-s', password: st2.password });
    const hw = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'file', title: 'Audit du réseau de l\'hôpital', due_at: new Date(Date.now() + 864e5).toISOString() })).data;
    const SUJET = Buffer.concat([Buffer.from('%PDF-1.7\nSujet : audit du réseau\n'), Buffer.alloc(500, 32)]);
    const up = async (u, b, name = 'sujet audit.pdf') => await u.postRaw(`/api/assignments/${hw.id}/subject`, b, { 'Content-Type': 'application/pdf', 'x-file-name': encodeURIComponent(name) });
    assert.equal((await up(tc, Buffer.from('MZ\x90\x00 pas un pdf'))).status, 415, 'seulement des PDF');
    assert.equal((await up(sc, SUJET)).status, 403, 'un étudiant ne dépose pas de sujet');
    assert.equal((await up(oc, SUJET)).status, 404, 'enseignant d\'une autre classe');
    const r = await up(tc, SUJET); assert.equal(r.status, 200); assert.equal(r.data.subject.name, 'sujet audit.pdf');
    // l'étudiant voit le sujet dans son devoir et peut le lire
    const mine = (await sc.get('/api/assignments')).data.find(a => a.id === hw.id);
    assert.deepEqual(mine.subject, { name: 'sujet audit.pdf', size: SUJET.length });
    const dl = await sc.getRaw(`/api/assignments/${hw.id}/subject`); assert.equal(dl.status, 200); assert.ok(dl.body.equals(SUJET));
    assert.match(dl.headers.get('content-disposition'), /attachment/);
    assert.match((await sc.getRaw(`/api/assignments/${hw.id}/subject?inline=1`)).headers.get('content-disposition'), /^inline/);
    assert.equal((await sc2.getRaw(`/api/assignments/${hw.id}/subject`)).status, 404, 'étudiant d\'une autre classe');
    assert.equal((await oc.getRaw(`/api/assignments/${hw.id}/subject`)).status, 404, 'enseignant d\'une autre classe');
    assert.equal((await admin.getRaw(`/api/assignments/${hw.id}/subject`)).status, 200, 'la direction peut le consulter');
    // chiffré sur le disque
    const f = await ctx.db.prepare('SELECT f.storage FROM assignments a JOIN files f ON f.id=a.file_id WHERE a.id=?').get(hw.id);
    assert.equal((await ctx.app.locals.store.get(f.storage)).subarray(0, 4).toString(), 'CSE1');
    // remplacement : l'ancien fichier est effacé
    const V2 = Buffer.concat([Buffer.from('%PDF-1.7\nversion 2\n'), Buffer.alloc(100, 32)]);
    assert.equal((await up(tc, V2, 'sujet-v2.pdf')).status, 200);
    assert.equal(await ctx.app.locals.store.get(f.storage), null, 'ancien sujet supprimé');
    assert.equal((await ctx.db.prepare("SELECT COUNT(*) n FROM files WHERE kind='subject'").get()).n, 1);
    assert.ok((await sc.getRaw(`/api/assignments/${hw.id}/subject`)).body.equals(V2));
    // suppression du devoir : le sujet disparaît avec lui
    assert.equal((await tc.del(`/api/assignments/${hw.id}`)).status, 200);
    assert.equal((await ctx.db.prepare("SELECT COUNT(*) n FROM files WHERE kind='subject'").get()).n, 0);
    // retrait explicite
    const hw2 = (await tc.post('/api/assignments', { class_id: cls.id, kind: 'text', title: 'Lecture', due_at: new Date(Date.now() + 864e5).toISOString() })).data;
    await tc.postRaw(`/api/assignments/${hw2.id}/subject`, SUJET, { 'Content-Type': 'application/pdf', 'x-file-name': 'a.pdf' });
    assert.equal((await tc.del(`/api/assignments/${hw2.id}/subject`)).status, 200);
    assert.equal((await sc.get('/api/assignments')).data.find(a => a.id === hw2.id).subject, null);
  } finally { ctx.close(); }
});
