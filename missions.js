'use strict';
// Missions professionnelles : de vrais sujets de travail, comme en entreprise, à donner en devoir en un clic.
// Chaque mission : un client et son contexte, des tâches, des livrables et une grille de notation sur 20.
// Rattachées à un niveau (lycée) ou à une formation précise (filière × spécialité) du supérieur.
// Cybersécurité : uniquement des missions défensives, sur des systèmes que l'on possède ou en laboratoire.
const M = [];
const add = (track, list) => list.forEach(m => M.push({ ...track, ...m }));

/* ── Lycée ── */
add({ level: 'lycee', programme: null, specialite: null }, [
  { id: 'ly-audit-comptes', title: 'Audit des comptes de ma famille', duration: '1 semaine', tools: ['Have I Been Pwned', 'gestionnaire de mots de passe (Bitwarden)', 'paramètres de sécurité des comptes'],
    client: 'Ta famille te demande de vérifier si ses comptes en ligne (messagerie, réseaux sociaux, Mobile Money) sont bien protégés.',
    tasks: ['Lister 5 comptes importants (avec l\'accord de chaque personne, sans jamais noter de mot de passe)', 'Vérifier pour chaque adresse e-mail si elle apparaît dans une fuite connue (haveibeenpwned.com)', 'Vérifier si la double authentification est activée et l\'activer avec la personne si possible', 'Proposer une méthode de phrase de passe et un gestionnaire de mots de passe'],
    deliverables: ['Un tableau : compte, fuite oui/non, double authentification avant/après', 'Une fiche conseil d\'une page, rédigée pour un adulte non spécialiste'],
    rubric: [['Tableau complet et sans aucun mot de passe écrit', 6], ['Actions réellement menées (2FA activée, fuite traitée)', 6], ['Fiche claire, juste et utile pour un adulte', 6], ['Orthographe et présentation', 2]] },
  { id: 'ly-infox', title: 'Enquête : vrai ou faux sur une information virale', duration: '1 semaine', tools: ['recherche d\'image inversée (Google Lens, TinEye)', 'sites de vérification (AFP Factuel)', 'métadonnées d\'une image'],
    client: 'Le CDI du lycée prépare une exposition sur les infox et te charge d\'une enquête complète sur une information qui a circulé sur WhatsApp ou TikTok.',
    tasks: ['Choisir une information virale récente (image, vidéo ou message)', 'Retrouver la source d\'origine et la date de première publication', 'Utiliser au moins deux méthodes de vérification (recherche inversée, recoupement de médias, analyse des détails)', 'Conclure : vrai, faux, trompeur ou impossible à établir, en justifiant'],
    deliverables: ['Une affiche A4 pour l\'exposition (capture de l\'info + verdict + 3 indices)', 'Un carnet d\'enquête : étapes suivies, liens consultés, captures'],
    rubric: [['Source d\'origine retrouvée et datée', 5], ['Deux méthodes de vérification correctement utilisées', 6], ['Verdict justifié par des preuves', 5], ['Affiche lisible et percutante', 4]] },
  { id: 'ly-donnees-cantine', title: 'Analyser les données de la cantine', duration: '2 semaines', tools: ['tableur (LibreOffice Calc ou Excel)', 'Python avec pandas (facultatif)', 'graphiques'],
    client: 'L\'intendance veut réduire le gaspillage à la cantine et te confie un fichier des repas servis et des restes pesés sur un mois.',
    tasks: ['Construire un fichier CSV de 20 jours minimum (relevés réels ou fournis par l\'enseignant)', 'Calculer le gaspillage moyen par repas et par jour de la semaine', 'Produire deux graphiques qui répondent chacun à une question précise', 'Proposer deux actions concrètes appuyées sur les chiffres'],
    deliverables: ['Le fichier de données et le fichier de calculs', 'Une note d\'une page à l\'intendance avec les deux graphiques'],
    rubric: [['Données propres et bien organisées', 5], ['Calculs justes (moyennes, comparaisons)', 5], ['Graphiques adaptés, titrés et lisibles', 5], ['Propositions argumentées par les chiffres', 5]] }
]);

