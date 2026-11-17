'use strict';
// Pages de cours supplémentaires, illustrées d'un schéma ou d'une capture (figures générées dans public/figures/),
// avec un exemple détaillé et travaillé. Fusionnées dans les cours existants par titre (voir content/courses/extra/index.js).
// Les illustrations : schema { type:'img', src:'/figures/<nom>.svg', caption, alt }.
const img = (src, caption, alt) => ({ type: 'img', src: '/figures/' + src + '.svg', caption, alt: alt || caption });

module.exports = {

/* ───────── Supérieur ───────── */
'Réseaux 1 : modèles en couches, adressage IPv4 et routage': {
  steps: [
    { icon: '✂️', title: 'Exemple détaillé : découper un /24 en quatre', text: "Reprenons pas à pas le découpage d'un réseau.\n\n**Énoncé** : on dispose de `192.168.10.0/24` et l'on veut quatre sous-réseaux de taille égale (élèves, personnels, serveurs, invités).\n\n**Méthode** :\n1. Quatre sous-réseaux = 2² : on **emprunte 2 bits** à la partie hôte → nouveau préfixe **/26**.\n2. Taille d'un bloc /26 = 2^(32−26) = **64 adresses**. Astuce : 256 − 192 (valeur du masque) = 64.\n3. Les réseaux commencent aux **multiples de 64** : .0, .64, .128, .192.\n4. Dans chaque bloc, la **première** adresse est le réseau, la **dernière** est la diffusion ; les hôtes sont entre les deux (62 par bloc).\n\nLe tableau ci-dessous récapitule le plan d'adressage obtenu.",
      schema: img('cours-sous-reseaux', "Le plan d'adressage complet : réseau, plage d'hôtes et adresse de diffusion de chaque sous-réseau."),
      tip: "Pour vérifier qu'une adresse appartient à un bloc : son dernier octet doit être compris entre le multiple de 64 et le suivant, exclu." } ],
  exercises: [
    { q: "Dans le plan ci-dessus, à quel sous-réseau appartient l'adresse `192.168.10.150` ?", kind: 'choice', options: ['Élèves (.0/26)', 'Serveurs (.128/26)', 'Invités (.192/26)'], answer: 1,
      solution: "150 est entre 128 et 191 : c'est le bloc **.128/26** (serveurs)." } ] },

'Réseaux 2 : transport et services (TCP, DNS, HTTP, TLS)': {
  steps: [
    { icon: '🤝', title: 'Exemple : la poignée de main TCP, message par message', text: "Avant d'échanger des données, un client et un serveur ouvrent une connexion **TCP** fiable en trois messages (le *three-way handshake*).\n\n1. **SYN** : le client propose d'ouvrir une connexion et annonce son numéro de séquence initial `x`.\n2. **SYN-ACK** : le serveur accepte, annonce son propre numéro `y` et accuse réception (`ack = x+1`).\n3. **ACK** : le client accuse réception du numéro du serveur (`ack = y+1`).\n\nCes numéros de séquence permettent ensuite de **remettre les octets dans l'ordre** et de détecter les pertes. La fermeture, elle, se fait avec des messages **FIN**.",
      schema: img('cours-tcp-handshake', "Les trois messages SYN, SYN-ACK, ACK qui établissent une connexion TCP."),
      tip: "Dans Wireshark, le filtre `tcp.flags.syn==1 && tcp.flags.ack==0` isole les demandes d'ouverture de connexion : utile pour repérer un balayage de ports." } ],
  exercises: [
    { q: "Dans la poignée de main TCP, quel message le serveur envoie-t-il en réponse au SYN du client ?", kind: 'text', answer: 'syn-ack', accept: ['syn ack', 'synack', 'syn, ack'],
      solution: "Le **SYN-ACK** : il accepte la connexion et accuse réception en même temps." } ] },

'Architecture et sécurité des infrastructures': {
  steps: [
    { icon: '🧱', title: 'Exemple : lire une liste de règles de pare-feu', text: "Un pare-feu applique ses règles **dans l'ordre, de haut en bas**, et s'arrête à la **première qui correspond**. On place donc les règles **spécifiques avant** les règles générales.\n\nDans l'exemple ci-dessous :\n- La règle 1 autorise les personnels (VLAN 20) à joindre le serveur web interne.\n- La règle 3 **interdit** aux élèves (VLAN 10) d'atteindre le réseau des personnels.\n- La règle 4, « tout refuser », clôt la liste : **ce qui n'est pas explicitement autorisé est bloqué** (principe du moindre privilège).\n\nSi l'on plaçait la règle 4 en premier, plus rien ne passerait : l'ordre est essentiel.",
      schema: img('cours-pare-feu-regles', "Une liste de contrôle d'accès : actions autorisées/refusées évaluées de haut en bas."),
      tip: "Toute liste de règles se termine par un refus implicite. Documentez chaque règle (colonne commentaire) pour que l'équipe comprenne l'intention." } ],
  exercises: [
    { q: "Dans la liste de règles illustrée, un poste du VLAN 10 peut-il joindre un poste du VLAN 20 ?", kind: 'choice', options: ['Oui', 'Non, la règle 3 le refuse'], answer: 1,
      solution: "Non : la règle 3 refuse explicitement VLAN 10 → VLAN 20, et elle est évaluée avant le « tout autoriser » éventuel." } ] },

'Cryptographie appliquée': {
  steps: [
    { icon: '🔒', title: 'Exemple : ce que fait TLS quand le cadenas apparaît', text: "Quand vous ouvrez un site en **https**, votre navigateur et le serveur négocient une connexion chiffrée en combinant les deux familles de chiffrement.\n\n1. **Bonjour** : le navigateur annonce les versions de TLS et les algorithmes qu'il sait utiliser.\n2. **Certificat** : le serveur renvoie son **certificat** (qui prouve son identité, validé par une autorité) et sa **clé publique**.\n3. **Clé de session** : le navigateur tire au sort une **clé de session** et la transmet, chiffrée avec la clé publique du serveur (chiffrement **asymétrique**).\n4. **Échange chiffré** : toute la suite est chiffrée avec cette clé de session (chiffrement **symétrique**, rapide).\n\nAinsi, on profite de la sûreté de l'asymétrique pour s'échanger la clé, puis de la rapidité du symétrique pour les données.",
      schema: img('cours-tls-handshake', "La négociation TLS : certificat, clé publique, puis clé de session partagée."),
      tip: "Un certificat expiré ou pour un autre domaine casse la confiance : c'est l'origine des avertissements « connexion non sécurisée »." } ],
  exercises: [
    { q: "Dans TLS, à quoi sert la clé **publique** du serveur ?", kind: 'choice', options: ['À transmettre en sécurité la clé de session', 'À chiffrer toutes les données échangées', 'À remplacer le mot de passe'], answer: 0,
      solution: "La clé publique sert à **transmettre la clé de session** ; les données, elles, sont chiffrées avec la clé de session symétrique (plus rapide)." } ] },

'Systèmes Linux : administration et durcissement': {
  steps: [
    { icon: '🔐', title: 'Exemple : lire et régler les permissions d\'un fichier', text: "Sous Linux, chaque fichier porte des **permissions** pour trois catégories : le **propriétaire**, le **groupe** et les **autres**. Pour chacune, trois droits : **r** (lire), **w** (écrire), **x** (exécuter).\n\nPrenons `-rwxr-x r--` :\n- Propriétaire : `rwx` → lecture + écriture + exécution.\n- Groupe : `r-x` → lecture + exécution.\n- Autres : `r--` → lecture seule.\n\nEn notation **octale**, chaque groupe se code : r=4, w=2, x=1. Donc `rwx`=7, `r-x`=5, `r--`=4 → la commande `chmod 754 fichier`.\n\n**Principe de durcissement** : donner le **minimum** de droits nécessaire. Un fichier de configuration sensible sera souvent en `600` (propriétaire seul).",
      schema: img('cours-linux-permissions', "La lecture des neuf caractères de permissions : propriétaire, groupe, autres."),
      tip: "`chmod -R 777` (tous les droits à tout le monde) est presque toujours une erreur de sécurité : évitez-le." } ],
  exercises: [
    { q: "Quelle valeur octale correspond à des permissions `rw-r-----` ?", kind: 'num', answer: 640,
      solution: "rw- = 6, r-- = 4, --- = 0 → **640** : le propriétaire lit et écrit, le groupe lit, les autres n'ont aucun accès." } ] },

'Détection et réponse aux incidents': {
  steps: [
    { icon: '🚨', title: 'Exemple : les six étapes d\'une réponse à incident', text: "Face à une intrusion, on suit une démarche éprouvée (inspirée du cadre du NIST), illustrée ci-dessous :\n\n1. **Préparer** : avoir des procédures, des sauvegardes et des outils prêts *avant* l'incident.\n2. **Détecter** : repérer l'anomalie (alertes, journaux, **SIEM**).\n3. **Confiner** : isoler les machines touchées pour **limiter la propagation** — souvent la toute première action.\n4. **Éradiquer** : supprimer la cause (compte compromis, logiciel malveillant).\n5. **Rétablir** : remettre les services en marche et **surveiller** une éventuelle reprise.\n6. **Tirer les leçons** : rédiger un rapport et améliorer la prévention.\n\nLe réflexe clé : **confiner d'abord**, analyser ensuite. On documente chaque action, car elle peut servir de preuve.",
      schema: img('cours-incident-cycle', "Les six étapes : préparer, détecter, confiner, éradiquer, rétablir, tirer les leçons."),
      tip: "Débrancher brutalement une machine peut détruire des preuves en mémoire : l'isolement réseau est souvent préférable à l'extinction." } ],
  exercises: [
    { q: "Quelle est généralement la **première** action après avoir détecté une machine compromise sur le réseau ?", kind: 'choice', options: ["La confiner (l'isoler du réseau)", "La réinstaller immédiatement", "L'éteindre et attendre"], answer: 0,
      solution: "On **confine** d'abord pour stopper la propagation, puis on analyse et on éradique. Éteindre peut détruire des preuves." } ] },

'Sécurité des applications web': {
  steps: [
    { icon: '💉', title: 'Exemple : stopper l\'injection SQL avec une requête préparée', text: "L'**injection SQL** survient quand une application colle directement la saisie de l'utilisateur dans une requête. Si le champ `nom` reçoit `' OR '1'='1`, la condition devient toujours vraie et peut contourner une authentification.\n\nLa parade **n°1** (recommandée par l'OWASP) est la **requête préparée** : la requête contient un **paramètre** (`?`), et la saisie est transmise **à part**. Le moteur SQL sait alors que c'est une **donnée**, jamais du code.\n\nLe schéma oppose les deux approches. La règle d'or : **ne jamais mélanger le code et les données**.",
      schema: img('cours-sql-prepare', "À gauche, la requête concaténée vulnérable ; à droite, la requête préparée sûre."),
      tip: "Les requêtes préparées protègent aussi contre les erreurs de syntaxe dues aux apostrophes dans les noms (ex. « O'Brien »)." } ],
  exercises: [
    { q: "Pourquoi une requête préparée empêche-t-elle l'injection SQL ?", kind: 'choice', options: ['La saisie est traitée comme une donnée, pas comme du code', 'Elle chiffre la base de données', 'Elle cache la requête'], answer: 0,
      solution: "Le paramètre sépare le **code** SQL de la **donnée** saisie : la saisie ne peut plus modifier la structure de la requête." } ] },

'Bases de données relationnelles et SQL': {
  steps: [
    { icon: '🛡️', title: 'Exemple : écrire une requête qui résiste à l\'injection', text: "Côté base de données, la sécurité d'une application passe par la façon d'exécuter les requêtes. Comparons :\n\n- **À éviter** : construire la requête en collant la saisie (`\"... WHERE nom = '\" + saisie + \"'\"`). Une saisie malveillante peut alors changer le sens de la requête.\n- **À faire** : une **requête préparée** avec un paramètre `?`, la valeur étant fournie séparément.\n\nLe même principe vaut dans tous les langages (PHP `PDO`, Python `sqlite3`/`psycopg`, Java `PreparedStatement`). On y ajoute le **moindre privilège** : le compte applicatif n'a que les droits dont il a besoin (souvent pas `DROP` ni `ALTER`).",
      schema: img('cours-sql-prepare', "Requête concaténée vulnérable contre requête préparée sûre."),
      tip: "Accordez au compte de l'application des droits limités : en cas de faille, les dégâts possibles sont réduits d'autant." } ],
  exercises: [
    { q: "Dans une requête préparée, que représente le caractère `?` ?", kind: 'text', answer: 'un parametre', accept: ['parametre', 'un paramètre', 'paramètre', 'placeholder', 'une valeur', 'emplacement de valeur'],
      solution: "C'est un **paramètre** (emplacement) : la valeur réelle est transmise séparément et traitée comme une simple donnée." } ] },

'Git, DevOps et intégration continue': {
  steps: [
    { icon: '🔁', title: 'Exemple : une chaîne d\'intégration continue (CI/CD)', text: "L'**intégration continue** automatise ce qui se passe à chaque modification du code, comme l'illustre le schéma :\n\n1. Le développeur fait un `git push` vers le **dépôt**.\n2. Le push **déclenche** automatiquement la chaîne : compilation (**build**) et **tests**.\n3. Une **analyse de sécurité** vérifie notamment les **dépendances** (bibliothèques vulnérables).\n4. Si **tout est au vert**, le code peut être **déployé**.\n\nL'intérêt pour la sécurité : les erreurs et les failles connues sont détectées **tôt**, automatiquement, avant d'atteindre la production. On y ajoute souvent une revue de code par un pair.",
      schema: img('cours-cicd', "Du push au déploiement : build, tests et analyse de sécurité automatisés."),
      tip: "Ne jamais stocker de secret (mot de passe, clé d'API) dans le dépôt : on utilise les « secrets » protégés de la plateforme CI." } ],
  exercises: [
    { q: "Quel avantage de sécurité apporte une analyse automatique des dépendances dans la CI ?", kind: 'open',
      solution: "Elle **repère les bibliothèques vulnérables** connues à chaque modification, avant la mise en production, ce qui permet de les mettre à jour rapidement." } ] },

/* ───────── Lycée (modules fusionnés) ───────── */
'Comptes protégés : la double authentification': {
  steps: [
    { icon: '🔑', title: 'Comprendre les trois « familles » de preuves', text: "La **double authentification (2FA)** demande **deux preuves de familles différentes** pour prouver que c'est bien toi. Il existe trois familles :\n\n- **Ce que je sais** : un mot de passe, un code PIN.\n- **Ce que j'ai** : ton téléphone (appli d'authentification), une clé de sécurité.\n- **Ce que je suis** : ton empreinte, ton visage.\n\nUn mot de passe seul, c'est **une seule** famille. En ajoutant un code depuis ton téléphone (famille « ce que j'ai »), même si quelqu'un vole ton mot de passe, **il lui manque le second facteur**.",
      schema: img('cours-2fa', "Les trois familles : ce que je sais, ce que j'ai, ce que je suis."),
      tip: "Une appli d'authentification ou une clé physique protège mieux que le code par SMS, qui peut être détourné." } ],
  exercises: [
    { q: "La double authentification combine deux preuves de… ?", kind: 'choice', options: ['deux familles différentes', 'la même famille, deux fois', 'deux mots de passe'], answer: 0,
      solution: "Deux familles **différentes** (par exemple un mot de passe + un code sur le téléphone) : c'est ce qui la rend solide." } ] }
};
