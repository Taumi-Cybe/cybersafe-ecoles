'use strict';
// Illustrations ORIGINALES et annotées des outils du métier, pour les fiches de cours PDF.
// Ce ne sont pas des captures des vrais logiciels (droits des marques) : ce sont des schémas
// « façon interface » dessinés avec figlib, représentant fidèlement les éléments importants.
const fs = require('fs'), path = require('path');
const F = require('./figlib');
const { C, svg, text, rect, line, badge, callout, win, table, MONO } = F;
const OUT = path.join(__dirname, '..', '..', 'public', 'figures');
fs.mkdirSync(OUT, { recursive: true });
const out = {};
const add = (n, s) => { out[n] = s; };
// Ligne de texte à chasse fixe (terminal / code).
const mono = (x, y, s, o = {}) => text(x, y, s, { size: o.size || 13, mono: true, fill: o.fill || '#c9d4df', weight: o.weight || 400 });

/* ── Terminal Linux (Debian) ── */
add('outil-terminal', (() => {
  const W = 900, H = 400;
  const lines = [
    ['$ ', 'ip a', '#8fd694'], ['', '2: enp0s3: <BROADCAST,UP> mtu 1500', '#9aa7b4'],
    ['', '   inet 192.168.56.20/24 brd 192.168.56.255', '#c9d4df'],
    ['$ ', 'sudo nmap -sV 192.168.56.0/24', '#8fd694'], ['', 'PORT     STATE SERVICE VERSION', '#9aa7b4'],
    ['', '22/tcp   open  ssh     OpenSSH 9.2p1', '#c9d4df'], ['', '80/tcp   open  http    nginx 1.24.0', '#c9d4df'],
    ['', '3306/tcp open  mysql   MySQL 8.0.36', '#f0b45a'], ['$ ', 'systemctl status ssh', '#8fd694'],
    ['', '● ssh.service - OpenBSD Secure Shell server', '#9aa7b4'], ['', '   Active: active (running)', '#8fd694'],
    ['$ ', '_', '#c9d4df']
  ];
  let inner = rect(0, 0, W, H - 34, { fill: '#0d1117', stroke: 'none', r: 0 });
  lines.forEach((l, i) => { const y = 28 + i * 27; inner += mono(20, y, l[0], { fill: '#6fd1ff', weight: 700 }) + mono(20 + l[0].length * 8, y, l[1], { fill: l[2] }); });
  return svg(W, H, win(0, 0, W, H, 'Terminal — Debian GNU/Linux (bash)', inner, { dark: true })
    + callout(360, 34 + 7 * 27, 560, 90, 1, 'Port MySQL exposé : à vérifier', { color: C.amber, w: 300 }), 'Terminal Debian : commandes réseau et services');
})());

/* ── Éditeur de code (façon VS Code) ── */
add('outil-editeur', (() => {
  const W = 920, H = 420, sb = 190;
  const files = ['📁 projet-api', '  📁 routes', '    notes.js', '  server.js', '  package.json', '  .env'];
  const code = [
    ["1 ", "app.get('/api/notes', auth, (req, res) => {", '#c9d4df'],
    ["2 ", "  const notes = db.prepare(", '#c9d4df'],
    ["3 ", "    'SELECT * FROM notes WHERE eleve_id = ?'", '#a5d6a7'],
    ["4 ", "  ).all(req.user.id);        // requête paramétrée", '#7fbf8a'],
    ["5 ", "  res.json(notes);", '#c9d4df'],
    ["6 ", "});", '#c9d4df']
  ];
  let inner = rect(0, 0, W, H - 34, { fill: '#1e1e24', stroke: 'none', r: 0 });
  inner += rect(0, 0, sb, H - 34, { fill: '#17171c', stroke: 'none', r: 0 });
  inner += text(16, 28, 'EXPLORATEUR', { size: 11, fill: '#7a8290', weight: 700 });
  files.forEach((f, i) => inner += text(16, 56 + i * 26, f, { size: 12.5, fill: i === 2 ? '#fff' : '#9aa7b4', weight: i === 2 ? 600 : 400, mono: f.trim().includes('.') }));
  inner += rect(sb, 0, W - sb, 32, { fill: '#2a2a31', stroke: 'none', r: 0 }) + text(sb + 18, 21, 'notes.js', { size: 12.5, fill: '#fff' });
  code.forEach((l, i) => { const y = 64 + i * 28; inner += mono(sb + 16, y, l[0], { fill: '#5a6270' }) + mono(sb + 40, y, l[1], { fill: l[2] }); });
  return svg(W, H, win(0, 0, W, H, 'Éditeur de code — projet-api', inner, { dark: true })
    + callout(sb + 320, 64 + 3 * 28, 560, 300, 1, 'Le « ? » protège de l\'injection SQL', { color: C.green, w: 320 }), 'Éditeur de code : une route d\'API');
})());