/* ── BTS ── */
add({ level: 'superieur', programme: 'bts', specialite: 'cyber' }, [
  { id: 'bts-cyber-pme', title: 'Sécuriser le réseau d\'une PME de 15 postes', duration: '3 semaines', tools: ['Cisco Packet Tracer ou GNS3', 'pfSense', 'Debian', 'Wireshark'],
    client: 'Une agence de transit d\'Abidjan (15 postes, 1 serveur de fichiers, Wi-Fi ouvert aux clients) a subi une infection par rançongiciel. Elle vous demande de reconstruire un réseau plus sûr.',
    tasks: ['Faire l\'inventaire des équipements et des flux nécessaires au métier', 'Proposer un plan d\'adressage en VLAN (administratif, serveurs, Wi-Fi invités)', 'Écrire et tester en laboratoire les règles du pare-feu (tout est interdit sauf le nécessaire)', 'Mettre en place une sauvegarde 3-2-1 du serveur de fichiers et tester une restauration'],
    deliverables: ['Schéma réseau avant/après', 'Fichier de configuration du pare-feu commenté', 'Procédure de restauration testée, avec captures', 'Note de synthèse de 2 pages pour le gérant'],
    rubric: [['Segmentation VLAN cohérente avec les besoins', 5], ['Règles de filtrage minimales et testées', 5], ['Sauvegarde et restauration réellement prouvées', 5], ['Note au gérant compréhensible et priorisée', 3], ['Qualité de la documentation technique', 2]] },
  { id: 'bts-cyber-ad', title: 'Durcir l\'annuaire Active Directory d\'un lycée', duration: '2 semaines', tools: ['Windows Server', 'PingCastle (rapport)', 'stratégies de groupe (GPO)', 'LAPS'],
    client: 'Le lycée technique de la ville gère 600 comptes dans un Active Directory installé il y a 8 ans. Le proviseur veut savoir s\'il est solide.',
    tasks: ['Monter en laboratoire un domaine représentatif (comptes, groupes, postes)', 'Lancer un audit PingCastle et interpréter les 5 risques les plus graves', 'Corriger par GPO : politique de mots de passe, comptes inactifs, administrateurs locaux (LAPS)', 'Relancer l\'audit et comparer les scores'],
    deliverables: ['Rapports d\'audit avant et après', 'Liste des GPO appliquées avec leur justification', 'Plan d\'action pour le lycée réel, classé par priorité'],
    rubric: [['Laboratoire réaliste et fonctionnel', 4], ['Interprétation juste des risques', 5], ['Corrections appliquées et vérifiées', 6], ['Plan d\'action priorisé et réaliste', 5]] }
]);
add({ level: 'superieur', programme: 'bts', specialite: 'iadata' }, [
  { id: 'bts-data-ventes', title: 'Tableau de bord des ventes d\'une boutique', duration: '2 semaines', tools: ['Excel ou LibreOffice Calc', 'Python (pandas)', 'Power BI ou Looker Studio'],
    client: 'Une boutique de téléphonie à Yopougon vous transmet 6 mois de ventes (export de caisse en CSV, avec doublons et erreurs de saisie).',
    tasks: ['Nettoyer le fichier : doublons, dates, montants, noms de produits', 'Calculer chiffre d\'affaires, panier moyen et top 10 des produits par mois', 'Construire un tableau de bord d\'une page', 'Repérer une anomalie (vente, stock ou saisie) et l\'expliquer'],
    deliverables: ['Script ou classeur de nettoyage, reproductible', 'Tableau de bord (fichier + capture)', 'Note d\'une page au gérant : 3 constats, 2 recommandations'],
    rubric: [['Nettoyage complet et documenté', 5], ['Indicateurs justes', 5], ['Tableau de bord lisible et utile', 5], ['Anomalie trouvée et expliquée', 3], ['Note au gérant', 2]] },
  { id: 'bts-data-collecte', title: 'Automatiser la collecte des notes d\'un établissement', duration: '2 semaines', tools: ['Python', 'openpyxl', 'SQLite'],
    client: 'Le secrétariat reçoit chaque trimestre 40 fichiers Excel de notes, tous un peu différents, et les recopie à la main.',
    tasks: ['Analyser 5 fichiers d\'exemple et lister leurs différences', 'Écrire un script qui lit tous les fichiers d\'un dossier et alimente une base SQLite', 'Gérer les erreurs (colonne manquante, note hors de 0 à 20) dans un rapport', 'Produire les moyennes par classe et par matière'],
    deliverables: ['Script commenté et testé', 'Base SQLite remplie', 'Rapport d\'erreurs généré par le script', 'Mode d\'emploi d\'une page pour le secrétariat'],
    rubric: [['Le script traite tous les fichiers fournis', 6], ['Erreurs détectées et signalées', 5], ['Résultats justes', 5], ['Mode d\'emploi utilisable par un non-informaticien', 4]] }
]);
add({ level: 'superieur', programme: 'bts', specialite: 'dev' }, [
  { id: 'bts-dev-rdv', title: 'Application de prise de rendez-vous pour un cabinet', duration: '4 semaines', tools: ['PHP 8 ou Node.js', 'MySQL', 'Git', 'Figma (maquette)'],
    client: 'Un cabinet dentaire de Cocody veut que ses patients réservent en ligne au lieu d\'appeler.',
    tasks: ['Recueillir les besoins (patient, secrétaire, dentiste) sous forme de user stories', 'Concevoir la base de données (MCD puis tables)', 'Développer réservation, annulation et planning du jour', 'Protéger les formulaires : requêtes préparées, validation, mots de passe hachés'],
    deliverables: ['Dépôt Git avec historique propre', 'Application qui fonctionne en local', 'MCD et dictionnaire de données', 'Vidéo de démonstration de 3 minutes'],
    rubric: [['Fonctionnalités demandées opérationnelles', 6], ['Modèle de données correct', 4], ['Sécurité des formulaires et des comptes', 4], ['Qualité du code et des commits', 3], ['Démonstration claire', 3]] },
  { id: 'bts-dev-bug', title: 'Reprendre une application et corriger 10 tickets', duration: '2 semaines', tools: ['Git', 'tests automatisés', 'gestionnaire de tickets (GitHub Issues)'],
    client: 'Vous rejoignez une petite équipe qui maintient l\'application de gestion de stock d\'une coopérative. L\'ancien développeur est parti.',
    tasks: ['Installer le projet en suivant (et en corrigeant) le README', 'Reproduire et corriger 10 tickets (bugs et petites évolutions) fournis par l\'enseignant', 'Écrire un test automatisé pour chaque bug corrigé', 'Ouvrir une demande de fusion par ticket, avec description'],
    deliverables: ['Lien du dépôt avec les branches et demandes de fusion', 'README mis à jour', 'Journal de bord : temps passé et difficultés par ticket'],
    rubric: [['Tickets corrigés et vérifiés', 8], ['Un test par correction', 5], ['Demandes de fusion bien rédigées', 4], ['Journal de bord honnête et précis', 3]] }
]);

