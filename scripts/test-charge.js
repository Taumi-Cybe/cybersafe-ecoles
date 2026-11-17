'use strict';
const { seq } = require('../db');
// Test de charge réaliste : N élèves connectés en même temps (par défaut 1000), avec des temps de lecture.
// Usage : npm run charge            (ou : node scripts/test-charge.js 1000 60 120 → élèves, arrivée en s, durée en s)
// Crée une base temporaire, démarre le serveur dans un processus séparé, simule les élèves, affiche les temps de réponse.
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const [N, ARRIVEE, DUREE] = [Number(process.argv[2] || 1000), Number(process.argv[3] || 60) * 1000, Number(process.argv[4] || 120) * 1000];
const ROOT = path.join(__dirname, '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cs-charge-')), DBF = path.join(TMP, 'data.db'), PORT = 4900 + (process.pid % 90);
const wait = ms => new Promise(r => setTimeout(r, ms)), rnd = (a, b) => a + Math.random() * (b - a);

async function seed() {
  const { open, syncContent } = require('../db'), { hashPassword } = require('../auth');
  const db = open(DBF); await syncContent(db); const h = await hashPassword('motdepasse1');
  const sid = Number((await db.prepare("INSERT INTO schools (name,type,status,plan,period_end) VALUES ('Test de charge','superieur','active','etablissement',?)").run(new Date(Date.now() + 3e10).toISOString())).lastInsertRowid);
  const tid = Number((await db.prepare("INSERT INTO users (school_id,role,name,email,password_hash,must_change_password) VALUES (?,'teacher','Prof','prof-charge',?,0)").run(sid, h)).lastInsertRowid);
  const cids = await seq(
    [...Array(Math.max(1, Math.ceil(N / 50)))],
    async (_, c) => { const id = Number((await db.prepare("INSERT INTO classes (school_id,name,level,programme,specialite) VALUES (?,?,'superieur','bts','cyber')").run(sid, 'Groupe ' + c)).lastInsertRowid); await db.prepare('INSERT INTO class_teachers (class_id,user_id) VALUES (?,?)').run(id, tid); return id; }
  );
  const ins = db.prepare("INSERT INTO users (school_id,role,name,email,password_hash,class_id,must_change_password) VALUES (?,'student',?,?,?,?,0)");
  await db.transaction(async () => { for (let i = 0; i < N; i++) await ins.run(sid, 'Élève ' + i, 'charge' + i, h, cids[i % cids.length]); })();
  await db.close?.();
}
(async () => {
  console.log(`Préparation : ${N} élèves…`); await seed();
  const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: ROOT, env: { ...process.env, NODE_ENV: '', DB_FILE: DBF, UPLOAD_DIR: path.join(TMP, 'up'), PORT: String(PORT), JWT_SECRET: 'test-de-charge-' + Date.now() }, stdio: 'ignore' });
  const B = `http://127.0.0.1:${PORT}`;
  for (let i = 0; i < 60; i++) { try { if ((await fetch(B + '/api/health')).ok) break; } catch {} await wait(250); }
  console.log(`Simulation : arrivée des élèves sur ${ARRIVEE / 1000} s, puis une page toutes les 5 à 25 s pendant ${DUREE / 1000} s…`);
  const rows = []; let mods = null, actifs = 0, maxActifs = 0; const t0 = Date.now();
  const req = async (kind, method, url, cookie, body) => { const t = performance.now();
    try { const r = await fetch(B + url, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
      const txt = await r.text(); rows.push({ kind, ms: performance.now() - t, ok: r.ok }); return { r, txt }; } catch { rows.push({ kind, ms: performance.now() - t, ok: false }); return {}; } };
  await Promise.all([...Array(N)].map(async (_, i) => {
    await wait(rnd(0, ARRIVEE));
    const { r } = await req('connexion', 'POST', '/api/login', null, { email: 'charge' + i, password: 'motdepasse1' }); if (!r || !r.ok) return;
    const ck = r.headers.get('set-cookie').split(';')[0]; actifs++; maxActifs = Math.max(maxActifs, actifs);
    if (!mods) mods = JSON.parse((await req('page', 'GET', '/api/modules', ck)).txt);
    const fin = Date.now() + DUREE; let quiz = false;
    while (Date.now() < fin) {
      const pages = ['/api/assignments', '/api/summary', '/api/reports/me', '/api/modules', '/api/modules/' + mods[Math.floor(Math.random() * mods.length)].id, '/api/labs', '/api/labs/tp-s-nmap', '/api/ctf'];
      await req('page', 'GET', pages[Math.floor(Math.random() * pages.length)], ck);
      if (!quiz && Math.random() < .2) { quiz = true; const m = mods[i % mods.length], d = JSON.parse((await req('page', 'GET', '/api/modules/' + m.id, ck)).txt); await req('écriture', 'POST', `/api/modules/${m.id}/submit`, ck, { answers: Object.fromEntries((d.questions || []).map(q => [q.id, 0])) }); }
      await wait(rnd(5000, 25000));
    }
    actifs--;
  }));
  srv.kill(); fs.rmSync(TMP, { recursive: true, force: true });
  const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(p / 100 * a.length))] || 0;
  console.log(`\nÉlèves connectés en même temps : ${maxActifs} — durée ${((Date.now() - t0) / 1000).toFixed(0)} s — ${(rows.length / ((Date.now() - t0) / 1000)).toFixed(0)} requêtes/s\n`);
  for (const k of ['connexion', 'page', 'écriture']) {
    const s = rows.filter(r => r.kind === k), lat = s.map(r => r.ms).sort((a, b) => a - b);
    console.log(`${k.padEnd(10)} ${String(s.length).padStart(6)} requêtes | médiane ${pct(lat, 50).toFixed(0).padStart(4)} ms | 95 % ${pct(lat, 95).toFixed(0).padStart(4)} ms | 99 % ${pct(lat, 99).toFixed(0).padStart(4)} ms | erreurs ${s.filter(r => !r.ok).length}`);
  }
  process.exit(rows.some(r => !r.ok) ? 1 : 0);
})();
