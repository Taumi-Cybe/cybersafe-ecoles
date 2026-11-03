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
  bts: {
    cyber: [
      'Réseaux et services pour le BTS SIO',
      'Systèmes Linux : administration et durcissement',
      'Windows Server et Active Directory',
      'Pare-feu, VPN et segmentation du réseau (BTS)',
      'Sauvegarde, supervision et continuité de service (BTS)',
      'Projet SISR : sécuriser l\'infrastructure d\'une PME (BTS)',
      'Mots de passe, gestionnaire et passkeys'
    ],
    iadata: [
      'Bases de données relationnelles et SQL',
      'Modéliser les données : MCD, MLD et méthode Merise (BTS)',
      'Tableur avancé : tableaux croisés et reporting (BTS)',
      'Python pour traiter des fichiers de données (BTS)',
      'L\'IA au service du support informatique (BTS)'
    ],
    dev: [
      'Développement web : HTML, CSS, JavaScript et applications',
      'Programmation orientée objet (BTS SLAM)',
      'Application de gestion avec PHP et MySQL (BTS SLAM)',
      'Application mobile simple : de la maquette à l\'APK (BTS)',
      'Tests, Git et documentation d\'une application (BTS)',
      'Projet SLAM : de la demande client à l\'application livrée (BTS)',
      'Support et services aux utilisateurs (ITIL, GLPI)'
    ]
  },
  licence: {
    cyber: [
      'Cryptographie appliquée',
      'Sécurité des systèmes d\'exploitation (Licence)',
      'Protocoles réseau et sécurité (Licence)',
      'Authentification et contrôle d\'accès (Licence)',
      'Vulnérabilités logicielles et développement sûr (Licence)',
      'Droit du numérique et protection des données (Licence)',
      'Vie privée, IA et identité pro'
    ],
    iadata: [
      'Statistiques et probabilités pour la data (Licence)',
      'Algèbre linéaire et optimisation pour l\'apprentissage (Licence)',
      'Intelligence artificielle et science des données',
      'Analyse de données avec Python : pandas et visualisation',
      'Bases de données avancées et NoSQL (Licence)',
      'Machine learning en pratique : de la donnée au modèle',
      'Réseaux de neurones et deep learning (Licence)',
      'Traitement automatique des langues (Licence)'
    ],
    dev: [
      'Algorithmique et structures de données',
      'Mathématiques pour l\'informatique',
      'Python pour l\'automatisation et l\'administration',
      'Programmation orientée objet en Java (Licence)',
      'Paradigmes de programmation et programmation fonctionnelle (Licence)',
      'Programmation système en C sous Linux (Licence)',
      'Génie logiciel : UML, tests et qualité (Licence)',
      'Développement web full-stack (Licence)'
    ]
  },
  but: {
    cyber: [
      'Réseaux 1 : modèles en couches, adressage IPv4 et routage',
      'Réseaux 2 : transport et services (TCP, DNS, HTTP, TLS)',
      'Routage dynamique et réseaux d\'opérateurs (BUT)',
      'Services réseau sous Linux : DHCP, DNS et Web (BUT)',
      'Réseaux sans fil et Wi-Fi sécurisé (BUT)',
      'Supervision réseau et gestion des incidents (BUT)',
      'Architecture et sécurité des infrastructures',
      'Hygiène numérique de l\'étudiant'
    ],
    iadata: [
      'Bases de données : du modèle aux requêtes (BUT)',
      'Statistique descriptive et exploration de données (BUT)',
      'Visualisation et tableaux de bord (BUT)',
      'Séries temporelles et prévision (BUT)',
      'Introduction à l\'apprentissage automatique (BUT)',
      'Enquêtes et sondages : concevoir, collecter, redresser (BUT)',
      'SAE Data : collecter, nettoyer, analyser (BUT)',
      'Qualité, éthique et RGPD des données (BUT)'
    ],
    dev: [
      'Programmation et développement d\'applications (BUT)',
      'Conception orientée objet et patrons de conception (BUT)',
      'Développement web côté serveur (BUT)',
      'Interfaces web et ergonomie (BUT)',
      'Développement d\'applications mobiles natives (BUT)',
      'Qualité de développement : tests et revue de code (BUT)',
      'Git, DevOps et intégration continue',
      'Projet en mode SAE : du besoin à la livraison',
      'Gestion de projet informatique et gestion des services (Agile, ITIL)'
    ]
  },
  bachelor: {
    cyber: [
      'Sécurité des applications web',
      'Sécurité des réseaux d\'entreprise (Bachelor)',
      'Sécurité du cloud et gestion des identités (Bachelor)',
      'Audit de sécurité et conformité d\'une PME (Bachelor)',
      'Ingénierie sociale et fausses offres',
      'Piloter la sensibilisation à la cybersécurité en entreprise (Bachelor)',
      'Stage, alternance et données de l\'entreprise'
    ],
    iadata: [
      'SQL pour l\'analyse métier (Bachelor)',
      'Python data pour l\'entreprise (Bachelor)',
      'Business intelligence et tableaux de bord décisionnels (Bachelor)',
      'Data marketing et analyse d\'audience web (Bachelor)',
      'IA générative appliquée aux métiers (Bachelor)',
      'Automatiser les processus avec l\'IA et le no-code (Bachelor)',
      'Projet data en entreprise : du besoin au livrable (Bachelor)'
    ],
    dev: [
      'Frontend moderne : composants, état et accessibilité',
      'UX/UI design : concevoir une interface (Bachelor)',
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
      'Détection et réponse aux incidents',
      'Renseignement sur la menace (Master)',
      'Analyse forensique et gestion de crise (Master)',
      'Gestion des vulnérabilités et programme de tests de sécurité (Master)',
      'Architecture Zero Trust et sécurité du cloud (Master)',
      'Sécurité d\'Active Directory et des identités d\'entreprise (Master)',
      'Cryptographie avancée et post-quantique (Master)',
      'Sécurité des systèmes industriels et de l\'IoT (Master)',
      'Gouvernance, risques et conformité',
      'Phishing ciblant les universités'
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
  if (/\b(cyber|securite|secu|sisr|reseaux?|r ?& ?t|rt|infra|ssi)\b/.test(p)) return 'cyber';
  if (/\b(ia|data|donnees|sd|stid|big ?data|intelligence)\b/.test(p)) return 'iadata';
  if (/\b(dev|developpement|slam|web|logiciel|mobile|fullstack)\b/.test(p)) return 'dev';
  return null;
}

module.exports = { PROGRAMMES, IDS, byId, SPECIALITES, TRACKS, CATALOG, programmesOf, trackOf, trackLabel, guessProgramme, guessSpecialite };