/* ── Licence ── */
add({ level: 'superieur', programme: 'licence', specialite: 'cyber' }, [
  { id: 'lic-cyber-crypto', title: 'Évaluer la cryptographie d\'une application', duration: '3 semaines', tools: ['openssl', 'Python (cryptography)', 'testssl.sh', 'bandit'],
    client: 'Une start-up de paiement mobile vous confie le code de son serveur et vous demande si ses choix cryptographiques sont solides.',
    tasks: ['Repérer dans le code fourni tous les usages de cryptographie (hachage, chiffrement, signature, aléatoire)', 'Évaluer chaque usage par rapport aux recommandations ANSSI', 'Tester la configuration TLS du serveur de test avec testssl.sh', 'Corriger les deux défauts les plus graves et prouver la correction'],
    deliverables: ['Tableau des usages : algorithme, rôle, verdict, recommandation', 'Rapport testssl commenté', 'Correctifs (diff) et tests associés'],
    rubric: [['Inventaire complet des usages', 4], ['Évaluation juste et argumentée', 6], ['Analyse TLS correcte', 4], ['Correctifs efficaces et testés', 6]] },
  { id: 'lic-cyber-web', title: 'Audit de sécurité d\'une application web d\'école', duration: '3 semaines', tools: ['OWASP ZAP', 'Burp Suite Community', 'navigateur et outils de développement', 'DVWA ou application fournie'],
    client: 'Une école privée héberge un petit portail de notes. Elle autorise un audit uniquement sur sa copie de test installée dans votre laboratoire.',
    tasks: ['Cartographier l\'application (pages, paramètres, rôles)', 'Tester les 5 risques OWASP les plus pertinents, sur la copie de laboratoire seulement', 'Évaluer chaque vulnérabilité trouvée (gravité, impact, preuve)', 'Proposer la correction précise dans le code'],
    deliverables: ['Rapport d\'audit professionnel (synthèse dirigeants + détail technique)', 'Preuves (captures) pour chaque vulnérabilité', 'Plan de correction priorisé'],
    rubric: [['Méthode et périmètre respectés', 4], ['Vulnérabilités réelles, prouvées et bien évaluées', 7], ['Corrections précises et justes', 5], ['Qualité du rapport', 4]] }
]);
add({ level: 'superieur', programme: 'licence', specialite: 'iadata' }, [
  { id: 'lic-data-churn', title: 'Prédire les désabonnements d\'un opérateur', duration: '4 semaines', tools: ['Python', 'pandas', 'scikit-learn', 'Jupyter'],
    client: 'Un fournisseur d\'accès Internet perd des abonnés chaque mois et veut savoir lesquels risquent de partir pour les rappeler à temps.',
    tasks: ['Explorer le jeu de données fourni (abonnés anonymisés) et formuler 3 hypothèses', 'Préparer les données : valeurs manquantes, encodage, séparation entraînement/test', 'Comparer au moins 3 modèles avec une métrique choisie et justifiée', 'Expliquer les variables qui comptent le plus et ce que l\'opérateur peut en faire'],
    deliverables: ['Notebook propre et ré-exécutable', 'Rapport de 4 pages pour la direction commerciale', 'Modèle sauvegardé et fiche d\'utilisation'],
    rubric: [['Exploration et hypothèses pertinentes', 4], ['Préparation sans fuite de données', 5], ['Comparaison rigoureuse des modèles', 5], ['Interprétation utile au métier', 4], ['Reproductibilité', 2]] },
  { id: 'lic-data-enquete', title: 'Étude statistique : l\'usage du numérique par les étudiants', duration: '3 semaines', tools: ['Google Forms ou LimeSurvey', 'R ou Python', 'tests statistiques'],
    client: 'Le service de la vie étudiante veut mesurer l\'accès des étudiants à un ordinateur et à Internet pour adapter ses salles.',
    tasks: ['Construire un questionnaire anonyme et le faire valider', 'Recueillir au moins 80 réponses', 'Décrire les résultats et tester 2 relations (ex : filière et équipement)', 'Discuter les limites : échantillon, biais, non-réponses'],
    deliverables: ['Questionnaire et données anonymisées', 'Script d\'analyse', 'Rapport avec graphiques et conclusions prudentes'],
    rubric: [['Questionnaire bien construit et anonyme', 4], ['Statistiques descriptives justes', 5], ['Tests appropriés et bien interprétés', 6], ['Limites et biais discutés', 5]] }
]);
add({ level: 'superieur', programme: 'licence', specialite: 'dev' }, [
  { id: 'lic-dev-api', title: 'API d\'une application de covoiturage étudiant', duration: '4 semaines', tools: ['Node.js ou Django', 'PostgreSQL', 'OpenAPI', 'tests automatisés'],
    client: 'L\'association des étudiants veut une application de covoiturage entre le campus et les quartiers. Vous livrez l\'API, une autre équipe fera l\'application mobile.',
    tasks: ['Rédiger le contrat d\'API (OpenAPI) avec l\'équipe mobile (simulée par l\'enseignant)', 'Implémenter comptes, trajets, réservations et notation', 'Sécuriser : authentification, droits par ressource, limitation de débit', 'Couvrir les règles métier par des tests (places restantes, annulation)'],
    deliverables: ['Spécification OpenAPI', 'Code de l\'API avec tests', 'Collection de requêtes (curl ou Postman) pour l\'équipe mobile'],
    rubric: [['Contrat d\'API clair et respecté', 4], ['Fonctionnalités complètes', 5], ['Sécurité et contrôle d\'accès', 5], ['Tests des règles métier', 4], ['Qualité du code', 2]] },
  { id: 'lic-dev-refacto', title: 'Refonte d\'un code hérité', duration: '3 semaines', tools: ['Git', 'tests de non-régression', 'outil d\'analyse de code (SonarLint)'],
    client: 'Une mutuelle utilise depuis 10 ans un script de 2 000 lignes qui calcule les remboursements. Personne n\'ose plus y toucher.',
    tasks: ['Écrire des tests de caractérisation qui figent le comportement actuel', 'Découper le code en fonctions et modules lisibles', 'Supprimer les duplications et les nombres magiques', 'Mesurer avant/après : complexité, couverture de tests'],
    deliverables: ['Dépôt Git avec un commit par étape de refonte', 'Rapport de mesures avant/après', 'Document d\'architecture d\'une page'],
    rubric: [['Tests de caractérisation solides', 6], ['Refonte sans changement de comportement', 6], ['Lisibilité nettement améliorée', 5], ['Mesures et rapport', 3]] }
]);