/* ── Analyseur de paquets (façon Wireshark) ── */
add('outil-wireshark', (() => {
  const W = 940, H = 440;
  const cols = ['N°', 'Temps', 'Source', 'Destination', 'Proto', 'Info'];
  const widths = [44, 70, 150, 150, 70, 356];
  const rows = [
    ['1', '0.000', '192.168.1.37', '192.168.1.1', 'DNS', 'Standard query A cdi.lycee.example'],
    ['2', '0.004', '192.168.1.1', '192.168.1.37', 'DNS', 'Response A 192.0.2.80'],
    ['3', '0.011', '192.168.1.37', '192.0.2.80', 'TCP', '50412 → 80 [SYN]'],
    ['4', '0.052', '192.0.2.80', '192.168.1.37', 'TCP', '80 → 50412 [SYN, ACK]'],
    ['5', '0.061', '192.168.1.37', '192.0.2.80', 'HTTP', 'GET /horaires.html HTTP/1.1'],
    ['6', '0.098', '192.0.2.80', '192.168.1.37', 'HTTP', 'HTTP/1.1 200 OK (text/html)']
  ];
  let inner = rect(0, 0, W, H - 34, { fill: '#fbfbfd', stroke: 'none', r: 0 });
  inner += rect(10, 10, W - 20, 30, { fill: '#eef2f7', r: 6 }) + text(22, 30, 'Filtre d\'affichage :', { size: 12, fill: C.mute }) + text(145, 30, 'http || dns', { size: 12.5, mono: true, fill: C.blue, weight: 600 });
  inner += table(10, 52, cols, rows, { widths, rowH: 30, size: 12, hl: [4], hlColor: '#dbeafe' });
  inner += rect(10, 52 + 30 * 7 + 10, W - 20, 70, { fill: '#f4f6fa', stroke: C.line, r: 6 });
  inner += text(24, 52 + 30 * 7 + 34, '▸ Hypertext Transfer Protocol', { size: 12, weight: 600 }) + text(24, 52 + 30 * 7 + 54, 'GET /horaires.html HTTP/1.1  ·  Host: cdi.lycee.example', { size: 12, mono: true, fill: C.ink });
  return svg(W, H, win(0, 0, W, H, 'Analyseur de paquets — capture.pcap', inner)
    + callout(430, 52 + 30 * 5 - 2, 600, 120, 1, 'Requête HTTP en clair (non chiffrée)', { color: C.red, w: 320 }), 'Analyseur de paquets réseau');
})());

/* ── Windows Server / Active Directory ── */
add('outil-winserver', (() => {
  const W = 900, H = 420;
  let inner = rect(0, 0, W, H - 34, { fill: '#f3f5f8', stroke: 'none', r: 0 });
  inner += text(20, 30, 'Utilisateurs et ordinateurs Active Directory', { size: 13, weight: 700, fill: C.ink });
  const tree = [
    [0, '🌐 lycee.local', 700], [1, 'OU Élèves', 600], [2, '👤 aya.kouassi', 400], [2, '👤 ali.bamba', 400],
    [1, 'OU Enseignants', 600], [2, '👤 m.kouadio', 400], [2, '👥 Groupe « Profs-Réseau »', 500],
    [1, 'OU Serveurs', 600], [2, '🖥️ SRV-FICHIERS', 400], [2, '🖥️ SRV-WEB', 400]
  ];
  tree.forEach((t, i) => { const y = 60 + i * 33, x = 30 + t[0] * 34; inner += text(x, y, t[1], { size: 13, fill: t[0] === 0 ? C.ink : C.ink, weight: t[0] === 0 ? 700 : (t[0] === 1 ? 600 : 400) }); if (t[0] > 0) inner += line(x - 18, y - 4, x - 6, y - 4, { color: C.line, sw: 1.5 }); });
  inner += rect(540, 56, 330, 300, { fill: C.white, stroke: C.line, r: 8 });
  inner += text(560, 84, 'Stratégie de groupe (GPO)', { size: 13, weight: 700 });
  ['• Mot de passe : 12 caractères min.', '• Verrouillage après 5 échecs', '• Lecteur réseau monté au login', '• Mise à jour automatique activée', '• Pare-feu Windows imposé'].forEach((l, i) => inner += text(560, 114 + i * 28, l, { size: 12.5, fill: C.ink }));
  return svg(W, H, win(0, 0, W, H, 'Windows Server — Gestionnaire AD', inner)
    + callout(150, 60 + 1 * 33 - 4, 580, 110, 1, 'Unités d\'organisation = rangement des comptes', { color: C.blue, w: 330 }), 'Active Directory : annuaire et stratégies');
})());

