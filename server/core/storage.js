'use strict';
// Stockage des fichiers déposés (cours PDF, sujets, rendus, comptes rendus de TP, pièces jointes).
// - Local (par défaut) : un dossier sur disque (UPLOAD_DIR). Pour le développement, les tests et un serveur avec disque persistant.
// - S3 (S3_BUCKET défini) : stockage objet compatible S3 (Scaleway, OVH, Outscale, AWS…). Indispensable sur un
//   hébergeur au disque éphémère comme Scalingo : les fichiers survivent aux redéploiements et redémarrages.
// Les fichiers arrivent ici DÉJÀ chiffrés (AES-256-GCM, vault.js) : le fournisseur de stockage ne voit jamais leur contenu.
const fs = require('fs');
const path = require('path');

// Clé d'objet : chemin relatif sûr, sans remontée ni caractère exotique (ex. « 12/rendus/ab12….pdf »).
function checkKey(key) {
  const k = String(key || '');
  if (!/^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(k) || k.split('/').some(p => p === '.' || p === '..') || k.length > 300) throw new Error('Clé de fichier invalide');
  return k;
}

function localStorage(dir) {
  const root = path.resolve(dir);
  const abs = key => {
    const a = path.resolve(root, checkKey(key));
    if (!a.startsWith(root + path.sep)) throw new Error('Clé de fichier invalide');
    return a;
  };
  return {
    kind: 'local', dir: root,
    async put(key, buf) { const a = abs(key); await fs.promises.mkdir(path.dirname(a), { recursive: true }); await fs.promises.writeFile(a, buf, { mode: 0o600 }); },
    async get(key) { try { return await fs.promises.readFile(abs(key)); } catch (e) { if (e.code === 'ENOENT' || e.code === 'EISDIR' || /invalide/.test(e.message)) return null; throw e; } },
    async del(key) { try { await fs.promises.rm(abs(key), { force: true }); } catch {} },
    async delPrefix(prefix) { try { await fs.promises.rm(abs(String(prefix).replace(/\/+$/, '')), { recursive: true, force: true }); } catch {} }
  };
}

function s3Storage(env) {
  const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } = require('@aws-sdk/client-s3');
  const bucket = env.S3_BUCKET, base = (env.S3_PREFIX || '').replace(/^\/+|\/+$/g, '');
  const client = new S3Client({
    region: env.S3_REGION || 'fr-par',
    ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
    forcePathStyle: env.S3_FORCE_PATH_STYLE === '1' || env.S3_FORCE_PATH_STYLE === 'true',
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    maxAttempts: 3
  });
  const full = key => (base ? base + '/' : '') + checkKey(key);
  return {
    kind: 's3', bucket, client,
    async put(key, buf) { await client.send(new PutObjectCommand({ Bucket: bucket, Key: full(key), Body: buf, ContentType: 'application/octet-stream' })); },
    async get(key) {
      let k; try { k = full(key); } catch { return null; }
      try { const r = await client.send(new GetObjectCommand({ Bucket: bucket, Key: k })); return Buffer.from(await r.Body.transformToByteArray()); }
      catch (e) { if (e.name === 'NoSuchKey' || e.$metadata?.httpStatusCode === 404) return null; throw e; }
    },
    async del(key) { try { await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: full(key) })); } catch (e) { if (!/invalide/.test(e.message)) console.error('Stockage S3 (suppression) :', e.message); } },
    async delPrefix(prefix) {
      const p = full(String(prefix).replace(/\/+$/, '')) + '/';
      let token;
      do {
        const r = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: p, ContinuationToken: token }));
        const keys = (r.Contents || []).map(o => ({ Key: o.Key }));
        if (keys.length) await client.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys, Quiet: true } }));
        token = r.IsTruncated ? r.NextContinuationToken : undefined;
      } while (token);
    },
    // Vérification au démarrage : le compartiment existe et les identifiants sont valides.
    async check() { await client.send(new ListObjectsV2Command({ Bucket: bucket, MaxKeys: 1, Prefix: base ? base + '/' : undefined })); }
  };
}

function createStorage(env, uploadDir) {
  if (env.S3_BUCKET) {
    const miss = ['S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'].filter(k => !env[k]);
    if (miss.length) throw new Error('Stockage S3 : variable(s) manquante(s) ' + miss.join(', ') + '. Voir docs/DEPLOY.md.');
    return s3Storage(env);
  }
  return localStorage(uploadDir);
}

// Accepte un objet de stockage ou, par compatibilité, un chemin de dossier local.
const asStore = s => !s ? null : typeof s === 'string' ? localStorage(s) : s;

module.exports = { createStorage, localStorage, s3Storage, asStore, checkKey };