/* ── BUT ── */
add({ level: 'superieur', programme: 'but', specialite: 'cyber' }, [
  { id: 'but-cyber-soc', title: 'Monter une supervision de sécurité (mini-SOC)', duration: '4 semaines', tools: ['Wazuh ou Elastic', 'Suricata', 'syslog', 'machines virtuelles'],
    client: 'Une clinique privée veut être alertée en cas d\'attaque sur ses serveurs, sans attendre qu\'un employé remarque un problème.',
    tasks: ['Déployer en laboratoire un SIEM et y raccorder 3 machines (Linux, Windows, pare-feu)', 'Écrire 5 règles de détection (force brute, nouvel administrateur, connexion hors horaires…)', 'Rejouer des scénarios de test pour déclencher chaque règle', 'Rédiger la fiche réflexe de l\'analyste pour chaque alerte'],
    deliverables: ['Architecture du SOC', 'Règles de détection exportées', 'Preuves de déclenchement (captures)', '5 fiches réflexes'],
    rubric: [['Plateforme fonctionnelle et raccordée', 5], ['Règles pertinentes et sans faux positifs excessifs', 6], ['Tests prouvés', 5], ['Fiches réflexes actionnables', 4]] },
  { id: 'but-cyber-pca', title: 'Plan de continuité informatique d\'une mairie', duration: '3 semaines', tools: ['analyse d\'impact (BIA)', 'sauvegardes Veeam ou Borg', 'exercice sur table'],
    client: 'Une mairie dépend de son informatique pour l\'état civil. Une panne de 3 jours l\'an dernier a bloqué les actes de naissance.',
    tasks: ['Identifier les services essentiels et leurs durées d\'interruption tolérables (RTO, RPO)', 'Proposer l\'architecture de sauvegarde et de reprise', 'Tester une restauration complète d\'un service en laboratoire et la chronométrer', 'Animer un exercice sur table avec la classe jouant les agents municipaux'],
    deliverables: ['Analyse d\'impact', 'Plan de continuité et de reprise', 'Compte rendu de test chronométré', 'Retour d\'expérience de l\'exercice'],
    rubric: [['Analyse d\'impact juste', 5], ['Solution adaptée aux moyens d\'une mairie', 5], ['Restauration réellement testée', 6], ['Exercice et retour d\'expérience', 4]] }
]);
add({ level: 'superieur', programme: 'but', specialite: 'iadata' }, [
  { id: 'but-data-pipeline', title: 'Chaîne de données pour une coopérative agricole', duration: '4 semaines', tools: ['Python', 'PostgreSQL', 'Metabase', 'cron'],
    client: 'Une coopérative de cacao reçoit chaque semaine les pesées de ses 300 planteurs par SMS et dans des fichiers Excel. Elle veut un suivi fiable.',
    tasks: ['Concevoir le modèle de données (planteurs, livraisons, qualités, paiements)', 'Écrire le script d\'import automatique et ses contrôles de qualité', 'Planifier l\'exécution hebdomadaire et journaliser les erreurs', 'Construire un tableau de bord pour le responsable'],
    deliverables: ['Schéma de la base', 'Script d\'import avec contrôles', 'Tableau de bord', 'Documentation d\'exploitation'],
    rubric: [['Modèle de données correct', 4], ['Import fiable et contrôlé', 6], ['Automatisation et journalisation', 4], ['Tableau de bord utile', 4], ['Documentation', 2]] },
  { id: 'but-data-ml', title: 'Prévoir la fréquentation d\'un service', duration: '3 semaines', tools: ['Python', 'pandas', 'scikit-learn', 'séries temporelles'],
    client: 'Le restaurant universitaire jette chaque jour des repas en trop. Il veut prévoir le nombre de couverts du lendemain.',
    tasks: ['Analyser l\'historique fourni (jours, vacances, examens, météo)', 'Construire une prévision simple de référence (moyenne du même jour)', 'Entraîner un modèle et comparer son erreur à la référence', 'Traduire le gain en repas économisés par mois'],
    deliverables: ['Notebook d\'analyse', 'Comparaison des modèles (erreur moyenne)', 'Note d\'une page au gestionnaire'],
    rubric: [['Analyse de l\'historique', 4], ['Référence et validation temporelle correctes', 6], ['Modèle meilleur que la référence', 5], ['Traduction en gain concret', 5]] }
]);
add({ level: 'superieur', programme: 'but', specialite: 'dev' }, [
  { id: 'but-dev-mobile', title: 'Application mobile de suivi de colis', duration: '5 semaines', tools: ['Flutter ou React Native', 'Firebase ou API REST', 'Figma', 'Git'],
    client: 'Une entreprise de livraison à moto veut que ses clients suivent leur colis et que les livreurs confirment la remise par photo.',
    tasks: ['Maquetter les écrans client et livreur et les faire valider', 'Développer le suivi en temps réel et la confirmation par photo', 'Gérer le mode hors connexion (réseau instable)', 'Tester sur un vrai téléphone Android d\'entrée de gamme'],
    deliverables: ['Maquettes', 'Application installable (APK)', 'Dépôt Git', 'Rapport de tests sur appareil réel'],
    rubric: [['Maquettes validées et respectées', 3], ['Fonctionnalités opérationnelles', 7], ['Robustesse hors connexion', 4], ['Tests sur appareil réel', 4], ['Qualité du code', 2]] },
  { id: 'but-dev-ci', title: 'Mettre un projet en intégration continue', duration: '2 semaines', tools: ['GitHub Actions ou GitLab CI', 'Docker', 'tests automatisés', 'analyse de dépendances'],
    client: 'Une agence web livre ses sites à la main par FTP et casse régulièrement la production.',
    tasks: ['Conteneuriser l\'application fournie', 'Écrire une chaîne CI : installation, tests, analyse de sécurité des dépendances', 'Ajouter un déploiement automatique vers un environnement de test', 'Montrer qu\'une erreur bloque bien la livraison'],
    deliverables: ['Dockerfile et fichier de CI', 'Historique d\'exécutions (une réussie, une bloquée)', 'Guide d\'une page pour l\'équipe'],
    rubric: [['Conteneur fonctionnel et léger', 4], ['Chaîne CI complète', 6], ['Déploiement automatique', 4], ['Blocage prouvé sur erreur', 4], ['Guide', 2]] }
]);

