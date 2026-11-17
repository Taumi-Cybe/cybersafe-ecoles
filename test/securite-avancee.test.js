'use strict';
// Protections ajoutées après la deuxième campagne d'intrusion : fichiers piégés, inactivité de session,
// verrouillage par adresse, saturation du hachage, journal inviolable, alertes e-mail, security.txt.
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('zlib');
const jwt = require('jsonwebtoken');
const { boot, scenario, PDF } = require('./pentest/harness');

// Petite archive ZIP (méthode « stockée ») contenant les fichiers indiqués.
function zip(files) {
  const locals = [], centrals = []; let off = 0;
  for (const [name, content] of Object.entries(files)) {
    const n = Buffer.from(name), d = Buffer.from(content), crc = zlib.crc32 ? zlib.crc32(d) : 0;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt32LE(crc >>> 0, 14); lh.writeUInt32LE(d.length, 18); lh.writeUInt32LE(d.length, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt32LE(crc >>> 0, 16); ch.writeUInt32LE(d.length, 20); ch.writeUInt32LE(d.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, n, d); centrals.push(ch, n); off += 30 + n.length + d.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, end]);
}
const silent = async fn => { const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {}; try { return await fn(); } finally { console.log = l; console.warn = w; } };

test('fichiers piégés : PDF avec JavaScript, action de lancement ou fichier joint, archives avec exécutables ou macros', async () => {
  const ctx = boot();
  try {
    const S = await silent(async () => await scenario(ctx));
    const pdfJs = Buffer.from('%PDF-1.4\n1 0 obj <</Type/Catalog/OpenAction <</S/JavaScript/JS(app.alert(1))>>>> endobj\n');
    const pdfObf = Buffer.from('%PDF-1.4\n1 0 obj <</S/Java#53cript>> endobj\n');
    const pdfZ = Buffer.concat([Buffer.from('%PDF-1.5\n1 0 obj<</Filter/FlateDecode>>stream\n'), zlib.deflateSync(Buffer.from('<</S/Launch/F(cmd.exe)>>')), Buffer.from('\nendstream endobj\n')]);
    const pdfEmb = Buffer.from('%PDF-1.7\n<</Names<</EmbeddedFiles 2 0 R>>>>\n');
    const H = name => ({ 'Content-Type': 'application/pdf', 'x-file-name': name });
    for (const [b, why] of [[pdfJs, 'JavaScript'], [pdfObf, 'nom obfusqué'], [pdfZ, 'flux compressé'], [pdfEmb, 'fichier embarqué']]) {
      assert.equal((await S.t1.c.raw('POST', '/api/files', b, H('cours.pdf'))).status, 422, 'cours : ' + why);
      assert.equal((await S.t1.c.raw('POST', `/api/assignments/${S.hw.id}/subject`, b, H('sujet.pdf'))).status, 422, 'sujet : ' + why);
      assert.equal((await S.s1.c.raw('POST', `/api/chat/${S.conv.id}/upload`, b, H('pj.pdf'))).status, 422, 'messagerie : ' + why);
    }
    assert.equal((await S.t1.c.raw('POST', '/api/files', PDF('sain'), H('sain.pdf'))).status, 200, 'un PDF sain passe');
    const Z = { 'Content-Type': 'application/zip' };
    assert.equal((await S.s1.c.raw('POST', `/api/chat/${S.conv.id}/upload`, zip({ 'TP/notes.txt': 'ok', 'TP/setup.exe': 'MZ' }), { ...Z, 'x-file-name': 'tp.zip' })).status, 422, 'exécutable dans un zip');
    assert.equal((await S.s1.c.raw('POST', `/api/chat/${S.conv.id}/upload`, zip({ 'facture.pdf.lnk': 'x' }), { ...Z, 'x-file-name': 'facture.zip' })).status, 422, 'raccourci Windows');
    assert.equal((await S.s1.c.raw('POST', `/api/chat/${S.conv.id}/upload`, zip({ '[Content_Types].xml': '<x/>', 'word/document.xml': '<w/>', 'word/vbaProject.bin': 'macro' }), { ...Z, 'x-file-name': 'rapport.docx' })).status, 422, 'macro dans un .docx');
    assert.equal((await S.s1.c.raw('POST', `/api/chat/${S.conv.id}/upload`, zip({ '../../etc/cron.d/x': 'x' }), { ...Z, 'x-file-name': 'a.zip' })).status, 422, 'chemin remontant (zip slip)');
    assert.equal((await S.s1.c.raw('POST', `/api/chat/${S.conv.id}/upload`, zip({ 'projet/server.js': 'console.log(1)', 'projet/install.ps1': 'Write-Host ok', 'projet/README.md': '# ok' }), { ...Z, 'x-file-name': 'projet.zip' })).status, 200, 'le code source d\'un projet passe');
    const log = (await S.A.admin.get('/api/audit?kind=alerts')).data.items;
    assert.ok(log.some(i => i.action === 'upload_blocked' && !i.ok), 'tentative tracée dans le journal de sécurité');
  } finally { ctx.close(); }
});

