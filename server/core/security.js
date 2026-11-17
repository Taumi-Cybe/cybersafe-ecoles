'use strict';
// Outils de sécurité sans dépendance : double authentification TOTP (RFC 6238, compatible Google Authenticator,
// Microsoft Authenticator, FreeOTP, Aegis…), codes de secours, politique de mot de passe, empreintes CSP.
const crypto = require('crypto');

/* ───── Base32 (RFC 4648) ───── */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32encode(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function b32decode(str) {
  const s = String(str).toUpperCase().replace(/[^A-Z2-7]/g, ''); let bits = 0, val = 0; const out = [];
  for (const c of s) { val = (val << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}

/* ───── TOTP : code à 6 chiffres, pas de 30 s, HMAC-SHA1 (le standard des applications) ───── */
const newTotpSecret = () => b32encode(crypto.randomBytes(20));
function hotp(secret, counter) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', b32decode(secret)).update(c).digest();
  const o = h[h.length - 1] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0');
}
const totpAt = (secret, t = Date.now()) => hotp(secret, Math.floor(t / 30000));
// Tolère ±1 pas (horloge du téléphone légèrement décalée). Renvoie le pas utilisé, pour interdire sa réutilisation.
function verifyTotp(secret, code, t = Date.now(), lastStep = -1) {
  const c = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c) || !secret) return null;
  const now = Math.floor(t / 30000);
  for (const step of [now, now - 1, now + 1]) {
    if (step <= lastStep) continue;   // code déjà utilisé : rejeu refusé
    const exp = Buffer.from(hotp(secret, step)), got = Buffer.from(c);
    if (crypto.timingSafeEqual(exp, got)) return step;
  }
  return null;
}
const otpauthUrl = (secret, account, issuer = 'CyberSafe Écoles') =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

/* ───── Codes de secours : 10 codes à usage unique, stockés sous forme d'empreinte ───── */
const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function newRecoveryCodes(n = 10) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes = Array.from({ length: n }, () => { let s = ''; for (let i = 0; i < 10; i++) s += A[crypto.randomInt(A.length)]; return s.slice(0, 5) + '-' + s.slice(5); });
  return { codes, stored: JSON.stringify(codes.map(c => sha256(normCode(c)))) };
}
// Renvoie la nouvelle liste (sans le code consommé) ou null si le code est inconnu.
function useRecoveryCode(stored, code) {
  let list; try { list = JSON.parse(stored || '[]'); } catch { return null; }
  const h = sha256(normCode(code)); const i = list.indexOf(h);
  if (!normCode(code) || i < 0) return null;
  list.splice(i, 1); return JSON.stringify(list);
}

/* ───── Politique de mot de passe ───── */
// Les mots de passe les plus utilisés (fuites publiques) et les mots évidents dans une école.
const COMMON = new Set(('123456 1234567 12345678 123456789 1234567890 0123456789 password motdepasse azerty azertyuiop qwerty qwertyuiop ' +
  'abc123 111111 000000 iloveyou admin administrateur welcome bienvenue soleil football doudou loulou chouchou marseille ' +
  'cybersafe ecole etudiant enseignant professeur directeur universite abidjan cotedivoire password1 motdepasse1 azerty123 ' +
  'changeme passw0rd p@ssw0rd p@ssword letmein monkey dragon master sunshine princess').split(' '));
