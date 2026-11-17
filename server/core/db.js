'use strict';
// Base de données SQLite intégrée à Node (node:sqlite) : un seul fichier, aucune compilation.
const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS schools (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL DEFAULT 'trial', plan TEXT, trial_ends_at TEXT, period_end TEXT,
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0, stripe_customer_id TEXT, stripe_subscription_id TEXT, billing_event_at INTEGER
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id),
  role TEXT NOT NULL CHECK(role IN ('admin','teacher','student')),
  name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, class_id INTEGER
);
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id),
  name TEXT NOT NULL, level TEXT NOT NULL, teacher_id INTEGER
);
CREATE TABLE IF NOT EXISTS modules (
  id INTEGER PRIMARY KEY, level TEXT NOT NULL, title TEXT NOT NULL,
  summary TEXT, icon TEXT, content TEXT NOT NULL, position INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY, module_id INTEGER NOT NULL REFERENCES modules(id),
  text TEXT NOT NULL, options TEXT NOT NULL, answer INTEGER NOT NULL, explanation TEXT
);
CREATE TABLE IF NOT EXISTS progress (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  module_id INTEGER NOT NULL REFERENCES modules(id),
  score INTEGER NOT NULL, total INTEGER NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, module_id)
);
CREATE TABLE IF NOT EXISTS ctf_state (
  user_id INTEGER NOT NULL REFERENCES users(id), challenge_id TEXT NOT NULL,
  hints INTEGER NOT NULL DEFAULT 0, points INTEGER, solved_at TEXT, PRIMARY KEY(user_id, challenge_id)
);
CREATE TABLE IF NOT EXISTS exams (
  user_id INTEGER PRIMARY KEY REFERENCES users(id), best INTEGER NOT NULL, total INTEGER NOT NULL,
  last INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 1, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS lab_state (
  user_id INTEGER NOT NULL REFERENCES users(id), lab_id TEXT NOT NULL,
  answers TEXT NOT NULL, score INTEGER NOT NULL, total INTEGER NOT NULL,
  submitted_at TEXT NOT NULL, PRIMARY KEY(user_id, lab_id)
);
-- Compte rendu PDF d'un TP (captures d'écran demandées) : un seul par élève et par TP.
CREATE TABLE IF NOT EXISTS lab_reports (
  user_id INTEGER NOT NULL REFERENCES users(id), lab_id TEXT NOT NULL, file_id INTEGER NOT NULL REFERENCES files(id),
  submitted_at TEXT NOT NULL, PRIMARY KEY(user_id, lab_id)
);
-- Note de l'enseignant sur le compte rendu d'un TP qui n'a pas été donné en devoir (sinon : assignment_grades).
CREATE TABLE IF NOT EXISTS lab_report_grades (
  user_id INTEGER NOT NULL REFERENCES users(id), lab_id TEXT NOT NULL, score REAL NOT NULL, max_score REAL NOT NULL DEFAULT 20,
  feedback TEXT, grader_id INTEGER, graded_at TEXT NOT NULL, PRIMARY KEY(user_id, lab_id)
);
CREATE TABLE IF NOT EXISTS appreciations (
  user_id INTEGER PRIMARY KEY REFERENCES users(id), text TEXT NOT NULL, author_id INTEGER, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS assignments (
  id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id), class_id INTEGER NOT NULL REFERENCES classes(id),
  author_id INTEGER, title TEXT NOT NULL, instructions TEXT, kind TEXT NOT NULL, ref TEXT, due_at TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS submissions (
  assignment_id INTEGER NOT NULL REFERENCES assignments(id), user_id INTEGER NOT NULL REFERENCES users(id),
  text TEXT NOT NULL DEFAULT '', file_id INTEGER REFERENCES files(id), submitted_at TEXT NOT NULL, PRIMARY KEY(assignment_id, user_id)
);
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP, org TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL,
  phone TEXT, type TEXT, students INTEGER, message TEXT, status TEXT NOT NULL DEFAULT 'nouveau'
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id), plan TEXT NOT NULL, amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','canceled')), number TEXT UNIQUE, invoice_number TEXT UNIQUE,
  billing_name TEXT NOT NULL, billing_address TEXT NOT NULL, siret TEXT, purchase_order TEXT, service_code TEXT, contact_email TEXT,
  created_at TEXT NOT NULL, paid_at TEXT, invoiced_at TEXT, period_start TEXT, period_end TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_school ON orders(school_id, status);