/* ── Bachelor ── */
add({ level: 'superieur', programme: 'bachelor', specialite: 'cyber' }, [
  { id: 'bac-cyber-sensib', title: 'Campagne de sensibilisation pour une banque', duration: '3 semaines', tools: ['plateforme de simulation d\'hameçonnage (Gophish, en interne)', 'Canva', 'questionnaire'],
    client: 'Une agence bancaire de 40 employés veut réduire les clics sur les courriels piégés, demande de la direction et du responsable sécurité à l\'appui.',
    tasks: ['Mesurer le niveau de départ par un questionnaire anonyme', 'Concevoir un programme de 4 semaines (affiches, mini-formation, quiz)', 'Concevoir une simulation d\'hameçonnage éthique, validée par écrit par la direction (sur une classe ou un laboratoire)', 'Mesurer l\'évolution et présenter les résultats'],
    deliverables: ['Plan de campagne', 'Supports (affiches, mini-formation)', 'Résultats avant/après', 'Présentation de 10 minutes à la direction'],
    rubric: [['Diagnostic de départ', 3], ['Supports clairs et adaptés au public', 6], ['Simulation éthique et encadrée', 4], ['Mesure des résultats', 4], ['Présentation', 3]] },
  { id: 'bac-cyber-conformite', title: 'Mise en conformité protection des données d\'une PME', duration: '3 semaines', tools: ['registre des traitements', 'loi ivoirienne 2013-450 et RGPD', 'ARTCI'],
    client: 'Une agence de recrutement conserve des milliers de CV sans règle. Un candidat a demandé la suppression de ses données.',
    tasks: ['Établir le registre des traitements', 'Définir les durées de conservation et la procédure d\'exercice des droits', 'Repérer les mesures de sécurité manquantes', 'Rédiger la réponse au candidat'],
    deliverables: ['Registre des traitements', 'Politique de conservation', 'Plan d\'actions sécurité', 'Courrier de réponse au candidat'],
    rubric: [['Registre complet et juste', 6], ['Durées et procédure conformes', 5], ['Mesures de sécurité pertinentes', 5], ['Courrier clair et conforme', 4]] }
]);
add({ level: 'superieur', programme: 'bachelor', specialite: 'iadata' }, [
  { id: 'bac-data-marketing', title: 'Analyse d\'audience et recommandations marketing', duration: '3 semaines', tools: ['Google Analytics (compte de démonstration)', 'Looker Studio', 'tableur'],
    client: 'Une marque de cosmétiques locale vend en ligne mais convertit peu. Elle vous ouvre son compte d\'analyse d\'audience.',
    tasks: ['Analyser le parcours des visiteurs (sources, pages, abandons)', 'Identifier les 3 points de perte les plus coûteux', 'Construire un tableau de bord mensuel', 'Proposer 3 tests A/B chiffrés'],
    deliverables: ['Tableau de bord partagé', 'Diagnostic de 3 pages', 'Plan de tests avec objectifs chiffrés'],
    rubric: [['Analyse du parcours juste', 5], ['Points de perte bien identifiés', 5], ['Tableau de bord utile', 5], ['Tests A/B pertinents et mesurables', 5]] },
  { id: 'bac-data-ia', title: 'Automatiser un service client avec l\'IA, sans risque', duration: '3 semaines', tools: ['assistant IA (API)', 'outil no-code (n8n ou Make)', 'tableur'],
    client: 'Une agence de voyages reçoit 200 messages WhatsApp par jour, toujours les mêmes questions.',
    tasks: ['Classer 100 messages réels anonymisés par type de demande', 'Concevoir un assistant qui répond aux 3 demandes les plus fréquentes', 'Prévoir le passage à un humain et ce que l\'IA ne doit jamais faire (paiement, données personnelles)', 'Tester sur 30 cas et mesurer le taux de bonnes réponses'],
    deliverables: ['Analyse des demandes', 'Scénario de l\'assistant et consignes', 'Résultats des tests', 'Charte d\'usage pour l\'agence'],
    rubric: [['Analyse des demandes', 4], ['Assistant fonctionnel', 5], ['Garde-fous et passage à l\'humain', 6], ['Tests et mesure honnêtes', 5]] }
]);
add({ level: 'superieur', programme: 'bachelor', specialite: 'dev' }, [
  { id: 'bac-dev-ecommerce', title: 'Boutique en ligne avec paiement Mobile Money', duration: '4 semaines', tools: ['WooCommerce ou Shopify', 'passerelle de paiement en mode test (CinetPay, PayDunya)', 'Figma'],
    client: 'Une créatrice de mode d\'Abidjan vend sur Instagram et veut une vraie boutique en ligne, payable par Mobile Money.',
    tasks: ['Recueillir le besoin et maquetter les pages clés', 'Mettre en place la boutique et le catalogue', 'Brancher le paiement en mode test et vérifier tous les cas (réussi, refusé, abandonné)', 'Former la cliente à l\'ajout de produits'],
    deliverables: ['Maquettes', 'Boutique en ligne (environnement de test)', 'Rapport de tests de paiement', 'Guide de 2 pages pour la cliente'],
    rubric: [['Boutique conforme au besoin', 6], ['Paiement testé dans tous les cas', 5], ['Expérience mobile soignée', 4], ['Guide et formation', 5]] },
  { id: 'bac-dev-vibe', title: 'Prototype en vibe coding pour une start-up', duration: '2 semaines', tools: ['assistant de code IA', 'Git', 'tests', 'déploiement (Vercel ou Render)'],
    client: 'Une start-up veut tester une idée (réservation de terrains de foot) devant des investisseurs dans 15 jours.',
    tasks: ['Écrire les spécifications courtes données à l\'IA', 'Construire le prototype avec un assistant de code, en relisant chaque modification', 'Vérifier la sécurité minimale : secrets, validation, comptes', 'Tenir un journal : ce que l\'IA a bien fait, ce qu\'il a fallu corriger'],
    deliverables: ['Prototype déployé', 'Dépôt Git', 'Journal de vibe coding', 'Démonstration de 5 minutes'],
    rubric: [['Prototype fonctionnel', 6], ['Relecture et corrections prouvées', 5], ['Sécurité minimale assurée', 5], ['Journal et démonstration', 4]] }
]);

