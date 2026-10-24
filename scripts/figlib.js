'use strict';
// Petite bibliothèque de dessin SVG pour les illustrations des cours et des TP :
// topologies réseau avec icônes, maquettes d'écran annotées, schémas explicatifs.
// Toutes les figures partagent la même palette et la même typographie.
const C = { ink: '#14110f', mute: '#5b524b', line: '#d9d2c8', paper: '#fbfaf7', white: '#ffffff', brand: '#d9480f', brandL: '#fde7dc',
  green: '#0b6b4c', greenL: '#d9f3e6', red: '#b42318', redL: '#fde2e1', blue: '#1d4ed8', blueL: '#dbeafe', amber: '#a15c07', amberL: '#fef3c7', grey: '#efebe6', dark: '#1b1714' };
const FONT = "Lexend, 'Segoe UI', Arial, sans-serif", MONO = "'JetBrains Mono', Consolas, monospace";
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function svg(w, h, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title || '')}" font-family="${FONT}">
<title>${esc(title || '')}</title><rect width="${w}" height="${h}" rx="18" fill="${C.paper}"/>${body}</svg>\n`;
}
// Texte, éventuellement sur plusieurs lignes (\n)
function text(x, y, s, o = {}) {
  const { size = 15, weight = 400, fill = C.ink, anchor = 'start', mono = false, lh = 1.3 } = o;
  const lines = String(s).split('\n');
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${mono ? ` font-family="${MONO}"` : ''}>${lines.map((l, i) => `<tspan x="${x}" dy="${i ? size * lh : 0}">${esc(l)}</tspan>`).join('')}</text>`;
}
const rect = (x, y, w, h, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 10}" fill="${o.fill || C.white}" stroke="${o.stroke || C.line}" stroke-width="${o.sw ?? 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
function arrow(x1, y1, x2, y2, o = {}) {
  const { color = C.mute, label, dash, both, sw = 2, lo = -8 } = o;
  const a = Math.atan2(y2 - y1, x2 - x1), hx = (ang, X, Y) => `${X - 11 * Math.cos(ang - .45)},${Y - 11 * Math.sin(ang - .45)} ${X},${Y} ${X - 11 * Math.cos(ang + .45)},${Y - 11 * Math.sin(ang + .45)}`;
  let s = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${sw}"${dash ? ' stroke-dasharray="6 5"' : ''}/>`;
  s += `<polyline points="${hx(a, x2, y2)}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  if (both) s += `<polyline points="${hx(a + Math.PI, x1, y1)}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  if (label) s += text((x1 + x2) / 2, (y1 + y2) / 2 + lo, label, { size: 13, anchor: 'middle', fill: color === C.mute ? C.mute : color, weight: 500 });
  return s;
}
const line = (x1, y1, x2, y2, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.color || C.mute}" stroke-width="${o.sw || 2.5}"${o.dash ? ' stroke-dasharray="6 5"' : ''}/>`;
// Pastille numérotée pour annoter une capture
const badge = (x, y, n, color = C.brand) => `<circle cx="${x}" cy="${y}" r="13" fill="${color}"/>${text(x, y + 5, n, { size: 14, weight: 700, fill: '#fff', anchor: 'middle' })}`;

/* ── Icônes d'équipements (centrées sur x, y ; taille ~ 64) ── */
const ICON = {
  pc: (x, y, c = C.ink) => `<g transform="translate(${x - 30},${y - 28})"><rect x="0" y="0" width="60" height="40" rx="5" fill="${C.white}" stroke="${c}" stroke-width="3"/><rect x="6" y="6" width="48" height="28" rx="2" fill="${C.blueL}"/><path d="M22 40 L18 52 L42 52 L38 40" fill="${c}"/></g>`,
  laptop: (x, y, c = C.ink) => `<g transform="translate(${x - 32},${y - 24})"><rect x="8" y="0" width="48" height="32" rx="4" fill="${C.white}" stroke="${c}" stroke-width="3"/><rect x="13" y="5" width="38" height="22" rx="2" fill="${C.blueL}"/><path d="M0 36 L64 36 L58 44 L6 44 Z" fill="${c}"/></g>`,
  server: (x, y, c = C.ink) => `<g transform="translate(${x - 24},${y - 32})">${[0, 21, 42].map(d => `<rect x="0" y="${d}" width="48" height="18" rx="3" fill="${C.white}" stroke="${c}" stroke-width="3"/><circle cx="38" cy="${d + 9}" r="3" fill="${C.green}"/><line x1="8" y1="${d + 9}" x2="24" y2="${d + 9}" stroke="${c}" stroke-width="2.5"/>`).join('')}</g>`,
  router: (x, y, c = C.ink) => `<g transform="translate(${x},${y})"><ellipse cx="0" cy="8" rx="32" ry="12" fill="${c}"/><rect x="-32" y="-8" width="64" height="16" fill="${c}"/><ellipse cx="0" cy="-8" rx="32" ry="12" fill="#3a332e"/><path d="M-14 -12 L-4 -8 L-14 -4 M14 -4 L4 -8 L14 -12 M-6 -16 L0 -10 L6 -16" stroke="#fff" stroke-width="2.4" fill="none"/></g>`,
  switch: (x, y, c = C.ink) => `<g transform="translate(${x - 36},${y - 14})"><rect x="0" y="0" width="72" height="28" rx="4" fill="${c}"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${7 + i * 10}" y="15" width="7" height="6" fill="#9fd8b8"/>`).join('')}<path d="M10 9 L24 9 M48 9 L62 9" stroke="#fff" stroke-width="2.4"/><path d="M20 5 L24 9 L20 13 M52 5 L48 9 L52 13" stroke="#fff" stroke-width="2" fill="none"/></g>`,
  firewall: (x, y, c = C.brand) => `<g transform="translate(${x - 30},${y - 26})"><rect x="0" y="0" width="60" height="52" rx="4" fill="${c}"/>${[0, 1, 2, 3].map(r => `<line x1="0" y1="${r * 13 + 13}" x2="60" y2="${r * 13 + 13}" stroke="#fff" stroke-width="2"/>${[0, 1, 2].map(k => `<line x1="${(r % 2 ? 10 : 20) + k * 20}" y1="${r * 13}" x2="${(r % 2 ? 10 : 20) + k * 20}" y2="${r * 13 + 13}" stroke="#fff" stroke-width="2"/>`).join('')}`).join('')}</g>`,
  cloud: (x, y, c = C.mute) => `<g transform="translate(${x - 42},${y - 26})"><path d="M18 50 C2 50 0 30 14 26 C12 10 34 4 42 16 C48 4 72 6 72 24 C86 26 86 50 70 50 Z" fill="${C.white}" stroke="${c}" stroke-width="3"/></g>`,
  phone: (x, y, c = C.ink) => `<g transform="translate(${x - 16},${y - 28})"><rect x="0" y="0" width="32" height="56" rx="6" fill="${C.white}" stroke="${c}" stroke-width="3"/><rect x="4" y="7" width="24" height="38" rx="2" fill="${C.blueL}"/><circle cx="16" cy="50" r="2.5" fill="${c}"/></g>`,
  ap: (x, y, c = C.ink) => `<g transform="translate(${x},${y})"><rect x="-24" y="4" width="48" height="16" rx="8" fill="${c}"/><path d="M-12 -4 Q0 -14 12 -4 M-20 -10 Q0 -28 20 -10" stroke="${c}" stroke-width="3" fill="none"/></g>`,
  printer: (x, y, c = C.ink) => `<g transform="translate(${x - 28},${y - 24})"><rect x="12" y="0" width="32" height="14" fill="${C.white}" stroke="${c}" stroke-width="3"/><rect x="0" y="14" width="56" height="22" rx="4" fill="${c}"/><rect x="12" y="30" width="32" height="18" fill="${C.white}" stroke="${c}" stroke-width="3"/></g>`,
  user: (x, y, c = C.ink) => `<g transform="translate(${x},${y})"><circle cx="0" cy="-14" r="12" fill="${c}"/><path d="M-22 22 C-22 2 22 2 22 22 Z" fill="${c}"/></g>`,
  attacker: (x, y) => `<g transform="translate(${x},${y})"><circle cx="0" cy="-14" r="12" fill="${C.red}"/><path d="M-22 22 C-22 2 22 2 22 22 Z" fill="${C.red}"/><rect x="-11" y="-19" width="22" height="6" rx="3" fill="#fff"/></g>`,
  db: (x, y, c = C.ink) => `<g transform="translate(${x},${y})"><path d="M-24 -20 L-24 20 C-24 32 24 32 24 20 L24 -20" fill="${C.white}" stroke="${c}" stroke-width="3"/><ellipse cx="0" cy="-20" rx="24" ry="9" fill="${C.white}" stroke="${c}" stroke-width="3"/><path d="M-24 0 C-24 12 24 12 24 0" fill="none" stroke="${c}" stroke-width="3"/></g>`,
  lock: (x, y, c = C.green) => `<g transform="translate(${x - 16},${y - 20})"><path d="M7 18 L7 11 C7 0 25 0 25 11 L25 18" fill="none" stroke="${c}" stroke-width="4"/><rect x="0" y="17" width="32" height="24" rx="5" fill="${c}"/><circle cx="16" cy="28" r="3.5" fill="#fff"/></g>`,
  key: (x, y, c = C.amber) => `<g transform="translate(${x - 26},${y - 10})"><circle cx="10" cy="10" r="9" fill="none" stroke="${c}" stroke-width="4"/><path d="M19 10 L52 10 M44 10 L44 19 M36 10 L36 17" stroke="${c}" stroke-width="4" fill="none"/></g>`,
  doc: (x, y, c = C.ink) => `<g transform="translate(${x - 20},${y - 26})"><path d="M0 0 L28 0 L40 12 L40 52 L0 52 Z" fill="${C.white}" stroke="${c}" stroke-width="3"/><path d="M8 22 L32 22 M8 31 L32 31 M8 40 L24 40" stroke="${c}" stroke-width="2.5"/></g>`,
  vm: (x, y, c = C.blue) => `<g transform="translate(${x - 30},${y - 22})"><rect x="0" y="0" width="60" height="44" rx="6" fill="${C.blueL}" stroke="${c}" stroke-width="3"/>${text(30, 28, 'VM', { size: 16, weight: 700, fill: c, anchor: 'middle' })}</g>`,
  iot: (x, y, c = C.ink) => `<g transform="translate(${x},${y})"><circle cx="0" cy="0" r="18" fill="${C.white}" stroke="${c}" stroke-width="3"/><circle cx="0" cy="0" r="6" fill="${C.brand}"/><path d="M-26 -14 Q-32 0 -26 14 M26 -14 Q32 0 26 14" stroke="${c}" stroke-width="2.5" fill="none"/></g>`
};
// Équipement avec étiquette sous l'icône
function node(n) {
  const f = ICON[n.icon] || ICON.pc;
  let s = f(n.x, n.y, n.color);
  if (n.label) s += text(n.x, n.y + 48, n.label, { size: 14, weight: 600, anchor: 'middle' });
  if (n.sub) s += text(n.x, n.y + 48 + 18 * String(n.label || '').split('\n').length, n.sub, { size: 12.5, fill: C.mute, anchor: 'middle', mono: n.mono !== false });
  return s;
}
// Topologie : zones (fond), liens, équipements, notes
function topo({ w = 960, h = 520, title, zones = [], links = [], nodes = [], notes = [] }) {
  const N = Object.fromEntries(nodes.map(n => [n.id, n]));
  let b = '';
  for (const z of zones) b += rect(z.x, z.y, z.w, z.h, { fill: z.fill || C.white, stroke: z.stroke || C.line, dash: z.dash, r: 16 }) + text(z.x + 14, z.y + 24, z.label, { size: 14, weight: 700, fill: z.color || C.mute });
  for (const l of links) {
    const a = N[l.a], c = N[l.b], col = l.color || C.mute;
    b += line(a.x, a.y, c.x, c.y, { color: col, sw: l.sw || 2.5, dash: l.dash });
    if (l.label) b += `<rect x="${(a.x + c.x) / 2 - l.label.length * 3.6 - 6}" y="${(a.y + c.y) / 2 - 12}" width="${l.label.length * 7.2 + 12}" height="22" rx="6" fill="${C.paper}"/>` + text((a.x + c.x) / 2, (a.y + c.y) / 2 + 4, l.label, { size: 12, anchor: 'middle', fill: col === C.mute ? C.mute : col, mono: true });
  }
  for (const n of nodes) b += `<rect x="${n.x - 40}" y="${n.y - 36}" width="80" height="70" fill="${C.paper}" opacity="0"/>` + node(n);
  for (const t of notes) b += (t.box ? rect(t.x - 10, t.y - 20, t.w || 220, t.h || 50, { fill: t.fill || C.amberL, stroke: t.stroke || '#f2d38a' }) : '') + text(t.x, t.y, t.t, { size: t.size || 13.5, fill: t.color || C.ink, weight: t.weight || 400 });
  return svg(w, h, (title ? text(24, 36, title, { size: 18, weight: 700 }) : '') + b, title);
}
// Fenêtre d'application (maquette) : contenu fourni sous forme de SVG relatif à (x, y)
function win(x, y, w, h, title, inner, o = {}) {
  const dark = o.dark;
  return `<g transform="translate(${x},${y})">${rect(0, 0, w, h, { fill: dark ? '#0d1117' : C.white, stroke: dark ? '#30363d' : C.line, r: 12 })}
  <path d="M0 12 Q0 0 12 0 L${w - 12} 0 Q${w} 0 ${w} 12 L${w} 34 L0 34 Z" fill="${dark ? '#161b22' : C.grey}"/>
  ${[0, 1, 2].map(i => `<circle cx="${18 + i * 16}" cy="17" r="5" fill="${dark ? '#30363d' : '#cfc6bc'}"/>`).join('')}
  ${text(70, 22, title, { size: 13, fill: dark ? '#9aa7b4' : C.mute, weight: 500 })}<g transform="translate(0,34)">${inner}</g></g>`;
}
// Tableau (pour listes de paquets, journaux, tables d'adressage)
function table(x, y, cols, rows, o = {}) {
  const { rowH = 26, size = 12.5, head = C.grey, mono = true, dark = false, hl = [], hlColor = C.redL, widths } = o;
  const W = widths || cols.map(() => 120), total = W.reduce((a, b) => a + b, 0);
  let s = `<rect x="${x}" y="${y}" width="${total}" height="${rowH}" fill="${dark ? '#161b22' : head}"/>`;
  let cx = x; cols.forEach((c, i) => { s += text(cx + 8, y + rowH / 2 + 4.5, c, { size, weight: 700, fill: dark ? '#9aa7b4' : C.mute }); cx += W[i]; });
  rows.forEach((r, ri) => {
    const yy = y + rowH * (ri + 1), bg = hl.includes(ri) ? hlColor : (o.rowFill ? o.rowFill(r, ri) : (ri % 2 ? (dark ? '#0d1117' : '#faf8f5') : (dark ? '#10161d' : C.white)));
    s += `<rect x="${x}" y="${yy}" width="${total}" height="${rowH}" fill="${bg}"/>`;
    let cx2 = x; r.forEach((c, i) => { s += text(cx2 + 8, yy + rowH / 2 + 4.5, c, { size, mono, fill: dark ? '#c9d4df' : C.ink }); cx2 += W[i]; });
  });
  return s + `<rect x="${x}" y="${y}" width="${total}" height="${rowH * (rows.length + 1)}" fill="none" stroke="${dark ? '#30363d' : C.line}"/>`;
}
// Bulle d'annotation reliée à un point
function callout(px, py, bx, by, n, t, o = {}) {
  const col = o.color || C.brand, size = o.size || 12.5, w = o.w || Math.max(120, t.length * size * 0.58 + 44), h = o.h || 44;
  return `<line x1="${px}" y1="${py}" x2="${bx}" y2="${by + h / 2}" stroke="${col}" stroke-width="2" stroke-dasharray="4 3"/><circle cx="${px}" cy="${py}" r="5" fill="${col}"/>` +
    rect(bx, by, w, h, { fill: C.white, stroke: col, r: 10 }) + badge(bx + 16, by + h / 2, n, col) + text(bx + 34, by + h / 2 + 4.5, t, { size });
}
module.exports = { C, FONT, MONO, svg, text, rect, arrow, line, badge, ICON, node, topo, win, table, callout, esc };
