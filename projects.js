'use strict';
// Projets de soutenance : de vrais projets d'équipe sur plusieurs semaines, comme en entreprise.
// Un client et son existant (avec schéma), un cahier des charges, un environnement de laboratoire, des jalons notés,
// puis une soutenance devant un jury. Un projet par formation (filière × spécialité), du BTS au Master.
// Cybersécurité : uniquement défensif (concevoir, durcir, détecter, reconstruire), en laboratoire ou sur des systèmes autorisés.
const P = [];
const add = p => P.push(p);
const W = (week, title, deliverables, points) => ({ week, title, deliverables, points });

/* ════════════════ CYBERSÉCURITÉ ════════════════ */

add({ id: 'pj-bts-cyber-clinique', programme: 'bts', specialite: 'cyber', title: 'Refaire entièrement le réseau d\'une clinique de 40 lits',
  client: 'Clinique Sainte-Rita, Abidjan (Cocody)', duration: 10, team: '3 à 4 étudiants', figure: 'projet-clinique-existant',
  context: 'La clinique compte 40 lits, un bloc opératoire, un laboratoire d\'analyses, une radiologie et 85 salariés. Son réseau a été monté au fil des années par plusieurs prestataires. En mars, un rançongiciel arrivé par une clé USB a chiffré le serveur de fichiers et le logiciel de gestion des patients pendant 4 jours : les admissions se sont faites sur papier. La direction vous confie la reconstruction complète du réseau, avec un budget de 18 millions de FCFA.',
  existing: ['Réseau à plat 192.168.1.0/24 : postes administratifs, postes médicaux, imprimantes, caméras, Wi-Fi et serveurs dans le même réseau', 'Une box opérateur fait office de routeur et de pare-feu, aucune règle configurée', 'Wi-Fi unique « CLINIQUE » en WPA2-PSK, mot de passe affiché à l\'accueil, utilisé par les patients et le personnel', '1 serveur Windows Server 2012 (fichiers + logiciel patients) sans sauvegarde testée ; 1 NAS de sauvegarde dans la même salle, monté en lecteur réseau', 'Appareils biomédicaux (analyseur du laboratoire, échographe, console de radiologie) sous Windows 7, non mis à jour', 'Accès à distance du prestataire du logiciel patients par TeamViewer, toujours ouvert'],
  requirements: ['Segmenter le réseau en VLAN par usage (administratif, médical, biomédical, serveurs, invités, vidéosurveillance, administration réseau) avec un plan d\'adressage documenté', 'Mettre en place un pare-feu (pfSense ou OPNsense) avec filtrage entre VLAN selon une matrice des flux justifiée', 'Isoler les appareils biomédicaux qui ne peuvent pas être mis à jour : aucun accès Internet, flux limités au strict nécessaire', 'Séparer le Wi-Fi patients (portail captif, isolation des clients) du Wi-Fi personnel (WPA2/WPA3-Entreprise avec authentification RADIUS)', 'Remplacer l\'accès TeamViewer par un VPN nominatif avec double authentification et journalisation', 'Sauvegardes 3-2-1 dont une copie hors ligne ; restauration du logiciel patients testée et chronométrée (objectif : moins de 4 h)', 'Supervision : disponibilité des équipements et alertes (Zabbix ou LibreNMS), journaux centralisés'],
  constraints: ['Budget matériel et licences : 18 millions de FCFA maximum, devis à l\'appui', 'Le bloc opératoire et les urgences ne peuvent pas être coupés plus de 30 minutes : bascule à planifier de nuit', 'Données de santé : confidentialité imposée par la loi ivoirienne 2013-450 sur la protection des données personnelles'],
  lab: ['GNS3 ou EVE-NG (commutateurs, routeur) ou Cisco Packet Tracer pour la maquette', 'pfSense / OPNsense en machine virtuelle', 'Windows Server (AD, NPS/RADIUS) et Debian (FreeRADIUS, Zabbix)', 'Proxmox ou VirtualBox pour héberger le laboratoire'],
  roles: ['Chef de projet (planning, compte rendu au client, budget)', 'Architecte réseau (VLAN, routage, Wi-Fi)', 'Responsable sécurité (pare-feu, VPN, biomédical)', 'Responsable exploitation (sauvegardes, supervision, documentation)'],
  milestones: [
    W(2, 'Audit de l\'existant et analyse des besoins', ['Inventaire des équipements et des flux (tableau)', 'Schéma de l\'existant et liste des risques classés', 'Note de cadrage validée par le client (l\'enseignant)'], 3),
    W(4, 'Architecture cible', ['Schéma cible (VLAN, zones, Wi-Fi, VPN)', 'Plan d\'adressage complet', 'Matrice des flux autorisés entre zones', 'Devis chiffré sous 18 M FCFA'], 4),
    W(7, 'Maquette fonctionnelle', ['Maquette GNS3/Packet Tracer + pare-feu configuré', 'Tests de filtrage : captures prouvant chaque flux autorisé et refusé', 'Wi-Fi invité isolé et Wi-Fi personnel RADIUS en démonstration'], 5),
    W(9, 'Exploitation et continuité', ['Sauvegarde 3-2-1 en place, restauration chronométrée', 'Supervision avec au moins 5 alertes utiles', 'Plan de bascule de nuit (étapes, durée, retour arrière)'], 3),
    W(10, 'Dossier final', ['Dossier technique d\'exploitation (DTE)', 'Procédures : ajout d\'un poste, d\'un appareil biomédical, d\'un compte VPN'], 1)],
  defense: { minutes: 20, questions: 10, plan: ['Le contexte et l\'incident en 2 minutes', 'L\'architecture cible et ses choix', 'Démonstration en direct : un flux refusé, un flux autorisé, la restauration', 'Budget, planning de bascule, risques restants'], jury: ['Pourquoi ne pas avoir mis les appareils biomédicaux dans le VLAN médical ?', 'Que se passe-t-il si le pare-feu tombe en panne pendant une opération ?', 'Comment un nouveau prestataire obtient-il un accès à distance, et comment le lui retire-t-on ?', 'Le rançongiciel revient : qu\'est-ce qui l\'empêche cette fois de chiffrer les sauvegardes ?'] },
  rubric: [['Jalons livrés (audit, architecture, maquette, exploitation, dossier)', 16, 'jalons'], ['Soutenance : clarté, démonstration, réponses au jury', 4, 'soutenance']] });

