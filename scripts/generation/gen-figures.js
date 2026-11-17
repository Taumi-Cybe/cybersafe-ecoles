'use strict';
// Génère les illustrations SVG des cours et des TP dans public/figures/.
// Chaque figure est référencée par un cours/TP via schema { type:'img', src:'figures/<nom>.svg', caption, alt }.
const fs = require('fs'), path = require('path');
const F = require('./figlib');
const { C } = F;
const OUT = path.join(__dirname, '..', '..', 'public', 'figures');
fs.mkdirSync(OUT, { recursive: true });
const figures = {};
const add = (name, s) => { figures[name] = s; };

/* ═══════════ Illustrations de TP ═══════════ */

// Topologie à sécuriser dans Packet Tracer / cours réseau
add('lab-topologie-campus', F.topo({ w: 980, h: 540, title: "Topologie du campus à sécuriser",
  zones: [
    { x: 40, y: 70, w: 300, h: 300, label: 'VLAN 10 — Salles élèves', fill: '#f4f8ff', stroke: '#c7d9f5', color: C.blue },
    { x: 360, y: 70, w: 260, h: 300, label: 'VLAN 20 — Personnels', fill: '#f2fbf6', stroke: '#bfe6cf', color: C.green },
    { x: 640, y: 70, w: 300, h: 200, label: 'DMZ — Serveurs publics', fill: '#fff7ed', stroke: '#f2d38a', color: C.amber } ],
  nodes: [
    { id: 'pc1', icon: 'pc', x: 110, y: 160, label: 'PC-Élève-1', sub: '10.10.0.11' },
    { id: 'pc2', icon: 'pc', x: 250, y: 160, label: 'PC-Élève-2', sub: '10.10.0.12' },
    { id: 'sw1', icon: 'switch', x: 180, y: 300, label: 'SW-Élèves' },
    { id: 'pc3', icon: 'laptop', x: 490, y: 160, label: 'Poste-Prof', sub: '10.20.0.21' },
    { id: 'sw2', icon: 'switch', x: 490, y: 300, label: 'SW-Personnels' },
    { id: 'rtr', icon: 'router', x: 490, y: 430, label: 'Routeur cœur', sub: 'passerelle' },
    { id: 'fw', icon: 'firewall', x: 720, y: 430, label: 'Pare-feu' },
    { id: 'web', icon: 'server', x: 720, y: 170, label: 'Serveur web', sub: '192.0.2.10' },
    { id: 'net', icon: 'cloud', x: 890, y: 430, label: 'Internet' } ],
  links: [
    { a: 'pc1', b: 'sw1' }, { a: 'pc2', b: 'sw1' }, { a: 'sw1', b: 'rtr', label: 'trunk' },
    { a: 'pc3', b: 'sw2' }, { a: 'sw2', b: 'rtr', label: 'trunk' },
    { a: 'rtr', b: 'fw', color: C.brand, sw: 3 }, { a: 'fw', b: 'web', color: C.amber, label: 'DMZ' }, { a: 'fw', b: 'net', color: C.brand, label: 'WAN' } ],
  notes: [{ x: 650, y: 310, w: 290, h: 56, box: true, t: "À faire : interdire au VLAN 10 d'atteindre le\nVLAN 20, n'ouvrir que le web (443) vers la DMZ.", size: 12.5 }] }));

