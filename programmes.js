'use strict';
// Filières de l'enseignement supérieur : chacune a son propre catalogue de cours.
// Un cours peut être commun à plusieurs filières ; certains sont spécifiques à une seule.
// Une classe porte une filière (colonne « programme » de la table classes) ; l'élève ne voit que
// le catalogue de sa filière. Sans filière (null), la classe voit tout le catalogue supérieur.

const PROGRAMMES = [
  { id: 'bts', name: 'BTS', full: 'BTS (services informatiques, SIO)', short: 'BTS',
    desc: 'Formation courte et professionnalisante : administration des systèmes et réseaux, support, et développement d\'applications de gestion.' },
  { id: 'licence', name: 'Licence', full: 'Licence / Licence pro informatique', short: 'Licence',
    desc: 'Parcours universitaire : fondements de l\'informatique (algorithmique, mathématiques, bases de données) et ouverture vers les données et l\'IA.' },
  { id: 'but', name: 'BUT / IUT', full: 'BUT / IUT (informatique, réseaux & télécoms)', short: 'BUT',
    desc: 'Formation pratique par projets (SAE) : infrastructures, virtualisation, développement et conteneurs, avec une forte dimension projet.' },
  { id: 'bachelor', name: 'Bachelor', full: 'Bachelor (écoles privées)', short: 'Bachelor',
    desc: 'Parcours professionnalisant orienté métier : développement web, cloud, conduite de projet et employabilité.' },
  { id: 'master', name: 'Master', full: 'Master informatique', short: 'Master',
    desc: 'Spécialisation avancée : architecture logicielle, sécurité, science des données, IA en production, gouvernance.' }
];
const IDS = PROGRAMMES.map(p => p.id);
const byId = new Map(PROGRAMMES.map(p => [p.id, p]));

// Socle commun à TOUTES les filières : fondamentaux et hygiène numérique.
const COMMUN = [
  'Réseaux 1 : modèles en couches, adressage IPv4 et routage',
  'Réseaux 2 : transport et services (TCP, DNS, HTTP, TLS)',
  'Systèmes Linux : administration et durcissement',
  'Python pour l\'automatisation et l\'administration',
  'Bases de données relationnelles et SQL',
  'Git, DevOps et intégration continue',
  'Mots de passe, gestionnaire et passkeys',
  'Hygiène numérique de l\'étudiant',
  'Ingénierie sociale et fausses offres',
  'Vie privée, IA et identité pro',
  'Phishing ciblant les universités',
  'Stage, alternance et données de l\'entreprise'
];

// Cours propres à chaque filière (en plus du socle commun). L'ordre fixe l'ordre d'apparition.
const SPECIFIQUE = {
  bts: [
    'Architecture et sécurité des infrastructures',
    'Windows Server et Active Directory',
    'Support et services aux utilisateurs (ITIL, GLPI)',
    'Détection et réponse aux incidents',
    'Développement web : HTML, CSS, JavaScript et applications',
    'Backend : concevoir une API REST avec Node.js',
    'Gestion de projet informatique et gestion des services (Agile, ITIL)'
  ],
  licence: [
    'Algorithmique et structures de données',
    'Mathématiques pour l\'informatique',
    'Cryptographie appliquée',
    'Sécurité des applications web',
    'Développement web : HTML, CSS, JavaScript et applications',
    'Backend : concevoir une API REST avec Node.js',
    'Intelligence artificielle et science des données',
    'Analyse de données avec Python : pandas et visualisation',
    'Machine learning en pratique : de la donnée au modèle'
  ],
  but: [
    'Architecture et sécurité des infrastructures',
    'Windows Server et Active Directory',
    'Virtualisation et cloud computing',
    'Détection et réponse aux incidents',
    'Développement web : HTML, CSS, JavaScript et applications',
    'Frontend moderne : composants, état et accessibilité',
    'Backend : concevoir une API REST avec Node.js',
    'Conteneurs et déploiement : Docker, CI/CD et supervision',
    'Projet en mode SAE : du besoin à la livraison',
    'Gestion de projet informatique et gestion des services (Agile, ITIL)'
  ],
  bachelor: [
    'Développement web : HTML, CSS, JavaScript et applications',
    'Frontend moderne : composants, état et accessibilité',
    'Backend : concevoir une API REST avec Node.js',
    'Virtualisation et cloud computing',
    'Conteneurs et déploiement : Docker, CI/CD et supervision',
    'Sécurité des applications web',
    'Vibe coding : développer avec un assistant IA',
    'Projet professionnel, portfolio et employabilité',
    'Gestion de projet informatique et gestion des services (Agile, ITIL)'
  ],
  master: [
    'Architecture et sécurité des infrastructures',
    'Virtualisation et cloud computing',
    'Cryptographie appliquée',
    'Sécurité des applications web',
    'Détection et réponse aux incidents',
    'Gouvernance, risques et conformité',
    'Conteneurs et déploiement : Docker, CI/CD et supervision',
    'Architecture logicielle et microservices',
    'Intelligence artificielle et science des données',
    'Analyse de données avec Python : pandas et visualisation',
    'Machine learning en pratique : de la donnée au modèle',
    'IA générative : LLM, prompts, RAG et agents',
    'Backend : concevoir une API REST avec Node.js',
    'Gestion de projet informatique et gestion des services (Agile, ITIL)'
  ]
};

// Catalogue complet d'une filière = socle commun + cours spécifiques (sans doublon, ordre préservé).
const CATALOG = Object.fromEntries(IDS.map(id => [id, [...new Set([...COMMUN, ...SPECIFIQUE[id]])]]));

// Pour un titre de cours, la liste des filières qui l'incluent.
function programmesOf(title) {
  return IDS.filter(id => CATALOG[id].includes(title));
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

module.exports = { PROGRAMMES, IDS, byId, COMMUN, SPECIFIQUE, CATALOG, programmesOf, guessProgramme };