add({ id: 'pj-lic-cyber-chu', programme: 'licence', specialite: 'cyber', title: 'Sécuriser le réseau d\'un centre hospitalier universitaire',
  client: 'CHU de Bouaké (simulation)', duration: 12, team: '4 étudiants', figure: 'projet-chu-existant',
  context: 'Le CHU accueille 600 lits, 2 200 agents, 300 étudiants en médecine, et héberge le dossier patient informatisé (DPI) de la région. Un audit de l\'autorité de tutelle a classé son niveau de sécurité « insuffisant » après une intrusion : un compte d\'étudiant compromis a servi à parcourir les partages réseau pendant trois semaines sans être détecté. Vous êtes l\'équipe sécurité chargée de concevoir et de prouver, en laboratoire, la nouvelle architecture de défense.',
  existing: ['Réseau de cœur en VLAN mais routage complet entre tous les VLAN (aucun filtrage interne)', 'Active Directory unique pour les agents, les médecins et les étudiants, comptes d\'administration utilisés au quotidien', 'Serveurs du DPI, de la radiologie (PACS) et du laboratoire dans le même VLAN que les postes administratifs', 'Plus de 400 équipements biomédicaux connectés (pompes, moniteurs, imagerie), dont 30 % sous systèmes obsolètes', 'Accès Internet direct depuis tous les postes, pas de proxy ni de filtrage DNS', 'Aucun journal centralisé : l\'intrusion a été découverte par hasard'],
  requirements: ['Architecture par zones de confiance : utilisateurs, étudiants, serveurs critiques (DPI, PACS), biomédical, administration, DMZ, partenaires', 'Filtrage inter-zones sur pare-feu, règles justifiées par une matrice des flux ; segmentation spécifique du biomédical', 'Modèle d\'administration en tiers pour Active Directory (comptes séparés, postes d\'administration dédiés)', 'Accès des étudiants restreint par le contrôle d\'accès réseau (802.1X) à leur zone', 'Proxy et filtrage DNS pour la navigation, journalisés', 'Centralisation des journaux (Wazuh ou ELK) et 8 règles de détection couvrant le scénario d\'intrusion', 'Analyse de risques EBIOS RM simplifiée sur le DPI'],
  constraints: ['Continuité des soins : aucun changement ne doit couper un service clinique sans plan de retour arrière', 'Les constructeurs biomédicaux interdisent l\'installation d\'agents sur leurs appareils', 'Tout est démontré en laboratoire : aucune action sur un réseau réel'],
  lab: ['EVE-NG ou GNS3 (commutateurs, routeurs, pare-feu)', 'pfSense / FortiGate VM (version d\'évaluation)', 'Windows Server (AD, GPO), Debian (FreeRADIUS, Squid, Unbound)', 'Wazuh ou Elastic pour la détection'],
  roles: ['Chef de projet et analyse de risques', 'Architecte réseau et segmentation', 'Identités et Active Directory', 'Détection et réponse (SOC)'],
  milestones: [
    W(2, 'Cadrage et analyse de risques', ['Note de cadrage et périmètre', 'Analyse EBIOS RM simplifiée : valeurs métier, sources de risque, scénarios stratégiques', 'Reconstitution chronologique de l\'intrusion à partir du récit fourni'], 3),
    W(5, 'Architecture de défense', ['Schéma des zones et des flux', 'Matrice des flux complète', 'Modèle d\'administration en tiers', 'Choix techniques justifiés (et alternatives écartées)'], 4),
    W(9, 'Laboratoire de preuve', ['Maquette fonctionnelle et configurations exportées', 'Preuves de filtrage (flux autorisés et refusés)', '802.1X étudiants opérationnel', 'Rejeu du scénario d\'intrusion : à quelle étape est-il bloqué ou détecté ?'], 6),
    W(11, 'Détection et réponse', ['8 règles de détection testées (captures des alertes)', 'Fiches réflexes de l\'analyste', 'Plan de déploiement par vagues sur 12 mois'], 3)],
  defense: { minutes: 25, questions: 15, plan: ['Le risque principal pour le CHU, en une diapositive', 'Architecture de défense et matrice des flux', 'Démonstration : rejeu de l\'intrusion, blocage et alerte', 'Feuille de route, coûts et risques résiduels'], jury: ['Un moniteur cardiaque doit envoyer ses données au poste de soins : quelle règle écrivez-vous ?', 'Pourquoi un étudiant en médecine ne peut-il pas accéder au DPI depuis son portable ?', 'Votre SIEM reçoit 50 000 événements par jour : comment évitez-vous la noyade dans les alertes ?', 'Quel est le risque résiduel que vous jugez le plus grave, et pourquoi l\'acceptez-vous ?'] },
  rubric: [['Jalons (risques, architecture, laboratoire, détection)', 16, 'jalons'], ['Soutenance et démonstration', 4, 'soutenance']] });

add({ id: 'pj-but-cyber-soc', programme: 'but', specialite: 'cyber', title: 'Construire le centre de supervision de sécurité d\'un groupement hospitalier',
  client: 'Groupement de 4 hôpitaux régionaux (simulation)', duration: 12, team: '4 étudiants', figure: 'projet-chu-existant',
  context: 'Quatre hôpitaux régionaux mutualisent leur informatique. Après une attaque par force brute réussie sur le VPN de l\'un d\'eux, le groupement crée un centre de supervision de sécurité (SOC) mutualisé. Vous le construisez de bout en bout : collecte, détection, traitement des alertes, indicateurs et organisation des astreintes.',
  existing: ['Quatre sites reliés par VPN IPsec, chacun avec son pare-feu, son Active Directory et ses serveurs', 'Journaux conservés localement 7 jours, jamais consultés', 'Une seule personne d\'astreinte pour toute l\'informatique du groupement', 'Pas d\'inventaire à jour des équipements exposés sur Internet'],
  requirements: ['Plateforme SIEM (Wazuh ou Elastic) collectant pare-feu, AD, serveurs Linux et VPN de 2 sites simulés', 'Détection réseau (Suricata) sur le lien inter-sites', '12 cas d\'usage de détection documentés (source, logique, sévérité, réponse attendue), cartographiés sur MITRE ATT&CK', 'Rejeu de scénarios pour prouver chaque détection', 'Processus de traitement des alertes : qualification, escalade, clôture, avec un outil de tickets (TheHive ou GLPI)', 'Tableau de bord d\'indicateurs (délai de détection, délai de traitement, faux positifs)'],
  constraints: ['Conservation des journaux : 6 mois minimum, accès tracé', 'Le SOC ne doit jamais devenir le point faible : comptes nominatifs, double authentification, sauvegarde de la configuration'],
  lab: ['Proxmox ou VirtualBox (8 à 10 machines virtuelles)', 'Wazuh / Elastic, Suricata, TheHive ou GLPI', 'Windows Server, Debian, pfSense'],
  roles: ['Chef de projet et processus', 'Ingénieur plateforme (SIEM, collecte)', 'Ingénieur détection (règles, ATT&CK)', 'Analyste (scénarios, fiches, indicateurs)'],
  milestones: [
    W(3, 'Conception du SOC', ['Architecture de collecte et dimensionnement (événements par seconde, stockage sur 6 mois)', 'Liste des 12 cas d\'usage priorisés', 'Organisation : niveaux, astreintes, escalade'], 4),
    W(7, 'Plateforme et collecte', ['Plateforme installée, 2 sites raccordés', 'Preuves de collecte par source', 'Durcissement de la plateforme'], 4),
    W(10, 'Détection prouvée', ['12 règles en production de laboratoire', 'Rejeu de chaque scénario avec capture de l\'alerte', 'Taux de faux positifs mesuré sur 48 h'], 5),
    W(12, 'Exploitation', ['Processus de traitement dans l\'outil de tickets', 'Tableau de bord d\'indicateurs', 'Rapport mensuel type pour la direction'], 3)],
  defense: { minutes: 25, questions: 15, plan: ['Pourquoi un SOC mutualisé', 'Architecture et coûts', 'Démonstration : une attaque rejouée, de l\'alerte à la clôture du ticket', 'Indicateurs et prochaines étapes'], jury: ['Comment détectez-vous une connexion VPN réussie après 200 échecs ?', 'Une règle génère 300 alertes par jour : que faites-vous ?', 'Que se passe-t-il si l\'attaquant efface les journaux de la machine compromise ?'] },
  rubric: [['Jalons (conception, plateforme, détection, exploitation)', 16, 'jalons'], ['Soutenance et démonstration', 4, 'soutenance']] });

