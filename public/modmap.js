// Les trois grands modules du parcours : Cybersécurité, IA & Data, Développement.
// Chaque cours (par sa catégorie) est rangé dans un module, puis dans un thème à l'intérieur du module.
// Fichier partagé : chargé par le navigateur (window.MODMAP) et par le serveur (require) pour le bulletin par module.
(function (root) {
  // [nom, icône, description, couleur] dans l'ordre du parcours.
  const MODULES = {
    lycee: [
      ['Cybersécurité', 'shield-check', 'Comprendre Internet, protéger ses comptes, ses appareils et sa vie privée : les bons réflexes en ligne.', 'm1'],
      ['IA & Data', 'brain', 'Les données, les algorithmes des réseaux sociaux, les images numériques et l\'intelligence artificielle.', 'm2'],
      ['Développement', 'code', 'Programmer en Python, comprendre le Web, créer sa première page et piloter des objets connectés.', 'm4']],
    superieur: [
      ['Cybersécurité', 'shield-check', 'Réseaux, systèmes, cryptographie, sécurité des applications, détection des incidents, gouvernance et hygiène numérique.', 'm1'],
      ['IA & Data', 'brain', 'Bases de données et SQL, analyse de données avec Python, machine learning et IA générative.', 'm2'],
      ['Développement', 'code', 'Programmation, frontend, backend, DevOps et cloud, développement assisté par l\'IA et gestion de projet.', 'm4']]
  };
  // Catégorie d'un cours → [module, thème]. L'ordre des entrées donne l'ordre des thèmes dans le module.
  const PLACE = {
    lycee: {
      'Réseaux': ['Cybersécurité', 'Internet et réseaux'], 'Sensibilisation': ['Cybersécurité', 'Se protéger en ligne'], 'Localisation': ['Cybersécurité', 'Vie privée'], 'Systèmes': ['Cybersécurité', 'Systèmes'],
      'Données': ['IA & Data', 'Données'], 'Réseaux sociaux': ['IA & Data', 'Algorithmes'], 'Photo numérique': ['IA & Data', 'Images numériques'], 'Intelligence artificielle': ['IA & Data', 'Intelligence artificielle'],
      'Programmation': ['Développement', 'Programmer'], 'Web': ['Développement', 'Le Web'], 'Développement web': ['Développement', 'Le Web'], 'Objets connectés': ['Développement', 'Objets connectés']
    },
    superieur: {
      'Réseaux': ['Cybersécurité', 'Réseaux et infrastructures'], 'Infrastructure': ['Cybersécurité', 'Réseaux et infrastructures'], 'Systèmes': ['Cybersécurité', 'Systèmes'],
      'Cryptographie': ['Cybersécurité', 'Cryptographie'], 'Sécurité web': ['Cybersécurité', 'Sécurité des applications'], 'Opérations': ['Cybersécurité', 'Détection et réponse'],
      'Gouvernance': ['Cybersécurité', 'Gouvernance'], 'Sensibilisation': ['Cybersécurité', 'Hygiène et sensibilisation'],
      'Données': ['IA & Data', 'Bases de données'], 'Analyse de données': ['IA & Data', 'Analyse de données'], 'Intelligence artificielle': ['IA & Data', 'Intelligence artificielle'],
      'Machine learning': ['IA & Data', 'Machine learning'], 'IA générative': ['IA & Data', 'IA générative'],
      'Programmation': ['Développement', 'Programmation'], 'Développement web': ['Développement', 'Frontend'], 'Frontend': ['Développement', 'Frontend'], 'Backend': ['Développement', 'Backend'],
      'DevOps': ['Développement', 'DevOps et cloud'], 'Cloud': ['Développement', 'DevOps et cloud'], 'Vibe coding': ['Développement', 'Développer avec l\'IA'],
      'Méthodes et outils': ['Développement', 'Méthodes et gestion de projet']
    }
  };
  const GROUPS = Object.fromEntries(Object.entries(PLACE).map(([lv, m]) => [lv, Object.fromEntries(Object.entries(m).map(([c, [g]]) => [c, g]))]));
  const groupOf = (level, cat) => (GROUPS[level] || {})[cat] || cat;
  const themeOf = (level, cat) => ((PLACE[level] || {})[cat] || [])[1] || cat;
  // Thèmes d'un module, dans l'ordre de PLACE.
  const themesOf = (level, mod) => [...new Set(Object.values(PLACE[level] || {}).filter(([g]) => g === mod).map(([, t]) => t))];
  const M = { GROUPS, MODULES, PLACE, groupOf, themeOf, themesOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.MODMAP = M;
})(typeof window !== 'undefined' ? window : globalThis);
