#!/usr/bin/env node
'use strict';
// Migration d'une installation SQLite (fichier data.db + dossier uploads) vers PostgreSQL + stockage S3.
// À lancer UNE fois, application arrêtée (ou en maintenance), depuis une machine qui voit les deux côtés :
//
//   DB_FILE=./data/data.db UPLOAD_DIR=./data/uploads \
//   DATABASE_URL=postgres://… S3_BUCKET=… S3_ENDPOINT=… S3_REGION=… S3_ACCESS_KEY_ID=… S3_SECRET_ACCESS_KEY=… \
//   node scripts/migrer-vers-postgres.js
//
// - Les identifiants sont conservés (liens, factures, journal de sécurité chaîné restent valides).
// - Les fichiers sont copiés tels quels : ils sont déjà chiffrés (FILES_KEY doit rester la même).
// - Refuse d'écraser une base PostgreSQL qui contient déjà des établissements (sauf --ecraser).
// - Vérifie à la fin que chaque table a le même nombre de lignes des deux côtés.
const path = require('path');
const { open, _pgSchema, _fullSchema } = require('../db');
const { createStorage, localStorage } = require('../storage');

async function migrate({ sqliteFile, pgUrl, uploadDir, s3env = null, overwrite = false, log = console.log }) {
  const src = open(sqliteFile); await src.ready;
  const dst = open(pgUrl); await dst.ready;
  const pool = dst.pool;
  try {
    const existing = Number((await pool.query('SELECT COUNT(*) n FROM schools')).rows[0].n);
    if (existing && !overwrite) throw new Error(`La base PostgreSQL contient déjà ${existing} établissement(s). Relancez avec --ecraser pour la remplacer.`);
    // Ordre de création = ordre des dépendances (clés étrangères) : on insère dans cet ordre.
    const order = _pgSchema(_fullSchema()).map(st => (/^CREATE TABLE IF NOT EXISTS (\w+)/i.exec(st) || [])[1]).filter(Boolean);
    const srcTables = new Set(src.raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r => r.name));
    const counts = {};
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query(`TRUNCATE ${order.join(', ')} RESTART IDENTITY CASCADE`);
      for (const t of order) {
        if (!srcTables.has(t)) continue;
        const pgCols = new Set((await c.query('SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = $1', [t])).rows.map(r => r.column_name));
        const cols = src.raw.prepare(`PRAGMA table_info(${t})`).all().map(r => r.name).filter(n => pgCols.has(n));
        const hasId = cols.includes('id');
        const rows = src.raw.prepare(`SELECT ${cols.map(n => `"${n}"`).join(',')} FROM ${t}${hasId ? ' ORDER BY id' : ''}`).all();
        for (let i = 0; i < rows.length; i += 500) {
          const batch = rows.slice(i, i + 500), vals = [];
          const ph = batch.map(r => '(' + cols.map(n => { const v = r[n]; vals.push(v instanceof Uint8Array ? Buffer.from(v) : typeof v === 'bigint' ? Number(v) : v); return '$' + vals.length; }).join(',') + ')');
          await c.query(`INSERT INTO ${t} (${cols.map(n => `"${n}"`).join(',')}) VALUES ${ph.join(',')}`, vals);
        }
        // Compteur d'identifiants recalé après les lignes copiées
        if (hasId && rows.length) await c.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT MAX(id) FROM ${t}))`);
        counts[t] = rows.length;
        log(`  ${t} : ${rows.length} ligne(s)`);
      }
      await c.query('COMMIT');
    } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
    finally { c.release(); }
    // Contrôle : mêmes volumes des deux côtés
    for (const [t, n] of Object.entries(counts)) {
      const m = Number((await pool.query(`SELECT COUNT(*) n FROM ${t}`)).rows[0].n);
      if (m !== n) throw new Error(`Contrôle : ${t} compte ${m} ligne(s) dans PostgreSQL contre ${n} dans SQLite.`);
    }
    // Fichiers déposés : copiés (déjà chiffrés) du dossier local vers le stockage S3
    let files = 0, missing = 0;
    if (s3env && s3env.S3_BUCKET) {
      const from = localStorage(uploadDir), to = createStorage(s3env, uploadDir);
      for (const { storage } of src.raw.prepare('SELECT storage FROM files').all()) {
        const buf = await from.get(storage);
        if (!buf) { missing++; log(`  ⚠ fichier absent du disque : ${storage}`); continue; }
        await to.put(storage, buf); files++;
      }
      log(`  fichiers copiés vers S3 : ${files}${missing ? ` (${missing} absent(s) du disque)` : ''}`);
    }
    return { counts, files, missing };
  } finally { await src.close(); await dst.close(); }
}

if (require.main === module) {
  try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch {}
  const env = process.env;
  const sqliteFile = env.DB_FILE || path.join(__dirname, '..', 'data', 'data.db');
  const pgUrl = env.DATABASE_URL || env.SCALINGO_POSTGRESQL_URL;
  const uploadDir = env.UPLOAD_DIR || path.join(path.dirname(sqliteFile), 'uploads');
  if (!pgUrl) { console.error('DATABASE_URL (postgres://…) est requise.'); process.exit(1); }
  if (!env.S3_BUCKET) console.warn('S3_BUCKET non défini : seule la base est migrée, les fichiers restent sur le disque.');
  console.log(`Migration de ${sqliteFile} vers PostgreSQL…`);
  migrate({ sqliteFile, pgUrl, uploadDir, s3env: env, overwrite: process.argv.includes('--ecraser') })
    .then(r => { console.log(`Terminé : ${Object.values(r.counts).reduce((a, b) => a + b, 0)} ligne(s), ${r.files} fichier(s).`); process.exit(0); })
    .catch(e => { console.error('Échec :', e.message); process.exit(1); });
}
module.exports = { migrate };