-- Visibilité d'un cours pour une classe (style Moodle) : absence de ligne = visible.
CREATE TABLE IF NOT EXISTS class_modules (
  class_id INTEGER NOT NULL REFERENCES classes(id), module_id INTEGER NOT NULL REFERENCES modules(id),
  visible INTEGER NOT NULL DEFAULT 1, updated_by INTEGER, updated_at TEXT, PRIMARY KEY(class_id, module_id)
);
-- Note et commentaire de l'enseignant sur un devoir.
CREATE TABLE IF NOT EXISTS assignment_grades (
  assignment_id INTEGER NOT NULL REFERENCES assignments(id), user_id INTEGER NOT NULL REFERENCES users(id),
  score REAL NOT NULL, feedback TEXT, grader_id INTEGER, graded_at TEXT NOT NULL, PRIMARY KEY(assignment_id, user_id)
);
-- Appréciations du bulletin, une par élève et par période (trimestre, semestre ou année).
CREATE TABLE IF NOT EXISTS report_comments (
  user_id INTEGER NOT NULL REFERENCES users(id), period TEXT NOT NULL, text TEXT NOT NULL,
  author_id INTEGER, updated_at TEXT NOT NULL, PRIMARY KEY(user_id, period)
);
-- Réponses des élèves aux exercices sous chaque cours.
CREATE TABLE IF NOT EXISTS exercise_responses (
  user_id INTEGER NOT NULL REFERENCES users(id), module_id INTEGER NOT NULL REFERENCES modules(id), idx INTEGER NOT NULL,
  answer TEXT NOT NULL, correct INTEGER, updated_at TEXT NOT NULL, PRIMARY KEY(user_id, module_id, idx)
);
-- Évolution des moyennes (un point par élève et par jour).
CREATE TABLE IF NOT EXISTS grades_history (
  user_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, general REAL, courses REAL, homework REAL,
  PRIMARY KEY(user_id, day)
);
-- Enseignants d'une classe (plusieurs par classe).
CREATE TABLE IF NOT EXISTS class_teachers (
  class_id INTEGER NOT NULL REFERENCES classes(id), user_id INTEGER NOT NULL REFERENCES users(id), PRIMARY KEY(class_id, user_id)
);
-- Fichiers PDF déposés par le personnel (stockés sur disque, dans UPLOAD_DIR/<établissement>/).
CREATE TABLE IF NOT EXISTS files (
  id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id), author_id INTEGER, name TEXT NOT NULL,
  size INTEGER NOT NULL, sha256 TEXT NOT NULL, storage TEXT NOT NULL, created_at TEXT NOT NULL
);
-- Fichiers utilisés par chaque cours de l'établissement.
CREATE TABLE IF NOT EXISTS course_files (
  module_id INTEGER NOT NULL REFERENCES modules(id), file_id INTEGER NOT NULL REFERENCES files(id), PRIMARY KEY(module_id, file_id)
);
CREATE INDEX IF NOT EXISTS idx_class_teachers_user ON class_teachers(user_id);
CREATE INDEX IF NOT EXISTS idx_files_school ON files(school_id);
CREATE INDEX IF NOT EXISTS idx_assign_class ON assignments(class_id, due_at);
CREATE INDEX IF NOT EXISTS idx_users_school ON users(school_id, role);
CREATE INDEX IF NOT EXISTS idx_users_class ON users(class_id);
CREATE INDEX IF NOT EXISTS idx_classes_school ON classes(school_id);
CREATE INDEX IF NOT EXISTS idx_progress_user ON progress(user_id);
`;

// Colonnes ajoutées après la première version : permet de mettre à jour une base déjà existante.
const MIGRATIONS = [
  ['schools', 'status', "TEXT NOT NULL DEFAULT 'trial'"], ['schools', 'plan', 'TEXT'], ['schools', 'trial_ends_at', 'TEXT'],
  ['schools', 'period_end', 'TEXT'], ['schools', 'cancel_at_period_end', 'INTEGER NOT NULL DEFAULT 0'],
  ['schools', 'stripe_customer_id', 'TEXT'], ['schools', 'stripe_subscription_id', 'TEXT'], ['schools', 'billing_event_at', 'INTEGER'],
  ['schools', 'created_at', 'TEXT'], ['modules', 'category', "TEXT NOT NULL DEFAULT 'Sensibilisation'"], ['modules', 'duration', 'INTEGER NOT NULL DEFAULT 15'],
  ['schools', 'type', "TEXT NOT NULL DEFAULT 'superieur'"], ['modules', 'school_id', 'INTEGER'], ['modules', 'author_id', 'INTEGER'], ['modules', 'published', 'INTEGER NOT NULL DEFAULT 1'], ['modules', 'updated_at', 'TEXT'], ['schools', 'director_name', 'TEXT'], ['schools', 'director_title', 'TEXT'], ['schools', 'signature', 'TEXT'], ['schools', 'city', 'TEXT'], ['schools', 'school_year', 'TEXT'], ['orders', 'service_code', 'TEXT'], ['classes', 'programme', 'TEXT'], ['classes', 'specialite', 'TEXT'], ['modules', 'programmes', 'TEXT'],
  ['schools', 'trial_limit', 'INTEGER'], ['schools', 'owner_note', 'TEXT'], ['schools', 'deleted_at', 'TEXT'], ['schools', 'purge_warned_for', 'TEXT'],
  ['users', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0'], ['assignments', 'max_score', 'REAL NOT NULL DEFAULT 20'], ['schools', 'period_scheme', 'TEXT'],
  ['submissions', 'file_id', 'INTEGER'], ['submissions', 'text', "TEXT NOT NULL DEFAULT ''"], ['users', 'recovery_email', 'TEXT'],
  ['files', 'kind', "TEXT NOT NULL DEFAULT 'course'"],
  // Sécurité : révocation des sessions, double authentification (TOTP), politique d'établissement.
  ['users', 'session_version', 'INTEGER NOT NULL DEFAULT 0'], ['users', 'totp_secret', 'TEXT'], ['users', 'totp_enabled', 'INTEGER NOT NULL DEFAULT 0'],
  ['users', 'recovery_codes', 'TEXT'], ['users', 'last_login_at', 'TEXT'], ['users', 'last_login_ip', 'TEXT'], ['audit_log', 'prev', 'TEXT'], ['audit_log', 'hash', 'TEXT'], ['schools', 'require_2fa', 'INTEGER NOT NULL DEFAULT 0'],
  ['assignments', 'file_id', 'INTEGER']
];

// ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// Accès à la base : une interface ASYNCHRONE commune à deux moteurs.
//  • SQLite (node:sqlite) : développement, tests, petite installation sur un serveur avec disque persistant ;
//  • PostgreSQL (DATABASE_URL / SCALINGO_POSTGRESQL_URL) : hébergement en PaaS (Scalingo), dont le disque est effacé
//    à chaque redémarrage.
// Le code écrit `await db.prepare(sql).get(...)`, `.all(...)`, `.run(...)`, `await db.transaction(async () => …)()`,
// avec du SQL au dialecte SQLite ; il est traduit automatiquement pour PostgreSQL (paramètres $n, INSERT OR IGNORE,
// MAX à deux arguments, IS ?, CURRENT_TIMESTAMP, identifiant inséré…).
// Les transactions sont sérialisées (comme BEGIN IMMEDIATE sous SQLite) : aucune requête d'un autre utilisateur ne
// s'intercale au milieu d'une écriture groupée.
// ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const { AsyncLocalStorage } = require('async_hooks');
const txCtx = new AsyncLocalStorage();
const initCtx = new AsyncLocalStorage();   // requêtes de l'initialisation elle-même : elles n'attendent pas la fin de l'initialisation
const NOW_TXT = "to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')";
const isPg = target => /^postgres(ql)?:\/\//.test(String(target || ''));
const norm = p => p.map(v => v === undefined ? null : v === true ? 1 : v === false ? 0 : v);

// Schéma PostgreSQL déduit du schéma SQLite : types, clés auto-incrémentées, dates par défaut, ordre des tables
// (une table référencée doit exister avant celle qui la référence).
function pgSchema(sql) {
  const stmts = sql.replace(/--[^\n]*/g, '').split(';').map(x => x.trim()).filter(Boolean);
  const tables = [], others = [];
  for (let st of stmts) {
    st = st.replace(/\bid INTEGER PRIMARY KEY\b/g, 'id BIGSERIAL PRIMARY KEY')
      .replace(/\bINTEGER\b/g, 'BIGINT').replace(/\bREAL\b/g, 'DOUBLE PRECISION').replace(/\bBLOB\b/g, 'BYTEA')
      .replace(/DEFAULT CURRENT_TIMESTAMP/g, `DEFAULT (${NOW_TXT})`);
    const m = /^CREATE TABLE IF NOT EXISTS (\w+)/i.exec(st);
    if (m) tables.push({ name: m[1], st, refs: [...st.matchAll(/REFERENCES (\w+)/g)].map(r => r[1]).filter(r => r !== m[1]) });
    else others.push(st);
  }
  const done = new Set(), out = [];
  const visit = (t, seen = new Set()) => {
    if (done.has(t.name) || seen.has(t.name)) return; seen.add(t.name);
    for (const r of t.refs) { const d = tables.find(x => x.name === r); if (d) visit(d, seen); }
    done.add(t.name); out.push(t.st);
  };
  tables.forEach(t => visit(t));
  return [...out, ...others];
}

// Traduction d'une requête au dialecte SQLite vers PostgreSQL (mise en cache).
const ID_TABLES = new Set();
const pgCache = new Map();
function toPg(sql) {
  let hit = pgCache.get(sql); if (hit) return hit;
  let q = sql, ignore = false;
  if (/^\s*INSERT OR IGNORE INTO/i.test(q)) { q = q.replace(/INSERT OR IGNORE INTO/i, 'INSERT INTO'); ignore = true; }
  q = q.replace(/\bCURRENT_TIMESTAMP\b/g, NOW_TXT)
    .replace(/\bMAX\(\s*([^(),]+?)\s*,\s*([^(),]+?)\s*\)/gi, 'GREATEST($1, $2)')
    .replace(/\bMIN\(\s*([^(),]+?)\s*,\s*([^(),]+?)\s*\)/gi, 'LEAST($1, $2)')
    .replace(/\bIS\s+\?/g, 'IS NOT DISTINCT FROM ?')
    .replace(/\bIFNULL\(/gi, 'COALESCE(');
  // paramètres positionnels « ? » → $1, $2… (hors chaînes)
  let n = 0, out = '', quote = null;
  for (const c of q) { if (quote) { if (c === quote) quote = null; out += c; } else if (c === "'" || c === '"') { quote = c; out += c; } else if (c === '?') out += '$' + (++n); else out += c; }
  q = out.trim().replace(/;$/, '');
  const ins = /^INSERT\s+INTO\s+(\w+)/i.exec(q);
  if (ignore) q += ' ON CONFLICT DO NOTHING';
  if (ins && ID_TABLES.has(ins[1]) && !/\bRETURNING\b/i.test(q)) q += ' RETURNING id';
  hit = { sql: q, insert: !!ins };
  pgCache.set(sql, hit);
  return hit;
}

// Erreurs PostgreSQL : messages compatibles avec ceux de SQLite (le code teste parfois « UNIQUE constraint »),
// et données invalides (texte dans un champ numérique, nombre hors limites) signalées comme erreurs de saisie (400).
function pgError(e) {
  if (e.code === '23505') e.message = 'UNIQUE constraint failed: ' + (e.detail || e.message);
  else if (e.code === '23503') e.message = 'FOREIGN KEY constraint failed: ' + (e.detail || e.message);
  else if (/^22/.test(e.code || '')) { e.status = 400; e.expose = true; e.message = 'Donnée invalide.'; }
  return e;
}

function openSqlite(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const raw = new DatabaseSync(file);
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;');
  // Une seule connexion : pendant une transaction, les requêtes des autres utilisateurs attendent sa fin.
  let active = null, ready = null;
  const wait = async () => {
    if (ready && !initCtx.getStore()) await ready;
    while (active && txCtx.getStore() !== active.store) await active.done;
  };
  const stmt = sql => {
    let st; const get = () => (st ||= raw.prepare(sql));
    return {
      get: async (...p) => { await wait(); return get().get(...norm(p)); },
      all: async (...p) => { await wait(); return get().all(...norm(p)); },
      run: async (...p) => { await wait(); const r = get().run(...norm(p)); return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) }; }
    };
  };
  return {
    kind: 'sqlite', raw, file,
    prepare: stmt,
    exec: async sql => { await wait(); raw.exec(sql); },
    transaction: fn => async (...args) => {
      if (txCtx.getStore()) return fn(...args);                      // transaction imbriquée : on continue dans la même
      if (ready && !initCtx.getStore()) await ready;
      while (active) await active.done;
      let release; const store = {}; active = { store, done: new Promise(r => { release = r; }) };
      try {
        return await txCtx.run(store, async () => {
          raw.exec('BEGIN IMMEDIATE');
          try { const r = await fn(...args); raw.exec('COMMIT'); return r; } catch (e) { raw.exec('ROLLBACK'); throw e; }
        });
      } finally { active = null; release(); }
    },
    // Initialisation propre à SQLite (schéma, colonnes ajoutées)
    initSchema: async (schema, migrations) => {
      raw.exec(schema);
      for (const [table, col, ddl] of migrations) if (!raw.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === col)) raw.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${ddl}`);
    },
    close: async () => { if (ready) await ready.catch(() => {}); raw.close(); },
    _setReady: p => { ready = p; }
  };
}

