'use strict';
// Schémas de l'EXISTANT des projets de soutenance (ce que l'équipe trouve en arrivant chez le client).
// La cible n'est jamais dessinée : c'est le travail des étudiants.
const fs = require('fs'), path = require('path');
const F = require('./figlib');
const { C } = F;
const OUT = path.join(__dirname, '..', '..', 'public', 'figures');
const add = (n, s) => { fs.writeFileSync(path.join(OUT, n + '.svg'), s); console.log('✓', n); };
const warn = (x, y, t, w = 260, h = 50) => ({ x, y, w, h, box: true, t, size: 12, fill: C.redL, stroke: '#f3b4b0', color: C.red });

/* Clinique : réseau à plat, tout dans le même réseau */
add('projet-clinique-existant', F.topo({ w: 1000, h: 600, title: 'Existant : réseau à plat de la clinique (192.168.1.0/24)',
  zones: [{ x: 30, y: 60, w: 940, h: 400, label: 'Un seul réseau : 192.168.1.0/24, aucun filtrage interne', fill: '#fff8f7', stroke: '#f3c4c0', color: C.red, dash: '6 5' }],
  nodes: [
    { id: 'net', icon: 'cloud', x: 880, y: 530, label: 'Internet' },
    { id: 'box', icon: 'router', x: 700, y: 530, label: 'Box opérateur', sub: 'routeur + « pare-feu »' },
    { id: 'sw', icon: 'switch', x: 480, y: 360, label: 'Switch non administrable' },
    { id: 'adm', icon: 'pc', x: 100, y: 150, label: 'Postes admin', sub: 'x 20' },
    { id: 'med', icon: 'laptop', x: 250, y: 150, label: 'Postes médicaux', sub: 'x 25' },
    { id: 'bio', icon: 'iot', x: 400, y: 150, label: 'Biomédical', sub: 'Windows 7' },
    { id: 'srv', icon: 'server', x: 560, y: 150, label: 'Serveur 2012', sub: 'fichiers + patients' },
    { id: 'nas', icon: 'db', x: 700, y: 150, label: 'NAS sauvegarde', sub: 'lecteur réseau' },
    { id: 'cam', icon: 'iot', x: 840, y: 150, label: 'Caméras IP' },
    { id: 'ap', icon: 'ap', x: 200, y: 360, label: 'Wi-Fi « CLINIQUE »', sub: 'WPA2, clé à l\'accueil' },
    { id: 'pat', icon: 'phone', x: 70, y: 360, label: 'Patients' },
    { id: 'tv', icon: 'user', x: 880, y: 380, label: 'Prestataire', sub: 'TeamViewer ouvert' } ],
  links: [{ a: 'adm', b: 'sw' }, { a: 'med', b: 'sw' }, { a: 'bio', b: 'sw' }, { a: 'srv', b: 'sw' }, { a: 'nas', b: 'sw' }, { a: 'cam', b: 'sw' }, { a: 'ap', b: 'sw' }, { a: 'pat', b: 'ap', dash: true },
    { a: 'sw', b: 'box', color: C.brand, sw: 3 }, { a: 'box', b: 'net', color: C.brand, sw: 3 }, { a: 'tv', b: 'srv', color: C.red, dash: true, label: 'accès distant' }],
  notes: [warn(40, 500, 'Mars : rançongiciel par clé USB,\nserveur et NAS chiffrés, 4 jours d\'arrêt', 300, 52)] }));

/* CHU : VLAN mais routage total, AD unique, biomédical exposé */
add('projet-chu-existant', F.topo({ w: 1040, h: 665, title: 'Existant : réseau du CHU (VLAN sans filtrage entre eux)',
  zones: [
    { x: 30, y: 60, w: 300, h: 250, label: 'VLAN Utilisateurs (agents, médecins)', fill: '#f4f8ff', stroke: '#c7d9f5', color: C.blue },
    { x: 350, y: 60, w: 300, h: 250, label: 'VLAN Serveurs + postes admin', fill: '#fff7ed', stroke: '#f2d38a', color: C.amber },
    { x: 670, y: 60, w: 340, h: 250, label: 'VLAN Biomédical (400 appareils)', fill: '#fff8f7', stroke: '#f3c4c0', color: C.red },
    { x: 30, y: 330, w: 300, h: 180, label: 'VLAN Étudiants (Wi-Fi)', fill: '#f2fbf6', stroke: '#bfe6cf', color: C.green } ],
  nodes: [
    { id: 'u', icon: 'pc', x: 110, y: 170, label: 'Postes', sub: 'x 1 400' },
    { id: 'm', icon: 'laptop', x: 250, y: 170, label: 'Médecins' },
    { id: 'dpi', icon: 'server', x: 420, y: 170, label: 'DPI' },
    { id: 'pacs', icon: 'db', x: 510, y: 170, label: 'PACS' },
    { id: 'ad', icon: 'server', x: 600, y: 170, label: 'AD unique', sub: 'tous les comptes' },
    { id: 'p', icon: 'iot', x: 740, y: 170, label: 'Pompes' },
    { id: 'mo', icon: 'iot', x: 840, y: 170, label: 'Moniteurs' },
    { id: 'irm', icon: 'pc', x: 940, y: 170, label: 'Imagerie', sub: 'Windows XP/7' },
    { id: 'e', icon: 'phone', x: 110, y: 430, label: 'Étudiants', sub: 'x 300' },
    { id: 'ap', icon: 'ap', x: 250, y: 430, label: 'Wi-Fi campus' },
    { id: 'core', icon: 'router', x: 520, y: 420, label: 'Cœur L3', sub: 'routage complet' },
    { id: 'fw', icon: 'firewall', x: 760, y: 560, label: 'Pare-feu', sub: 'Internet seulement' },
    { id: 'net', icon: 'cloud', x: 940, y: 560, label: 'Internet' },
    { id: 'vpn', icon: 'user', x: 940, y: 430, label: 'Fournisseurs', sub: 'VPN partagé' } ],
  links: [{ a: 'u', b: 'core' }, { a: 'm', b: 'core' }, { a: 'dpi', b: 'core' }, { a: 'pacs', b: 'core' }, { a: 'ad', b: 'core' }, { a: 'p', b: 'core' }, { a: 'mo', b: 'core' }, { a: 'irm', b: 'core' },
    { a: 'e', b: 'ap', dash: true }, { a: 'ap', b: 'core' }, { a: 'core', b: 'fw', color: C.brand, sw: 3 }, { a: 'fw', b: 'net', color: C.brand, sw: 3 }, { a: 'vpn', b: 'fw', color: C.red, dash: true }],
  notes: [warn(40, 560, 'Intrusion : compte étudiant compromis,\npartages parcourus 3 semaines sans détection', 340, 52), { x: 360, y: 640, t: 'Aucun journal centralisé · aucun proxy · administrateurs de domaine au quotidien', size: 12.5, color: C.mute }] }));

