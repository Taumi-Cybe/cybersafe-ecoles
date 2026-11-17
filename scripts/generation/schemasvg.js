'use strict';
// Rend les schémas structurés des cours (flow, seq, cycle, stack, tree, zones, table) en SVG,
// pour les intégrer aux fiches de cours PDF. Même palette et typographie que figlib.
const F = require('./figlib');
const { C, svg, text, rect, arrow, line, esc } = F;
const W = 940;                           // largeur standard
const HL = C.blue, HLL = C.blueL;        // couleur de mise en avant

// Retire les marqueurs markdown (**gras**, `code`) des libellés des schémas.
const clean = s => String(s == null ? '' : s).replace(/\*\*(.+?)\*\*/g, '$1').replace(/`(.+?)`/g, '$1').replace(/\*(.+?)\*/g, '$1');
// Découpe un libellé en lignes d'au plus ~max caractères (coupe aux espaces).
function wrap(s, max) {
  s = clean(s);
  const words = String(s).split(/\s+/), out = []; let line = '';
  for (const w of words) { if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }
  if (line) out.push(line); return out;
}
const asNode = n => typeof n === 'string' ? { t: n } : (n || {});

/* ── flow : boîtes en ligne, reliées par des flèches ── */
function flow(sc) {
  const nodes = (sc.nodes || []).map(asNode), n = nodes.length || 1;
  const gap = 26, bw = Math.min(190, (W - 80 - gap * (n - 1)) / n), bh = 92, y = sc.title ? 64 : 28;
  const totalW = n * bw + (n - 1) * gap, x0 = (W - totalW) / 2, h = y + bh + 30;
  let b = sc.title ? text(W / 2, 36, sc.title, { size: 18, weight: 700, anchor: 'middle' }) : '';
  nodes.forEach((nd, i) => {
    const x = x0 + i * (bw + gap), hl = nd.hl;
    b += rect(x, y, bw, bh, { fill: hl ? HLL : C.white, stroke: hl ? HL : C.line, r: 12, sw: hl ? 2 : 1.5 });
    const tl = wrap(nd.t || '', 20), sl = nd.s ? wrap(nd.s, 24) : [];
    const cy = y + bh / 2 - (tl.length - 1) * 9 - (sl.length ? 8 : 0);
    tl.forEach((l, k) => b += text(x + bw / 2, cy + k * 18, l, { size: 14, weight: 600, anchor: 'middle', fill: hl ? HL : C.ink }));
    sl.forEach((l, k) => b += text(x + bw / 2, cy + tl.length * 18 + 2 + k * 15, l, { size: 11.5, anchor: 'middle', fill: C.mute }));
    if (i < n - 1) b += arrow(x + bw + 3, y + bh / 2, x + bw + gap - 3, y + bh / 2, { color: C.mute, sw: 2 });
  });
  return svg(W, h, b, sc.title);
}

/* ── seq : acteurs + lignes de vie + messages ── */
function seq(sc) {
  const actors = sc.actors || [], msgs = sc.msgs || [], n = actors.length || 1;
  const top = sc.title ? 72 : 40, colW = (W - 80) / n, x = i => 40 + colW * i + colW / 2;
  const h = top + 44 + msgs.length * 40 + 24;
  let b = sc.title ? text(W / 2, 36, sc.title, { size: 18, weight: 700, anchor: 'middle' }) : '';
  actors.forEach((a, i) => {
    b += rect(x(i) - colW / 2 + 10, top - 26, colW - 20, 34, { fill: C.brandL, stroke: C.line, r: 8 });
    b += text(x(i), top - 4, clean(a), { size: 13, weight: 600, anchor: 'middle' });
    b += line(x(i), top + 10, x(i), h - 16, { color: C.line, sw: 1.5, dash: true });
  });
  msgs.forEach((m, i) => {
    const y = top + 36 + i * 40, from = x(m.from), to = x(m.to);
    if (m.from === m.to) { b += arrow(from, y, from + 36, y - 4, { color: HL, sw: 1.8 }) + arrow(from + 36, y + 6, from, y + 12, { color: HL, sw: 1.8 }) + text(from + 44, y + 4, clean(m.t), { size: 12, fill: C.mute }); }
    else { b += arrow(from, y, to, y, { color: HL, sw: 1.8, label: clean(m.t), lo: -8 }); }
  });
  return svg(W, h, b, sc.title);
}

