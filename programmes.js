'use strict';
// Filières de l'enseignement supérieur : CHAQUE filière a son PROPRE catalogue de cours.
// Les catalogues sont DISJOINTS : aucun cours n'est partagé entre deux filières.
// Une classe porte une filière (colonne « programme » de la table classes) ; l'élève ne voit que
// le catalogue de sa filière. Sans filière (null), la classe voit tous les cours du supérieur.

const PROGRAMMES = [
  { id: 'bts', name: 'BTS', full: 'BTS (services informatiques, SIO)', short: 'BTS',
    desc: 'Formation courte et professionnalisante : administration des systèmes et réseaux, support et services, et développement d\'applications de gestion.' },
  { id: 'licence', name: 'Licence', full: 'Licence / Licence pro informatique', short: 'Licence',
    desc: 'Parcours universitaire : fondements de l\'informatique (algorithmique, mathématiques), cryptographie, données et intelligence artificielle.' },
  { id: 'but', name: 'BUT / IUT', full: 'BUT / IUT (informatique, réseaux & télécoms)', short: 'BUT',
    desc: 'Formation pratique par projets (SAE) : réseaux et infrastructures, développement, intégration continue et conduite de projet.' },
  { id: 'bachelor', name: 'Bachelor', full: 'Bachelor (écoles privées)', short: 'Bachelor',
    desc: 'Parcours professionnalisant orienté métier : développement web, backend, déploiement cloud, projet et employabilité.' },
  { id: 'master', name: 'Master', full: 'Master informatique', short: 'Master',
    desc: 'Spécialisation avancée : architecture logicielle, virtualisation, détection d\'incidents, gouvernance et IA générative.' }
];
const IDS = PROGRAMMES.map(p => p.id);
const byId = new Map(PROGRAMMES.map(p => [p.id, p]));

// Catalogue PROPRE à chaque filière. Chaque cours n'apparaît que dans UNE filière (catalogues disjoints).
// L'ordre fixe l'ordre d'apparition des cours.
const CATALOG = {
  bts: [
    'Réseaux et services pour le BTS SIO',
    'Systèmes Linux : administration et durcissement',
    'Windows Server et Active Directory',
    'Bases de données relationnelles et SQL',
    'Développement web : HTML, CSS, JavaScript et applications',
    'Support et services aux utilisateurs (ITIL, GLPI)',
    'Mots de passe, gestionnaire et passkeys'
  ],
  licence: [
    'Algorithmique et structures de données',
    'Mathématiques pour l\'informatique',
    'Python pour l\'automatisation et l\'administration',
    'Cryptographie appliquée',
    'Intelligence artificielle et science des données',
    'Analyse de données avec Python : pandas et visualisation',
    'Machine learning en pratique : de la donnée au modèle',
    'Vie privée, IA et identité pro'
  ],
  but: [
    'Réseaux 1 : modèles en couches, adressage IPv4 et routage',
    'Réseaux 2 : transport et services (TCP, DNS, HTTP, TLS)',
    'Architecture et sécurité des infrastructures',
    'Programmation et développement d\'applications (BUT)',
    'Git, DevOps et intégration continue',
    'Projet en mode SAE : du besoin à la livraison',
    'Gestion de projet informatique et gestion des services (Agile, ITIL)',
    'Hygiène numérique de l\'étudiant'
  ],
  bachelor: [
    'Frontend moderne : composants, état et accessibilité',
    'Backend : concevoir une API REST avec Node.js',
    'Sécurité des applications web',
    'Déploiement et cloud pour applications web (Bachelor)',
    'Vibe coding : développer avec un assistant IA',
    'Projet professionnel, portfolio et employabilité',
    'Ingénierie sociale et fausses offres',
    'Stage, alternance et données de l\'entreprise'
  ],
  master: [
    'Architecture logicielle et microservices',
    'Virtualisation et cloud computing',
    'Conteneurs et déploiement : Docker, CI/CD et supervision',
    'Détection et réponse aux incidents',
    'Gouvernance, risques et conformité',
    'IA générative : LLM, prompts, RAG et agents',
    'Phishing ciblant les universités'
  ]
};

// Pour un titre de cours, la liste des filières qui l'incluent (au plus une, catalogues disjoints).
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

module.exports = { PROGRAMMES, IDS, byId, CATALOG, programmesOf, guessProgramme };
