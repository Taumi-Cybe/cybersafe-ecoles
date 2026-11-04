'use strict';
// Travaux pratiques (TP) sur de vrais outils : Wireshark, Nmap, Packet Tracer, Debian, Nginx, nftables, Fail2ban,
// OpenSSL, Suricata, Docker/Trivy, WireGuard, Lynis, OWASP ZAP, CyberChef, KeePassXC… (voir aussi labs-extra.js). Chaque TP est 100 % défensif : analyse, configuration, durcissement.
// Les données sont fictives (RFC 5737 / RFC 2606). Les corrigés et les réponses attendues ne sont
// JAMAIS envoyés aux élèves : voir publicView() et server.js.
//
// Format d'une question : { q, kind:'num'|'text'|'choice', options?, answer, accept?[], solution }
//   - num    : réponse numérique (tolérance exacte)
//   - text   : réponse courte, comparée en minuscules sans accents ; accept[] = variantes acceptées
//   - choice : options[], answer = index
// correction : corrigé global (visible enseignants).

const LABS = [
/* ═══════════════════════ LYCÉE ═══════════════════════ */
{ id: 'tp-l-motdepasse', level: 'lycee', category: 'Sensibilisation', tool: 'KeePassXC', duration: 40,
  title: 'TP : créer un coffre-fort de mots de passe (KeePassXC)',
  summary: "Installer un gestionnaire de mots de passe, créer une base chiffrée et générer des mots de passe solides.",
  intro: "Un **gestionnaire de mots de passe** retient à ta place un mot de passe différent et solide pour chaque compte. Dans ce TP, tu installes **KeePassXC** (gratuit et libre), tu crées une base chiffrée protégée par un seul mot de passe maître, et tu apprends à générer puis ranger des mots de passe.",
  material: ["Un ordinateur (Windows, macOS ou Linux)", "KeePassXC, téléchargé depuis le site officiel keepassxc.org"],
  figures: [{ src: '/figures/cours-crypto-sym-asym.svg', caption: "Le coffre est chiffré : sans le mot de passe maître, son contenu est illisible." }],
  steps: [
    "1. Télécharge KeePassXC depuis **keepassxc.org** (jamais depuis un lien reçu par message). Installe-le.",
    "2. **Base de données → Nouvelle base de données**. Nomme-la « Mes comptes ». Laisse les réglages de chiffrement par défaut (AES-256).",
    "3. Choisis un **mot de passe maître** : une phrase de passe de 4 mots sans lien (ex. *cheval-pomme-nuage-guitare*). C'est le seul que tu devras retenir.",
    "4. Crée une entrée pour un compte d'exemple. Clique sur l'icône **dé** pour ouvrir le générateur, règle la longueur sur **20 caractères** et génère.",
    "5. Observe l'indicateur de **qualité (entropie)** en bits, puis enregistre la base. Ferme KeePassXC et rouvre-la : vérifie qu'il faut le mot de passe maître." ],
  deliverable: "Une capture d'écran de ta base ouverte montrant une entrée (mot de passe masqué) et l'indicateur de qualité.",
  questions: [
    { q: "Quel algorithme chiffre la base KeePassXC par défaut ?", kind: 'choice', options: ['AES-256', 'Base64', 'MD5'], answer: 0,
      solution: "AES-256 est un chiffrement **symétrique** robuste. Base64 n'est qu'un encodage (aucune protection) et MD5 est une fonction d'empreinte, pas un chiffrement." },
    { q: "Combien de mots de passe maîtres dois-tu retenir pour utiliser ce coffre ?", kind: 'num', answer: 1,
      solution: "Un seul : le mot de passe maître ouvre le coffre, qui contient tous les autres." },
    { q: "Le générateur affiche « 128 bits » pour un mot de passe de 20 caractères. Que signifie une valeur d'entropie plus élevée ?", kind: 'choice',
      options: ['Le mot de passe est plus difficile à deviner', 'Le mot de passe est plus court', 'Le fichier est plus léger'], answer: 0,
      solution: "L'entropie mesure l'imprévisibilité : plus elle est haute, plus il faudrait d'essais pour trouver le mot de passe." },
    { q: "Pourquoi télécharger KeePassXC depuis keepassxc.org plutôt qu'un lien reçu par e-mail ?", kind: 'choice',
      options: ["Un lien reçu peut mener à une version piégée", "C'est plus rapide", "Le site officiel est gratuit, pas le lien"], answer: 0,
      solution: "Un installeur distribué par un tiers peut contenir un logiciel malveillant. On télécharge toujours depuis la source officielle." } ],
  correction: "Objectif : comprendre qu'un gestionnaire remplace la mémorisation par **un seul** secret fort et que le coffre est **chiffré** (AES-256). Points de vigilance à l'oral : la perte du mot de passe maître = perte de la base (pas de récupération), d'où l'intérêt des codes/sauvegardes. Vérifier sur la capture que le mot de passe reste **masqué**." },

{ id: 'tp-l-metadonnees', level: 'lycee', category: 'Sensibilisation', tool: 'Explorateur de fichiers / ExifTool en ligne', duration: 35,
  title: 'TP : les métadonnées cachées dans une photo',
  summary: "Découvrir les données EXIF d'une image (date, appareil, parfois position GPS) et apprendre à les retirer.",
  intro: "Une photo ne contient pas que des pixels : elle embarque des **métadonnées EXIF** (date, modèle d'appareil, réglages, et parfois les **coordonnées GPS** du lieu de prise de vue). Publier une photo sans y penser peut révéler où tu habites. Ce TP t'apprend à les **lire** puis à les **effacer**.",
  material: ["Une photo prise avec un téléphone (la géolocalisation des photos doit avoir été activée au moins une fois)", "Un outil de lecture EXIF : clic droit → Propriétés (Windows) ou un lecteur EXIF en ligne"],
  figures: [{ src: '/figures/cours-mail-entete.svg', caption: "Comme un en-tête de courriel, les métadonnées d'un fichier en disent long sur son origine." }],
  steps: [
    "1. Choisis une photo. Sous **Windows** : clic droit → Propriétés → onglet **Détails**. Sous **macOS** : ouvre-la dans Aperçu → Outils → Afficher l'inspecteur.",
    "2. Relève la **date de prise de vue**, le **modèle d'appareil** et, s'il y en a, la **latitude/longitude** GPS.",
    "3. Copie les coordonnées GPS dans une carte en ligne : observe la précision de la localisation.",
    "4. **Retire les métadonnées** : sous Windows, Propriétés → Détails → « Supprimer les propriétés et les informations personnelles ». Crée une copie nettoyée.",
    "5. Rouvre la copie nettoyée et vérifie que la position GPS a disparu." ],
  deliverable: "Deux captures : les détails EXIF avant nettoyage (coordonnées masquées si tu préfères) et après nettoyage.",
  questions: [
    { q: "Quelle métadonnée d'une photo peut révéler où tu habites ?", kind: 'text', answer: 'gps', accept: ['coordonnees gps', 'position gps', 'geolocalisation', 'latitude longitude', 'localisation'],
      solution: "Les coordonnées **GPS** (latitude/longitude) enregistrées au moment de la prise de vue." },
    { q: "Les métadonnées EXIF font-elles partie des pixels de l'image ?", kind: 'choice', options: ['Non, ce sont des informations ajoutées au fichier', 'Oui, elles sont dessinées sur la photo', 'Non, elles sont sur Internet'], answer: 0,
      solution: "Ce sont des champs d'information stockés dans le fichier, invisibles à l'œil, mais lisibles par un logiciel." },
    { q: "Comment éviter de publier sa position via une photo ?", kind: 'choice', options: ["Retirer les métadonnées avant de publier", "Réduire la taille de l'image", "Changer le nom du fichier"], answer: 0,
      solution: "Nettoyer les métadonnées (ou désactiver la géolocalisation de l'appareil photo) avant toute publication." } ],
  correction: "Objectif : prendre conscience de la fuite d'information par les fichiers. Beaucoup de réseaux sociaux retirent l'EXIF à l'upload, mais pas tous, ni les envois par messagerie ou cloud. Insister : désactiver le GPS de l'appareil photo règle le problème à la source." },

/* ═══════════════════════ SUPÉRIEUR ═══════════════════════ */
{ id: 'tp-s-wireshark', level: 'superieur', category: 'Réseaux', tool: 'Wireshark', duration: 75,
  title: 'TP : analyser une capture réseau avec Wireshark',
  summary: "Ouvrir une capture, filtrer le trafic HTTP et identifier une attaque par force brute sur un serveur web.",
  intro: "Un serveur web interne a reçu un trafic anormal pendant la nuit. On t'a confié une **capture** du trafic. Ton rôle est **défensif** : comprendre ce qui s'est passé pour pouvoir le bloquer. Tu vas ouvrir la capture dans **Wireshark**, filtrer le trafic, suivre une conversation TCP et rédiger un constat.",
  material: ["Wireshark (gratuit, wireshark.org)", "La capture tp-wireshark-intranet.pcap", "À défaut d'installation : l'export tp-wireshark-intranet.csv"],
  files: [
    { name: 'tp-wireshark-intranet.pcap', src: '/labs/tp-wireshark-intranet.pcap', desc: "Capture à ouvrir dans Wireshark (clic droit → Enregistrer la cible)." },
    { name: 'tp-wireshark-intranet.csv', src: '/labs/tp-wireshark-intranet.csv', desc: "Export texte de la liste des paquets, si tu n'as pas encore Wireshark." } ],
  figures: [
    { src: '/figures/lab-wireshark-liste.svg', caption: "La liste des paquets filtrée sur HTTP : des POST /login.php répétés depuis une seule adresse." },
    { src: '/figures/lab-wireshark-detail.svg', caption: "Le détail d'une requête révèle un User-Agent automatisé, pas un navigateur." } ],
  steps: [
    "1. Ouvre **tp-wireshark-intranet.pcap** dans Wireshark (Fichier → Ouvrir).",
    "2. Dans la barre de filtre, saisis `http` et valide. Tu ne vois plus que le trafic web.",
    "3. Repère les requêtes **POST /login.php**. Note l'adresse IP **source** qui les envoie en rafale.",
    "4. Clic droit sur une requête POST → **Suivre → Flux HTTP** (Follow → HTTP Stream). Lis le corps de la requête : `user=...&password=...`.",
    "5. Affine le filtre : `http && ip.src == 203.0.113.42`. Compte les tentatives.",
    "6. Déplie une requête → **Hypertext Transfer Protocol** → observe l'en-tête **User-Agent**.",
    "7. Rédige ton constat : qui attaque, quelle cible, quel type d'attaque, et **deux mesures** pour l'arrêter." ],
  deliverable: "Un court rapport (5 lignes) : IP attaquante, service visé, nature de l'attaque, indice dans l'en-tête, deux contre-mesures.",
  questions: [
    { q: "Quelle adresse IP envoie les requêtes POST en rafale ?", kind: 'text', answer: '203.0.113.42',
      solution: "`203.0.113.42` : toutes les requêtes POST /login.php proviennent de cette seule source." },
    { q: "Combien de tentatives de connexion (POST /login.php) cette adresse envoie-t-elle ?", kind: 'num', answer: 8,
      solution: "Huit requêtes POST, chacune avec un mot de passe différent : c'est une **attaque par force brute**." },
    { q: "Quel champ d'en-tête HTTP trahit un outil automatisé plutôt qu'un navigateur ?", kind: 'text', answer: 'user-agent', accept: ['user agent', "l'user-agent", 'useragent'],
      solution: "Le **User-Agent** vaut `python-requests/2.31` : c'est une bibliothèque de script, pas un navigateur web." },
    { q: "Quelle est la nature de l'attaque observée ?", kind: 'choice', options: ['Force brute sur un formulaire de connexion', 'Déni de service distribué (DDoS)', 'Hameçonnage (phishing)'], answer: 0,
      solution: "Des essais répétés de mots de passe sur /login.php = **force brute** (ou « bourrage d'identifiants » si les mots de passe viennent d'une fuite)." },
    { q: "Quelle mesure limite efficacement ce type d'attaque côté serveur ?", kind: 'choice',
      options: ["Limiter le nombre d'essais et bloquer l'IP (rate-limiting, fail2ban)", "Augmenter la taille de la page de connexion", "Changer la couleur du bouton de connexion"], answer: 0,
      solution: "On **limite le débit** des tentatives, on **bloque l'adresse** après N échecs (fail2ban), on impose la **double authentification** et des mots de passe robustes." } ],
  correction: "Corrigé — Constat attendu : l'hôte **203.0.113.42** mène une **force brute** sur **POST /login.php** du serveur **192.0.2.10**, avec 8 mots de passe différents sur le compte `admin`. Indice d'automatisation : `User-Agent: python-requests/2.31`. Le serveur répond **401** à chaque fois (aucune réussite dans cette capture). Contre-mesures : rate-limiting / fail2ban, verrouillage temporaire du compte, 2FA, politique de mots de passe, journalisation + alerte. Filtres utiles à montrer : `http`, `ip.src==203.0.113.42`, `http.request.method==\"POST\"`. Prolongement : « Suivre le flux HTTP » pour lire les corps, et `Statistiques → Conversations` pour voir le volume par IP." },

{ id: 'tp-s-packettracer', level: 'superieur', category: 'Réseaux', tool: 'Cisco Packet Tracer', duration: 90,
  title: 'TP : segmenter et filtrer un réseau (Cisco Packet Tracer)',
  summary: "Construire la topologie d'un campus, créer des VLAN et écrire une liste de contrôle d'accès qui isole les élèves.",
  intro: "Tu es administrateur réseau d'un petit campus. Objectif **défensif** : séparer les élèves, les personnels et les serveurs publics, puis empêcher le réseau élèves d'atteindre le réseau des personnels, tout en laissant chacun accéder au serveur web. Tu construis et configures le tout dans **Cisco Packet Tracer**.",
  material: ["Cisco Packet Tracer (gratuit via Cisco Networking Academy)", "La table d'adressage tp-packettracer-adressage.csv"],
  files: [{ name: 'tp-packettracer-adressage.csv', src: '/labs/tp-packettracer-adressage.csv', desc: "Plan d'adressage à respecter (équipements, interfaces, VLAN)." }],
  figures: [{ src: '/figures/lab-topologie-campus.svg', caption: "La topologie à reproduire : deux VLAN utilisateurs, une DMZ, un routeur et un pare-feu." }],
  steps: [
    "1. Place les équipements : 2 commutateurs 2960, 1 routeur 4331, 2 PC, 1 serveur, selon le schéma.",
    "2. Crée les **VLAN 10 (élèves)** et **VLAN 20 (personnels)** sur les commutateurs. Affecte les ports d'accès des PC au bon VLAN.",
    "3. Configure les liens commutateur ↔ routeur en **trunk** (`switchport mode trunk`).",
    "4. Sur le routeur, crée les **sous-interfaces** (`G0/0.10`, `G0/0.20`) avec l'encapsulation `dot1Q` et les passerelles de la table d'adressage.",
    "5. Vérifie qu'un PC élève **ping** sa passerelle, puis le serveur web.",
    "6. Écris une **liste de contrôle d'accès (ACL)** qui **refuse** le trafic du VLAN 10 vers le VLAN 20, et **autorise** le reste. Applique-la dans le bon sens sur la bonne interface.",
    "7. Teste : un PC élève ne doit **plus** joindre le poste prof, mais doit toujours joindre le serveur web." ],
  deliverable: "Le fichier .pkt, plus une capture du résultat des deux tests ping (échec vers VLAN 20, succès vers le serveur).",
  questions: [
    { q: "Quel mode de port relie deux commutateurs en transportant plusieurs VLAN ?", kind: 'text', answer: 'trunk', accept: ['mode trunk', 'port trunk'],
      solution: "Le mode **trunk** (802.1Q) étiquette les trames pour transporter plusieurs VLAN sur un seul lien." },
    { q: "Pour que deux VLAN communiquent, il faut…", kind: 'choice', options: ['un routage entre VLAN (routeur ou commutateur L3)', 'un seul grand VLAN', 'désactiver les VLAN'], answer: 0,
      solution: "Deux VLAN sont deux réseaux IP : seul un **routage inter-VLAN** (routeur ou switch de niveau 3) les relie, et c'est là qu'on filtre." },
    { q: "Quelle adresse de passerelle le VLAN 10 (élèves) utilise-t-il, d'après la table d'adressage ?", kind: 'text', answer: '10.10.0.1',
      solution: "La sous-interface `G0/0.10` du routeur porte `10.10.0.1` : c'est la passerelle des élèves." },
    { q: "Une ACL standard doit être placée…", kind: 'choice', options: ["au plus près de la destination à protéger", "n'importe où", "uniquement sur les PC"], answer: 0,
      solution: "Une ACL **standard** (qui ne filtre que la source) se place au plus près de la **destination** pour ne pas bloquer trop tôt un trafic légitime. Une ACL étendue se place près de la source." },
    { q: "Après l'ACL, un PC élève doit-il encore pouvoir joindre le serveur web ?", kind: 'choice', options: ['Oui', 'Non'], answer: 0,
      solution: "Oui : on bloque seulement VLAN 10 → VLAN 20. L'accès au serveur web (DMZ) reste autorisé." } ],
  correction: "Corrigé — Commandes clés : `vlan 10 / name Eleves`, `interface range fa0/1-10 / switchport access vlan 10`, `interface g0/1 / switchport mode trunk`. Routeur : `interface g0/0.10 / encapsulation dot1Q 10 / ip address 10.10.0.1 255.255.255.0`. ACL étendue recommandée : `access-list 110 deny ip 10.10.0.0 0.0.0.255 10.20.0.0 0.0.0.255` puis `permit ip any any`, appliquée `in` sur `g0/0.10`. Vérifs : `show vlan brief`, `show ip interface brief`, `ping`. Erreur fréquente : oublier le `permit ip any any` final (toute ACL se termine par un deny implicite) → plus aucun trafic ne passe." },

{ id: 'tp-s-vm-linux', level: 'superieur', category: 'Systèmes', tool: 'VirtualBox + Linux', duration: 90,
  title: 'TP : monter un labo en machine virtuelle et analyser un journal Linux',
  summary: "Créer une VM Linux sur un réseau isolé, prendre un instantané, puis repérer une intrusion dans auth.log.",
  intro: "Pour s'entraîner sans danger, on travaille dans une **machine virtuelle** isolée. Tu installes une VM Linux sur un **réseau privé hôte-seul** (coupé d'Internet), tu prends un **instantané** (snapshot) pour pouvoir tout annuler, puis tu analyses un **journal d'authentification** pour retrouver une connexion frauduleuse — une tâche classique d'analyste.",
  material: ["VirtualBox (gratuit)", "Une image Linux (Ubuntu ou Debian)", "Le journal tp-linux-auth.log à analyser"],
  files: [{ name: 'tp-linux-auth.log', src: '/labs/tp-linux-auth.log', desc: "Extrait de /var/log/auth.log à analyser avec grep." }],
  figures: [{ src: '/figures/lab-vm-labo.svg', caption: "Un réseau privé « hôte-seul » isole les VM d'Internet ; l'instantané permet de revenir à l'état propre." }],
  steps: [
    "1. Dans VirtualBox, crée une VM, règle sa carte réseau sur **Réseau privé hôte** (host-only) pour l'isoler d'Internet.",
    "2. Installe Linux, mets-le à jour, puis prends un **instantané** nommé « état propre ».",
    "3. Récupère **tp-linux-auth.log** dans la VM. Compte les échecs de connexion SSH : `grep -c \"Failed password\" tp-linux-auth.log`.",
    "4. Repère l'adresse qui échoue en rafale : `grep \"Failed password\" tp-linux-auth.log | grep -o \"from [0-9.]*\" | sort | uniq -c | sort -rn`.",
    "5. Cherche si cette même adresse a **fini par réussir** : `grep \"Accepted password\" tp-linux-auth.log`.",
    "6. Conclus : l'attaque a-t-elle réussi ? Sur quel compte ? Propose deux mesures de **durcissement SSH**.",
    "7. Restaure l'instantané « état propre » pour remettre la VM à zéro." ],
  deliverable: "Les commandes utilisées et leur résultat, plus ta conclusion (compte compromis, heure, mesures).",
  questions: [
    { q: "Quelle adresse IP mène la rafale d'échecs de connexion ?", kind: 'text', answer: '198.51.100.23',
      solution: "`198.51.100.23` : onze `Failed password for admin` consécutifs proviennent de cette adresse." },
    { q: "Combien d'échecs « Failed password for admin » depuis cette adresse ?", kind: 'num', answer: 11,
      solution: "Onze tentatives échouées, puis une réussie : la force brute a abouti." },
    { q: "L'attaque a-t-elle fini par réussir sur le compte admin ?", kind: 'choice', options: ['Oui, un Accepted password suit la rafale', 'Non, aucune réussite', "Impossible à savoir"], answer: 0,
      solution: "Oui : `Accepted password for admin from 198.51.100.23` à 03:47:10 suit immédiatement la rafale. Le compte est compromis." },
    { q: "Quel réglage SSH empêche le mieux la force brute sur les mots de passe ?", kind: 'choice',
      options: ["Authentification par clé et désactivation du mot de passe", "Changer la couleur du terminal", "Augmenter la taille de la fenêtre"], answer: 0,
      solution: "Passer à l'**authentification par clé** (`PasswordAuthentication no`), limiter les essais, installer **fail2ban**, interdire la connexion directe de **root**." },
    { q: "Pourquoi travailler sur un réseau hôte-seul dans ce TP ?", kind: 'choice', options: ["Pour isoler la VM d'Internet et éviter tout risque", "Pour aller plus vite", "Pour économiser de la mémoire"], answer: 0,
      solution: "L'isolement garantit qu'aucune manipulation ne sort du labo : on s'entraîne sans danger." } ],
  correction: "Corrigé — `grep -c \"Failed password\"` → 12 échecs au total, dont **11** pour `admin` depuis **198.51.100.23**, suivis d'un `Accepted password for admin` à **03:47:10** : intrusion **réussie**, compte `admin` compromis. Durcissement attendu : clés SSH + `PasswordAuthentication no`, `PermitRootLogin no`, `MaxAuthTries`, fail2ban, port filtré, 2FA. Rappeler la valeur de l'instantané : on restaure l'« état propre » en fin de séance. Insister sur l'usage strictement **analytique** du journal (on détecte, on ne reproduit pas)." },

{ id: 'tp-s-cyberchef', level: 'superieur', category: 'Cryptographie', tool: 'CyberChef', duration: 45,
  title: 'TP : décoder une donnée exfiltrée (CyberChef)',
  summary: "Reconnaître des couches d'encodage (Base64, hexadécimal) et retrouver le message d'origine avec CyberChef.",
  intro: "Un poste envoie vers l'extérieur une donnée **encodée** pour échapper aux filtres. Attention : **encoder n'est pas chiffrer** — c'est réversible sans clé. Ton travail défensif est de **décoder** la donnée interceptée pour comprendre ce qui fuit, à l'aide de **CyberChef** (outil en ligne, rien à installer).",
  material: ["Un navigateur (CyberChef : gchq.github.io/CyberChef) ou la boîte à outils des défis CTF de la plateforme", "Le fichier tp-cyberchef-donnee.txt"],
  files: [{ name: 'tp-cyberchef-donnee.txt', src: '/labs/tp-cyberchef-donnee.txt', desc: "La donnée interceptée, encodée deux fois." }],
  figures: [{ src: '/figures/cours-crypto-sym-asym.svg', caption: "Un encodage n'utilise aucune clé : il protège donc beaucoup moins qu'un chiffrement." }],
  steps: [
    "1. Ouvre **tp-cyberchef-donnee.txt** et copie la chaîne.",
    "2. Dans CyberChef, colle-la dans *Input*. Observe : des lettres, chiffres, parfois `=` en fin → ça ressemble à du **Base64**.",
    "3. Glisse l'opération **From Base64**. Le résultat n'est que des chiffres et des lettres a–f → c'est de l'**hexadécimal**.",
    "4. Ajoute l'opération **From Hex**. Lis le message clair qui apparaît.",
    "5. Relève le compte, l'hôte concerné et le « drapeau » `CS{...}` présent dans le message.",
    "6. Explique pourquoi un simple double encodage ne protège rien, et ce qu'il aurait fallu pour vraiment protéger la donnée." ],
  deliverable: "Le message décodé (recette CyberChef : From Base64 → From Hex) et ta réponse sur la différence encodage/chiffrement.",
  questions: [
    { q: "Quelles deux opérations, dans l'ordre, retrouvent le message clair ?", kind: 'choice',
      options: ['From Base64 puis From Hex', 'From Hex puis From Base64', 'To Base64 puis To Hex'], answer: 0,
      solution: "La donnée a été encodée en hexadécimal **puis** en Base64 ; on décode donc dans l'ordre inverse : **From Base64**, puis **From Hex**." },
    { q: "Quel est le drapeau CS{...} contenu dans le message décodé ?", kind: 'text', answer: 'journal_a_surveiller', accept: ['cs{journal_a_surveiller}'],
      solution: "Le message décodé se termine par `CS{journal_a_surveiller}`." },
    { q: "Encoder une donnée (Base64, hex) la protège-t-il comme un chiffrement ?", kind: 'choice', options: ["Non : c'est réversible sans aucune clé", "Oui, autant qu'un chiffrement", "Oui, si on encode deux fois"], answer: 0,
      solution: "Non. Un encodage ne demande pas de clé : n'importe qui le défait. Seul le **chiffrement** (avec une clé secrète) protège réellement." },
    { q: "Qu'aurait-il fallu pour vraiment protéger cette donnée en transit ?", kind: 'choice', options: ['Du chiffrement (ex. TLS) avec une clé', 'Un troisième encodage', 'La renommer'], answer: 0,
      solution: "Un **chiffrement** avec clé (par ex. une connexion TLS) : sans la clé, la donnée reste illisible, même interceptée." } ],
  correction: "Corrigé — Recette CyberChef : `From Base64` → `From Hex`. Message clair : *« Exfiltration detectee : compte=svc-sauvegarde hote=192.0.2.77 CS{journal_a_surveiller} »*. Message pédagogique central : **encodage ≠ chiffrement**. Prolongement défensif : comment un outil de détection (DLP, IDS) repère ce genre de flux, et pourquoi journaliser les connexions sortantes du compte de service `svc-sauvegarde`." }
];

