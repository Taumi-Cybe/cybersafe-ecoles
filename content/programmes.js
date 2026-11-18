'use strict';
// Parcours de l'enseignement supérieur : une FILIÈRE (BTS, Licence, BUT, Bachelor, Master) × une SPÉCIALITÉ
// (Cybersécurité, IA & Data, Développement & vibe coding) = un PARCOURS, avec ses propres cours.
// Le nombre de cours dépend du niveau (Bac+2 → Bac+5) et de la spécialité : 5 à 10 cours par parcours.
// Aucun cours n'est partagé : ni entre filières, ni entre spécialités.
// Une classe porte une filière (classes.programme) et une spécialité (classes.specialite) ; l'élève ne voit que
// les cours de son parcours. Sans spécialité, la classe voit les 3 parcours de sa filière ; sans filière, la
// spécialité dans toutes les filières ; sans les deux, tout le supérieur.

const PROGRAMMES = [
  { id: 'bts', name: 'BTS', full: 'BTS (services informatiques, SIO)', short: 'BTS',
    desc: 'Formation courte et professionnalisante, en deux ans : des compétences directement opérationnelles en entreprise.' },
  { id: 'licence', name: 'Licence', full: 'Licence / Licence pro informatique', short: 'Licence',
    desc: 'Parcours universitaire : des fondements solides (algorithmique, mathématiques, systèmes) et une spécialisation progressive.' },
  { id: 'but', name: 'BUT / IUT', full: 'BUT / IUT (informatique, réseaux & télécoms, SD)', short: 'BUT',
    desc: 'Formation pratique en trois ans, organisée en ressources et en situations d\'apprentissage (SAE).' },
  { id: 'bachelor', name: 'Bachelor', full: 'Bachelor (écoles privées)', short: 'Bachelor',
    desc: 'Parcours orienté métier et entreprise : projets concrets, alternance, employabilité.' },
  { id: 'master', name: 'Master', full: 'Master informatique', short: 'Master',
    desc: 'Spécialisation avancée : architecture, expertise, encadrement de projets et recherche appliquée.' }
];
const IDS = PROGRAMMES.map(p => p.id);
const byId = new Map(PROGRAMMES.map(p => [p.id, p]));

const SPECIALITES = [
  { id: 'cyber', name: 'Cybersécurité' },
  { id: 'iadata', name: 'IA & Data' },
  { id: 'dev', name: 'Développement & vibe coding' }
];