test('session : fermeture après inactivité (30 min personnel, 60 min étudiant), 8 h au total, actualisations automatiques non comptées', async () => {
  const ctx = boot();
  try {
    const S = await silent(async () => await scenario(ctx));
    const u = await ctx.db.prepare("SELECT * FROM users WHERE email='prof-a1'").get(), st = await ctx.db.prepare("SELECT * FROM users WHERE email='etu-a1'").get();
    const tok = (x, claims) => jwt.sign({ id: x.id, role: x.role, school_id: x.school_id, name: x.name, sv: x.session_version, at: Date.now(), st: Date.now() - 3600e3, act: Date.now(), ...claims }, ctx.env.JWT_SECRET, { expiresIn: '8h' });
    const call = async (t, url = '/api/me', h = {}) => { const r = await fetch(ctx.base + url, { headers: { Cookie: 'token=' + t, ...h } }); return { status: r.status, body: await r.json().catch(() => ({})), cookie: r.headers.get('set-cookie') }; };
    const idleStaff = await call(tok(u, { act: Date.now() - 31 * 60e3 }));
    assert.equal(idleStaff.status, 401); assert.equal(idleStaff.body.code, 'session_expired');
    assert.equal((await call(tok(st, { act: Date.now() - 31 * 60e3 }))).status, 200, 'étudiant : 31 min d\'inactivité tolérées');
    assert.equal((await call(tok(st, { act: Date.now() - 61 * 60e3 }))).status, 401, 'étudiant : 61 min → fermée');
    assert.equal((await call(tok(u, { st: Date.now() - 8.1 * 3600e3 }))).status, 401, 'durée totale dépassée');
    const active = await call(tok(u, { act: Date.now() - 5 * 60e3 }));
    assert.equal(active.status, 200); assert.match(active.cookie || '', /^token=/, 'activité : jeton renouvelé');
    const renewed = jwt.decode(active.cookie.split(';')[0].slice(6));
    assert.ok(Date.now() - renewed.act < 5000 && Date.now() - renewed.st > 3500e3, 'activité remise à zéro, début de session conservé');
    const poll = await call(tok(u, { act: Date.now() - 5 * 60e3 }), '/api/chat/unread', { 'X-Background': '1' });
    assert.equal(poll.status, 200); assert.equal(poll.cookie, null, 'une actualisation automatique ne prolonge pas la session');
  } finally { ctx.close(); }
});

test('connexion : un tiers ne peut plus bloquer un compte à distance ; saturation du hachage contenue', async () => {
  const ctx = boot({ TRUST_PROXY: '1', LOGIN_MAX_INFLIGHT: '4' });
  try {
    await silent(async () => await scenario(ctx));
    const from = ip => ({ 'X-Forwarded-For': ip });
    const att = ctx.client();
    for (let i = 0; i < 10; i++) await att.post('/api/login', { email: 'prof-a1', password: 'faux' + i }, from('198.51.100.9'));
    assert.equal((await att.post('/api/login', { email: 'prof-a1', password: 'faux' }, from('198.51.100.9'))).status, 429, 'l\'attaquant est bloqué');
    const pw = (await ctx.db.prepare("SELECT 1 FROM users WHERE email='prof-a1'").get()) && 'x';
    // l'enseignant, depuis son adresse, n'est pas bloqué (le mot de passe est faux ici : 401 et non 429)
    assert.equal((await ctx.client().post('/api/login', { email: 'prof-a1', password: 'encore-faux' + pw }, from('192.0.2.50'))).status, 401);
    // attaque distribuée : 50 échecs au total bloquent le compte
    for (let i = 0; i < 45; i++) await ctx.client().post('/api/login', { email: 'prof-a1', password: 'd' + i }, from('203.0.113.' + (i + 1)));
    assert.equal((await ctx.client().post('/api/login', { email: 'prof-a1', password: 'x' }, from('192.0.2.77'))).status, 429, 'attaque distribuée : compte bloqué');
    // déluge de connexions simultanées : au-delà de 4 vérifications en cours, réponse 503 immédiate
    const rs = await Promise.all(Array.from({ length: 40 }, async (_, i) => await ctx.client().post('/api/login', { email: 'inconnu' + i, password: 'x' }, from('10.0.' + i + '.1'))));
    assert.ok(rs.some(r => r.status === 503), 'certaines requêtes refusées (503)'); assert.ok(rs.every(r => [401, 503].includes(r.status)));
    assert.equal((await ctx.client().get('/api/health')).status, 200);
  } finally { ctx.close(); }
});