add({ id: 'pj-bac-cyber-conformite', programme: 'bachelor', specialite: 'cyber', title: 'Programme de mise en sécurité d\'une polyclinique privée',
  client: 'Polyclinique internationale (simulation), 120 salariés', duration: 10, team: '3 à 4 étudiants', figure: 'projet-clinique-existant',
  context: 'Une polyclinique veut obtenir un contrat avec un grand assureur santé, qui exige un niveau de sécurité prouvé : politique de sécurité, gestion des accès, plan de continuité et sensibilisation mesurée. Vous êtes le cabinet de conseil retenu. Le livrable est un programme complet, de l\'audit à la feuille de route, présenté au comité de direction.',
  existing: ['Aucune politique de sécurité écrite, pas de responsable désigné', 'Comptes partagés entre infirmiers sur les postes de soins', 'Données patients exportées par courriel vers les laboratoires partenaires', 'Prestataires multiples sans clauses de sécurité dans les contrats'],
  requirements: ['Audit de maturité sur un référentiel reconnu (ISO 27002 ou guide d\'hygiène ANSSI), avec preuves', 'Registre des traitements et analyse d\'impact (AIPD) sur le dossier patient', 'Politique de sécurité (PSSI) et 5 procédures opérationnelles', 'Plan de continuité d\'activité pour 3 processus critiques', 'Programme de sensibilisation sur 6 mois, avec indicateurs', 'Feuille de route chiffrée sur 18 mois'],
  constraints: ['Budget annuel de sécurité : 35 millions de FCFA', 'Loi ivoirienne 2013-450 et déclarations auprès de l\'ARTCI', 'Le comité de direction n\'est pas technique : chaque recommandation doit dire son coût, son délai et le risque qu\'elle réduit'],
  lab: ['Référentiels ISO 27001/27002, guide d\'hygiène informatique de l\'ANSSI', 'Tableur de risques, outil de présentation', 'Questionnaires d\'entretien'],
  roles: ['Directeur de mission', 'Auditeur technique', 'Juriste conformité', 'Responsable sensibilisation et communication'],
  milestones: [
    W(3, 'Audit de maturité', ['Grille d\'audit remplie avec preuves', 'Synthèse : 10 écarts majeurs classés'], 4),
    W(6, 'Conformité et risques', ['Registre des traitements', 'AIPD du dossier patient', 'Cartographie des risques'], 4),
    W(9, 'Programme', ['PSSI et procédures', 'Plan de continuité', 'Plan de sensibilisation et indicateurs', 'Feuille de route chiffrée'], 6),
    W(10, 'Restitution', ['Support de comité de direction (10 diapositives maximum)'], 2)],
  defense: { minutes: 20, questions: 10, plan: ['Où en est la polyclinique, en une image', 'Les 5 décisions à prendre maintenant', 'Feuille de route, budget, indicateurs'], jury: ['Le directeur vous dit que la double authentification ralentit les soins : que répondez-vous ?', 'Quelle mesure apporte le plus de réduction de risque pour le moins d\'argent ?'] },
  rubric: [['Jalons (audit, conformité, programme, restitution)', 16, 'jalons'], ['Soutenance devant le comité de direction', 4, 'soutenance']] });