// TRACKS[filière][spécialité] : les 6 cours du parcours, dans l'ordre.
const TRACKS = {
  // Ordre = progression : fondamentaux, puis les blocs du métier, puis le projet.
  // Cybersécurité : réseaux + infrastructure/systèmes + RGPD/gouvernance à chaque niveau.
  // Développement : frontend + backend (et données) à chaque niveau.
  // IA & Data : statistiques + programmation/données + visualisation + apprentissage automatique (+ éthique/RGPD).
  bts: {
    cyber: [
      'Réseaux et services pour le BTS SIO',
      'Routage IPv4 et IPv6 : du statique à OSPF (BTS)',
      'Commutation avancée : trunk, STP, agrégation et sécurité des ports (BTS)',
      'Wi-Fi d\'entreprise sécurisé : WPA3, 802.1X et RADIUS (BTS)',
      'Pare-feu, VPN et segmentation du réseau (BTS)',
      'Systèmes Linux : administration et durcissement',
      'Windows Server et Active Directory',
      'Automatiser l\'administration : scripts Bash et PowerShell (BTS)',
      'Virtualisation et conteneurs : Proxmox, VMware et Docker (BTS)',
      'Messagerie d\'entreprise sécurisée : SMTP, SPF, DKIM et DMARC (BTS)',
      'Gestion des identités et des accès : MFA, moindre privilège et cycle de vie (BTS)',
      'Sauvegarde, supervision et continuité de service (BTS)',
      'Premiers pas en réponse à incident : du signalement à la remédiation (BTS)',
      'RGPD et protection des données dans les services informatiques (BTS)',
      'Projet SISR : sécuriser l\'infrastructure d\'une PME (BTS)'
    ],
    iadata: [
      'Bases de données relationnelles et SQL',
      'Modéliser les données : MCD, MLD et méthode Merise (BTS)',
      'SQL pour l\'analyse : sous-requêtes, vues et fonctions de fenêtre (BTS)',
      'Administrer une base de données : comptes, droits, sauvegardes et performances (BTS)',
      'Bases NoSQL : documents, clés-valeurs et MongoDB (BTS)',
      'Python pour traiter des fichiers de données (BTS)',
      'Qualité et nettoyage des données (BTS)',
      'Récupérer des données : API, JSON et collecte web responsable (BTS)',
      'Statistiques appliquées et visualisation des données (BTS)',
      'Tableur avancé : tableaux croisés et reporting (BTS)',
      'Tableaux de bord décisionnels avec Power BI (BTS)',
      'Données personnelles pour l\'analyste : anonymiser et pseudonymiser (BTS)',
      'Premiers modèles d\'apprentissage automatique (BTS)',
      'L\'IA au service du support informatique (BTS)',
      'IA générative au travail : prompts, vérification et confidentialité (BTS)'
    ],
    dev: [
      'Algorithmique et structures de données (BTS)',
      'Programmation orientée objet (BTS SLAM)',
      'UML et conception : cas d\'utilisation, classes et séquences (BTS)',
      'Développement web : HTML, CSS, JavaScript et applications',
      'Interfaces responsives et accessibles : CSS moderne et RGAA (BTS)',
      'JavaScript moderne : modules, DOM, événements et appels d\'API (BTS)',
      'Application de gestion avec PHP et MySQL (BTS SLAM)',
      'Créer une API REST avec Node.js et Express (BTS)',
      'Framework MVC : une application de gestion avec Laravel (BTS)',
      'Sécurité des applications : l\'OWASP Top 10 pour le développeur (BTS)',
      'Application mobile simple : de la maquette à l\'APK (BTS)',
      'Tests, Git et documentation d\'une application (BTS)',
      'Gestion de projet agile avec Scrum (BTS)',
      'Support et services aux utilisateurs (ITIL, GLPI)',
      'Projet SLAM : de la demande client à l\'application livrée (BTS)'
    ]
  },
  licence: {
    cyber: [
      'Protocoles réseau et sécurité (Licence)',
      'Administrer et sécuriser une infrastructure : virtualisation, services et durcissement (Licence)',
      'Sécurité des systèmes d\'exploitation (Licence)',
      'Cryptographie appliquée',
      'Authentification et contrôle d\'accès (Licence)',
      'Vulnérabilités logicielles et développement sûr (Licence)',
      'Droit du numérique et protection des données (Licence)'
    ],
    iadata: [
      'Statistiques et probabilités pour la data (Licence)',
      'Algèbre linéaire et optimisation pour l\'apprentissage (Licence)',
      'Analyse de données avec Python : pandas et visualisation',
      'Bases de données avancées et NoSQL (Licence)',
      'Intelligence artificielle et science des données',
      'Machine learning en pratique : de la donnée au modèle',
      'Réseaux de neurones et deep learning (Licence)',
      'Traitement automatique des langues (Licence)',
      'Éthique, protection des données et anonymisation pour la data (Licence)'
    ],
    dev: [
      'Algorithmique et structures de données',
      'Mathématiques pour l\'informatique',
      'Programmation orientée objet en Java (Licence)',
      'Paradigmes de programmation et programmation fonctionnelle (Licence)',
      'Programmation système en C sous Linux (Licence)',
      'Développement frontend : JavaScript moderne, React et accessibilité (Licence)',
      'Développement web full-stack (Licence)',
      'Python pour l\'automatisation et l\'administration',
      'Génie logiciel : UML, tests et qualité (Licence)'
    ]
  },
  but: {
    cyber: [
      'Réseaux 1 : modèles en couches, adressage IPv4 et routage',
      'Réseaux 2 : transport et services (TCP, DNS, HTTP, TLS)',
      'Routage dynamique et réseaux d\'opérateurs (BUT)',
      'Réseaux sans fil et Wi-Fi sécurisé (BUT)',
      'Services réseau sous Linux : DHCP, DNS et Web (BUT)',
      'Architecture et sécurité des infrastructures',
      'Supervision réseau et gestion des incidents (BUT)',
      'Cadre juridique, RGPD et analyse de risques pour l\'administrateur réseau (BUT)'
    ],
    iadata: [
      'Bases de données : du modèle aux requêtes (BUT)',
      'Statistique descriptive et exploration de données (BUT)',
      'Visualisation et tableaux de bord (BUT)',
      'Enquêtes et sondages : concevoir, collecter, redresser (BUT)',
      'Séries temporelles et prévision (BUT)',
      'Introduction à l\'apprentissage automatique (BUT)',
      'Deep learning et IA générative appliqués (BUT)',
      'Qualité, éthique et RGPD des données (BUT)',
      'SAE Data : collecter, nettoyer, analyser (BUT)'
    ],
    dev: [
      'Programmation et développement d\'applications (BUT)',
      'Conception orientée objet et patrons de conception (BUT)',
      'Interfaces web et ergonomie (BUT)',
      'Développement web côté serveur (BUT)',
      'Bases de données pour développeurs : SQL avancé, transactions et ORM (BUT)',
      'Développement d\'applications mobiles natives (BUT)',
      'Qualité de développement : tests et revue de code (BUT)',
      'Git, DevOps et intégration continue',
      'Gestion de projet informatique et gestion des services (Agile, ITIL)',
      'Projet en mode SAE : du besoin à la livraison'
    ]
  },
  bachelor: {
    cyber: [
      'Sécurité des réseaux d\'entreprise (Bachelor)',
      'Administration sécurisée des systèmes Windows et Linux (Bachelor)',
      'Sécurité du cloud et gestion des identités (Bachelor)',
      'Sécurité des applications web',
      'Audit de sécurité et conformité d\'une PME (Bachelor)',
      'Piloter la sensibilisation à la cybersécurité en entreprise (Bachelor)'
    ],
    iadata: [
      'SQL pour l\'analyse métier (Bachelor)',
      'Python data pour l\'entreprise (Bachelor)',
      'Business intelligence et tableaux de bord décisionnels (Bachelor)',
      'Statistiques et machine learning pour les décisions métier (Bachelor)',
      'Data marketing et analyse d\'audience web (Bachelor)',
      'IA générative appliquée aux métiers (Bachelor)',
      'Automatiser les processus avec l\'IA et le no-code (Bachelor)',
      'Gouvernance des données et conformité RGPD en entreprise (Bachelor)',
      'Projet data en entreprise : du besoin au livrable (Bachelor)'
    ],
    dev: [
      'UX/UI design : concevoir une interface (Bachelor)',
      'Frontend moderne : composants, état et accessibilité',
      'Backend : concevoir une API REST avec Node.js',
      'E-commerce et paiement en ligne (Bachelor)',
      'Développement mobile multiplateforme (Bachelor)',
      'Déploiement et cloud pour applications web (Bachelor)',
      'Vibe coding : développer avec un assistant IA',
      'Projet professionnel, portfolio et employabilité'
    ]
  },
  master: {
    cyber: [
      'Architecture réseau d\'entreprise et segmentation avancée (Master)',
      'Architecture Zero Trust et sécurité du cloud (Master)',
      'Sécurité d\'Active Directory et des identités d\'entreprise (Master)',
      'Sécurité des systèmes industriels et de l\'IoT (Master)',
      'Cryptographie avancée et post-quantique (Master)',
      'Détection et réponse aux incidents',
      'Renseignement sur la menace (Master)',
      'Analyse forensique et gestion de crise (Master)',
      'Gestion des vulnérabilités et programme de tests de sécurité (Master)',
      'Gouvernance, risques et conformité'
    ],
    iadata: [
      'Ingénierie des données : pipelines et entrepôts (Master)',
      'Big data et traitement distribué (Master)',
      'Statistique bayésienne et inférence causale (Master)',
      'Deep learning avancé : vision et langage (Master)',
      'Apprentissage par renforcement (Master)',
      'Systèmes de recommandation (Master)',
      'IA générative : LLM, prompts, RAG et agents',
      'Recherche d\'information et bases vectorielles (Master)',
      'MLOps : industrialiser les modèles (Master)',
      'IA responsable : biais, explicabilité et réglementation (Master)'
    ],
    dev: [
      'Architecture frontend à grande échelle : rendu, performance et micro-frontends (Master)',
      'Architecture logicielle et microservices',
      'Conception d\'API et systèmes distribués (Master)',
      'Conception pilotée par le domaine et architecture hexagonale (Master)',
      'Virtualisation et cloud computing',
      'Conteneurs et déploiement : Docker, CI/CD et supervision',
      'Performance, scalabilité et observabilité (Master)',
      'Plateformes cloud-native et Kubernetes (Master)',
      'Développement augmenté par agents IA en équipe (Master)',
      'Direction technique et pilotage de projet (Master)'
    ]
  }
};