// Niveau de difficulté des TP d'origine (1 Découverte · 2 Intermédiaire · 3 Avancé), puis les TP ajoutés.
const NIVEAU = { 'tp-l-motdepasse': 1, 'tp-l-metadonnees': 1, 'tp-s-cyberchef': 1, 'tp-s-wireshark': 2, 'tp-s-packettracer': 2, 'tp-s-vm-linux': 2 };
LABS.forEach(l => { if (!l.niveau) l.niveau = NIVEAU[l.id] || 2; });
LABS.push(...require('./labs-extra'), ...require('./labs-dev-ia'));
// Plateforme 100 % supérieur : les TP de niveau lycée ne sont plus proposés.
for (let i = LABS.length - 1; i >= 0; i--) if (LABS[i].level !== 'superieur') LABS.splice(i, 1);
LABS.sort((x, y) => x.niveau - y.niveau);
const NIVEAUX = { 1: 'Découverte', 2: 'Intermédiaire', 3: 'Avancé' };

const byId = new Map(LABS.map(l => [l.id, l]));

// Vue publique d'une question : jamais la bonne réponse pour un élève.
function publicQuestion(q, forTeacher) {
  const base = { q: q.q, kind: q.kind };
  if (q.options) base.options = q.options;
  if (forTeacher) { base.answer = q.answer; base.accept = q.accept; base.solution = q.solution; }
  return base;
}
// Vue publique d'un TP. forTeacher=false → aucune réponse, aucun corrigé.
function publicView(l, forTeacher) {
  const { correction, questions, ...rest } = l;
  const v = { ...rest, questions: questions.map(q => publicQuestion(q, forTeacher)) };
  if (forTeacher) v.correction = correction;
  return v;
}
// Normalisation d'une réponse texte : minuscules, sans accents, espaces réduits.
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
function checkAnswer(q, value) {
  if (q.kind === 'num') return Number(value) === q.answer;
  if (q.kind === 'choice') return Number(value) === q.answer;
  const v = norm(value); if (!v) return false;
  return v === norm(q.answer) || (q.accept || []).some(a => norm(a) === v);
}
// Corrige une copie : renvoie le score et, par question, juste/faux (sans jamais donner la bonne réponse).
function grade(l, answers) {
  const results = l.questions.map((q, i) => ({ i, correct: checkAnswer(q, answers?.[i]) }));
  return { score: results.filter(r => r.correct).length, total: l.questions.length, results };
}

module.exports = { LABS, NIVEAUX, byId, publicView, grade, checkAnswer };