add({ id: 'pj-mas-cyber-reconstruction', programme: 'master', specialite: 'cyber', title: 'Reconstruire et défendre un CHU après une cyberattaque majeure',
  client: 'Centre hospitalier universitaire (simulation), 1 100 lits', duration: 14, team: '4 à 5 étudiants', figure: 'projet-chu-existant',
  context: 'Un dimanche à 3 h, un rançongiciel chiffre 70 % des serveurs du CHU, dont l\'Active Directory et les sauvegardes en ligne. Les urgences passent en mode dégradé, les patients graves sont transférés. Les attaquants exigent une rançon et menacent de publier 400 Go de données de santé. Votre équipe est le prestataire de réponse à incident puis l\'architecte de la reconstruction. Le projet couvre la gestion de crise, l\'investigation, la reconstruction sécurisée et la stratégie à 3 ans.',
  existing: ['Infrastructure héritée : AD unique de 2008, administrateurs de domaine nombreux, comptes de service avec mots de passe permanents', 'Sauvegardes accessibles depuis le domaine, donc chiffrées avec le reste', 'Accès distants des fournisseurs biomédicaux par VPN partagé', 'Artefacts d\'investigation fournis : journaux d\'événements Windows, journaux du pare-feu et du VPN, image mémoire d\'un serveur'],
  requirements: ['Organisation et conduite de la crise sur 72 h (exercice simulé avec main courante)', 'Investigation : vecteur initial, mouvements latéraux, exfiltration, chronologie complète à partir des artefacts', 'Plan de reconstruction en environnement de confiance : nouvelle forêt AD avec modèle en tiers, PAW, LAPS, comptes de service gérés', 'Sauvegardes immuables et isolées, restauration prioritaire des applications vitales (ordre et délais justifiés)', 'Architecture Zero Trust cible pour les accès distants et le biomédical', 'Stratégie de sécurité à 3 ans, budget et indicateurs, présentée à la direction générale et à la tutelle'],
  constraints: ['Ne pas payer la rançon (décision de la direction) : la reprise repose sur votre plan', 'Obligations : notification de la violation de données à l\'autorité dans les délais, information des patients concernés', 'Toute action d\'investigation se fait sur les copies d\'artefacts fournies'],
  lab: ['Proxmox (forêt AD de reconstruction, PAW, serveurs)', 'Outils d\'investigation : Velociraptor ou KAPE, Volatility, Timesketch, Chainsaw / Hayabusa', 'Sauvegarde immuable (Veeam Hardened Repository ou Borg/restic avec stockage objet verrouillé)', 'Méthode EBIOS RM, référentiels ANSSI'],
  roles: ['Directeur de crise et communication', 'Responsable investigation', 'Architecte identités et reconstruction', 'Architecte réseau Zero Trust', 'Gouvernance, budget et conformité'],
  milestones: [
    W(2, 'Exercice de crise (72 h simulées)', ['Main courante horodatée', 'Décisions et arbitrages tracés', 'Communications : interne, patients, presse, autorité'], 3),
    W(5, 'Rapport d\'investigation', ['Chronologie de l\'attaque avec preuves', 'Indicateurs de compromission', 'Cause racine et défaillances de contrôle'], 4),
    W(9, 'Reconstruction en laboratoire', ['Nouvelle forêt AD en tiers, PAW, LAPS', 'Sauvegarde immuable et restauration d\'une application vitale chronométrée', 'Accès distants des fournisseurs en Zero Trust'], 5),
    W(13, 'Stratégie à 3 ans', ['Analyse de risques EBIOS RM', 'Feuille de route, budget, indicateurs', 'Plan de tests annuels (exercices de crise, tests d\'intrusion, restauration)'], 4)],
  defense: { minutes: 30, questions: 20, plan: ['La crise : décisions et erreurs à ne pas reproduire', 'L\'attaque reconstituée', 'Démonstration de la reconstruction', 'Stratégie, budget et engagement de la direction'], jury: ['À quel moment considérez-vous que l\'ancien AD est irrécupérable ?', 'Dans quel ordre redémarrez-vous les applications, et qui l\'a décidé ?', 'Comment prouvez-vous à la tutelle, dans un an, que le CHU est réellement plus sûr ?', 'Votre budget est coupé de moitié : que gardez-vous ?'] },
  rubric: [['Jalons (crise, investigation, reconstruction, stratégie)', 16, 'jalons'], ['Soutenance devant la direction générale', 4, 'soutenance']] });

/* ════════════════ IA & DATA ════════════════ */

add({ id: 'pj-bts-data-urgences', programme: 'bts', specialite: 'iadata', title: 'Tableau de bord d\'activité des urgences d\'un hôpital',
  client: 'Service des urgences d\'un hôpital général (simulation)', duration: 8, team: '3 étudiants', figure: 'projet-urgences-donnees',
  context: 'Le chef des urgences doit justifier auprès de la direction un besoin de personnel supplémentaire la nuit. Il dispose de trois exports bruts : les passages (heure d\'arrivée, de prise en charge, de sortie), le planning du personnel et les transferts vers les autres services. Personne n\'a jamais croisé ces fichiers. Vous construisez la base de données, les indicateurs et le tableau de bord.',
  existing: ['Export CSV des passages sur 12 mois (environ 45 000 lignes), avec doublons et heures manquantes', 'Planning du personnel dans un classeur Excel par mois', 'Transferts saisis à la main, noms de services non normalisés'],
  requirements: ['Nettoyage reproductible des trois sources, journal des corrections', 'Base de données relationnelle (MCD, MLD, script de création, import)', 'Indicateurs : passages par heure et par jour, délai d\'attente avant prise en charge (médiane et 90e percentile), durée de séjour, patients par soignant présent', 'Tableau de bord (Power BI, Looker Studio ou Metabase) pour le chef de service', 'Note argumentée : la nuit manque-t-elle vraiment de personnel ?'],
  constraints: ['Données pseudonymisées : aucun nom, aucune date de naissance complète', 'Le tableau de bord doit se mettre à jour chaque mois sans intervention technique'],
  lab: ['Python (pandas) ou Power Query', 'PostgreSQL ou MySQL', 'Power BI Desktop, Looker Studio ou Metabase'],
  roles: ['Responsable données (nettoyage, base)', 'Responsable indicateurs et tableau de bord', 'Responsable analyse et restitution'],
  milestones: [
    W(2, 'Compréhension et nettoyage', ['Dictionnaire des données', 'Script de nettoyage et journal des anomalies'], 4),
    W(4, 'Base de données', ['MCD et MLD', 'Base créée et alimentée, requêtes de contrôle'], 4),
    W(6, 'Indicateurs et tableau de bord', ['Définition écrite de chaque indicateur', 'Tableau de bord publié'], 5),
    W(8, 'Analyse', ['Note de 3 pages pour la direction, chiffres à l\'appui'], 3)],
  defense: { minutes: 15, questions: 10, plan: ['La question posée', 'Les données et leurs défauts', 'Démonstration du tableau de bord', 'La réponse, et ses limites'], jury: ['Pourquoi la médiane plutôt que la moyenne pour le temps d\'attente ?', 'Que signifie votre indicateur si le planning est incomplet ce mois-là ?'] },
  rubric: [['Jalons (nettoyage, base, tableau de bord, analyse)', 16, 'jalons'], ['Soutenance', 4, 'soutenance']] });