// Fenêtre Wireshark annotée (liste de paquets d'une analyse défensive)
(() => {
  const rows = [
    ['149', '2.031', '198.51.100.9', '192.0.2.10', 'TCP', '51530 → 443 [SYN]'],
    ['150', '2.032', '192.0.2.10', '198.51.100.9', 'TCP', '443 → 51530 [SYN, ACK]'],
    ['151', '2.033', '198.51.100.9', '192.0.2.10', 'TLSv1.3', 'Client Hello (SNI intranet)'],
    ['152', '3.114', '203.0.113.42', '192.0.2.10', 'HTTP', 'GET /login.php'],
    ['153', '3.540', '203.0.113.42', '192.0.2.10', 'HTTP', 'POST /login.php (échec)'],
    ['154', '3.967', '203.0.113.42', '192.0.2.10', 'HTTP', 'POST /login.php (échec)'],
    ['155', '4.401', '203.0.113.42', '192.0.2.10', 'HTTP', 'POST /login.php (échec)'] ];
  const inner = F.table(0, 44, ['N°', 'Temps', 'Source', 'Destination', 'Proto', 'Information'], rows,
    { dark: true, widths: [50, 70, 150, 150, 80, 320], hl: [3, 4, 5, 6], hlColor: '#3a1d1d' })
    + `<rect x="12" y="8" width="796" height="28" rx="6" fill="#0f2a1a" stroke="#2ea043"/>` + F.text(22, 27, 'http && ip.addr == 203.0.113.42', { size: 13, mono: true, fill: '#7ee2a8' });
  add('lab-wireshark-liste', F.svg(840, 320,
    F.win(16, 10, 808, 296, 'capture-intranet.pcapng — Wireshark', inner, { dark: true })
    + F.callout(640, 205, 360, 250, '1', 'POST répétés = tentatives', { color: C.brand }), "Liste de paquets dans Wireshark"));
})();

// Détail d'un en-tête HTTP dans Wireshark (panneau de décodage)
add('lab-wireshark-detail', (() => {
  const lines = [
    ['+ Frame 153: 512 bytes on wire', C.C ? 0 : 0],
    ['+ Ethernet II, Src: ca:fe:… Dst: de:ad:…', 0],
    ['+ Internet Protocol Version 4, Src: 203.0.113.42', 0],
    ['+ Transmission Control Protocol, Dst Port: 443', 0],
    ['− Hypertext Transfer Protocol', 1],
    ['    POST /login.php HTTP/1.1', 1],
    ['    Host: intranet.exemple', 1],
    ['    User-Agent: python-requests/2.31', 2],
    ['    Content-Type: application/x-www-form-urlencoded', 1],
    ['− HTML Form URL Encoded', 1],
    ['    Form item: "user" = "admin"', 2],
    ['    Form item: "password" = "Automne2026"', 2] ];
  const inner = lines.map((l, i) => F.text(16, 60 + i * 24, l[0], { size: 13.5, mono: true, fill: l[1] === 2 ? '#ffd166' : l[1] === 1 ? '#7ee2a8' : '#c9d4df' })).join('');
  return F.svg(760, 410, F.win(16, 10, 728, 356, 'Détails de la trame 153', inner, { dark: true })
    + F.callout(300, 254, 330, 318, '1', 'User-Agent automatisé : pas un navigateur', { color: C.brand }), "Détail d'un en-tête HTTP dans Wireshark");
})());

// Machine virtuelle : instantané (snapshot) et réseau isolé
add('lab-vm-labo', F.topo({ w: 900, h: 420, title: "Un labo isolé en machines virtuelles",
  zones: [{ x: 40, y: 70, w: 820, h: 300, label: "Réseau privé hôte-seul (host-only) — coupé d'Internet", fill: '#f4f8ff', stroke: '#c7d9f5', color: C.blue, dash: '7 5' }],
  nodes: [
    { id: 'kali', icon: 'vm', x: 180, y: 180, label: 'VM analyse', sub: '192.168.56.10' },
    { id: 'cible', icon: 'vm', x: 460, y: 180, label: 'VM serveur', sub: '192.168.56.20' },
    { id: 'win', icon: 'vm', x: 720, y: 180, label: 'VM Windows', sub: '192.168.56.30' },
    { id: 'host', icon: 'laptop', x: 460, y: 320, label: 'Votre ordinateur (hyperviseur)' } ],
  links: [{ a: 'kali', b: 'cible', label: 'réseau privé' }, { a: 'cible', b: 'win', label: 'réseau privé' }],
  notes: [{ x: 560, y: 110, w: 280, h: 52, box: true, fill: C.greenL, stroke: '#bfe6cf',
    t: 'Instantané « état propre » pris avant le TP :\non restaure en un clic après l\'exercice.', size: 12.5 }] }));

/* ═══════════ Illustrations de cours (exemples détaillés) ═══════════ */

