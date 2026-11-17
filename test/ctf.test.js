'use strict';
// Contenu des défis CTF : chaque défi est complet, solvable à partir des seules données publiques, et sa solution
// ne fuit jamais vers le navigateur.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const ctf = require('../content/ctf');

const fromB32 = s => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', c = s.toUpperCase().replace(/[^A-Z2-7]/g, ''); let bits = 0, v = 0; const o = []; for (const ch of c) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { o.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(o).toString(); };
const b64 = s => Buffer.from(s, 'base64').toString();

test('catalogue CTF : beaucoup de défis par formation, complets et défensifs', () => {
  const C = ctf.CHALLENGES;
  assert.ok(C.length >= 60, `${C.length} défis`);
  assert.equal(new Set(C.map(c => c.id)).size, C.length, 'identifiants uniques');
  for (const t of ['cyber', 'dev', 'iadata']) {
    const l = ctf.forTrack('superieur', t);
    assert.ok(l.length >= 20, `${t} : ${l.length} défis`);
    for (const d of ['Facile', 'Intermédiaire', 'Avancé']) assert.ok(l.some(c => ctf.difficulty(c) === d), `${t} : niveau ${d}`);
    assert.ok(ctf.goal(l) <= ctf.GOAL);
  }
  for (const c of C) {
    assert.ok(Array.isArray(c.tracks) && c.tracks.length && c.tracks.every(t => t in ctf.TRACKS), `${c.id} : formations`);
    assert.ok(c.title && c.description.length > 60 && c.lesson.length > 60, `${c.id} : énoncé et leçon`);
    assert.ok(c.hints.length >= 2, `${c.id} : au moins deux indices`);
    assert.ok(typeof c.check === 'function' && c.points >= 50);
    assert.equal(c.check('CS{mauvaise_reponse}'), false, `${c.id} : refuse une mauvaise réponse`);
    assert.equal(c.check(''), false, `${c.id} : refuse le vide`);
    if (c.solution !== undefined) assert.ok(c.check(c.solution), `${c.id} : la solution est acceptée`);
    const pub = JSON.stringify(ctf.publicView(c));
    assert.ok(!/"(solution|check)"/.test(pub), `${c.id} : rien de secret dans la vue publique`);
    // Uniquement des ressources fictives : IP de documentation, domaines réservés.
    for (const ip of String(c.data).match(/\b\d{1,3}(\.\d{1,3}){3}\b/g) || [])
      assert.ok(/^(192\.0\.2|198\.51\.100|203\.0\.113|10\.|192\.168\.|127\.|255\.)/.test(ip), `${c.id} : adresse ${ip} réservée (documentation ou privée)`);
  }
});

test('défis encodés : le drapeau se retrouve à partir des données publiques, et n\'y figure pas en clair', () => {
  const get = id => ctf.byId.get(id);
  const solve = {
    'c-url': d => decodeURIComponent(d.split('next=')[1]),
    'c-base32': d => fromB32(d),
    'c-binaire': d => Buffer.from(d.split(' ').map(x => parseInt(x, 2))).toString(),
    'c-ia-prompt': d => b64(d.match(/clé ([A-Za-z0-9+/=]+) /)[1]),
    'y-http-clair': d => decodeURIComponent(d.match(/"pwd" = "([^"]+)"/)[1]),
    'y-powershell': d => Buffer.from(d.split('-EncodedCommand ')[1], 'base64').toString('utf16le'),
    'd-env': d => Buffer.from(d.match(/PAIEMENT_API_KEY=([0-9a-f]+)/)[1], 'hex').toString(),
    'd-bundle': d => b64(d.match(/atob\("([^"]+)"\)/)[1]),
    'a-injection-doc': d => Buffer.from(d.match(/validation : ([0-9a-f]+)/)[1], 'hex').toString(),
    'd-jwt-none': d => d.split('\n\n').map(t => [JSON.parse(Buffer.from(t.split('.')[0], 'base64url')), JSON.parse(Buffer.from(t.split('.')[1], 'base64url'))]).find(([h]) => h.alg === 'none')[1].jti,
    'a-pseudo': d => ['E2026001', 'E2026002', 'E2026003', 'E2026004', 'E2026005'].find(m => d.includes(crypto.createHash('sha256').update(m).digest('hex')))
  };
  for (const [id, f] of Object.entries(solve)) {
    const c = get(id), out = f(c.data);
    assert.ok(out.includes(ctf.inner(c.solution).replace(/^cs\{|\}$/g, '')) || c.check(out), `${id} : solvable (${out.slice(0, 60)})`);
    if (/^CS\{/.test(c.solution)) assert.ok(!c.data.toLowerCase().includes(ctf.inner(c.solution)), `${id} : drapeau absent en clair`);
  }
  // Défi « beaconing » : un seul domaine à intervalle régulier de 60 s.
  const lines = get('y-beacon').data.split('\n').map(l => l.split(/\s+/)), by = {};
  for (const [t, , , u] of lines) { const d = u.split('/')[2]; (by[d] = by[d] || []).push(t.split(':').reduce((a, x) => a * 60 + +x, 0)); }
  const regular = Object.entries(by).filter(([, ts]) => ts.length > 3 && ts.every((t, i) => !i || t - ts[i - 1] === 60)).map(([d]) => d);
  assert.deepEqual(regular, ['cdn-stats.example']);
  // Défi 401 : recompter.
  const n = {}; get('a-401').data.split('\n').map(l => JSON.parse(l)).filter(x => x.status === 401).forEach(x => { n[x.ip] = (n[x.ip] || 0) + 1; });
  assert.equal(String(Object.values(n).filter(v => v > 3).length), get('a-401').solution);
});