add({ id: 'pj-lic-data-saturation', programme: 'licence', specialite: 'iadata', title: 'Prévoir la saturation des urgences 7 jours à l\'avance',
  client: 'Direction d\'un CHU (simulation)', duration: 12, team: '3 à 4 étudiants', figure: 'projet-urgences-donnees',
  context: 'Chaque année, les urgences du CHU saturent lors des pics de paludisme et de grippe, et les lits manquent. La direction veut une prévision du nombre de passages et d\'hospitalisations à 7 jours, pour rappeler du personnel et libérer des lits à temps. Vous menez le projet comme une équipe de data science : de la donnée au modèle évalué et expliqué.',
  existing: ['3 ans d\'historique quotidien des passages, hospitalisations et motifs', 'Données météo (pluie, température) et calendrier (vacances, fêtes)', 'Bulletins épidémiologiques hebdomadaires du district'],
  requirements: ['Analyse exploratoire : tendance, saisonnalité, effets calendaires, lien avec la pluie', 'Prévision de référence (saisonnière naïve) puis au moins 2 modèles (SARIMA, régression avec variables, gradient boosting)', 'Validation temporelle (fenêtre glissante), erreurs MAE et MAPE par horizon de 1 à 7 jours', 'Intervalles de prévision et alerte de saturation au-delà d\'un seuil', 'Explication des variables qui comptent et des erreurs les plus graves', 'Carnet reproductible et note de décision pour la direction'],
  constraints: ['Une sous-estimation coûte plus cher qu\'une surestimation : la métrique doit en tenir compte', 'Les données de santé restent agrégées par jour, aucune donnée individuelle'],
  lab: ['Python : pandas, statsmodels, scikit-learn, LightGBM', 'JupyterLab, Git'],
  roles: ['Responsable données et exploration', 'Responsable modélisation statistique', 'Responsable apprentissage automatique', 'Responsable évaluation et restitution'],
  milestones: [
    W(3, 'Exploration', ['Carnet d\'exploration et 5 constats chiffrés', 'Jeu de données consolidé'], 4),
    W(7, 'Modèles', ['Référence et 2 modèles', 'Validation temporelle et tableau des erreurs par horizon'], 5),
    W(10, 'Mise en service', ['Script de prévision quotidienne', 'Alerte de saturation testée sur les pics passés'], 4),
    W(12, 'Restitution', ['Note de décision et limites'], 3)],
  defense: { minutes: 20, questions: 10, plan: ['Le problème et son coût', 'Ce que disent les données', 'Les modèles comparés honnêtement', 'L\'alerte en démonstration'], jury: ['Votre modèle bat-il vraiment la prévision naïve à 7 jours ?', 'Que fait votre modèle lors d\'une épidémie qu\'il n\'a jamais vue ?'] },
  rubric: [['Jalons (exploration, modèles, mise en service, restitution)', 16, 'jalons'], ['Soutenance', 4, 'soutenance']] });

add({ id: 'pj-but-data-epidemio', programme: 'but', specialite: 'iadata', title: 'Chaîne de données de surveillance épidémiologique d\'un district sanitaire',
  client: 'District sanitaire (simulation), 22 centres de santé', duration: 12, team: '4 étudiants', figure: 'projet-urgences-donnees',
  context: 'Chaque semaine, 22 centres de santé envoient leurs cas de paludisme, de diarrhée et d\'infections respiratoires par fichier Excel ou par SMS. Le district met 10 jours à consolider ces chiffres, trop tard pour réagir. Vous construisez une chaîne de données automatique, de la collecte aux alertes, avec un entrepôt et un tableau de bord cartographique.',
  existing: ['Fichiers Excel de formats différents selon les centres', 'Messages SMS codés (exemple : « PALU 34 DIAR 12 IRA 20 S41 »)', 'Liste des centres avec coordonnées GPS'],
  requirements: ['Ingestion automatique des fichiers et des SMS, contrôles de qualité (valeurs aberrantes, semaines manquantes)', 'Entrepôt de données en étoile (faits : cas ; dimensions : centre, semaine, pathologie)', 'Orchestration hebdomadaire et journal des exécutions', 'Détection d\'épidémie : seuil statistique par centre et par pathologie', 'Tableau de bord avec carte et alertes', 'Documentation pour l\'équipe du district'],
  constraints: ['Connexion Internet intermittente dans certains centres : la chaîne doit accepter les envois en retard', 'Aucune donnée nominative'],
  lab: ['Python, PostgreSQL (ou DuckDB), Airflow ou cron', 'Metabase ou Superset, carte (GeoJSON)'],
  roles: ['Ingestion et qualité', 'Entrepôt et modélisation', 'Détection et statistiques', 'Restitution et documentation'],
  milestones: [
    W(3, 'Conception', ['Architecture de la chaîne', 'Modèle en étoile', 'Règles de qualité'], 4),
    W(7, 'Chaîne en fonctionnement', ['Ingestion Excel et SMS', 'Entrepôt alimenté', 'Orchestration et journal'], 5),
    W(10, 'Détection et tableau de bord', ['Méthode d\'alerte validée sur les données passées', 'Tableau de bord cartographique'], 4),
    W(12, 'Transfert', ['Documentation d\'exploitation', 'Guide utilisateur'], 3)],
  defense: { minutes: 20, questions: 10, plan: ['Pourquoi 10 jours, c\'est trop tard', 'La chaîne en démonstration', 'Les alertes : justes, en retard, fausses ?'], jury: ['Un centre envoie deux fois la même semaine : que se passe-t-il ?', 'Comment fixez-vous le seuil d\'alerte d\'un petit centre ?'] },
  rubric: [['Jalons (conception, chaîne, détection, transfert)', 16, 'jalons'], ['Soutenance', 4, 'soutenance']] });

add({ id: 'pj-bac-data-pilotage', programme: 'bachelor', specialite: 'iadata', title: 'Pilotage de la performance d\'un réseau de pharmacies',
  client: 'Groupement de 15 pharmacies (simulation)', duration: 10, team: '3 à 4 étudiants', figure: 'projet-urgences-donnees',
  context: 'Un groupement de 15 pharmacies perd des ventes à cause de ruptures de stock sur les médicaments les plus demandés, alors que d\'autres produits périment en rayon. La direction veut un outil de pilotage : indicateurs par officine, prévision de la demande des 50 produits clés et recommandations de réassort.',
  existing: ['Ventes journalières par produit et par officine sur 2 ans', 'Stocks et dates de péremption', 'Fichier fournisseurs et délais de livraison'],
  requirements: ['Indicateurs de pilotage : chiffre d\'affaires, marge, ruptures, produits périmés, rotation des stocks', 'Segmentation des produits (ABC/XYZ)', 'Prévision de la demande des 50 produits clés et stock de sécurité', 'Tableau de bord par officine et pour la direction', 'Plan d\'action chiffré : gains attendus en FCFA'],
  constraints: ['Les directeurs d\'officine ne sont pas analystes : tout doit tenir dans un tableau de bord d\'une page', 'Données commerciales confidentielles'],
  lab: ['Power BI ou Looker Studio', 'Python ou Excel avancé (Power Query)'],
  roles: ['Chef de projet et métier', 'Analyste BI', 'Analyste prévision', 'Responsable restitution'],
  milestones: [
    W(3, 'Diagnostic', ['Indicateurs définis et calculés', 'Segmentation ABC/XYZ'], 4),
    W(6, 'Prévision', ['Prévision des 50 produits et stocks de sécurité'], 5),
    W(9, 'Outil de pilotage', ['Tableaux de bord publiés', 'Plan d\'action chiffré'], 5),
    W(10, 'Restitution', ['Support pour le comité de direction'], 2)],
  defense: { minutes: 20, questions: 10, plan: ['Le coût des ruptures et des périmés', 'L\'outil en démonstration', 'Les gains attendus'], jury: ['Comment savez-vous que vos gains en FCFA sont réalistes ?', 'Que faites-vous d\'un produit sans historique ?'] },
  rubric: [['Jalons (diagnostic, prévision, outil, restitution)', 16, 'jalons'], ['Soutenance', 4, 'soutenance']] });