/* ── Simulateur de réseau (façon Packet Tracer) ── */
add('outil-packettracer', F.topo({ w: 900, h: 470, title: 'Simulateur réseau — topologie d\'un petit campus',
  zones: [{ x: 30, y: 60, w: 280, h: 300, label: 'VLAN 10 — Élèves', fill: '#f4f8ff', stroke: '#c7d9f5', color: C.blue },
    { x: 330, y: 60, w: 250, h: 300, label: 'VLAN 20 — Profs', fill: '#f2fbf6', stroke: '#bfe6cf', color: C.green }],
  nodes: [{ id: 'pc1', icon: 'pc', x: 100, y: 140, label: 'PC-Élève', sub: '10.10.0.11' }, { id: 'pc2', icon: 'pc', x: 240, y: 140, label: 'PC-Élève', sub: '10.10.0.12' },
    { id: 'sw1', icon: 'switch', x: 170, y: 280, label: 'SW-Élèves' }, { id: 'pc3', icon: 'laptop', x: 450, y: 140, label: 'Poste-Prof', sub: '10.20.0.21' },
    { id: 'sw2', icon: 'switch', x: 450, y: 280, label: 'SW-Profs' }, { id: 'rtr', icon: 'router', x: 650, y: 280, label: 'Routeur', sub: 'inter-VLAN' },
    { id: 'srv', icon: 'server', x: 800, y: 150, label: 'Serveur', sub: '192.0.2.10' }, { id: 'net', icon: 'cloud', x: 810, y: 320, label: 'Internet' }],
  links: [{ a: 'pc1', b: 'sw1' }, { a: 'pc2', b: 'sw1' }, { a: 'sw1', b: 'rtr', label: 'trunk' }, { a: 'pc3', b: 'sw2' }, { a: 'sw2', b: 'rtr', label: 'trunk' }, { a: 'rtr', b: 'srv' }, { a: 'rtr', b: 'net' }],
  notes: [{ x: 620, y: 420, t: 'Chaque VLAN est isolé ; le routeur contrôle les échanges entre eux.', color: C.mute, size: 13 }] }));

/* ── Git : historique en branches ── */
add('outil-git', (() => {
  const W = 900, H = 320;
  let b = text(28, 36, 'Historique Git : branches et fusion', { size: 16, weight: 700 });
  const main = 130, feat = 210, xs = [90, 230, 370, 650, 790];
  b += line(70, main, 820, main, { color: C.line, sw: 3 });
  b += text(40, main + 5, 'main', { size: 13, weight: 700, fill: C.brand });
  b += line(xs[1], main, xs[2] - 40, feat, { color: C.blue, sw: 2.5 }) + line(xs[2] - 40, feat, 560, feat, { color: C.blue, sw: 2.5 }) + line(560, feat, xs[3], main, { color: C.blue, sw: 2.5 });
  b += text(300, feat - 16, 'correction-connexion', { size: 12.5, weight: 600, fill: C.blue });
  const commit = (x, y, col, lbl) => rect(x - 13, y - 13, 26, 26, { fill: col, stroke: '#fff', sw: 3, r: 13 }) + (lbl ? text(x, y + 46, lbl, { size: 11.5, anchor: 'middle', fill: C.mute, mono: true }) : '');
  b += commit(xs[0], main, C.brand, 'init') + commit(xs[1], main, C.brand, 'page') + commit(370, feat, C.blue, 'fix 1') + commit(560, feat, C.blue, 'fix 2') + commit(xs[3], main, C.green, 'merge') + commit(xs[4], main, C.brand, 'HEAD');
  b += callout(xs[3], main, 560, 240, 1, 'git merge : la correction rejoint main', { color: C.green, w: 320 });
  return svg(W, H, b, 'Git : branches et fusion');
})());