// Sous-réseaux : découpage d'un /24 en quatre /26 (règle de calcul)
add('cours-sous-reseaux', (() => {
  const rows = [['Élèves', '192.168.10.0/26', '.1 → .62', '192.168.10.63'],
    ['Personnels', '192.168.10.64/26', '.65 → .126', '192.168.10.127'],
    ['Serveurs', '192.168.10.128/26', '.129 → .190', '192.168.10.191'],
    ['Invités', '192.168.10.192/26', '.193 → .254', '192.168.10.255']];
  return F.svg(880, 360, F.text(28, 40, 'Découper 192.168.10.0/24 en quatre sous-réseaux', { size: 17, weight: 700 })
    + F.text(28, 66, 'Taille du bloc = 256 − 192 = 64 adresses. Les réseaux commencent aux multiples de 64.', { size: 13.5, fill: C.mute })
    + F.table(28, 86, ['Service', 'Réseau (CIDR)', 'Hôtes utilisables', 'Diffusion'], rows, { widths: [150, 230, 220, 220], mono: false, rowFill: () => C.white })
    + F.text(28, 240, "Chaque sous-réseau perd 2 adresses : celle du réseau (…0) et celle de diffusion (…63).", { size: 13 }), "Découpage d'un /24 en quatre /26");
})());

// Pare-feu : ordre d'évaluation des règles (liste de contrôle d'accès)
add('cours-pare-feu-regles', (() => {
  const rows = [['1', 'Autoriser', 'VLAN 20', 'DMZ:443', 'Web interne (HTTPS)'],
    ['2', 'Autoriser', 'Tous', 'Internet:443', 'Navigation sécurisée'],
    ['3', 'Refuser', 'VLAN 10', 'VLAN 20', 'Élèves ✗ personnels'],
    ['4', 'Refuser', 'Tous', 'Tous', 'Tout le reste (par défaut)']];
  return F.svg(860, 330, F.text(28, 40, "Un pare-feu lit ses règles dans l'ordre, de haut en bas", { size: 17, weight: 700 })
    + F.text(28, 64, 'La première règle qui correspond est appliquée : on place le spécifique avant le général.', { size: 13.5, fill: C.mute })
    + F.table(28, 84, ['#', 'Action', 'Source', 'Destination', 'Commentaire'], rows,
      { widths: [40, 110, 130, 150, 290], mono: false, rowFill: (r) => r[1] === 'Refuser' ? C.redL : C.greenL })
    + F.text(28, 250, "La règle 4 « tout refuser » clôt la liste : ce qui n'est pas explicitement autorisé est bloqué.", { size: 13 }), "Ordre d'évaluation des règles d'un pare-feu");
})());

// Chiffrement symétrique vs asymétrique (schéma comparatif)
add('cours-crypto-sym-asym', F.svg(900, 420,
  F.text(28, 36, 'Deux familles de chiffrement', { size: 17, weight: 700 })
  + F.rect(28, 56, 410, 150, { fill: '#f2fbf6', stroke: '#bfe6cf' }) + F.text(44, 84, 'Symétrique — une seule clé partagée', { size: 14, weight: 700, fill: C.green })
  + F.ICON.user(90, 150) + F.ICON.user(380, 150) + F.ICON.key(235, 120, C.green)
  + F.arrow(120, 150, 350, 150, { color: C.green, label: 'message chiffré avec la MÊME clé' })
  + F.text(44, 196, 'Rapide, mais il faut transmettre la clé en sécurité.', { size: 12.5, fill: C.mute })
  + F.rect(28, 226, 410, 170, { fill: '#f4f8ff', stroke: '#c7d9f5' }) + F.text(44, 254, 'Asymétrique — clé publique + clé privée', { size: 14, weight: 700, fill: C.blue })
  + F.ICON.user(90, 320) + F.ICON.user(380, 320)
  + F.arrow(120, 320, 350, 320, { color: C.blue, label: 'chiffré avec la clé PUBLIQUE du destinataire' })
  + F.ICON.lock(380, 370, C.blue) + F.text(44, 388, 'Déchiffré avec la clé privée, jamais partagée.', { size: 12.5, fill: C.mute })
  + F.rect(470, 56, 400, 340, { fill: C.white, stroke: C.line }) + F.text(490, 86, 'En pratique : on combine les deux', { size: 15, weight: 700 })
  + ['1. Les deux parties s\'échangent une clé de session', '   avec le chiffrement asymétrique (lent mais sûr).', '2. Toute la conversation est ensuite chiffrée', '   avec cette clé symétrique (rapide).', '', 'C\'est exactement ce que fait TLS (le « https »)', 'chaque fois que vous ouvrez un site sécurisé.'].map((l, i) => F.text(490, 120 + i * 30, l, { size: 13.5, fill: i >= 5 ? C.brand : C.ink, weight: i >= 5 ? 500 : 400 })).join(''),
  "Chiffrement symétrique et asymétrique"));

