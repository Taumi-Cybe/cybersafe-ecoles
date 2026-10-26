// Grands modules du parcours : chaque cours (par sa catégorie) est rangé dans un module.
// Fichier partagé : chargé par le navigateur (window.MODMAP) et par le serveur (require) pour le bulletin par module.
(function (root) {
  const GROUPS = {
    lycee: { 'Réseaux': 'Culture numérique', 'Web': 'Culture numérique', 'Données': 'Culture numérique', 'Réseaux sociaux': 'Culture numérique', 'Localisation': 'Culture numérique', 'Photo numérique': 'Culture numérique', 'Objets connectés': 'Culture numérique', 'Programmation': 'Programmation', 'Sensibilisation': 'Cybersécurité au quotidien' },
    superieur: { 'Réseaux': 'Réseaux et systèmes', 'Infrastructure': 'Réseaux et systèmes', 'Systèmes': 'Réseaux et systèmes', 'Cloud': 'Réseaux et systèmes', 'Programmation': 'Développement et données', 'Données': 'Développement et données', 'Développement web': 'Développement et données', 'Cryptographie': 'Sécurité', 'Sécurité web': 'Sécurité', 'Opérations': 'Sécurité', 'Gouvernance': 'Gouvernance et méthodes', 'Méthodes et outils': 'Gouvernance et méthodes', 'Sensibilisation': 'Cybersécurité et hygiène' }
  };
  // [nom, icône, description, couleur] dans l'ordre du parcours.
  const MODULES = {
    lycee: [
      ['Culture numérique', 'globe', 'Internet, le Web, les données, les réseaux sociaux, la photo et les objets connectés : comprendre le numérique de tous les jours.', 'm1'],
      ['Cybersécurité au quotidien', 'shield-check', 'Protéger ses comptes, ses appareils et sa vie privée : les bons réflexes en ligne.', 'm3'],
      ['Programmation', 'code', 'Des langages aux premiers programmes en Python, pas à pas.', 'm4']],
    superieur: [
      ['Réseaux et systèmes', 'network', 'Modèles en couches, TCP/IP, Linux, Windows Server et cloud : les fondations de toute infrastructure.', 'm1'],
      ['Sécurité', 'lock', 'Cryptographie, sécurité des applications web, détection et réponse aux incidents.', 'm2'],
      ['Cybersécurité et hygiène', 'shield-check', 'Mots de passe, phishing, ingénierie sociale, vie privée : les réflexes d\'un professionnel.', 'm3'],
      ['Développement et données', 'code', 'Python, bases de données et SQL, développement web, intelligence artificielle.', 'm4'],
      ['Gouvernance et méthodes', 'graduation-cap', 'Gouvernance, risques et conformité, DevOps, gestion de projet et de services.', 'm5']]
  };
  const groupOf = (level, cat) => (GROUPS[level] || {})[cat] || cat;
  const M = { GROUPS, MODULES, groupOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.MODMAP = M;
})(typeof window !== 'undefined' ? window : globalThis);