/* ── Docker : image en couches → conteneur ── */
add('outil-docker', (() => {
  const W = 900, H = 360;
  let b = text(28, 36, 'Docker : d\'une image en couches à un conteneur', { size: 16, weight: 700 });
  const layers = [['FROM node:22-alpine', '#dbeafe'], ['COPY package.json / RUN npm ci', '#e4edff'], ['COPY . .', '#eef3ff'], ['USER node · CMD node server.js', '#f4f8ff']];
  layers.forEach((l, i) => { const y = 80 + i * 48; b += rect(60, y, 360, 42, { fill: l[1], stroke: C.blue, r: 8 }) + text(80, y + 26, l[0], { size: 12.5, mono: true, fill: C.ink }); });
  b += text(60, 300, 'image  ecole-api:1.4.0', { size: 12.5, weight: 700, fill: C.blue });
  b += F.arrow(440, 160, 540, 160, { color: C.mute, sw: 2.5, label: 'docker run' });
  b += rect(560, 90, 300, 180, { fill: '#f2fbf6', stroke: C.green, r: 12 }) + text(580, 118, 'Conteneur en exécution', { size: 13, weight: 700, fill: C.green });
  ['• isolé (processus, réseau)', '• port 3000 publié', '• données dans un volume', '• redémarre si besoin'].forEach((t, i) => b += text(580, 150 + i * 28, t, { size: 12.5, fill: C.ink }));
  return svg(W, H, b, 'Docker : image en couches et conteneur');
})());

/* ── SQL : requête + résultat ── */
add('outil-sql', (() => {
  const W = 900, H = 360;
  let inner = rect(0, 0, W, H - 34, { fill: '#fbfbfd', stroke: 'none', r: 0 });
  inner += rect(14, 14, W - 28, 92, { fill: '#0d1117', r: 8 });
  [['SELECT classe, ROUND(AVG(note),1) AS moyenne', '#c9d4df'], ['FROM notes', '#c9d4df'], ['GROUP BY classe ORDER BY moyenne DESC;', '#c9d4df']].forEach((l, i) => inner += mono(32, 44 + i * 24, l[0], { fill: l[1] }));
  inner += table(14, 126, ['classe', 'moyenne'], [['Informatique L1', '13.8'], ['Réseaux M1', '12.4'], ['Informatique L2', '11.9']], { widths: [300, 120], rowH: 30, size: 13, mono: false });
  return svg(W, H, win(0, 0, W, H, 'Console SQL — ecole.db', inner)
    + callout(300, 70, 560, 150, 1, 'GROUP BY : une ligne de résultat par classe', { color: C.blue, w: 320 }), 'Requête SQL et résultat');
})());

/* ── Analyse de données : DataFrame + graphique ── */
add('outil-pandas', (() => {
  const W = 920, H = 360;
  let b = text(28, 34, 'Analyse de données : table (DataFrame) et graphique', { size: 16, weight: 700 });
  b += table(30, 60, ['matricule', 'classe', 'moyenne', 'retards'], [['24INF001', 'L1', '14.5', '0'], ['24INF002', 'L1', '9.0', '3'], ['23INF040', 'L2', '12.0', '1'], ['22RT010', 'M1', '15.5', '0']], { widths: [120, 70, 90, 80], rowH: 28, size: 12.5, mono: false });
  const bx = 540, by = 90, bh = 200, bars = [['L1', 11.75, C.blue], ['L2', 12.0, C.green], ['M1', 15.5, C.amber]];
  b += line(bx, by, bx, by + bh, { color: C.line, sw: 1.5 }) + line(bx, by + bh, bx + 320, by + bh, { color: C.line, sw: 1.5 });
  b += text(bx - 6, by + 4, '20', { size: 11, anchor: 'end', fill: C.mute }) + text(bx - 6, by + bh + 4, '0', { size: 11, anchor: 'end', fill: C.mute });
  bars.forEach((bar, i) => { const h = bar[1] / 20 * bh, x = bx + 40 + i * 90; b += rect(x, by + bh - h, 56, h, { fill: bar[2], stroke: 'none', r: 4 }) + text(x + 28, by + bh + 20, bar[0], { size: 12, anchor: 'middle', weight: 600 }) + text(x + 28, by + bh - h - 8, String(bar[1]), { size: 11.5, anchor: 'middle', fill: C.mute }); });
  b += text(bx + 160, by - 14, 'Moyenne par classe', { size: 12.5, anchor: 'middle', weight: 600, fill: C.mute });
  return svg(W, H, b, 'Analyse de données : table et graphique');
})());

let n = 0;
for (const [name, s] of Object.entries(out)) { fs.writeFileSync(path.join(OUT, name + '.svg'), s); n++; }
console.log(`${n} illustrations d'outils écrites dans public/figures/ (outil-*.svg)`);
module.exports = { figures: out };