function passwordProblem(pw, ctx = {}) {
  const p = String(pw ?? '');
  if (p.length < 10) return 'Mot de passe : 10 caractères minimum (une phrase courte est idéale, ex. « Mon chat dort 3 fois »).';
  if (p.length > 200) return 'Mot de passe trop long (200 caractères maximum).';
  const low = p.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const core = low.replace(/[^a-z0-9]/g, '');
  if (COMMON.has(low) || COMMON.has(core) || COMMON.has(core.replace(/\d+$/, ''))) return 'Ce mot de passe fait partie des plus utilisés : choisissez-en un autre.';
  if (/^(.)\1+$/.test(p) || new Set(p).size < 4) return 'Mot de passe trop simple : variez les caractères.';
  for (const w of [ctx.login, ctx.name, ctx.email]) {
    const parts = String(w || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(x => x.length >= 4);
    if (parts.some(x => core.includes(x))) return 'Le mot de passe ne doit pas contenir votre identifiant ou votre nom.';
  }
  return null;
}

/* ───── Empreintes des scripts en ligne d'une page HTML (pour une CSP stricte sans 'unsafe-inline') ───── */
function inlineScriptHashes(html) {
  const out = [];
  for (const m of String(html).matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    if (m[1].trim()) out.push(`'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
  }
  return out;
}

/* ───── Contenu actif dans les fichiers déposés ───── */
// Un PDF peut contenir du JavaScript, lancer un programme ou embarquer un fichier (vecteur classique d'infection de
// celui qui ouvre le document). On cherche ces mots-clés dans le fichier ET dans ses flux compressés, après avoir
// décodé l'obfuscation des noms (#4A = J).
const zlib = require('zlib');
const PDF_ACTIVE = /\/(JavaScript|JS|Launch|EmbeddedFiles?|RichMedia|ImportData|SubmitForm|GoToE)(?![A-Za-z])/;
function pdfThreat(buf) {
  const scan = s => { const m = PDF_ACTIVE.exec(s.replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))); return m ? m[1] : null; };
  const raw = buf.toString('latin1');
  let hit = scan(raw); if (hit) return hit;
  // flux compressés (FlateDecode) : jusqu'à 400 flux, 40 Mo décompressés au total
  let total = 0, n = 0, i = 0;
  while ((i = raw.indexOf('stream', i)) !== -1 && n < 400) {
    let start = i + 6; if (raw[start] === '\r') start++; if (raw[start] === '\n') start++;
    const end = raw.indexOf('endstream', start); if (end === -1) break;
    n++; i = end + 9;
    try { const out = zlib.inflateSync(buf.subarray(start, end), { maxOutputLength: 8 * 1048576 }); total += out.length; if (total > 40 * 1048576) return 'flux trop volumineux'; hit = scan(out.toString('latin1')); if (hit) return hit; } catch {}
  }
  return null;
}
// Archive ZIP (et documents Office/OpenDocument, qui sont des ZIP) : noms des fichiers contenus.
// Bloqués : exécutables Windows et formats qui s'exécutent d'un double clic, raccourcis, images disque, macros Office.
// Autorisés : le code source (.js, .py, .ps1, .sh, .bat…) que les étudiants rendent dans leurs projets et TP.
const ZIP_DANGER = /\.(exe|scr|com|pif|msi|msp|dll|cpl|vbs|vbe|jse|wsf|wsh|hta|lnk|url|iso|img|vhd|vhdx|chm|reg|jar|docm|dotm|xlsm|xltm|pptm|potm)$|(^|\/)vbaProject\.bin$/i;
function zipEntries(buf) {
  const names = []; let i = 0;
  while ((i = buf.indexOf('PK\x01\x02', i, 'latin1')) !== -1 && names.length < 5000) {
    if (i + 46 > buf.length) break;
    const len = buf.readUInt16LE(i + 28), extra = buf.readUInt16LE(i + 30), com = buf.readUInt16LE(i + 32);
    names.push(buf.subarray(i + 46, i + 46 + len).toString('utf8')); i += 46 + len + extra + com;
  }
  return names;
}
function zipThreat(buf) {
  const names = zipEntries(buf);
  const bad = names.find(n => ZIP_DANGER.test(n) || /\.(zip|rar|7z)$/i.test(n) && names.length === 1);
  if (bad) return bad;
  if (names.some(n => n.includes('..') || n.startsWith('/'))) return 'chemin dangereux dans l\'archive';
  return null;
}

module.exports = { pdfThreat, zipThreat, zipEntries, b32encode, b32decode, newTotpSecret, totpAt, verifyTotp, otpauthUrl, newRecoveryCodes, useRecoveryCode, passwordProblem, inlineScriptHashes, sha256 };
