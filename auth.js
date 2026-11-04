'use strict';
// Mots de passe : scrypt (intégré à Node, aucune dépendance native), asynchrone pour ne pas bloquer le serveur.
const crypto = require('crypto');

const scrypt = (pw, salt) => new Promise((resolve, reject) =>
  crypto.scrypt(pw, salt, 32, { N: 16384, r: 8, p: 1 }, (e, k) => e ? reject(e) : resolve(k)));

async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(String(pw), salt);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function verifyPassword(pw, stored) {
  const [alg, s, h] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !s || !h) return false;
  const key = await scrypt(String(pw), Buffer.from(s, 'base64'));
  const expected = Buffer.from(h, 'base64');
  return expected.length === key.length && crypto.timingSafeEqual(expected, key);
}

// Mot de passe provisoire lisible (sans caractères ambigus : 0/O, 1/l/I).
const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function genPassword(n = 10) {
  let s = '';
  for (let i = 0; i < n; i++) s += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return s;
}

module.exports = { hashPassword, verifyPassword, genPassword };
