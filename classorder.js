// Ordre naturel des classes : par formation, puis par niveau d'études (Seconde → Terminale, L1 → M2, BTS 1 → BTS 2…).
// « Informatique Licence 1 », « Informatique L2 », « Terminale D », « 2nde A »… sont reconnus sans configuration.
const plain = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Chaque règle : motif → rang. Le motif retiré du nom donne la formation.
const RULES = [
  [/\b(6e|6eme|sixieme)\b/, 1], [/\b(5e|5eme|cinquieme)\b/, 2], [/\b(4e|4eme|quatrieme)\b/, 3], [/\b(3e|3eme|troisieme)\b/, 4],
  [/\b(2nde|2de|seconde)\b/, 10], [/\b(1ere|1re|premiere)\b(?! annee)/, 11], [/\b(tle|term|terminale)\b/, 12],
  [/\b(doctorat|phd|d[1-3])\b/, 60],
  [/\b(?:master|m) ?([12])\b/, m => 40 + Number(m[1])],
  [/\b(?:licence|license|l|bachelor|bts|but|dut|dts|cpge|prepa|annee|a)[ -]?([1-5])\b/, m => 30 + Number(m[1])],
  [/\b([1-5])(?:ere|re|e|eme|nde|de)? (?:annee|an)\b/, m => 30 + Number(m[1])],
];

function rank(name) {
  const p = plain(name);
  for (const [re, r] of RULES) {
    const m = p.match(re);
    if (m) return { rank: typeof r === 'function' ? r(m) : r, formation: p.replace(m[0], ' ').replace(/[()\-–_/,]+/g, ' ').replace(/\s+/g, ' ').trim() };
  }
  return { rank: 99, formation: p };
}

// Collège et lycée d'abord, rangés par niveau (toutes les Secondes, puis les Premières…) ;
// supérieur ensuite, rangé par formation puis par année.
const compare = (a, b) => {
  const x = rank(a), y = rank(b), gx = x.rank < 30 ? 0 : 1, gy = y.rank < 30 ? 0 : 1;
  if (gx !== gy) return gx - gy;
  const byForm = x.formation.localeCompare(y.formation, 'fr', { numeric: true });
  return (gx === 0 ? (x.rank - y.rank || byForm) : (byForm || x.rank - y.rank)) || plain(a).localeCompare(plain(b), 'fr', { numeric: true });
};

// Clé de rapprochement : « Informatique L2 » et « informatique licence 2 » désignent la même classe.
const key = name => { const r = rank(name); return r.rank === 99 ? plain(name) : r.formation + '#' + r.rank; };

// Libellé lisible d'un niveau abrégé : L1 → Licence 1, M2 → Master 2, Tle → Terminale, 2nde → Seconde, 1ère → Première.
function prettyLevel(v) {
  const s = String(v ?? '').trim(), p = plain(s);
  let m;
  if ((m = p.match(/^l ?([1-3])$/))) return 'Licence ' + m[1];
  if ((m = p.match(/^m ?([12])$/))) return 'Master ' + m[1];
  if ((m = p.match(/^([1-5])(?:ere|re|e|eme|nde|de)? (?:annee|an)$/))) return m[1] === '1' ? '1re année' : m[1] + 'e année';
  if (/^(2nde|2de)$/.test(p)) return 'Seconde';
  if (/^(1ere|1re)$/.test(p)) return 'Première';
  if (/^(tle|term)$/.test(p)) return 'Terminale';
  return s;
}

module.exports = { rank, compare, plain, key, prettyLevel };