// Mail de hameçonnage : anatomie d'un en-tête (cours phishing)
add('cours-mail-entete', (() => {
  const inner = [
    ['From: Service Scolarité <scolarite@universite-exemple.fr>', 2],
    ['  (réel : bounce@mailer-promo-xz.ru)', 3],
    ['Return-Path: <bounce@mailer-promo-xz.ru>', 3],
    ['SPF: FAIL (expéditeur non autorisé)', 3],
    ['DKIM: none    DMARC: fail', 3],
    ['Reply-To: paiement-inscription@gmx.com', 3],
    ['Subject: URGENT — régularisez vos frais sous 24 h', 1],
    ['', 0],
    ['Lien affiché : https://universite-exemple.fr/paiement', 1],
    ['Lien réel    : http://u-exemple.secure-pay.xz/login', 3] ].map((l, i) =>
    F.text(16, 58 + i * 25, l[0], { size: 13.5, mono: true, fill: l[1] === 3 ? '#ff7b72' : l[1] === 2 ? '#9aa7b4' : l[1] === 1 ? '#ffd166' : '#c9d4df' })).join('');
  return F.svg(820, 390, F.win(16, 10, 788, 336, "En-tête d'un message suspect", inner, { dark: true })
    + F.callout(360, 135, 300, 300, '1', 'SPF/DKIM/DMARC en échec : expéditeur usurpé', {}), "Anatomie d'un en-tête de courriel");
})());

// Poignée de main TCP en trois temps (cours Réseaux 2)
add('cours-tcp-handshake', F.svg(820, 360,
  F.text(28, 36, "Ouverture d'une connexion TCP : la « poignée de main » en trois temps", { size: 16, weight: 700 })
  + F.text(140, 86, 'Client', { size: 15, weight: 700, anchor: 'middle' }) + F.text(680, 86, 'Serveur', { size: 15, weight: 700, anchor: 'middle' })
  + F.line(140, 96, 140, 330, { color: C.line, sw: 2 }) + F.line(680, 96, 680, 330, { color: C.line, sw: 2 })
  + F.arrow(140, 140, 680, 165, { color: C.brand, label: '1. SYN (seq=x)' })
  + F.arrow(680, 215, 140, 240, { color: C.green, label: '2. SYN, ACK (seq=y, ack=x+1)' })
  + F.arrow(140, 290, 680, 315, { color: C.brand, label: '3. ACK (ack=y+1)' })
  + F.text(28, 352, "Après ces 3 messages, la connexion est établie : les données peuvent circuler de façon fiable.", { size: 13, fill: C.mute })));

// TLS : du « cadenas » à la clé de session (cours Crypto / Réseaux 2)
add('cours-tls-handshake', F.svg(860, 330,
  F.text(28, 36, 'Ce qui se passe quand le cadenas « https » apparaît', { size: 16, weight: 700 })
  + F.text(140, 82, 'Navigateur', { size: 15, weight: 700, anchor: 'middle' }) + F.text(720, 82, 'Serveur', { size: 15, weight: 700, anchor: 'middle' })
  + F.line(140, 92, 140, 300, { color: C.line, sw: 2 }) + F.line(720, 92, 720, 300, { color: C.line, sw: 2 })
  + F.arrow(140, 128, 720, 145, { color: C.mute, label: '1. Bonjour (versions, algorithmes)' })
  + F.arrow(720, 180, 140, 197, { color: C.green, label: '2. Certificat + clé publique' })
  + F.arrow(140, 232, 720, 249, { color: C.brand, label: '3. Clé de session (chiffrée avec la clé publique)' })
  + F.text(430, 292, '4. Tout le reste est chiffré avec la clé de session (symétrique, rapide)', { size: 13, anchor: 'middle', fill: C.ink, weight: 500 })
  + F.text(28, 322, "Le certificat prouve l'identité du site ; la clé publique sert à transmettre la clé de session en sécurité.", { size: 12.5, fill: C.mute })));