add({ id: 'pj-mas-data-rag-sante', programme: 'master', specialite: 'iadata', title: 'Assistant IA de protocoles médicaux, évalué et conforme',
  client: 'Réseau de centres de santé (simulation)', duration: 14, team: '4 étudiants', figure: 'projet-urgences-donnees',
  context: 'Les infirmiers des centres de santé ruraux consultent des protocoles nationaux de plusieurs centaines de pages pour la prise en charge du paludisme, de la malnutrition ou de la santé maternelle. Le réseau veut un assistant conversationnel qui retrouve la bonne recommandation, cite sa source et refuse de répondre hors de son périmètre. L\'enjeu est la fiabilité : une mauvaise réponse peut mettre un patient en danger.',
  existing: ['Corpus de protocoles et guides publics (PDF), plusieurs versions qui se contredisent parfois', 'Liste de 200 questions réelles posées par des infirmiers (fournie par l\'enseignant)'],
  requirements: ['Chaîne RAG complète : extraction, découpage, indexation vectorielle, recherche hybride, génération avec citations', 'Jeu d\'évaluation annoté par l\'équipe (100 questions, réponses de référence, questions hors périmètre)', 'Mesures : pertinence de la recherche, fidélité aux sources, taux de refus correct, latence, coût', 'Garde-fous : refus hors périmètre, avertissement systématique, aucune donnée patient envoyée', 'Analyse de risques et conformité (règlement européen sur l\'IA comme référence, protection des données)', 'Démonstration hors ligne ou à faible bande passante'],
  constraints: ['Les réponses doivent toujours citer le passage du protocole et sa version', 'Budget d\'API limité : coût par question à mesurer'],
  lab: ['Python, base vectorielle (pgvector, Qdrant, FAISS)', 'API de modèle de langage ou modèle ouvert local', 'Outils d\'évaluation (RAGAS ou script maison)'],
  roles: ['Données et corpus', 'Recherche et indexation', 'Génération et garde-fous', 'Évaluation, risques et conformité'],
  milestones: [
    W(3, 'Cadrage et jeu d\'évaluation', ['Périmètre et cas d\'usage', 'Jeu d\'évaluation annoté'], 4),
    W(7, 'Première version mesurée', ['Chaîne RAG', 'Résultats de référence sur le jeu d\'évaluation'], 4),
    W(11, 'Amélioration', ['Améliorations mesurées une par une', 'Garde-fous testés'], 5),
    W(14, 'Mise en service', ['Analyse de risques et conformité', 'Démonstration et guide utilisateur'], 3)],
  defense: { minutes: 25, questions: 15, plan: ['Le besoin et le risque', 'Architecture', 'Évaluation : chiffres et échecs', 'Démonstration et garde-fous'], jury: ['Votre assistant cite une version périmée du protocole : comment l\'évitez-vous ?', 'Quel taux d\'erreur jugez-vous acceptable, et qui en décide ?'] },
  rubric: [['Jalons (cadrage, version 1, amélioration, mise en service)', 16, 'jalons'], ['Soutenance', 4, 'soutenance']] });

/* ════════════════ DÉVELOPPEMENT ════════════════ */

add({ id: 'pj-bts-dev-centre-sante', programme: 'bts', specialite: 'dev', title: 'Application de gestion d\'un centre de santé',
  client: 'Centre de santé communautaire (simulation), 3 médecins, 8 infirmiers', duration: 10, team: '3 étudiants', figure: 'projet-centre-sante-flux',
  context: 'Le centre gère ses rendez-vous dans un cahier, ses dossiers patients sur papier et sa caisse dans un tableur. Les patients attendent des heures et les dossiers se perdent. Vous développez l\'application web qui gère les rendez-vous, la file d\'attente, les consultations et la facturation.',
  existing: ['Cahier de rendez-vous, fiches patients papier', 'Tableur de caisse avec tarifs des actes', 'Deux ordinateurs et une connexion Internet instable'],
  requirements: ['Gestion des patients, rendez-vous et file d\'attente du jour', 'Consultation : motif, constantes, diagnostic, prescription imprimable', 'Facturation des actes et paiement (espèces, Mobile Money en saisie manuelle)', 'Rôles : accueil, infirmier, médecin, administrateur, avec droits différents', 'Sécurité : authentification, mots de passe hachés, requêtes préparées, journal des accès aux dossiers', 'Sauvegarde quotidienne et mode dégradé si Internet coupe'],
  constraints: ['Données de santé : accès limité au personnel soignant, traçabilité de chaque consultation de dossier', 'Interface utilisable par du personnel peu habitué à l\'informatique'],
  lab: ['PHP (Laravel/Symfony) ou Node.js', 'MySQL ou PostgreSQL', 'Git, Figma'],
  roles: ['Chef de projet et analyse', 'Développeur back-end', 'Développeur front-end et tests'],
  milestones: [
    W(2, 'Analyse', ['Cas d\'utilisation et user stories', 'Maquettes validées'], 3),
    W(4, 'Conception', ['MCD, MLD, dictionnaire de données', 'Architecture applicative'], 3),
    W(8, 'Développement', ['Application fonctionnelle (rendez-vous, file, consultation, facturation)', 'Tests et dépôt Git'], 7),
    W(10, 'Recette et livraison', ['Cahier de recette rempli', 'Documentation utilisateur et d\'installation'], 3)],
  defense: { minutes: 20, questions: 10, plan: ['Le besoin du centre', 'Démonstration d\'une journée type', 'Sécurité et données de santé', 'Bilan'], jury: ['Un infirmier peut-il voir un dossier sans consultation en cours ? Montrez-le.', 'Que se passe-t-il si deux personnes réservent le même créneau en même temps ?'] },
  rubric: [['Jalons (analyse, conception, développement, recette)', 16, 'jalons'], ['Soutenance et démonstration', 4, 'soutenance']] });