/* ── cycle : nœuds en cercle, flèches dans le sens horaire ── */
function cycle(sc) {
  const nodes = (sc.nodes || []).map(asNode), n = nodes.length || 1;
  const h = 420, cx = W / 2, cy = h / 2 + (sc.title ? 16 : 0), R = 150, bw = 170, bh = 56;
  let b = sc.title ? text(W / 2, 34, sc.title, { size: 18, weight: 700, anchor: 'middle' }) : '';
  const pos = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; };
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pos(i), [x2, y2] = pos((i + 1) % n);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    b += arrow(x1 + 54 * Math.cos(ang), y1 + 24 * Math.sin(ang), x2 - 54 * Math.cos(ang), y2 - 24 * Math.sin(ang), { color: C.mute, sw: 1.8 });
  }
  nodes.forEach((nd, i) => {
    const [x, y] = pos(i), hl = nd.hl;
    b += rect(x - bw / 2, y - bh / 2, bw, bh, { fill: hl ? HLL : C.white, stroke: hl ? HL : C.line, r: 10, sw: hl ? 2 : 1.5 });
    wrap(nd.t || '', 22).forEach((l, k, arr) => b += text(x, y + 5 - (arr.length - 1) * 9 + k * 17, l, { size: 13, weight: 600, anchor: 'middle', fill: hl ? HL : C.ink }));
  });
  return svg(W, h, b, sc.title);
}

/* ── stack : couches empilées (la plus haute n élevée) ── */
function stack(sc) {
  const layers = [...(sc.layers || [])].sort((a, b) => (b.n || 0) - (a.n || 0));
  const top = sc.title ? 64 : 26, lh = 66, gap = 10, bw = 620, x = (W - bw) / 2;
  const h = top + layers.length * (lh + gap) + 20;
  let b = sc.title ? text(W / 2, 36, sc.title, { size: 18, weight: 700, anchor: 'middle' }) : '';
  layers.forEach((L, i) => {
    const y = top + i * (lh + gap), hl = L.hl || i === 0;
    const shade = ['#eef3ff', '#f4f8ff', '#f7faff', '#fafcff'][Math.min(i, 3)];
    b += rect(x, y, bw, lh, { fill: hl ? HLL : shade, stroke: hl ? HL : C.line, r: 10, sw: hl ? 2 : 1.5 });
    b += text(x + 24, y + (L.s ? lh / 2 - 6 : lh / 2 + 5), clean(L.t), { size: 15, weight: 600, fill: hl ? HL : C.ink });
    if (L.s) b += text(x + 24, y + lh / 2 + 15, clean(L.s), { size: 12.5, fill: C.mute });
  });
  return svg(W, h, b, sc.title);
}

/* ── tree : racine + enfants (deux niveaux suffisent pour le contenu) ── */
function tree(sc) {
  const root = sc.root || {}, kids = (root.children || []).map(asNode);
  const top = sc.title ? 70 : 34, rootW = 220, rootH = 54, by = top + 120, bw = 150, bh = 70;
  const totalW = Math.max(kids.length * bw + (kids.length - 1) * 24, rootW), x0 = (W - totalW) / 2;
  const h = by + bh + 100, rootX = W / 2;
  let b = sc.title ? text(W / 2, 36, sc.title, { size: 18, weight: 700, anchor: 'middle' }) : '';
  b += rect(rootX - rootW / 2, top, rootW, rootH, { fill: C.brand, r: 12 });
  b += text(rootX, top + (root.s ? rootH / 2 - 4 : rootH / 2 + 5), root.t || '', { size: 15, weight: 700, anchor: 'middle', fill: '#fff' });
  if (root.s) b += text(rootX, top + rootH / 2 + 13, root.s, { size: 11.5, anchor: 'middle', fill: '#cfd8e6' });
  kids.forEach((k, i) => {
    const x = x0 + i * (bw + 24) + (kids.length * bw + (kids.length - 1) * 24 < rootW ? (rootW - totalW) / 2 : 0);
    const cx = x + bw / 2, hl = k.hl;
    b += line(rootX, top + rootH, cx, by, { color: C.line, sw: 1.8 });
    b += rect(x, by, bw, bh, { fill: hl ? HLL : C.white, stroke: hl ? HL : C.line, r: 10, sw: hl ? 2 : 1.5 });
    const tl = wrap(k.t || '', 18), sl = k.s ? wrap(k.s, 20) : [];
    const cy = by + bh / 2 - (tl.length - 1) * 8 - (sl.length ? 7 : 0);
    tl.forEach((l, j) => b += text(cx, cy + j * 16, l, { size: 12.5, weight: 600, anchor: 'middle', fill: hl ? HL : C.ink }));
    sl.forEach((l, j) => b += text(cx, cy + tl.length * 16 + 1 + j * 13, l, { size: 10.5, anchor: 'middle', fill: C.mute }));
    const sub = (k.children || []).map(asNode);
    sub.forEach((s2, j) => b += text(cx, by + bh + 20 + j * 16, '• ' + clean(s2.t), { size: 11.5, anchor: 'middle', fill: C.mute }));
  });
  return svg(W, h, b, sc.title);
}