// Catalogue d'une filière (ses 3 parcours à la suite) : compatibilité avec le filtrage par filière.
const CATALOG = Object.fromEntries(IDS.map(id => [id, SPECIALITES.flatMap(s => TRACKS[id][s.id])]));

// Pour un titre de cours, la liste des filières qui l'incluent (au plus une : catalogues disjoints).
function programmesOf(title) {
  return IDS.filter(id => CATALOG[id].includes(title));
}
// Pour un titre de cours, son parcours { programme, specialite } ou null.
function trackOf(title) {
  for (const p of IDS) for (const s of SPECIALITES) if (TRACKS[p][s.id].includes(title)) return { programme: p, specialite: s.id };
  return null;
}
// Libellé d'un parcours : « BTS · Cybersécurité ».
function trackLabel(programme, specialite) {
  const p = byId.get(programme), s = SPECIALITES.find(x => x.id === specialite);
  return [p && p.name, s && s.name].filter(Boolean).join(' · ') || null;
}

// Devine la filière d'après le nom d'une classe (« BTS SIO 2 » → bts, « Licence 3 Info » → licence…).
function guessProgramme(name) {
  const p = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (/\bbts\b/.test(p)) return 'bts';
  if (/\b(but|iut|dut)\b/.test(p)) return 'but';
  if (/\bbachelor\b/.test(p)) return 'bachelor';
  if (/\b(master|m[12]|mastere)\b/.test(p)) return 'master';
  if (/\b(licence|license|l[123]|bachelier)\b/.test(p)) return 'licence';
  return null;
}
// Devine la spécialité d'après le nom d'une classe (« BTS SIO SISR » → cyber, « Licence IA » → iadata…).
function guessSpecialite(name) {
  const p = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (/\b(cyber\w*|securite|secu|sisr|reseaux?|r ?& ?t|rt|infra|ssi)\b/.test(p)) return 'cyber';
  if (/\b(ia|data|donnees|sd|stid|big ?data|intelligence)\b/.test(p)) return 'iadata';
  if (/\b(dev|developpement|slam|web|logiciel|mobile|fullstack)\b/.test(p)) return 'dev';
  return null;
}

module.exports = { PROGRAMMES, IDS, byId, SPECIALITES, TRACKS, CATALOG, programmesOf, trackOf, trackLabel, guessProgramme, guessSpecialite };