// Injection SQL : requête concaténée vs requête préparée (cours Sécurité web / SQL)
add('cours-sql-prepare', F.svg(900, 380,
  F.text(28, 34, "Pourquoi une requête préparée stoppe l'injection SQL", { size: 16, weight: 700 })
  + F.rect(28, 56, 420, 150, { fill: C.redL, stroke: '#f0c4cd' }) + F.text(44, 82, '✗ Dangereux : saisie collée dans la requête', { size: 13.5, weight: 700, fill: C.red })
  + F.text(44, 112, 'SELECT * FROM users', { size: 13, mono: true }) + F.text(44, 134, "WHERE nom = '" , { size: 13, mono: true }) + F.text(160, 134, "[saisie]", { size: 13, mono: true, fill: C.red }) + F.text(230, 134, "'", { size: 13, mono: true })
  + F.text(44, 168, "Saisie : ' OR '1'='1", { size: 12.5, mono: true, fill: C.red }) + F.text(44, 190, "→ la condition devient toujours vraie", { size: 12, fill: C.mute })
  + F.rect(28, 222, 420, 140, { fill: C.greenL, stroke: '#bfe6cf' }) + F.text(44, 248, '✓ Sûr : requête préparée (paramètre)', { size: 13.5, weight: 700, fill: C.green })
  + F.text(44, 278, 'SELECT * FROM users', { size: 13, mono: true }) + F.text(44, 300, 'WHERE nom = ?', { size: 13, mono: true }) + F.text(200, 300, '← paramètre', { size: 12, fill: C.green })
  + F.text(44, 334, "La saisie est traitée comme une donnée,", { size: 12.5, fill: C.ink }) + F.text(44, 352, "jamais comme du code SQL.", { size: 12.5, fill: C.ink })
  + F.rect(474, 56, 400, 306, { fill: C.white, stroke: C.line }) + F.text(492, 84, 'À retenir', { size: 15, weight: 700 })
  + ['Le code et les données ne doivent', 'jamais être mélangés.', '', 'Avec une requête préparée (paramètres),', 'le moteur SQL sait ce qui est du code', 'et ce qui est une valeur saisie.', '', "C'est la parade n°1 recommandée par", "l'OWASP contre l'injection SQL."].map((l, i) => F.text(492, 118 + i * 28, l, { size: 13.5, fill: i >= 7 ? C.brand : C.ink })).join('')));

// Permissions Linux : lecture de « rwx » (cours Linux)
add('cours-linux-permissions', F.svg(820, 300,
  F.text(28, 34, 'Lire les permissions d\'un fichier Linux', { size: 16, weight: 700 })
  + F.text(28, 74, '-rwxr-x r--', { size: 30, mono: true, weight: 700 })
  + F.rect(44, 90, 118, 30, { fill: C.accentL || C.brandL, stroke: '#f2c9b5' }) + F.rect(170, 90, 92, 30, { fill: C.greenL, stroke: '#bfe6cf' }) + F.rect(270, 90, 60, 30, { fill: C.blueL, stroke: '#c7d9f5' })
  + F.callout(100, 120, 60, 180, '1', 'Propriétaire : lire + écrire + exécuter (rwx)', { color: C.brand })
  + F.callout(215, 120, 420, 180, '2', 'Groupe : lire + exécuter (r-x)', { color: C.green })
  + F.callout(300, 120, 560, 240, '3', 'Autres : lire seulement (r--)', { color: C.blue })
  + F.text(28, 288, "En chiffres : rwx=7, r-x=5, r--=4 → chmod 754. Principe : donner le minimum de droits nécessaire.", { size: 12.5, fill: C.mute })));

