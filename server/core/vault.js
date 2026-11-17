'use strict';
// Chiffrement au repos (AES-256-GCM) des fichiers déposés (cours, devoirs, rendus, comptes rendus, pièces jointes),
// des sauvegardes de la base et des secrets de double authentification.
//
// Clé : FILES_KEY (64 caractères hexadécimaux = 32 octets, voir docs/DEPLOY.md). À défaut, une clé est dérivée de
// JWT_SECRET (HKDF) : c'est acceptable en développement, mais en production il faut une FILES_KEY dédiée,
// conservée hors du serveur (gestionnaire de secrets) : sans elle, fichiers et sauvegardes sont illisibles.
//
// Format d'un fichier chiffré : « CSE1 » (4 octets) | nonce (12) | tag GCM (16) | données chiffrées.
// Un fichier sans cet en-tête (déposé avant l'activation du chiffrement) est lu tel quel.
const crypto = require('crypto');
const MAGIC = Buffer.from('CSE1');

function keyFrom(env) {
  const hex = String(env.FILES_KEY || '').trim();
  if (/^[0-9a-f]{64}$/i.test(hex)) return Buffer.from(hex, 'hex');
  if (hex) throw new Error('FILES_KEY doit contenir 64 caractères hexadécimaux (openssl rand -hex 32).');
  const secret = env.JWT_SECRET || 'dev-secret-change-me';
  return Buffer.from(crypto.hkdfSync('sha256', Buffer.from(secret), Buffer.from('cybersafe-ecoles'), Buffer.from('files-at-rest-v1'), 32));
}

function createVault(env = process.env) {
  const key = keyFrom(env);
  const seal = buf => {
    const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([c.update(buf), c.final()]);
    return Buffer.concat([MAGIC, iv, c.getAuthTag(), enc]);
  };
  const open = buf => {
    if (!Buffer.isBuffer(buf) || buf.length < 32 || !buf.subarray(0, 4).equals(MAGIC)) return buf;   // fichier ancien, non chiffré
    const d = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(4, 16));
    d.setAuthTag(buf.subarray(16, 32));
    return Buffer.concat([d.update(buf.subarray(32)), d.final()]);   // lève une erreur si le fichier a été modifié
  };
  // Petits secrets (texte) : « v1:base64 ».
  const sealText = s => 'v1:' + seal(Buffer.from(String(s), 'utf8')).toString('base64');
  const openText = s => s && String(s).startsWith('v1:') ? open(Buffer.from(String(s).slice(3), 'base64')).toString('utf8') : s;
  return { seal, open, sealText, openText, dedicatedKey: /^[0-9a-f]{64}$/i.test(String(env.FILES_KEY || '').trim()) };
}

module.exports = { createVault, MAGIC };
