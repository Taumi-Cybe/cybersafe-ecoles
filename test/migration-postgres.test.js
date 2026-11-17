'use strict';
// Migration SQLite + disque → PostgreSQL + S3 : comptes, cours, fichiers chiffrés et journal de sécurité intacts.
// Ne s'exécute que si TEST_DATABASE_URL (et, pour les fichiers, TEST_S3_ENDPOINT) sont définis.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { createApp } = require('../server');
const { open } = require('../server/core/db');
const { migrate } = require('../scripts/exploitation/migrer-vers-postgres');
const { testS3 } = require('./testdb');

const PG = process.env.TEST_DATABASE_URL;
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n% migration\n'), crypto.randomBytes(400)]);

function start(env, db) {
  const app = createApp({ env: { JWT_SECRET: 'test-secret-test-secret-migration', REGISTER_LIMIT: '1000', FILES_KEY: 'b'.repeat(64), ...env }, db, stripe: null });
  const server = app.listen(0), base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (method, url, body, headers = {}) => {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(base + url, { method, headers: { ...(raw ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
    const sc = r.headers.get('set-cookie'); if (sc && sc.startsWith('token=')) cookie = sc.split(';')[0];
    const buf = Buffer.from(await r.arrayBuffer()); let data = null; try { data = JSON.parse(buf.toString()); } catch {}
    return { status: r.status, data, body: buf };
  };
  return { app, call, close: () => new Promise(r => { clearInterval(app.locals.sweep); server.close(r); }) };
}

test('migration : SQLite + disque → PostgreSQL + S3, rien ne se perd', { skip: !PG && 'TEST_DATABASE_URL non défini' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cs-migr-')), sqliteFile = path.join(dir, 'data.db'), uploadDir = path.join(dir, 'uploads');
  // 1. Ancienne installation : SQLite + fichiers sur disque
  const oldDb = open(sqliteFile);
  const A = start({ UPLOAD_DIR: uploadDir }, oldDb);
  assert.equal((await A.call('POST', '/api/register-school', { school: 'Lycée migré', name: 'Directrice', email: 'dir@migr.fr', password: 'Phrase-solide-42' })).status, 200);
  await A.call('POST', '/api/logout');
  await oldDb.prepare('UPDATE users SET must_change_password=0').run();
  assert.equal((await A.call('POST', '/api/login', { email: 'dir@migr.fr', password: 'Phrase-solide-42' })).status, 200);
  const cls = (await A.call('POST', '/api/classes', { name: 'Master 1', specialite: 'cyber' })).data;
  assert.ok(cls.id, 'classe créée');
  const up = await A.call('POST', '/api/files', PDF, { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent('Cours migré.pdf') });
  assert.equal(up.status, 200);
  const before = (await A.call('GET', '/api/audit/verify')).data;
  assert.ok(before.ok && before.entries > 0, 'journal intègre avant migration');
  await A.close(); await oldDb.close();

  // 2. Migration
  const s3 = testS3(), schema = 'm_' + crypto.randomBytes(5).toString('hex');
  const pgUrl = PG + (PG.includes('?') ? '&' : '?') + 'schema=' + schema;
  const r = await migrate({ sqliteFile, pgUrl, uploadDir, s3env: s3.S3_BUCKET ? s3 : null, log: () => {} });
  assert.ok(r.counts.users >= 1 && r.counts.files === 1 && r.counts.audit_log >= 1);
  if (s3.S3_BUCKET) assert.equal(r.files, 1);
  // une seconde migration sans --ecraser est refusée (protège une base déjà en service)
  await assert.rejects(migrate({ sqliteFile, pgUrl, uploadDir, log: () => {} }), /déjà/);

  // 3. Nouvelle installation : PostgreSQL + S3 (disque local vide si S3 absent : on garde alors le même dossier)
  const newDb = open(pgUrl);
  const B = start({ UPLOAD_DIR: s3.S3_BUCKET ? fs.mkdtempSync(path.join(os.tmpdir(), 'cs-vide-')) : uploadDir, ...s3 }, newDb);
  try {
    assert.equal((await B.call('POST', '/api/login', { email: 'dir@migr.fr', password: 'Phrase-solide-42' })).status, 200, 'même mot de passe');
    const lst = (await B.call('GET', '/api/classes')).data;
    assert.ok(lst.some(c => c.id === cls.id && c.name === 'Master 1'), 'classe et identifiant conservés');
    const dl = await B.call('GET', `/api/files/${up.data.id}`);
    assert.equal(dl.status, 200); assert.ok(dl.body.equals(PDF), 'fichier restitué à l\'identique');
    const after = (await B.call('GET', '/api/audit/verify')).data;
    assert.ok(after.ok, 'journal de sécurité toujours intègre'); assert.ok(after.entries > before.entries, 'nouvelle connexion journalisée');
    // les identifiants continuent après les lignes copiées (pas de collision)
    const c2 = await B.call('POST', '/api/classes', { name: 'Master 2', specialite: 'cyber' });
    assert.equal(c2.status, 200); assert.ok(c2.data.id > cls.id);
  } finally { await B.close(); await newDb.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