function openPg(url) {
  const pg = require('pg');
  pg.types.setTypeParser(20, v => v === null ? null : Number(v));      // BIGINT (COUNT, SUM, identifiants) → nombre
  pg.types.setTypeParser(1700, v => v === null ? null : Number(v));    // NUMERIC (AVG, ROUND) → nombre
  // ?schema=nom : schéma PostgreSQL dédié (tests isolés, plusieurs instances dans une même base)
  const u = new URL(url), pgNs = u.searchParams.get('schema');
  if (pgNs && !/^[a-z_][a-z0-9_]{0,62}$/.test(pgNs)) throw new Error('Nom de schéma PostgreSQL invalide');
  // TLS : décidé ici (le paramètre sslmode de l'URL, ex. « prefer » chez Scalingo, n'est pas laissé au pilote).
  // Chiffré par défaut hors machine locale ; PG_SSL_CA (certificat de l'autorité, en PEM) active la vérification complète.
  const mode = u.searchParams.get('sslmode') || '', local = /^(localhost|127\.0\.0\.1|::1|\[::1\])$/.test(u.hostname);
  for (const k of ['schema', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'ssl']) u.searchParams.delete(k);
  const ssl = mode === 'disable' || (local && !/^(require|verify)/.test(mode)) ? false
    : process.env.PG_SSL_CA ? { ca: process.env.PG_SSL_CA.replace(/\\n/g, '\n'), rejectUnauthorized: true } : { rejectUnauthorized: false };
  const pool = new pg.Pool({ connectionString: u.toString(), max: Number(process.env.PG_POOL_MAX || 10), ssl,
    statement_timeout: Number(process.env.PG_STATEMENT_TIMEOUT_MS || 15000), idleTimeoutMillis: Number(process.env.PG_IDLE_MS || 30000),
    allowExitOnIdle: true, ...(pgNs ? { options: `-c search_path=${pgNs}` } : {}) });
  // Verrous consultatifs propres au schéma (deux schémas de la même base ne se bloquent pas)
  const lockKey = n => { let h = n; for (const ch of pgNs || '') h = (h * 31 + ch.charCodeAt(0)) | 0; return h; };
  pool.on('error', e => console.error('PostgreSQL :', e.message));
  let ready = null;                                                      // promesse d'initialisation (schéma)
  const client = () => txCtx.getStore()?.client || pool;
  const waitReady = async () => { if (ready && !initCtx.getStore()) await ready; };
  const q = async (sql, p = []) => {
    await waitReady();
    const t = toPg(sql);
    try { return { ...(await client().query(t.sql, norm(p))), insert: t.insert }; } catch (e) { throw pgError(e); }
  };
  const db = {
    kind: 'postgres', pool, file: null,
    prepare: sql => ({
      get: async (...p) => (await q(sql, p)).rows[0],
      all: async (...p) => (await q(sql, p)).rows,
      run: async (...p) => { const r = await q(sql, p); return { changes: r.rowCount, lastInsertRowid: r.insert && r.rows[0] ? Number(r.rows[0].id) : undefined }; }
    }),
    exec: async sql => { await waitReady(); try { await client().query(toPg(sql).sql); } catch (e) { throw pgError(e); } },
    transaction: fn => async (...args) => {
      if (txCtx.getStore()) return fn(...args);
      await waitReady();
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await c.query('SELECT pg_advisory_xact_lock($1)', [lockKey(4242)]);             // une écriture groupée à la fois, même à plusieurs conteneurs
        const r = await txCtx.run({ client: c }, () => fn(...args));
        await c.query('COMMIT'); return r;
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw pgError(e); }
      finally { c.release(); }
    },
    initSchema: async (schema, migrations) => {
      const c = await pool.connect();
      try {
        if (pgNs) await c.query(`CREATE SCHEMA IF NOT EXISTS ${pgNs}`);
        await c.query('SELECT pg_advisory_lock($1)', [lockKey(4243)]);  // deux conteneurs qui démarrent ensemble : l'un attend l'autre
        for (const st of pgSchema(schema)) await c.query(st);
        for (const [table, col, ddl] of migrations) {
          const d = ddl.replace(/\bINTEGER\b/g, 'BIGINT').replace(/\bREAL\b/g, 'DOUBLE PRECISION').replace(/DEFAULT CURRENT_TIMESTAMP/g, `DEFAULT (${NOW_TXT})`);
          await c.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${col} ${d}`);
        }
        // ROUND(x, n) sur un nombre à virgule (accepté par SQLite) : surcharge équivalente
        await c.query('CREATE OR REPLACE FUNCTION round(double precision, integer) RETURNS numeric AS $f$ SELECT round($1::numeric, $2) $f$ LANGUAGE sql IMMUTABLE');
        const t = await c.query("SELECT table_name FROM information_schema.columns WHERE table_schema = current_schema() AND column_name = 'id'");
        t.rows.forEach(r => ID_TABLES.add(r.table_name));
      } finally { await c.query('SELECT pg_advisory_unlock($1)', [lockKey(4243)]).catch(() => {}); c.release(); }
    },
    close: async () => { await ready?.catch(() => {}); await pool.end(); },
    _setReady: p => { ready = p; }
  };
  return db;
}

// Ouvre la base. `target` : chemin d'un fichier SQLite, ':memory:', ou URL postgres://…
// L'objet est utilisable tout de suite : les requêtes attendent la fin de l'initialisation (db.ready).
function open(target) {
  const db = isPg(target) ? openPg(target) : openSqlite(target);
  const init = initCtx.run(true, async () => {
    await db.initSchema(SCHEMA + require('../services/chat').SCHEMA + EXTRA_SCHEMA, MIGRATIONS);
    await dataFixes(db);
  });
  db._setReady(init);
  db.ready = init;
  init.catch(e => console.error('Initialisation de la base impossible :', e.message));
  return db;
}

const EXTRA_SCHEMA = `
CREATE TABLE IF NOT EXISTS project_runs (
  id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, class_id INTEGER NOT NULL, project_id TEXT NOT NULL,
  author_id INTEGER, start_at TEXT NOT NULL, assignment_ids TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(class_id, project_id)
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY, school_id INTEGER, user_id INTEGER, actor TEXT, role TEXT, action TEXT NOT NULL,
  target TEXT, detail TEXT, ip TEXT, ua TEXT, ok INTEGER NOT NULL DEFAULT 1, at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_school ON audit_log(school_id, at);`;

// Corrections de données à l'ouverture (une seule fois chacune, notées dans la table meta).
async function dataFixes(db) {
  // Un établissement créé avant l'arrivée de l'abonnement reçoit un essai complet à partir d'aujourd'hui.
  await db.prepare("UPDATE schools SET trial_ends_at=? WHERE status='trial' AND trial_ends_at IS NULL").run(new Date(Date.now() + require('../services/plans').TRIAL_DAYS * 864e5).toISOString());
  // Seul le niveau « supérieur » existe : toute autre valeur héritée y est ramenée.
  await db.prepare("UPDATE classes SET level='superieur' WHERE level<>'superieur'").run();
  // Enseignant référent historique (classes.teacher_id) → liste des enseignants de la classe.
  await db.exec('INSERT OR IGNORE INTO class_teachers (class_id,user_id) SELECT id, teacher_id FROM classes WHERE teacher_id IS NOT NULL AND teacher_id IN (SELECT id FROM users)');
  const once = async (key, fn) => {
    if (await db.prepare('SELECT 1 FROM meta WHERE key=?').get(key)) return;
    await db.transaction(async () => { await fn(); await db.prepare('INSERT INTO meta (key,value) VALUES (?,?)').run(key, '1'); })();
  };
  // Anciennes appréciations (une par élève) → appréciations par période, période « Année ».
  await once('report_comments_v1', () => db.exec(`INSERT OR IGNORE INTO report_comments (user_id,period,text,author_id,updated_at) SELECT user_id,'Année',text,author_id,COALESCE(updated_at,CURRENT_TIMESTAMP) FROM appreciations`));
  // Plateforme 100 % supérieur : les anciens lycées et leurs classes passent dans le supérieur (formation à choisir).
  await once('superieur_only_v1', async () => {
    await db.exec("UPDATE schools SET type='superieur' WHERE type<>'superieur'");
    await db.exec("UPDATE classes SET level='superieur' WHERE level<>'superieur'");
  });
  await once('types_v1', () => db.exec(`UPDATE schools SET type='superieur' WHERE id IN (SELECT school_id FROM classes GROUP BY school_id HAVING SUM(CASE WHEN level='superieur' THEN 1 ELSE 0 END) > SUM(CASE WHEN level='lycee' THEN 1 ELSE 0 END))`));
}

// Synchronise les cours (content.js) avec la base SANS effacer les résultats des élèves :
// un module est mis à jour en place (retrouvé par son titre). Ne fait rien si le contenu n'a pas changé.
async function syncContent(db, modules = require('../../content')) {
  const sig = crypto.createHash('sha1').update(JSON.stringify(modules) + '|' + JSON.stringify(require('../../content/programmes').CATALOG)).digest('hex');
  const cur = await db.prepare("SELECT value FROM meta WHERE key='content_sig'").get();
  if (cur && cur.value === sig) return false;
  await db.transaction(async () => {
    // Un cours de la plateforme est retrouvé par son titre (ou l'un de ses anciens titres s'il regroupe d'anciens cours),
    // à défaut par sa position s'il a seulement été renommé. Ajouter, retirer ou réordonner des cours ne mélange
    // donc jamais les résultats d'un cours avec ceux d'un autre.
    const rows = await db.prepare('SELECT id, level, title, position FROM modules WHERE school_id IS NULL').all();
    const byTitle = new Map(rows.map(r => [r.level + '\u0000' + r.title, r]));
    const named = new Set(modules.flatMap(m => [m.title, ...(m.formerly || [])].map(t => m.level + '\u0000' + t)));
    const claimed = new Set(), keep = new Set(), pos = {};
    const progOf = require('../../content/programmes').programmesOf;
    const prog = m => m.level === 'superieur' ? (progOf(m.title).join(',') || null) : null;
    const upd = db.prepare('UPDATE modules SET title=?, summary=?, icon=?, content=?, category=?, duration=?, position=?, programmes=? WHERE id=?');
    const ins = db.prepare('INSERT INTO modules (level,title,summary,icon,content,position,category,duration,programmes) VALUES (?,?,?,?,?,?,?,?,?)');
    const delQ = db.prepare('DELETE FROM questions WHERE module_id=?');
    const insQ = db.prepare('INSERT INTO questions (module_id,text,options,answer,explanation) VALUES (?,?,?,?,?)');
    for (const m of modules) {
      pos[m.level] = (pos[m.level] || 0) + 1;
      const found = [m.title, ...(m.formerly || [])].map(t => byTitle.get(m.level + '\u0000' + t)).filter(r => r && !claimed.has(r.id));
      let target = found[0];
      if (!target) target = rows.find(r => r.level === m.level && r.position === pos[m.level] && !claimed.has(r.id) && !named.has(r.level + '\u0000' + r.title));
      let id;
      if (target) { id = target.id; claimed.add(id); await upd.run(m.title, m.summary, m.icon, JSON.stringify(m.steps), m.category || 'Sensibilisation', m.duration || 15, pos[m.level], prog(m), id); await delQ.run(id); }
      else id = Number((await ins.run(m.level, m.title, m.summary, m.icon, JSON.stringify(m.steps), pos[m.level], m.category || 'Sensibilisation', m.duration || 15, prog(m))).lastInsertRowid);
      keep.add(id);
      for (const old of found.slice(1)) { claimed.add(old.id); await mergeModuleInto(db, old.id, id); }
      for (const x of m.questions) await insQ.run(id, x[0], JSON.stringify(x[1]), x[2], x[3]);
    }
    for (const { id } of rows) {   // les cours des établissements ne sont jamais touchés
      if (keep.has(id)) continue;
      await db.prepare('DELETE FROM progress WHERE module_id=?').run(id);
      await db.prepare('DELETE FROM class_modules WHERE module_id=?').run(id);
      await db.prepare('DELETE FROM course_files WHERE module_id=?').run(id);
      await db.prepare('DELETE FROM exercise_responses WHERE module_id=?').run(id);
      await db.prepare('DELETE FROM questions WHERE module_id=?').run(id);
      await db.prepare('DELETE FROM modules WHERE id=?').run(id);
    }
    await db.prepare("INSERT INTO meta (key,value) VALUES ('content_sig',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(sig);
  })();
  return true;
}

// Un ancien cours regroupé dans un autre : son meilleur résultat, les devoirs qui le visent et les PDF ajoutés
// par les enseignants passent au cours regroupé ; un cours masqué pour une classe le reste.
async function mergeModuleInto(db, from, to) {
  for (const p of await db.prepare('SELECT * FROM progress WHERE module_id=?').all(from)) {
    const t = await db.prepare('SELECT * FROM progress WHERE user_id=? AND module_id=?').get(p.user_id, to);
    if (!t) await db.prepare('UPDATE progress SET module_id=? WHERE id=?').run(to, p.id);
    else {
      if (p.score / (p.total || 1) > t.score / (t.total || 1)) await db.prepare('UPDATE progress SET score=?, total=?, updated_at=? WHERE id=?').run(p.score, p.total, p.updated_at, t.id);
      await db.prepare('DELETE FROM progress WHERE id=?').run(p.id);
    }
  }
  await db.prepare("UPDATE assignments SET ref=? WHERE kind='module' AND ref=?").run(String(to), String(from));
  await db.prepare('INSERT OR IGNORE INTO course_files (module_id, file_id) SELECT ?, file_id FROM course_files WHERE module_id=?').run(to, from);
  await db.prepare('INSERT OR IGNORE INTO class_modules (class_id, module_id, visible) SELECT class_id, ?, visible FROM class_modules WHERE module_id=? AND visible=0').run(to, from);
  for (const t of ['course_files', 'class_modules', 'exercise_responses', 'questions']) await db.prepare(`DELETE FROM ${t} WHERE module_id=?`).run(from);
  await db.prepare('DELETE FROM modules WHERE id=?').run(from);
}

// Sauvegardes : une copie par jour, les 7 dernières sont conservées.
// Sauvegarde quotidienne de la base. Avec un coffre (vault.js), la copie est chiffrée (AES-256-GCM, « .db.enc ») :
// une sauvegarde volée est illisible sans FILES_KEY. Restauration : node scripts/exploitation/restore-backup.js <fichier.db.enc> <cible.db>
async function backupNow(db, dir, keepDays = 7, vault = null) {
  if (db.kind !== 'sqlite') return { target: null, created: false };   // PostgreSQL : sauvegardes assurées par l'hébergeur (Scalingo)
  fs.mkdirSync(dir, { recursive: true });
  const day = new Date().toISOString().slice(0, 10), plain = path.join(dir, `data-${day}.db`), target = vault ? plain + '.enc' : plain;
  let created = false;
  if (!fs.existsSync(target)) {
    const tmp = vault ? path.join(dir, `.tmp-${process.pid}-${Date.now()}.db`) : plain;
    await db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    if (vault) { fs.writeFileSync(target, vault.seal(fs.readFileSync(tmp)), { mode: 0o600 }); fs.unlinkSync(tmp); }
    created = true;
  }
  const files = fs.readdirSync(dir).filter(f => /^data-\d{4}-\d{2}-\d{2}\.db(\.enc)?$/.test(f)).sort();
  files.slice(0, Math.max(0, files.length - keepDays)).forEach(f => fs.unlinkSync(path.join(dir, f)));
  return { target, created };
}
function startBackups(db, dir, vault = null) {
  if (db.kind !== 'sqlite') return () => {};
  const run = () => backupNow(db, dir, 7, vault).catch(e => console.error('Sauvegarde impossible :', e.message));
  run();
  const t = setInterval(run, 6 * 3600 * 1000); t.unref();
  return () => clearInterval(t);
}

module.exports = { open, syncContent, backupNow, startBackups };

// Équivalent asynchrone de Array.map / forEach, élément après élément (ordre et transactions préservés).
async function seq(list, fn) { const out = []; let i = 0; for (const x of list) out.push(await fn(x, i++)); return out; }
module.exports.seq = seq;
module.exports._pgSchema = pgSchema; module.exports._fullSchema = () => SCHEMA + require('../services/chat').SCHEMA + EXTRA_SCHEMA;