/* ── Master ── */
add({ level: 'superieur', programme: 'master', specialite: 'cyber' }, [
  { id: 'mas-cyber-crise', title: 'Gérer une crise cyber : exercice grandeur nature', duration: '3 semaines', tools: ['chronologie d\'incident', 'Velociraptor ou KAPE (en laboratoire)', 'plan de communication de crise'],
    client: 'Un groupe de distribution découvre ses serveurs chiffrés un lundi matin. Votre équipe joue la cellule de crise ; l\'enseignant joue les événements.',
    tasks: ['Organiser la cellule : rôles, main courante, décisions', 'Analyser les traces fournies et reconstituer la chronologie de l\'attaque', 'Décider : isolement, reprise, communication, plainte, déclaration à l\'autorité', 'Rédiger le retour d\'expérience et le plan de remédiation'],
    deliverables: ['Main courante horodatée', 'Chronologie de l\'attaque avec preuves', 'Communiqués (interne, clients, presse)', 'Retour d\'expérience'],
    rubric: [['Organisation et décisions tracées', 5], ['Analyse technique juste', 6], ['Communication adaptée à chaque public', 4], ['Retour d\'expérience et remédiation', 5]] },
  { id: 'mas-cyber-iso', title: 'Feuille de route ISO 27001 pour un opérateur', duration: '4 semaines', tools: ['ISO 27001 / 27002', 'EBIOS Risk Manager', 'tableur de risques'],
    client: 'Un opérateur de paiement doit être certifié ISO 27001 dans 18 mois pour garder un partenaire bancaire.',
    tasks: ['Définir le périmètre du système de management', 'Mener une analyse de risques EBIOS RM simplifiée', 'Évaluer l\'écart avec les 93 mesures de l\'annexe A', 'Construire une feuille de route chiffrée sur 18 mois'],
    deliverables: ['Note de périmètre', 'Analyse de risques', 'Déclaration d\'applicabilité', 'Feuille de route et budget'],
    rubric: [['Périmètre et analyse de risques', 6], ['Analyse d\'écart rigoureuse', 5], ['Feuille de route réaliste et chiffrée', 6], ['Présentation au comité de direction', 3]] }
]);
add({ level: 'superieur', programme: 'master', specialite: 'iadata' }, [
  { id: 'mas-data-rag', title: 'Assistant documentaire (RAG) pour une administration', duration: '5 semaines', tools: ['Python', 'base vectorielle (pgvector, Qdrant)', 'API de modèle de langage', 'évaluation (RAGAS)'],
    client: 'Une administration publique veut que ses agents trouvent en quelques secondes la bonne procédure dans 2 000 pages de textes internes.',
    tasks: ['Construire la chaîne : découpage, vectorisation, recherche, génération avec citations', 'Créer un jeu de 50 questions avec réponses de référence', 'Mesurer la qualité (pertinence, fidélité aux sources) et améliorer', 'Traiter les risques : confidentialité, hallucinations, droits d\'accès'],
    deliverables: ['Code de la chaîne RAG', 'Jeu d\'évaluation et résultats', 'Analyse de risques', 'Démonstration'],
    rubric: [['Chaîne fonctionnelle avec citations', 6], ['Évaluation rigoureuse', 6], ['Améliorations mesurées', 4], ['Risques traités', 4]] },
  { id: 'mas-data-mlops', title: 'Mettre un modèle en production et le surveiller', duration: '4 semaines', tools: ['MLflow', 'Docker', 'FastAPI', 'Evidently'],
    client: 'Une microfinance a un modèle de score de crédit qui marche dans un notebook mais personne ne sait le mettre en service.',
    tasks: ['Versionner données, code et modèle', 'Exposer le modèle par une API testée', 'Mettre en place la surveillance de la dérive et des performances', 'Analyser l\'équité du modèle entre groupes et proposer des corrections'],
    deliverables: ['Dépôt avec suivi MLflow', 'API conteneurisée', 'Tableau de bord de surveillance', 'Rapport d\'équité'],
    rubric: [['Traçabilité complète', 4], ['API robuste et testée', 5], ['Surveillance de la dérive', 5], ['Analyse d\'équité sérieuse', 6]] }
]);
add({ level: 'superieur', programme: 'master', specialite: 'dev' }, [
  { id: 'mas-dev-archi', title: 'Architecture d\'une plateforme à forte charge', duration: '5 semaines', tools: ['diagrammes C4', 'Kubernetes ou Docker Compose', 'k6 (tests de charge)', 'observabilité (Grafana)'],
    client: 'La plateforme d\'inscription au concours national s\'effondre chaque année le jour de l\'ouverture (200 000 candidats en 48 h).',
    tasks: ['Analyser le besoin et estimer la charge', 'Proposer une architecture (C4) et justifier chaque choix', 'Construire un prototype et le soumettre à un test de charge', 'Rédiger les décisions d\'architecture (ADR)'],
    deliverables: ['Dossier d\'architecture', 'Prototype', 'Rapport de test de charge', 'Registre des décisions (ADR)'],
    rubric: [['Estimation de charge réaliste', 4], ['Architecture justifiée', 6], ['Test de charge et analyse', 6], ['Décisions documentées', 4]] },
  { id: 'mas-dev-agents', title: 'Équipe d\'agents IA pour la revue de code', duration: '4 semaines', tools: ['API de modèle de langage', 'GitHub Actions', 'analyse statique', 'jeu de tests'],
    client: 'Une ESN veut accélérer ses revues de code sans laisser passer de failles.',
    tasks: ['Concevoir des agents spécialisés (sécurité, tests, lisibilité) et leur orchestration', 'Les brancher sur les demandes de fusion d\'un dépôt de test', 'Mesurer sur 30 demandes de fusion piégées : détections, faux positifs, coût', 'Définir ce qui reste une décision humaine'],
    deliverables: ['Code des agents et de l\'orchestration', 'Résultats de l\'évaluation', 'Charte d\'usage pour l\'ESN'],
    rubric: [['Conception des agents', 5], ['Intégration fonctionnelle', 5], ['Évaluation chiffrée et honnête', 6], ['Place de l\'humain bien définie', 4]] }
]);