add({ id: 'pj-lic-dev-teleconsult', programme: 'licence', specialite: 'dev', title: 'Plateforme de téléconsultation web et mobile',
  client: 'Réseau de médecins généralistes (simulation)', duration: 12, team: '4 étudiants', figure: 'projet-centre-sante-flux',
  context: 'Des médecins veulent consulter à distance des patients des zones rurales. La plateforme doit permettre la prise de rendez-vous, la salle d\'attente virtuelle, la consultation en visio, l\'ordonnance signée et le paiement. Vous livrez une API, une application web pour les médecins et une application mobile pour les patients.',
  existing: ['Aucun outil : les médecins utilisent WhatsApp, ce qui pose des problèmes de confidentialité'],
  requirements: ['API documentée (OpenAPI) : comptes, disponibilités, rendez-vous, consultations, ordonnances', 'Application web médecin et application mobile patient', 'Visioconférence (WebRTC ou service tiers) avec repli audio en faible débit', 'Ordonnance au format PDF avec signature numérique et QR code de vérification', 'Sécurité : authentification forte des médecins, chiffrement en transit, contrôle d\'accès par ressource, journalisation', 'Tests automatisés et intégration continue'],
  constraints: ['Fonctionner avec une connexion 3G', 'Données de santé : hébergement et accès conformes à la réglementation'],
  lab: ['Node.js / Django / Spring, PostgreSQL', 'React ou Vue, Flutter ou React Native', 'GitHub Actions, Docker'],
  roles: ['Chef de projet et architecte', 'Back-end et sécurité', 'Web médecin', 'Mobile patient'],
  milestones: [
    W(2, 'Spécifications', ['User stories priorisées', 'Contrat d\'API', 'Maquettes'], 3),
    W(6, 'Socle', ['API avec authentification et tests', 'Intégration continue'], 4),
    W(10, 'Fonctionnalités', ['Parcours complet de téléconsultation', 'Ordonnance signée et vérifiable'], 6),
    W(12, 'Qualité et sécurité', ['Tests de sécurité (OWASP ASVS niveau 1)', 'Tests en 3G simulée', 'Documentation'], 3)],
  defense: { minutes: 20, questions: 10, plan: ['Le besoin', 'Architecture', 'Démonstration d\'une consultation complète', 'Sécurité et qualité'], jury: ['Comment un pharmacien vérifie-t-il qu\'une ordonnance n\'est pas falsifiée ?', 'Que se passe-t-il si la connexion coupe pendant la visio ?'] },
  rubric: [['Jalons (spécifications, socle, fonctionnalités, qualité)', 16, 'jalons'], ['Soutenance et démonstration', 4, 'soutenance']] });

add({ id: 'pj-but-dev-urgences-app', programme: 'but', specialite: 'dev', title: 'Système de gestion de la file d\'attente des urgences',
  client: 'Hôpital général (simulation)', duration: 12, team: '4 étudiants', figure: 'projet-centre-sante-flux',
  context: 'Aux urgences, les patients ne savent pas combien de temps ils vont attendre et l\'infirmier d\'accueil trie sur papier. Vous développez un système complet : tri à l\'arrivée selon une échelle de gravité, écran d\'affichage en salle d\'attente, tableau de bord des soignants en temps réel et notifications SMS.',
  existing: ['Fiche papier de tri, échelle de gravité à 5 niveaux', 'Écran TV inutilisé en salle d\'attente'],
  requirements: ['Application de tri (tablette) avec niveaux de gravité et horodatage', 'Tableau de bord temps réel des soignants (WebSocket)', 'Affichage anonymisé en salle d\'attente (numéro, temps estimé)', 'Notifications SMS (service simulé)', 'Architecture testée, conteneurisée, déployée automatiquement', 'Accessibilité (RGAA) et ergonomie validées avec des utilisateurs'],
  constraints: ['Aucune donnée médicale affichée en salle d\'attente', 'Disponibilité : le système ne doit jamais bloquer l\'accueil (mode dégradé papier documenté)'],
  lab: ['Node.js ou Java, PostgreSQL, WebSocket', 'React ou Flutter (tablette)', 'Docker, GitHub Actions'],
  roles: ['Chef de projet et UX', 'Back-end temps réel', 'Front-end tablette et affichage', 'DevOps et tests'],
  milestones: [
    W(2, 'Analyse et UX', ['Parcours utilisateurs', 'Maquettes testées avec 3 personnes'], 3),
    W(6, 'Conception et socle', ['Architecture, modèle de données', 'Socle déployé automatiquement'], 4),
    W(10, 'Fonctionnalités', ['Tri, tableau de bord, affichage, SMS'], 6),
    W(12, 'Qualité', ['Tests de charge et de panne', 'Audit d\'accessibilité', 'Documentation'], 3)],
  defense: { minutes: 20, questions: 10, plan: ['Le problème vu par un patient', 'Architecture temps réel', 'Démonstration', 'Tests et limites'], jury: ['Le serveur redémarre : que voient les soignants ?', 'Comment estimez-vous le temps d\'attente affiché ?'] },
  rubric: [['Jalons (analyse, socle, fonctionnalités, qualité)', 16, 'jalons'], ['Soutenance et démonstration', 4, 'soutenance']] });