/* ── zones : bandes horizontales (out/dmz/in…) avec éléments ── */
function zones(sc) {
  const zs = sc.zones || [], n = zs.length || 1, top = sc.title ? 64 : 26;
  const tones = { out: [C.redL, '#e8a39b'], dmz: [C.amberL, '#e6c67a'], in: [C.greenL, '#8fcbb0'], '': [C.grey, C.line] };
  const gap = 20, zw = (W - 80 - gap * (n - 1)) / n, zh = 150, x0 = 40;
  const h = top + zh + 24;
  let b = sc.title ? text(W / 2, 36, sc.title, { size: 18, weight: 700, anchor: 'middle' }) : '';
  zs.forEach((z, i) => {
    const [fill, stroke] = tones[z.tone || ''] || tones[''], x = x0 + i * (zw + gap);
    b += rect(x, top, zw, zh, { fill, stroke, r: 12 });
    b += text(x + zw / 2, top + 26, clean(z.t), { size: 14, weight: 700, anchor: 'middle' });
    (z.items || []).forEach((it, k) => b += text(x + zw / 2, top + 54 + k * 22, clean(it), { size: 12.5, anchor: 'middle', fill: C.ink }));
    if (i < n - 1) b += arrow(x + zw + 2, top + zh / 2, x + zw + gap - 2, top + zh / 2, { color: C.mute, sw: 2 });
  });
  return svg(W, h, b, sc.title);
}

/* ── table : en-tête + lignes ── */
function tableSchema(sc) {
  const head = sc.head || [], rows = sc.rows || [], cols = head.length || (rows[0] || []).length || 1;
  const top = sc.title ? 58 : 20, colW = (W - 60) / cols, rowH = 34, x0 = 30;
  const h = top + (rows.length + 1) * rowH + 20;
  let b = sc.title ? text(W / 2, 34, sc.title, { size: 17, weight: 700, anchor: 'middle' }) : '';
  b += rect(x0, top, colW * cols, rowH, { fill: C.grey, r: 0 });
  head.forEach((c, i) => b += text(x0 + i * colW + 12, top + rowH / 2 + 5, clean(c), { size: 13, weight: 700, fill: C.mute }));
  rows.forEach((r, ri) => {
    const y = top + rowH * (ri + 1);
    b += `<rect x="${x0}" y="${y}" width="${colW * cols}" height="${rowH}" fill="${ri % 2 ? '#f8f8f8' : C.white}"/>`;
    r.forEach((c, i) => b += text(x0 + i * colW + 12, y + rowH / 2 + 5, clean(c), { size: 12.5, fill: C.ink, weight: i === 0 ? 600 : 400 }));
  });
  b += `<rect x="${x0}" y="${top}" width="${colW * cols}" height="${rowH * (rows.length + 1)}" fill="none" stroke="${C.line}"/>`;
  for (let i = 1; i < cols; i++) b += line(x0 + i * colW, top, x0 + i * colW, top + rowH * (rows.length + 1), { color: C.line, sw: 1 });
  return svg(W, h, b, sc.title);
}

const RENDER = { flow, seq, cycle, stack, tree, zones, table: tableSchema };
// Rend un schéma structuré en SVG. Renvoie null pour les images (gérées à part) ou type inconnu.
function schemaToSvg(schema) {
  if (!schema || schema.type === 'img' || !RENDER[schema.type]) return null;
  try { return RENDER[schema.type](schema); } catch { return null; }
}
module.exports = { schemaToSvg, W };