test('journal de sécurité inviolable : toute modification directe en base est détectée', async () => {
  const ctx = boot();
  try {
    const S = await silent(async () => await scenario(ctx));
    let v = (await S.A.admin.get('/api/audit/verify')).data;
    assert.equal(v.ok, true); assert.ok(v.entries >= 5);
    const row = await ctx.db.prepare('SELECT id FROM audit_log WHERE school_id=? ORDER BY id LIMIT 1 OFFSET 2').get(S.A.sid);
    await ctx.db.prepare("UPDATE audit_log SET actor='Quelqu''un d''autre' WHERE id=?").run(row.id);
    v = (await S.A.admin.get('/api/audit/verify')).data;
    assert.equal(v.ok, false); assert.equal(v.first_broken.id, row.id, 'ligne modifiée repérée');
    // suppression d'une ligne au milieu
    const ctx2 = boot();
    try {
      const S2 = await silent(async () => await scenario(ctx2));
      const mid = await ctx2.db.prepare('SELECT id FROM audit_log WHERE school_id=? ORDER BY id LIMIT 1 OFFSET 3').get(S2.A.sid);
      await ctx2.db.prepare('DELETE FROM audit_log WHERE id=?').run(mid.id);
      assert.equal((await S2.A.admin.get('/api/audit/verify')).data.ok, false, 'ligne supprimée repérée');
      assert.equal((await S2.A.admin.get('/api/security')).data.journal.ok, false, 'alerte affichée à la direction');
      assert.equal((await S2.t1.c.get('/api/audit/verify')).status, 403);
    } finally { ctx2.close(); }
  } finally { ctx.close(); }
});

test('alertes e-mail : nouvelle connexion du personnel, mot de passe ou double authentification modifiés ; security.txt', async () => {
  const ctx = boot({ CONTACT_EMAIL: 'securite@ecole.test', APP_URL: 'https://ecole.test', TRUST_PROXY: '1' });
  try {
    const out = []; const l = console.log; console.log = (...a) => out.push(a.join(' '));
    let S; try { S = await scenario(ctx); } finally { console.log = l; }
    const mails = () => out.filter(x => /Sécurité de votre compte/.test(x));
    const c = ctx.client();
    console.log = (...a) => out.push(a.join(' '));
    try {
      await c.post('/api/login', { email: 'dir-a@test.fr', password: 'Phrase-solide-42' }, { 'X-Forwarded-For': '192.0.2.10' });
      const n0 = mails().length;
      await ctx.client().post('/api/login', { email: 'dir-a@test.fr', password: 'Phrase-solide-42' }, { 'X-Forwarded-For': '198.51.100.200' });
      await new Promise(r => setTimeout(r, 100));
      assert.ok(mails().length > n0 && mails().at(-1).includes('Nouvelle connexion'), 'nouvelle adresse signalée');
      await c.post('/api/change-password', { currentPassword: 'Phrase-solide-42', newPassword: 'Une autre phrase 77', confirmPassword: 'Une autre phrase 77' });
      await new Promise(r => setTimeout(r, 100));
      assert.ok(mails().some(m => m.includes('Mot de passe modifié')));
    } finally { console.log = l; }
    const t = await fetch(ctx.base + '/.well-known/security.txt'); const body = await t.text();
    assert.equal(t.status, 200); assert.match(body, /^Contact: mailto:securite@ecole\.test/m); assert.match(body, /^Expires: \d{4}-/m);
  } finally { ctx.close(); }
});

test('interface : aucun texte saisi par un utilisateur réinjecté sans échappement depuis un attribut data-*', () => {
  const fs = require('fs'), path = require('path');
  const dir = path.join(__dirname, '..', 'public', 'js'); const bad = [];
  const list = fs.readdirSync(dir).filter(x => x.endsWith('.js'));
  assert.ok(list.length >= 15, 'scripts du site introuvables : ' + dir);
  for (const f of list) {
    fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => {
      for (const m of l.matchAll(/\$\{([^}]*dataset\.(name|title|label|text|login|comment)[^}]*)\}/g)) if (!/^\s*esc\(/.test(m[1])) bad.push(`${f}:${i + 1} ${m[0]}`);
    });
  }
  assert.deepEqual(bad, []);
});