// Chaîne CI/CD (cours Git / DevOps)
add('cours-cicd', F.topo({ w: 900, h: 260, title: "Une chaîne d'intégration continue (CI/CD)",
  nodes: [
    { id: 'dev', icon: 'user', x: 90, y: 150, label: 'Développeur', sub: 'git push', mono: true },
    { id: 'repo', icon: 'db', x: 280, y: 150, label: 'Dépôt Git', sub: 'branche' },
    { id: 'ci', icon: 'server', x: 470, y: 150, label: 'Tests + build', sub: 'automatisés' },
    { id: 'scan', icon: 'firewall', x: 650, y: 150, label: 'Analyse sécurité', sub: 'dépendances' },
    { id: 'prod', icon: 'cloud', x: 830, y: 150, label: 'Déploiement' } ],
  links: [{ a: 'dev', b: 'repo', label: 'push' }, { a: 'repo', b: 'ci', label: 'déclenche' }, { a: 'ci', b: 'scan', color: C.green }, { a: 'scan', b: 'prod', color: C.brand, label: 'si tout est vert' }],
  notes: [{ x: 150, y: 232, t: "Chaque modification est testée et analysée automatiquement avant d'atteindre la production.", size: 12.5, color: C.mute }] }));

// Cycle de réponse à incident (cours Détection et réponse)
add('cours-incident-cycle', F.svg(820, 320,
  F.text(28, 34, "Les étapes de la réponse à un incident", { size: 16, weight: 700 })
  + [['1', 'Préparer', 'outils, procédures, sauvegardes'], ['2', 'Détecter', 'alertes, journaux, SIEM'], ['3', 'Confiner', "isoler les machines touchées"], ['4', 'Éradiquer', 'supprimer la cause'], ['5', 'Rétablir', 'remettre en service, surveiller'], ['6', 'Tirer les leçons', 'rapport, améliorations']].map((s, i) => {
    const x = 40 + (i % 3) * 260, y = 70 + Math.floor(i / 3) * 120;
    return F.rect(x, y, 230, 92, { fill: i === 1 ? C.brandL : C.white, stroke: i === 1 ? '#f2c9b5' : C.line }) + F.badge(x + 22, y + 26, s[0], i === 1 ? C.brand : C.ink) + F.text(x + 44, y + 31, s[1], { size: 15, weight: 700 }) + F.text(x + 16, y + 62, s[2], { size: 12.5, fill: C.mute });
  }).join('')
  + F.text(28, 312, "Un bon réflexe : d'abord confiner (limiter la propagation), analyser ensuite. On documente tout pour progresser.", { size: 12.5, fill: C.mute })));

// Double authentification : les trois facteurs (cours lycée « Comptes protégés »)
add('cours-2fa', F.svg(820, 300,
  F.text(28, 34, 'Les trois familles de « preuves » d\'identité', { size: 16, weight: 700 })
  + [['key', 'Ce que je SAIS', 'mot de passe, code PIN', C.brand], ['phone', 'Ce que j\'AI', 'téléphone, clé de sécurité', C.green], ['user', 'Ce que je SUIS', 'empreinte, visage', C.blue]].map((s, i) => {
    const x = 40 + i * 255;
    return F.rect(x, 64, 230, 150, { fill: C.white, stroke: C.line }) + (F.ICON[s[0]] ? F.ICON[s[0]](x + 115, 110, s[3]) : '') + F.text(x + 115, 160, s[1], { size: 15, weight: 700, anchor: 'middle' }) + F.text(x + 115, 186, s[2], { size: 12.5, fill: C.mute, anchor: 'middle' });
  }).join('')
  + F.text(410, 252, 'La double authentification combine DEUX familles différentes.', { size: 14, weight: 600, anchor: 'middle', fill: C.ink })
  + F.text(410, 280, 'Un mot de passe volé ne suffit alors plus : il manque le second facteur.', { size: 12.5, anchor: 'middle', fill: C.mute })));

/* ───── Écriture ───── */
let n = 0;
for (const [name, s] of Object.entries(figures)) { fs.writeFileSync(path.join(OUT, name + '.svg'), s); n++; }
console.log(`${n} figures écrites dans public/figures/`);
module.exports = { figures };