add({ id: 'pj-bac-dev-pharma', programme: 'bachelor', specialite: 'dev', title: 'Plateforme de commande de médicaments en ligne avec livraison',
  client: 'Groupement de pharmacies (simulation)', duration: 10, team: '3 à 4 étudiants', figure: 'projet-centre-sante-flux',
  context: 'Un groupement de pharmacies veut permettre de commander en ligne, d\'envoyer une photo d\'ordonnance, de payer par Mobile Money et d\'être livré à moto. Vous concevez le produit, le développez et préparez son lancement : expérience utilisateur, paiement, back-office des pharmaciens et indicateurs.',
  existing: ['Page Facebook et commandes par WhatsApp', 'Livreurs indépendants payés à la course'],
  requirements: ['Parcours client mobile : recherche, panier, photo d\'ordonnance, paiement Mobile Money (mode test)', 'Back-office pharmacien : validation des ordonnances, préparation, suivi', 'Suivi de livraison', 'Règles : médicaments sur ordonnance bloqués sans validation d\'un pharmacien', 'Indicateurs de lancement et plan marketing', 'Sécurité des paiements et des photos d\'ordonnance'],
  constraints: ['Données de santé (ordonnances) : accès réservé au pharmacien, suppression après délai', 'Paiement : aucun numéro complet stocké'],
  lab: ['Framework web au choix ou no-code avancé (Bubble, FlutterFlow) justifié', 'Passerelle de paiement en mode test (CinetPay, PayDunya)'],
  roles: ['Product owner', 'Développeur', 'UX/UI', 'Marketing et indicateurs'],
  milestones: [
    W(2, 'Produit', ['Proposition de valeur, personas, parcours'], 3),
    W(5, 'Conception', ['Maquettes testées', 'Architecture et choix techniques'], 4),
    W(9, 'Réalisation', ['Plateforme en environnement de test', 'Tests de paiement complets'], 6),
    W(10, 'Lancement', ['Plan de lancement et indicateurs'], 3)],
  defense: { minutes: 20, questions: 10, plan: ['Le marché et le client', 'Démonstration', 'Sécurité et conformité', 'Lancement'], jury: ['Comment empêchez-vous la vente d\'un antibiotique sans ordonnance ?', 'Votre coût d\'acquisition d\'un client ?'] },
  rubric: [['Jalons (produit, conception, réalisation, lancement)', 16, 'jalons'], ['Soutenance', 4, 'soutenance']] });

add({ id: 'pj-mas-dev-plateforme', programme: 'master', specialite: 'dev', title: 'Plateforme nationale de rendez-vous médicaux à forte charge',
  client: 'Ministère de la Santé (simulation)', duration: 14, team: '4 à 5 étudiants', figure: 'projet-centre-sante-flux',
  context: 'Lors d\'une campagne de vaccination, la plateforme nationale de rendez-vous doit absorber 2 millions de réservations en une semaine, avec un pic de 3 000 requêtes par seconde à l\'ouverture. L\'ancienne plateforme s\'est effondrée. Vous concevez et prouvez l\'architecture qui tiendra, avec ses choix, ses compromis et son exploitation.',
  existing: ['Application monolithique PHP sur un seul serveur, base MySQL unique', 'Aucune mesure de performance, aucune supervision'],
  requirements: ['Architecture (C4) et décisions documentées (ADR) : découpage, données, cache, files de messages', 'Prototype fonctionnel des parcours critiques (recherche de créneau, réservation sans double réservation)', 'Tests de charge jusqu\'à 3 000 requêtes par seconde avec analyse des goulots', 'Observabilité : métriques, traces, journaux, objectifs de service (SLO)', 'Sécurité : protection contre les robots, limitation de débit, OWASP ASVS niveau 2', 'Plan d\'exploitation : déploiement progressif, retour arrière, astreintes, plan de reprise'],
  constraints: ['Coût d\'hébergement à estimer et justifier', 'Équité : un robot ne doit pas réserver tous les créneaux'],
  lab: ['Kubernetes (kind/k3s) ou Docker Compose', 'k6 pour la charge, Prometheus, Grafana, OpenTelemetry', 'PostgreSQL, Redis, file de messages (RabbitMQ ou Kafka)'],
  roles: ['Architecte', 'Back-end et données', 'Performance', 'Sécurité', 'Exploitation (SRE)'],
  milestones: [
    W(3, 'Architecture', ['Estimation de charge', 'Diagrammes C4 et ADR'], 4),
    W(8, 'Prototype', ['Parcours critiques', 'Garantie contre la double réservation prouvée par des tests'], 4),
    W(12, 'Performance et observabilité', ['Rapport de charge, goulots et corrections', 'Tableaux de bord et SLO'], 5),
    W(14, 'Exploitation', ['Plan de déploiement et de reprise', 'Coûts'], 3)],
  defense: { minutes: 25, questions: 15, plan: ['Le jour J en chiffres', 'Architecture et compromis', 'Démonstration sous charge', 'Exploitation et coûts'], jury: ['Comment garantissez-vous qu\'un même créneau ne soit jamais réservé deux fois ?', 'Votre base de données tombe à 10 h : que se passe-t-il pour l\'utilisateur ?'] },
  rubric: [['Jalons (architecture, prototype, performance, exploitation)', 16, 'jalons'], ['Soutenance et démonstration sous charge', 4, 'soutenance']] });

// Texte des consignes d'un jalon ou de la soutenance (moins de 4 000 caractères).
function jalonInstructions(p, m, i) {
  return [`**Projet : ${p.title}** · jalon ${i + 1} sur ${p.milestones.length} (fin de semaine ${m.week}) · ${m.points} points sur 16`, '',
    `**Client.** ${p.client}. Le cahier des charges complet est disponible dans l'onglet Devoirs (bouton « Cahier des charges »).`, '',
    `**Objectif du jalon : ${m.title}**`, '', '**À rendre (un dépôt par équipe, noms de tous les membres en première page)**', ...m.deliverables.map(d => `- ${d}`), '',
    `**Équipe** : ${p.team}. Rôles conseillés :`, ...p.roles.map(r => `- ${r}`)].join('\n');
}
function defenseInstructions(p) {
  const d = p.defense;
  return [`**Soutenance du projet : ${p.title}**`, '', `**Format** : ${d.minutes} minutes de présentation, puis ${d.questions} minutes de questions du jury. Toute l'équipe prend la parole.`, '',
    '**Déroulé conseillé**', ...d.plan.map((x, i) => `${i + 1}. ${x}`), '', '**Questions que le jury peut poser**', ...d.jury.map(x => `- ${x}`), '',
    '**À déposer avant la soutenance** : le support de présentation (PDF) et le dossier final.', '',
    '**Évaluation (sur 4 points)** : clarté et structure, démonstration qui fonctionne, maîtrise des choix techniques, qualité des réponses, répartition de la parole.'].join('\n');
}
const pub = p => ({ id: p.id, title: p.title, client: p.client, duration: p.duration, team: p.team, programme: p.programme, specialite: p.specialite,
  context: p.context, existing: p.existing, requirements: p.requirements, constraints: p.constraints, lab: p.lab, roles: p.roles, figure: p.figure ? `/figures/${p.figure}.svg` : null,
  milestones: p.milestones, defense: p.defense, rubric: p.rubric, pdf: `/projets/${p.id}.pdf` });
function forClass(c) {
  if (!c || c.level !== 'superieur' || !c.specialite) return [];
  return P.filter(p => p.specialite === c.specialite && (!c.programme || p.programme === c.programme)).map(pub);
}
module.exports = { PROJECTS: P, forClass, byId: new Map(P.map(p => [p.id, p])), pub, jalonInstructions, defenseInstructions };