/* Données : sources hétérogènes d'un service de santé */
add('projet-urgences-donnees', F.topo({ w: 1000, h: 470, title: 'Existant : des données de santé dispersées',
  zones: [{ x: 30, y: 60, w: 420, h: 360, label: 'Sources actuelles (formats différents)', fill: '#fff8f7', stroke: '#f3c4c0', color: C.red, dash: '6 5' },
    { x: 560, y: 60, w: 410, h: 360, label: 'À construire par l\'équipe', fill: '#f4f8ff', stroke: '#c7d9f5', color: C.blue, dash: '6 5' }],
  nodes: [
    { id: 'a', icon: 'doc', x: 110, y: 150, label: 'Exports CSV', sub: 'doublons, heures vides' },
    { id: 'b', icon: 'doc', x: 300, y: 150, label: 'Classeurs Excel', sub: 'un format par site' },
    { id: 'c', icon: 'phone', x: 110, y: 320, label: 'SMS codés', sub: '« PALU 34 S41 »' },
    { id: 'd', icon: 'cloud', x: 300, y: 320, label: 'Météo, calendrier', sub: 'données publiques' },
    { id: 'p', icon: 'vm', x: 650, y: 150, label: 'Nettoyage', sub: 'contrôles qualité' },
    { id: 'w', icon: 'db', x: 860, y: 150, label: 'Base / entrepôt' },
    { id: 'm', icon: 'server', x: 650, y: 320, label: 'Modèles', sub: 'prévision, alertes' },
    { id: 't', icon: 'pc', x: 860, y: 320, label: 'Tableau de bord', sub: 'décideurs' } ],
  links: [{ a: 'a', b: 'p', dash: true }, { a: 'b', b: 'p', dash: true }, { a: 'c', b: 'p', dash: true }, { a: 'd', b: 'm', dash: true }, { a: 'p', b: 'w', color: C.blue }, { a: 'w', b: 'm', color: C.blue }, { a: 'm', b: 't', color: C.blue }, { a: 'w', b: 't', color: C.blue }] }));

/* Développement : parcours et acteurs d'un service de santé */
add('projet-centre-sante-flux', F.topo({ w: 1000, h: 470, title: 'Acteurs et flux à informatiser',
  zones: [{ x: 30, y: 60, w: 940, h: 220, label: 'Aujourd\'hui : papier, WhatsApp, tableur', fill: '#fff8f7', stroke: '#f3c4c0', color: C.red, dash: '6 5' }],
  nodes: [
    { id: 'pa', icon: 'phone', x: 110, y: 170, label: 'Patient', sub: 'mobile, 3G' },
    { id: 'ac', icon: 'pc', x: 300, y: 170, label: 'Accueil', sub: 'rendez-vous, file' },
    { id: 'in', icon: 'laptop', x: 490, y: 170, label: 'Infirmier', sub: 'tri, constantes' },
    { id: 'me', icon: 'user', x: 680, y: 170, label: 'Médecin', sub: 'consultation' },
    { id: 'ca', icon: 'doc', x: 870, y: 170, label: 'Caisse', sub: 'actes, Mobile Money' },
    { id: 'api', icon: 'server', x: 400, y: 390, label: 'API', sub: 'à développer' },
    { id: 'db', icon: 'db', x: 600, y: 390, label: 'Base de données', sub: 'données de santé' },
    { id: 'lk', icon: 'lock', x: 800, y: 390, label: 'Sécurité', sub: 'accès tracés' } ],
  links: [{ a: 'pa', b: 'ac', dash: true }, { a: 'ac', b: 'in', dash: true }, { a: 'in', b: 'me', dash: true }, { a: 'me', b: 'ca', dash: true },
    { a: 'ac', b: 'api', color: C.blue }, { a: 'me', b: 'api', color: C.blue }, { a: 'api', b: 'db', color: C.blue, sw: 3 }, { a: 'db', b: 'lk', color: C.green }] }));