// Texte de consignes du devoir (moins de 4 000 caractères).
function instructions(m) {
  const total = m.rubric.reduce((a, r) => a + r[1], 0);
  return [`**Mission professionnelle** · durée conseillée : ${m.duration}`, '', `**Le client.** ${m.client}`, '', '**Votre travail**', ...m.tasks.map((t, i) => `${i + 1}. ${t}`), '',
    '**À rendre**', ...m.deliverables.map(d => `- ${d}`), '', `**Outils du métier.** ${m.tools.join(', ')}`, '', `**Grille de notation (sur ${total})**`, ...m.rubric.map(r => `- ${r[0]} : ${r[1]} pts`)].join('\n');
}
const pub = m => ({ id: m.id, title: m.title, duration: m.duration, client: m.client, tasks: m.tasks, deliverables: m.deliverables, tools: m.tools, rubric: m.rubric, programme: m.programme, specialite: m.specialite, instructions: instructions(m) });
// Missions d'une classe : lycée → missions lycée ; supérieur → missions de sa filière et de sa spécialité.
function forClass(c) {
  if (!c) return [];
  if (c.level === 'lycee') return M.filter(m => m.level === 'lycee').map(pub);
  return M.filter(m => m.level === 'superieur' && m.specialite === c.specialite && (!c.programme || m.programme === c.programme)).map(pub);
}
module.exports = { MISSIONS: M, forClass, instructions, byId: new Map(M.map(m => [m.id, m])) };
