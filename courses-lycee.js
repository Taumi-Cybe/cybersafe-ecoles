// Cours de culture informatique pour le lycée (programme SNT et au-delà) : réseaux, Web, infrastructure, cloud,
// langages de programmation, données… Chaque cours : introduction, pages illustrées de schémas, exercices corrigés, quiz.
// Mise en forme : **gras**, `code`, listes « - » / « 1. », paragraphes séparés par une ligne vide, blocs ```.
module.exports = [
/* ═════════ INTERNET ET RÉSEAUX ═════════ */
{ level: 'lycee', category: 'Réseaux', duration: 35, icon: '🌍', title: 'Internet et les réseaux : comment ça marche ?',
  summary: 'Du Wi-Fi de ta maison aux câbles sous-marins : paquets, adresses IP, routeurs et DNS.',
  intro: "Chaque jour, tu envoies des messages, regardes des vidéos et consultes des sites sans voir la machinerie qui rend tout cela possible. Dans ce cours, tu vas suivre le voyage d'un message, de ton téléphone jusqu'à un serveur à l'autre bout du monde.",
  objectives: ["Distinguer **réseau local** et **Internet**", "Expliquer pourquoi les données voyagent en **paquets**", "Lire une **adresse IP** et dire à quoi sert un **routeur**", "Expliquer le rôle du **DNS**"],
  prerequisites: ["Aucun"],
  steps: [
    { icon: '🏠', title: 'Le réseau de la maison', text: "Chez toi, ta **box** crée un **réseau local** : téléphones, ordinateurs, console et télé y sont reliés par Wi-Fi ou par câble. La box joue plusieurs rôles à la fois : point d'accès **Wi-Fi**, **commutateur** (elle relie les appareils entre eux) et **routeur** (elle relie ton réseau local à Internet).\n\nPour sortir de la maison, tes données passent par ton **fournisseur d'accès** (FAI), puis par d'autres réseaux jusqu'au serveur visé.",
      schema: { type: 'flow', title: 'Le chemin d\'une requête', nodes: [{ t: 'Ton téléphone' }, { t: 'Box', s: 'Wi-Fi + routeur', hl: true }, { t: 'Fournisseur d\'accès' }, { t: 'Internet', s: 'réseaux interconnectés' }, { t: 'Serveur', s: 'du site visité' }], edges: ['Wi-Fi', 'fibre / ADSL', 'opérateurs', 'datacenter'] } },
    { icon: '🌍', title: 'Un réseau de réseaux', text: "**Internet** n'est pas un gros ordinateur central : c'est l'**interconnexion de dizaines de milliers de réseaux** (box, entreprises, universités, opérateurs) qui acceptent de s'échanger des données.\n\nCes réseaux sont reliés par de la fibre optique et par des **câbles sous-marins** qui traversent les océans : ils transportent plus de 95 % du trafic entre continents, bien plus que les satellites.",
      tip: "Internet = l'infrastructure. Le Web n'est qu'un des services qui l'utilisent, comme le mail ou les jeux en ligne." },
    { icon: '📦', title: 'Découper en paquets', text: "Une photo envoyée n'est pas transmise d'un bloc : elle est **découpée en paquets** d'environ 1 500 octets. Chaque paquet porte une étiquette : adresse de départ, adresse d'arrivée, numéro d'ordre.\n\nLes paquets peuvent emprunter des **chemins différents** et arriver dans le désordre : l'appareil destinataire les remet dans l'ordre et redemande ceux qui manquent. Si un câble est coupé, les paquets passent ailleurs : Internet est très résistant.",
      schema: { type: 'flow', title: 'Une photo de 6 000 octets', nodes: [{ t: 'Photo', s: '6 000 octets' }, { t: '4 paquets', s: 'n°1 à n°4, ~1 500 octets', hl: true }, { t: 'Chemins variés', s: 'arrivée dans le désordre' }, { t: 'Photo reconstituée', s: 'paquets remis dans l\'ordre' }] } },
    { icon: '🔢', title: 'L\'adresse IP', text: "Chaque appareil connecté a une **adresse IP**, comme une adresse postale. En IPv4, elle s'écrit avec 4 nombres de 0 à 255 : `192.168.1.12`. Il n'en existe qu'environ 4,3 milliards, ce qui ne suffit plus : **IPv6** en offre un nombre gigantesque (2 puissance 128), par exemple `2001:db8::1`.\n\nTes appareils à la maison ont des adresses **privées** (souvent `192.168.x.x`) ; ta box a une adresse **publique**, visible sur Internet, qu'elle partage pour tous tes appareils.",
      tip: "Ton adresse IP publique révèle approximativement ta ville et ton fournisseur d'accès." },
    { icon: '🚦', title: 'Routeurs et protocoles', text: "Les **routeurs** sont les aiguilleurs d'Internet : à chaque étape, ils lisent l'adresse de destination et envoient le paquet vers le routeur suivant le plus adapté.\n\nPour se comprendre, les machines suivent des règles communes, les **protocoles**, organisés en couches :",
      schema: { type: 'stack', title: 'Les couches d\'Internet', layers: [{ t: 'Application', s: 'HTTP (Web), SMTP (mail)… : ce que fait le service' }, { t: 'Transport', s: 'TCP : tout arrive, dans l\'ordre' }, { t: 'Internet', s: 'IP : adresser et router les paquets', hl: true }, { t: 'Lien', s: 'Wi-Fi, Ethernet, fibre : transmettre physiquement' }] } },
    { icon: '📜', title: 'Le DNS, l\'annuaire d\'Internet', text: "Retenir `142.250.74.238` serait pénible. Le **DNS** traduit les noms faciles à retenir en adresses IP : quand tu tapes `wikipedia.org`, ton appareil demande d'abord au DNS l'adresse correspondante, puis contacte le serveur.\n\nC'est aussi pourquoi les pirates créent des noms **ressemblants** (`wikipedla.org`) : une lettre change et tu arrives sur un autre serveur.",
      schema: { type: 'seq', title: 'Résoudre un nom', actors: ['Ton appareil', 'Serveur DNS', 'Serveur web'], msgs: [{ from: 0, to: 1, t: 'adresse de wikipedia.org ?' }, { from: 1, to: 0, t: '185.15.58.224' }, { from: 0, to: 2, t: 'demande de la page' }, { from: 2, to: 0, t: 'page' }] } }
  ],
  exercises: [
    { q: 'Quel appareil relie ton réseau local à Internet ?', kind: 'choice', options: ['Le routeur (dans la box)', 'L\'écran', 'Le clavier'], answer: 0, solution: 'Le **routeur**, intégré à ta box.' },
    { q: 'Une vidéo de **15 000 octets** est découpée en paquets de **1 500 octets**. Combien de paquets ?', kind: 'num', answer: 10, solution: '15 000 ÷ 1 500 = **10 paquets**.' },
    { q: 'L\'adresse `300.12.5.1` est-elle une adresse IPv4 valide ?', kind: 'choice', options: ['Oui', 'Non'], answer: 1, hint: 'Chaque nombre va de 0 à 255.', solution: '**Non** : 300 dépasse 255.' },
    { q: 'Quel service traduit `wikipedia.org` en adresse IP ? (sigle)', kind: 'text', answer: 'DNS', solution: 'Le **DNS** (Domain Name System).' }
  ],
  questions: [
    ['Internet, c\'est…', ['Un ordinateur géant', 'Une interconnexion de nombreux réseaux', 'La même chose que le Web'], 1, 'C\'est un réseau de réseaux.'],
    ['Pourquoi découper les données en paquets ?', ['Pour circuler efficacement, par des chemins différents', 'Pour les rendre plus jolies', 'Parce que les câbles sont petits'], 0, 'Chaque paquet trouve son chemin.'],
    ['Quel est le rôle du DNS ?', ['Chiffrer', 'Traduire un nom de domaine en adresse IP', 'Bloquer les virus'], 1, 'C\'est l\'annuaire d\'Internet.'],
    ['Par où passe l\'essentiel du trafic entre continents ?', ['Les satellites', 'Les câbles sous-marins', 'La 4G'], 1, 'Plus de 95 % du trafic intercontinental.'],
    ['Que fait un routeur ?', ['Il oriente les paquets vers leur destination', 'Il affiche les pages', 'Il stocke les photos'], 0, 'C\'est l\'aiguilleur du réseau.'],
    ['Quel protocole vérifie que tous les paquets sont arrivés ?', ['TCP', 'DNS', 'HTML'], 0, 'TCP redemande les paquets perdus.']
  ] },

/* ═════════ LE WEB ═════════ */
{ level: 'lycee', category: 'Web', duration: 35, icon: '🌐', title: 'Le Web : pages, liens et moteurs de recherche',
  summary: 'URL, HTML et CSS, HTTP et HTTPS, moteurs de recherche, cookies et droit d\'auteur.',
  intro: "Le Web est le service le plus utilisé d'Internet. Dans ce cours, tu apprends à lire une adresse web comme un professionnel, à comprendre ce qu'est une page, comment ton navigateur la récupère, et comment les moteurs de recherche choisissent ce qu'ils te montrent.",
  objectives: ["Décomposer une **URL** et repérer le vrai **nom de domaine**", "Comprendre le rôle de **HTML**, **CSS** et **JavaScript**", "Expliquer ce que garantit **HTTPS**", "Décrire le fonctionnement d'un **moteur de recherche**"],
  prerequisites: ["Internet et les réseaux"],
  steps: [
    { icon: '🌐', title: 'Le Web, un service d\'Internet', text: "Le **Web** a été inventé en **1989** par Tim Berners-Lee au CERN, près de Genève. C'est un ensemble de **pages reliées par des liens hypertextes**, consultées avec un **navigateur** (Firefox, Chrome, Safari, Edge…).\n\nIl repose sur trois inventions : les **URL** (adresses), le **HTML** (langage des pages) et le protocole **HTTP** (échange entre navigateur et serveur)." },
    { icon: '🔗', title: 'Lire une URL', text: "Le **nom de domaine** indique **qui possède le site**. Il se lit de droite à gauche : `.fr`, puis `gouv.fr`, puis `education.gouv.fr`.\n\nAttention aux pièges : dans `education.gouv.fr.mon-site.com/connexion`, le vrai domaine est **mon-site.com** ; « education.gouv.fr » n'est qu'un morceau du nom choisi par l'auteur du site.",
      schema: { type: 'table', title: 'Anatomie de https://www.education.gouv.fr/le-lycee/programmes', head: ['Partie', 'Exemple', 'Rôle'], rows: [['Protocole', 'https', 'connexion chiffrée'], ['**Nom de domaine**', '**www.education.gouv.fr**', '**qui possède le site**'], ['Chemin', '/le-lycee/programmes', 'quelle page sur ce site']] },
      tip: "Le vrai domaine est toujours juste avant le premier « / » qui suit https://." },
    { icon: '🧱', title: 'HTML, CSS et JavaScript', text: "Une page web est un fichier texte en **HTML**, qui décrit la **structure** avec des **balises** :\n\n```\n<h1>Mon exposé</h1>\n<p>Le Web a été inventé en <strong>1989</strong>.</p>\n<a href=\"https://fr.wikipedia.org\">Source</a>\n```\n\nLe **CSS** gère l'**apparence** (couleurs, polices, mise en page) et le **JavaScript** l'**interactivité** (menus, formulaires, jeux). Clic droit → « Afficher le code source » pour voir le HTML de n'importe quelle page.",
      schema: { type: 'stack', title: 'Les trois langages d\'une page', layers: [{ t: 'JavaScript', s: 'le comportement : interactions, calculs', n: 'JS' }, { t: 'CSS', s: 'l\'apparence : couleurs, mise en page', n: 'CSS' }, { t: 'HTML', s: 'la structure : titres, paragraphes, liens, images', n: 'HTML', hl: true }] } },
    { icon: '🔒', title: 'HTTP et HTTPS', text: "Le navigateur **demande** une page au serveur avec le protocole **HTTP** ; le serveur **répond** avec le HTML, puis les images, le CSS…\n\nAvec **HTTPS**, les échanges sont **chiffrés** : personne sur le chemin (Wi-Fi public, opérateur) ne peut lire ni modifier ce que tu envoies. Le cadenas indique une connexion chiffrée… mais **pas** que le site est honnête : un faux site peut aussi avoir un cadenas.",
      schema: { type: 'seq', title: 'Afficher une page', actors: ['Navigateur', 'Serveur web'], msgs: [{ from: 0, to: 1, t: 'GET /index.html' }, { from: 1, to: 0, t: '200 OK + HTML' }, { from: 0, to: 1, t: 'GET /style.css, /photo.jpg' }, { from: 1, to: 0, t: 'fichiers demandés' }] } },
    { icon: '🔍', title: 'Les moteurs de recherche', text: "Un moteur de recherche travaille en trois étapes :\n\n1. **Exploration** : des robots parcourent le Web en suivant les liens.\n2. **Indexation** : les mots de chaque page sont rangés dans un index géant.\n3. **Classement** : pour ta requête, un algorithme classe les pages selon leur pertinence et leur popularité (notamment les liens qui pointent vers elles).\n\nLes premiers résultats sont souvent des **annonces payantes**, signalées par « Sponsorisé ».",
      schema: { type: 'flow', nodes: [{ t: 'Exploration', s: 'robots qui suivent les liens' }, { t: 'Indexation', s: 'mot → pages', hl: true }, { t: 'Classement', s: 'pertinence + popularité' }, { t: 'Résultats', s: 'dont annonces' }] } },
    { icon: '⚖️', title: 'Cookies et droit d\'auteur', text: "Un **cookie** est un petit fichier déposé par un site dans ton navigateur : utile pour rester connecté, mais aussi pour te **suivre** à des fins publicitaires. En Europe, tu as le droit de **refuser** les cookies non essentiels.\n\nCe qui est en ligne n'est **pas libre de droits** : les licences **Creative Commons** indiquent ce qui est autorisé (`CC BY` : citer l'auteur ; `NC` : pas d'usage commercial ; `SA` : partager dans les mêmes conditions ; `ND` : pas de modification)." }
  ],
  exercises: [
    { q: 'Quel est le vrai nom de domaine de `https://impots.gouv.fr.verification-compte.com/login` ?', kind: 'text', answer: 'verification-compte.com', accept: ['www.verification-compte.com'], hint: 'Regarde juste avant le premier « / ».', solution: '**verification-compte.com** : tout ce qui est à gauche fait partie du nom choisi par le propriétaire de ce domaine. C\'est un piège de phishing.' },
    { q: 'Quel langage gère l\'**apparence** d\'une page (couleurs, polices) ?', kind: 'text', answer: 'CSS', solution: 'Le **CSS**.' },
    { q: 'Quelle balise HTML crée un **lien** ?', kind: 'choice', options: ['<p>', '<a>', '<h1>'], answer: 1, solution: 'La balise `<a href="…">`.' },
    { q: 'Une image est sous licence **CC BY-NC**. Peux-tu l\'utiliser dans un exposé en citant l\'auteur ?', kind: 'choice', options: ['Oui', 'Non'], answer: 0, solution: '**Oui** : usage non commercial avec citation de l\'auteur.' }
  ],
  questions: [
    ['Qui a inventé le Web, et quand ?', ['Bill Gates en 1995', 'Tim Berners-Lee en 1989', 'Google en 1998'], 1, 'Au CERN, en 1989.'],
    ['Dans https://education.gouv.fr.mon-site.com/page, quel est le vrai domaine ?', ['education.gouv.fr', 'mon-site.com', 'page'], 1, 'Juste avant le premier « / ».'],
    ['À quoi sert le HTML ?', ['À décrire la structure d\'une page', 'À chiffrer', 'À relier les réseaux'], 0, 'Titres, paragraphes, liens…'],
    ['Que garantit HTTPS ?', ['Que le site est honnête', 'Que la connexion est chiffrée', 'Que le site est rapide'], 1, 'Un faux site peut aussi utiliser HTTPS.'],
    ['Quelle étape d\'un moteur consiste à parcourir le Web ?', ['L\'exploration', 'Le classement', 'L\'affichage'], 0, 'Les robots suivent les liens.'],
    ['Peut-on réutiliser librement une image trouvée en ligne ?', ['Oui', 'Non, sauf si sa licence l\'autorise', 'Oui si on la recadre'], 1, 'Le droit d\'auteur s\'applique en ligne.']
  ] },

/* ═════════ INFRASTRUCTURE ═════════ */
{ level: 'lycee', category: 'Infrastructure', duration: 30, icon: '🗄️', title: 'Infrastructure : serveurs et centres de données',
  summary: 'Ce qu\'est un serveur, comment fonctionne un datacenter et comment on protège une infrastructure.',
  intro: "Derrière chaque application se cachent des **serveurs** rangés dans des **centres de données**. Ce cours te fait visiter cette infrastructure invisible : à quoi ressemble un serveur, pourquoi on le double, comment on le protège.",
  objectives: ["Définir un **serveur** et le modèle **client-serveur**", "Décrire un **centre de données** et ses besoins (énergie, refroidissement)", "Expliquer la **redondance** et la **sauvegarde**", "Citer les protections de base d'une infrastructure (**pare-feu**, mises à jour)"],
  prerequisites: ["Internet et les réseaux"],
  steps: [
    { icon: '🖥️', title: 'Client et serveur', text: "Un **serveur** est un ordinateur qui **rend un service** à d'autres ordinateurs, les **clients** : envoyer des pages web, stocker des fichiers, distribuer des mails, faire tourner un jeu en ligne.\n\nUn serveur n'a souvent ni écran ni clavier : il est rangé dans une **baie** (une armoire métallique) et s'administre **à distance**. Il fonctionne 24 h/24.",
      schema: { type: 'flow', title: 'Modèle client-serveur', nodes: [{ t: 'Clients', s: 'téléphones, ordinateurs' }, { t: 'Réseau', s: 'Internet' }, { t: 'Serveur', s: 'web, mail, jeu, stockage', hl: true }], edges: ['requêtes', 'réponses'] } },
    { icon: '🏭', title: 'Le centre de données', text: "Un **centre de données** (datacenter) est un bâtiment qui héberge des milliers de serveurs. Il a besoin de :\n\n- **électricité** en continu (avec batteries et groupes électrogènes de secours) ;\n- **refroidissement** : les serveurs chauffent énormément ;\n- **connexions réseau** multiples vers Internet ;\n- **sécurité physique** : badges, caméras, gardiens.\n\nLes datacenters consomment beaucoup d'énergie ; leur efficacité se mesure par le **PUE** (énergie totale ÷ énergie des serveurs, idéalement proche de 1).",
      schema: { type: 'zones', title: 'Organisation d\'un datacenter', zones: [{ t: 'Accès', items: ['badges', 'contrôle d\'identité'] }, { t: 'Salles serveurs', tone: 'in', items: ['baies de serveurs', 'stockage', 'équipements réseau'] }, { t: 'Technique', tone: 'dmz', items: ['climatisation', 'onduleurs, batteries', 'groupes électrogènes'] }] } },
    { icon: '🔄', title: 'Redondance : ne jamais dépendre d\'un seul élément', text: "Un serveur peut tomber en panne. Pour qu'un service reste disponible, on **double** les éléments critiques : deux alimentations, plusieurs disques (RAID), plusieurs serveurs derrière un **répartiteur de charge**, et parfois deux datacenters éloignés.\n\nSi un élément casse, un autre prend le relais : c'est la **haute disponibilité**.",
      schema: { type: 'flow', title: 'Répartition de charge', nodes: ['Utilisateurs', { t: 'Répartiteur de charge', hl: true }, { t: 'Serveur A · Serveur B · Serveur C', s: 'si A tombe, B et C continuent' }] } },
    { icon: '💾', title: 'Sauvegarder', text: "La redondance protège contre la panne, pas contre l'erreur ou le piratage : si un fichier est effacé ou chiffré par un virus, il l'est partout. Il faut donc des **sauvegardes**, selon la règle **3-2-1** : **3** copies, sur **2** supports différents, dont **1** hors du site.\n\nEt une sauvegarde ne vaut que si l'on a **testé la restauration**." },
    { icon: '🛡️', title: 'Protéger une infrastructure', text: "Les bases de la protection :\n\n- un **pare-feu** ne laisse passer que les connexions autorisées ;\n- les **mises à jour** corrigent les failles connues ;\n- les comptes d'administration ont des **mots de passe solides** et la **double authentification** ;\n- les réseaux sont **séparés** (le Wi-Fi des visiteurs n'atteint pas les serveurs) ;\n- tout est **surveillé** (journaux, alertes).",
      tip: "La majorité des attaques réussies exploitent une faille déjà corrigée… sur des serveurs non mis à jour." }
  ],
  exercises: [
    { q: 'Ton navigateur demande une page à un serveur. Ton navigateur est le…', kind: 'choice', options: ['client', 'serveur', 'routeur'], answer: 0, solution: 'Le **client** : il demande, le serveur répond.' },
    { q: 'Un datacenter consomme 1 500 kWh au total pour 1 000 kWh utilisés par les serveurs. Calcule son **PUE**.', kind: 'num', answer: 1.5, hint: 'PUE = énergie totale ÷ énergie des serveurs.', solution: '1 500 ÷ 1 000 = **1,5** : un tiers de l\'énergie sert au refroidissement et aux équipements annexes.' },
    { q: 'Selon la règle 3-2-1, combien de copies doivent être **hors du site** ?', kind: 'num', answer: 1, solution: 'Au moins **1** copie hors site (incendie, inondation, vol).' },
    { q: 'Quel équipement répartit les visiteurs entre plusieurs serveurs ?', kind: 'choice', options: ['Un répartiteur de charge', 'Un onduleur', 'Une clé USB'], answer: 0, solution: 'Le **répartiteur de charge** (load balancer).' }
  ],
  questions: [
    ['Qu\'est-ce qu\'un serveur ?', ['Un ordinateur qui rend un service à d\'autres', 'Un câble', 'Un navigateur'], 0, 'Il répond aux requêtes des clients.'],
    ['Pourquoi les datacenters ont-ils des groupes électrogènes ?', ['Pour fonctionner même en cas de coupure', 'Pour chauffer', 'Pour le Wi-Fi'], 0, 'Les services doivent rester disponibles.'],
    ['À quoi sert la redondance ?', ['Continuer à fonctionner malgré une panne', 'Aller plus vite', 'Économiser de l\'énergie'], 0, 'Un autre élément prend le relais.'],
    ['La redondance remplace-t-elle les sauvegardes ?', ['Oui', 'Non : une erreur ou un virus touche toutes les copies en direct', 'Seulement le week-end'], 1, 'Il faut des copies séparées et testées.'],
    ['Quel est le rôle d\'un pare-feu ?', ['Filtrer les connexions', 'Refroidir les serveurs', 'Stocker les données'], 0, 'Il ne laisse passer que ce qui est autorisé.']
  ] },

/* ═════════ CLOUD ═════════ */
{ level: 'lycee', category: 'Cloud', duration: 25, icon: '☁️', title: 'Le cloud computing',
  summary: 'Ce que veut dire « dans le cloud », les types de services et les bonnes questions à se poser.',
  intro: "Tes photos sauvegardées automatiquement, tes documents partagés, tes jeux en streaming : tout cela est « dans le cloud ». Mais le cloud n'a rien d'un nuage : ce sont des datacenters bien réels. Ce cours explique ce qu'est le cloud, ce qu'il apporte et les précautions à prendre.",
  objectives: ["Définir le **cloud computing**", "Distinguer **IaaS**, **PaaS** et **SaaS** avec des exemples", "Citer les **avantages** et les **risques** du cloud", "Savoir protéger ses comptes et ses fichiers en ligne"],
  prerequisites: ["Infrastructure : serveurs et centres de données"],
  steps: [
    { icon: '☁️', title: 'Le cloud, c\'est l\'ordinateur de quelqu\'un d\'autre', text: "Le **cloud computing** consiste à utiliser, **via Internet**, des ressources informatiques (stockage, puissance de calcul, logiciels) qui tournent dans les datacenters d'un **fournisseur**, au lieu de les installer chez soi.\n\nOn paie souvent à l'usage, comme l'électricité : plus on consomme, plus on paie. Et l'on accède à ses fichiers **depuis n'importe quel appareil**." },
    { icon: '🧩', title: 'Trois grands types de services', text: "Selon ce que le fournisseur prend en charge, on distingue :",
      schema: { type: 'table', title: 'IaaS, PaaS, SaaS', head: ['Type', 'Ce que tu loues', 'Exemple'], rows: [['**SaaS** (logiciel)', 'une application prête à l\'emploi', 'messagerie en ligne, suite bureautique en ligne'], ['**PaaS** (plateforme)', 'un environnement pour héberger ton code', 'hébergement d\'un site ou d\'une application'], ['**IaaS** (infrastructure)', 'des serveurs virtuels que tu configures', 'louer une machine virtuelle']], caption: 'Plus on monte vers le SaaS, plus le fournisseur gère de choses à ta place.' } },
    { icon: '⚖️', title: 'Avantages et risques', text: "**Avantages** : accès depuis partout, sauvegarde automatique, partage facile, puissance disponible à la demande, pas de matériel à entretenir.\n\n**Points d'attention** :\n\n- tes données sont chez un **autre** : qui peut y accéder ? dans **quel pays** sont-elles stockées, sous quelles lois ?\n- si ton **compte** est piraté, tout est exposé ;\n- un fichier partagé « à toute personne disposant du lien » peut circuler bien au-delà de ce que tu imagines ;\n- sans Internet, plus d'accès.",
      schema: { type: 'zones', zones: [{ t: 'Avantages', tone: 'in', items: ['accès partout', 'sauvegarde automatique', 'partage', 'puissance à la demande'] }, { t: 'Risques', tone: 'out', items: ['compte piraté = tout exposé', 'liens de partage publics', 'localisation des données', 'dépendance à Internet'] }] } },
    { icon: '🔐', title: 'Bien utiliser le cloud', text: "- Protège ton compte avec un **mot de passe unique** et la **double authentification**.\n- Vérifie les **partages** : préfère « personnes précises » à « toute personne disposant du lien ».\n- Garde une **copie** de tes fichiers importants ailleurs (clé USB, disque externe).\n- Ne stocke pas de documents très sensibles sans réfléchir (pièce d'identité, données de santé).",
      tip: "Fais régulièrement le tour de tes fichiers partagés : tu y trouveras souvent des liens oubliés." }
  ],
  exercises: [
    { q: 'Tu utilises une suite bureautique en ligne dans ton navigateur. Est-ce du SaaS, du PaaS ou de l\'IaaS ?', kind: 'text', answer: 'SaaS', solution: '**SaaS** : un logiciel prêt à l\'emploi.' },
    { q: 'Un fichier partagé « à toute personne disposant du lien » est-il protégé si le lien est envoyé par erreur dans un groupe ?', kind: 'choice', options: ['Oui', 'Non'], answer: 1, solution: '**Non** : toute personne qui a le lien peut l\'ouvrir.' },
    { q: 'Quelle protection empêche un pirate d\'entrer dans ton compte cloud même s\'il connaît ton mot de passe ?', kind: 'text', answer: 'la double authentification', accept: ['double authentification', '2fa', 'mfa', 'authentification a deux facteurs'], solution: 'La **double authentification** (2FA).' }
  ],
  questions: [
    ['Où sont physiquement les données « dans le cloud » ?', ['Dans les nuages', 'Dans des centres de données', 'Nulle part'], 1, 'Des serveurs bien réels.'],
    ['Louer une machine virtuelle, c\'est…', ['du SaaS', 'de l\'IaaS', 'du HTML'], 1, 'Infrastructure as a Service.'],
    ['Quel est un risque du cloud ?', ['Un compte piraté expose toutes les données', 'Les fichiers sont trop rapides', 'Aucun'], 0, 'D\'où la double authentification.'],
    ['Quel partage est le plus sûr ?', ['À des personnes précises', 'À toute personne disposant du lien', 'Public sur le Web'], 0, 'Tu contrôles qui accède.'],
    ['Pourquoi garder une copie ailleurs ?', ['En cas de suppression, de piratage ou de panne du service', 'Pour gagner de la place', 'Par habitude'], 0, 'C\'est une sauvegarde indépendante.']
  ] },

/* ═════════ LANGAGES ═════════ */
{ level: 'lycee', category: 'Programmation', duration: 30, icon: '💻', title: 'Les langages de programmation',
  summary: 'Pourquoi tant de langages ? Python, JavaScript, HTML, SQL, C… à quoi sert chacun.',
  intro: "Il existe des centaines de langages de programmation. Pourquoi ? Parce qu'ils ne servent pas aux mêmes choses. Ce cours te donne une carte pour t'y retrouver : ce qu'est un langage, comment l'ordinateur le comprend, et quel langage choisir selon ce que tu veux créer.",
  objectives: ["Définir **langage de programmation** et **algorithme**", "Distinguer langage **compilé** et **interprété**", "Associer les grands langages à leurs **usages**", "Reconnaître un **langage de description** (HTML) et un **langage de requête** (SQL)"],
  prerequisites: ["Aucun"],
  steps: [
    { icon: '🧠', title: 'Algorithme et programme', text: "Un **algorithme** est une méthode, une suite d'étapes précises pour résoudre un problème, comme une recette de cuisine. Un **programme** est l'écriture de cet algorithme dans un **langage** que l'ordinateur peut exécuter.\n\nLe processeur ne comprend que le **langage machine** (des 0 et des 1). Les langages de programmation sont des intermédiaires lisibles par les humains.",
      schema: { type: 'flow', nodes: [{ t: 'Problème', s: 'trier des notes' }, { t: 'Algorithme', s: 'la méthode, en français' }, { t: 'Programme', s: 'écrit en Python, C…', hl: true }, { t: 'Langage machine', s: '0 et 1 exécutés par le processeur' }] } },
    { icon: '⚙️', title: 'Compilé ou interprété ?', text: "Deux façons de passer du code au langage machine :\n\n- **Compilé** (C, C++, Rust, Go) : un **compilateur** traduit tout le programme à l'avance en un fichier exécutable. Résultat : très rapide.\n- **Interprété** (Python, JavaScript) : un **interpréteur** lit et exécute le code au fur et à mesure. Plus souple et plus simple pour débuter.\n\n(Java et C# sont un intermédiaire : compilés vers un code intermédiaire exécuté par une machine virtuelle.)",
      schema: { type: 'table', head: ['', 'Compilé', 'Interprété'], rows: [['Traduction', 'tout à l\'avance', 'au fur et à mesure'], ['Vitesse', 'très rapide', 'plus lent'], ['Exemples', 'C, C++, Rust, Go', 'Python, JavaScript']] } },
    { icon: '🗺️', title: 'Quel langage pour quoi faire ?', text: "Chaque langage a ses domaines de prédilection :",
      schema: { type: 'table', title: 'Carte des langages', head: ['Langage', 'Usage principal', 'Exemple'], rows: [['**Python**', 'débuter, données, IA, scripts, cybersécurité', 'analyser un fichier de notes'], ['**JavaScript**', 'interactivité des sites web, applications', 'un menu qui s\'ouvre'], ['**HTML / CSS**', 'structure et apparence des pages (pas de la programmation au sens strict)', 'une page d\'exposé'], ['**SQL**', 'interroger des bases de données', 'trouver les élèves de 2nde 3'], ['**C / C++**', 'systèmes, jeux vidéo, objets connectés', 'le moteur d\'un jeu'], ['**Java / Kotlin**', 'applications Android, entreprises', 'une appli mobile'], ['**Swift**', 'applications iPhone', 'une appli iOS']] } },
    { icon: '🗄️', title: 'SQL : parler aux bases de données', text: "Les données (élèves, notes, commandes) sont souvent rangées dans des **bases de données** sous forme de **tables**. Le langage **SQL** permet de les interroger :\n\n```\nSELECT nom, moyenne\nFROM eleves\nWHERE classe = '2nde 3' AND moyenne >= 12\nORDER BY moyenne DESC;\n```\n\nCette requête affiche le nom et la moyenne des élèves de 2nde 3 ayant au moins 12, du meilleur au moins bon.",
      tip: "Mal programmée, une requête SQL peut être détournée par un pirate (injection SQL) : la sécurité commence dès l'écriture du code." },
    { icon: '🧩', title: 'Les mêmes idées partout', text: "Bonne nouvelle : tous les langages reposent sur les **mêmes briques**. Une fois maîtrisées dans un langage, tu les retrouves partout :\n\n- **variables** (stocker une valeur) ;\n- **conditions** (si… alors… sinon) ;\n- **boucles** (répéter) ;\n- **fonctions** (regrouper des instructions réutilisables).\n\n```\n# Python                      // JavaScript\nif note >= 10:                if (note >= 10) {\n    print(\"Admis\")                console.log(\"Admis\");\n                              }\n```" }
  ],
  exercises: [
    { q: 'Quel langage choisir pour **interroger une base de données** ?', kind: 'text', answer: 'SQL', solution: '**SQL** (Structured Query Language).' },
    { q: 'Python est-il plutôt compilé ou interprété ?', kind: 'choice', options: ['Compilé', 'Interprété'], answer: 1, solution: '**Interprété** : l\'interpréteur exécute le code au fur et à mesure.' },
    { q: 'Quel langage rend une page web **interactive** dans le navigateur ?', kind: 'text', answer: 'JavaScript', accept: ['js'], solution: '**JavaScript**.' },
    { q: 'Dans la requête de la page 4, quel mot-clé SQL **trie** les résultats ? (deux mots)', kind: 'text', answer: 'ORDER BY', solution: '**ORDER BY** (ici `DESC` : ordre décroissant).' }
  ],
  questions: [
    ['Qu\'est-ce qu\'un algorithme ?', ['Une méthode, une suite d\'étapes pour résoudre un problème', 'Un virus', 'Un ordinateur'], 0, 'Le programme en est l\'écriture dans un langage.'],
    ['Que fait un compilateur ?', ['Il traduit tout le programme à l\'avance en langage machine', 'Il dessine des pages', 'Il stocke des données'], 0, 'D\'où des programmes très rapides.'],
    ['HTML est…', ['un langage de description de pages', 'un langage de base de données', 'un système d\'exploitation'], 0, 'Il décrit la structure, sans logique de programmation.'],
    ['Quel langage pour une application iPhone ?', ['Swift', 'SQL', 'CSS'], 0, 'Kotlin pour Android.'],
    ['Quelles briques retrouve-t-on dans presque tous les langages ?', ['Variables, conditions, boucles, fonctions', 'Pixels et couleurs', 'Câbles et routeurs'], 0, 'Apprendre un langage aide à apprendre les autres.']
  ] },

/* ═════════ PYTHON ═════════ */
{ level: 'lycee', category: 'Programmation', duration: 45, icon: '🐍', title: 'Premiers pas en programmation Python',
  summary: 'Variables, conditions, boucles et fonctions, avec un mini-projet de sécurité.',
  intro: "Python est le langage le plus utilisé pour apprendre à programmer, mais aussi par les scientifiques, les spécialistes des données et de la cybersécurité. Dans ce cours, tu écris tes premiers programmes, jusqu'à un petit testeur de mots de passe.",
  objectives: ["Utiliser des **variables** et leurs **types**", "Écrire des **conditions** et des **boucles**", "Définir et appeler une **fonction**", "Assembler le tout dans un **mini-projet**"],
  prerequisites: ["Les langages de programmation (conseillé)"],
  steps: [
    { icon: '💻', title: 'Premier programme', text: "```\nprint(\"Bonjour !\")\nnom = input(\"Ton prénom ? \")\nprint(\"Salut\", nom)\n```\n\n`print` affiche, `input` demande une saisie. Tu peux tester dans un environnement en ligne ou sur ta calculatrice Python.", tip: "L'ordinateur fait exactement ce qu'on lui dit, pas ce qu'on voulait dire." },
    { icon: '📦', title: 'Variables et types', text: "Une **variable** est une boîte nommée qui contient une valeur :\n\n```\nage = 16                  # entier (int)\nmoyenne = 13.5            # nombre à virgule (float)\nprenom = \"Léa\"            # texte (str)\nmajeur = age >= 18        # booléen : True ou False\n```\n\n`=` signifie **affectation** (« mettre dans »). Pour comparer, on écrit `==`.",
      schema: { type: 'table', head: ['Type', 'Exemple', 'Sert à'], rows: [['int', '16', 'compter'], ['float', '13.5', 'mesurer'], ['str', '"Léa"', 'du texte'], ['bool', 'True / False', 'vrai ou faux']] } },
    { icon: '🔀', title: 'Les conditions', text: "```\nmdp = input(\"Mot de passe : \")\nif len(mdp) >= 12:\n    print(\"Longueur correcte\")\nelif len(mdp) >= 8:\n    print(\"Un peu court\")\nelse:\n    print(\"Trop court !\")\n```\n\nL'**indentation** (4 espaces) indique quelles lignes font partie du bloc. `len()` renvoie la longueur d'un texte.",
      schema: { type: 'flow', nodes: [{ t: 'len(mdp) ≥ 12 ?' }, { t: 'oui → « Longueur correcte »', hl: true }, { t: 'sinon ≥ 8 ? → « Un peu court »' }, { t: 'sinon → « Trop court »' }] },
      tip: "Oublier les deux-points « : » à la fin d'un if est l'erreur la plus fréquente." },
    { icon: '🔄', title: 'Les boucles', text: "```\n# for : un nombre connu de répétitions\nfor i in range(3):\n    print(\"Tentative\", i + 1)\n\n# while : tant qu'une condition est vraie\nessais = 0\nwhile essais < 3:\n    code = input(\"Code PIN : \")\n    if code == \"4821\":\n        print(\"Déverrouillé\")\n        break\n    essais = essais + 1\n```\n\nLe second exemple limite le nombre d'essais : c'est ce que fait ton téléphone contre la **force brute**." },
    { icon: '🧩', title: 'Les fonctions', text: "```\ndef contient_chiffre(texte):\n    for c in texte:\n        if c.isdigit():\n            return True\n    return False\n\nprint(contient_chiffre(\"soleil\"))     # False\nprint(contient_chiffre(\"soleil24\"))   # True\n```\n\nUne fonction reçoit des **paramètres** et **renvoie** un résultat avec `return`.", tip: "Une fonction = une seule tâche, bien nommée." },
    { icon: '🧪', title: 'Mini-projet : un testeur de mot de passe', text: "```\ndef score(mdp):\n    points = 0\n    if len(mdp) >= 12: points += 2\n    elif len(mdp) >= 8: points += 1\n    if any(c.isdigit() for c in mdp): points += 1\n    if any(c.isupper() for c in mdp): points += 1\n    if mdp.lower() in [\"azerty\", \"123456\", \"motdepasse\"]: points = 0\n    return points\n\nmdp = input(\"Mot de passe à tester : \")\nprint(\"Score :\", score(mdp), \"/ 4\")\n```\n\nPour aller plus loin : un point pour les caractères spéciaux, une liste plus longue de mots de passe courants.", tip: "Ne teste jamais ton vrai mot de passe dans un programme ou un site inconnu." }
  ],
  exercises: [
    { q: 'Qu\'affiche ce programme ?\n\n```\nx = 7\nx = x + 3\nprint(x * 2)\n```', kind: 'num', answer: 20, solution: 'x vaut 7, puis 10 ; on affiche 10 × 2 = **20**.' },
    { q: 'Combien de fois « Bonjour » est-il affiché ?\n\n```\nfor i in range(4):\n    print(\"Bonjour\")\n```', kind: 'num', answer: 4, solution: '`range(4)` donne 0, 1, 2, 3 : **4 fois**.' },
    { q: 'Que renvoie `len("cyber")` ?', kind: 'num', answer: 5, solution: '**5** caractères.' },
    { q: 'Avec la fonction `score` de la page 6, quel score obtient `"Soleil2024"` ?', kind: 'num', answer: 3, hint: '10 caractères, contient des chiffres et une majuscule.', solution: 'Longueur 10 → +1 ; chiffres → +1 ; majuscule → +1 : **3 / 4**.' },
    { q: 'Quel symbole compare deux valeurs pour savoir si elles sont égales ?', kind: 'text', answer: '==', solution: '`==` (alors que `=` affecte une valeur).' }
  ],
  questions: [
    ['Que fait age = 16 ?', ['Compare age à 16', 'Met 16 dans la variable age', 'Affiche 16'], 1, '= est l\'affectation.'],
    ['Quel est le type de "Léa" ?', ['int', 'str', 'bool'], 1, 'str = texte.'],
    ['Combien de fois s\'exécute for i in range(3) ?', ['2', '3', '4'], 1, 'i vaut 0, 1, 2.'],
    ['À quoi sert l\'indentation en Python ?', ['À décorer', 'À indiquer les lignes d\'un bloc', 'À rien'], 1, 'Elle est obligatoire.'],
    ['Pourquoi limiter les essais d\'un code PIN ?', ['Pour la batterie', 'Contre la force brute', 'Pour aller plus vite'], 1, 'On ne peut plus tester toutes les combinaisons.'],
    ['Que fait return ?', ['Renvoie un résultat et termine la fonction', 'Recommence', 'Affiche'], 0, 'La valeur peut être réutilisée.']
  ] },

/* ═════════ DONNÉES ═════════ */
{ level: 'lycee', category: 'Données', duration: 30, icon: '🗄️', title: 'Les données et leur traitement',
  summary: 'Tables, format CSV, métadonnées, open data et centres de données.',
  intro: "Notes, températures, trajets, likes : nous produisons des quantités gigantesques de données. Ce cours t'apprend à les organiser, à les lire et à garder un œil critique sur ce qu'elles révèlent.",
  objectives: ["Organiser des données en **table** (objets et descripteurs)", "Lire un fichier **CSV**", "Repérer les **métadonnées** d'un fichier", "Trouver et utiliser des **données ouvertes**"],
  prerequisites: ["Aucun"],
  steps: [
    { icon: '🗄️', title: 'Données structurées', text: "Une **donnée** est une information enregistrée. Elle est **structurée** quand elle est rangée en **table** : chaque **ligne** est un objet (un élève, un film), chaque **colonne** un **descripteur** (nom, année, genre).",
      schema: { type: 'table', title: 'Une table de films', head: ['Titre', 'Année', 'Genre', 'Durée (min)'], rows: [['Le Voyage', '2019', 'aventure', '112'], ['Nuit blanche', '2021', 'thriller', '98'], ['Petit pas', '2023', 'animation', '85']], caption: '3 objets (lignes), 4 descripteurs (colonnes).' } },
    { icon: '📄', title: 'Le format CSV', text: "Le **CSV** stocke une table en texte, une ligne par objet, les valeurs séparées par des virgules ou des points-virgules :\n\n```\nnom;ville;annee_naissance\nAda Lovelace;Londres;1815\nAlan Turing;Londres;1912\nGrace Hopper;New York;1906\n```\n\nIl s'ouvre avec un tableur ou se traite en Python pour **trier**, **filtrer** ou **calculer**." },
    { icon: '🏷️', title: 'Les métadonnées', text: "Les **métadonnées** décrivent d'autres données : date de création d'un fichier, auteur d'un document, modèle de téléphone et **coordonnées GPS** d'une photo. Invisibles mais révélatrices : une photo publiée peut dévoiler l'adresse exacte où elle a été prise.",
      tip: "Avant de publier une photo prise chez toi, vérifie qu'elle ne contient pas ta position." },
    { icon: '🔓', title: 'Open data', text: "Les **données ouvertes** sont publiées librement pour être réutilisées : horaires de transport, qualité de l'air, budgets des communes. En France : **data.gouv.fr**. Elles permettent de créer des applications, de vérifier des affirmations et de comprendre la société. Les données **personnelles**, elles, ne sont jamais publiées ainsi." },
    { icon: '☁️', title: 'Où vont les données ?', text: "Les données sont stockées sur des **serveurs**, dans des **centres de données**. Questions à se poser : **qui** y a accès ? **dans quel pays** sont-elles ? **combien de temps** sont-elles conservées ? Ces centres consomment aussi beaucoup d'énergie." }
  ],
  exercises: [
    { q: 'Dans la table de films de la page 1, combien y a-t-il de **descripteurs** ?', kind: 'num', answer: 4, solution: '**4** colonnes : titre, année, genre, durée.' },
    { q: 'Dans le CSV de la page 2, quel caractère sépare les valeurs ?', kind: 'text', answer: ';', accept: ['point-virgule', 'point virgule', 'le point-virgule'], solution: 'Le **point-virgule** `;`.' },
    { q: 'Quelle durée moyenne ont les trois films de la page 1 ? (en minutes, arrondie à l\'unité)', kind: 'num', answer: 98, tolerance: 0.5, hint: '(112 + 98 + 85) ÷ 3', solution: '(112 + 98 + 85) ÷ 3 = 295 ÷ 3 ≈ **98 min**.' }
  ],
  questions: [
    ['Dans une table, que représente une colonne ?', ['Un objet', 'Un descripteur', 'Un fichier'], 1, 'Les lignes sont les objets.'],
    ['Qu\'est-ce qu\'une métadonnée ?', ['Une donnée qui décrit une autre donnée', 'Une donnée effacée', 'Un virus'], 0, 'Date, auteur, position…'],
    ['Quel risque présente une photo avec ses métadonnées GPS ?', ['Elle est plus lourde', 'Elle révèle où elle a été prise', 'Aucun'], 1, 'Retire-les avant de publier.'],
    ['Où trouver des données publiques françaises ?', ['data.gouv.fr', 'Dans les spams', 'Sur un réseau social'], 0, 'Plateforme officielle d\'open data.'],
    ['Que contient un CSV ?', ['Une table sous forme de texte', 'Une vidéo', 'Un programme'], 0, 'Valeurs séparées par des virgules ou points-virgules.']
  ] },

/* ═════════ RÉSEAUX SOCIAUX ═════════ */
{ level: 'lycee', category: 'Réseaux sociaux', duration: 25, icon: '👥', title: 'Les réseaux sociaux : modèles et algorithmes',
  summary: 'Modèle économique, algorithmes de recommandation, bulles de filtre et graphe social.',
  intro: "Tu passes peut-être plusieurs heures par jour sur les réseaux sociaux. Ce cours t'explique comment ils gagnent de l'argent, comment ils choisissent ce que tu vois, et comment reprendre la main.",
  objectives: ["Expliquer le **modèle économique** des réseaux sociaux", "Décrire le rôle d'un **algorithme de recommandation**", "Comprendre la notion de **bulle de filtre**", "Représenter un réseau par un **graphe**"],
  prerequisites: ["Aucun"],
  steps: [
    { icon: '💸', title: 'Si c\'est gratuit…', text: "La plupart des réseaux sociaux sont gratuits parce qu'ils vendent **ton attention** aux annonceurs. Plus tu restes, plus ils affichent de publicités ; plus ils connaissent tes goûts, plus ces publicités sont ciblées, donc chères.",
      schema: { type: 'flow', nodes: [{ t: 'Toi', s: 'temps passé, likes, partages' }, { t: 'Plateforme', s: 'profil de tes goûts', hl: true }, { t: 'Annonceurs', s: 'paient pour te cibler' }], edges: ['données', 'publicité ciblée'] } },
    { icon: '🧠', title: 'Les algorithmes de recommandation', text: "Un **algorithme** choisit, parmi des millions de contenus, ceux qui ont le plus de chances de te faire **rester**. Il apprend de chaque geste : regarder une vidéo jusqu'au bout, revenir en arrière, commenter. Les contenus qui provoquent des **émotions fortes** sont souvent mis en avant.", tip: "Si un contenu te met en colère, c'est peut-être exactement le but." },
    { icon: '🫧', title: 'Bulles de filtre', text: "En te montrant surtout ce qui te plaît déjà, l'algorithme peut t'enfermer dans une **bulle de filtre** : tu ne vois plus que des avis proches des tiens. Pour en sortir : suis des sources variées, cherche d'autres points de vue." },
    { icon: '🕸️', title: 'Le graphe social', text: "Un réseau social se représente par un **graphe** : chaque personne est un **sommet**, chaque relation une **arête**. L'effet « **petit monde** » : deux personnes sont souvent reliées par une courte chaîne d'intermédiaires (entre 3,5 et 6 selon les études). Une information ou une rumeur se propage donc très vite.",
      schema: { type: 'tree', title: 'Propagation d\'un message', root: { t: 'Toi', children: [{ t: 'Amie A', children: [{ t: '12 amis de A' }] }, { t: 'Ami B', children: [{ t: '30 amis de B', hl: true }] }] } } },
    { icon: '🛠️', title: 'Reprendre la main', text: "- compte **privé** et abonnés vérifiés ;\n- **localisation** désactivée ;\n- limiter qui peut te contacter ;\n- **double authentification** ;\n- outils de **temps d'écran**.\n\nEn cas de cyberviolence : capture, bloque, signale, parles-en (**3018**)." }
  ],
  exercises: [
    { q: 'Tu partages une photo à 5 amis, et chacun la repartage à 10 personnes. Combien de personnes l\'ont reçue au 2ᵉ niveau ?', kind: 'num', answer: 50, solution: '5 × 10 = **50** personnes au deuxième niveau : la diffusion s\'emballe vite.' },
    { q: 'Dans un graphe social, comment s\'appelle le lien entre deux personnes ?', kind: 'choice', options: ['Un sommet', 'Une arête', 'Un pixel'], answer: 1, solution: 'Une **arête** ; les personnes sont les sommets.' },
    { q: 'Quel numéro appeler en cas de cyberharcèlement ?', kind: 'num', answer: 3018, solution: 'Le **3018**, gratuit et anonyme.' }
  ],
  questions: [
    ['Comment les réseaux sociaux gratuits gagnent-ils de l\'argent ?', ['Avec la publicité ciblée', 'Avec des dons', 'Ils n\'en gagnent pas'], 0, 'Ton attention et tes données intéressent les annonceurs.'],
    ['Objectif principal d\'un algorithme de recommandation ?', ['Te faire rester', 'Te montrer du hasard', 'Protéger ta vie privée'], 0, 'Plus de temps = plus de publicités.'],
    ['Qu\'est-ce qu\'une bulle de filtre ?', ['Un filtre photo', 'Ne voir que des contenus proches de ses opinions', 'Un antivirus'], 1, 'L\'algorithme renforce ce que tu aimes.'],
    ['Dans un graphe social, un sommet représente…', ['une personne', 'un message', 'un serveur'], 0, 'Les relations sont les arêtes.'],
    ['Quel réglage protège le mieux ta vie privée ?', ['Compte privé, localisation désactivée', 'Compte public', 'Accepter tout le monde'], 0, 'Tu contrôles qui voit quoi.']
  ] },

/* ═════════ LOCALISATION ═════════ */
{ level: 'lycee', category: 'Localisation', duration: 20, icon: '🧭', title: 'Localisation, cartographie et vie privée',
  summary: 'Comment fonctionne le GPS, comment un itinéraire est calculé, ce que révèle ta position.',
  intro: "Ton téléphone sait où tu es à quelques mètres près. Comment ? Et que fait-il de cette information ? Ce cours explique la géolocalisation par satellites, le calcul d'itinéraires et les enjeux de vie privée.",
  objectives: ["Expliquer le principe de la **géolocalisation par satellites**", "Comprendre comment un **itinéraire** est calculé", "Mesurer ce que révèle une **série de positions**"],
  prerequisites: ["Aucun"],
  steps: [
    { icon: '🛰️', title: 'Les satellites de positionnement', text: "**GPS** (États-Unis), **Galileo** (Union européenne), GLONASS (Russie) et BeiDou (Chine) sont des constellations de satellites qui émettent en permanence leur position et l'heure exacte. Ton téléphone **reçoit** ces signaux : il n'envoie rien aux satellites." },
    { icon: '📐', title: 'La trilatération', text: "Le récepteur mesure le **temps** mis par chaque signal pour arriver et en déduit la **distance** (le signal voyage à la vitesse de la lumière, environ 300 000 km/s). Avec **au moins 4 satellites**, il calcule sa position et corrige son horloge.",
      schema: { type: 'flow', nodes: [{ t: 'Signal du satellite', s: 'heure d\'émission' }, { t: 'Temps de trajet', s: 'mesuré par le récepteur' }, { t: 'Distance', s: 'temps × vitesse de la lumière', hl: true }, { t: 'Position', s: 'avec ≥ 4 satellites' }] },
      tip: "Une erreur d'un millionième de seconde fausse la position d'environ 300 mètres." },
    { icon: '🗺️', title: 'Calculer un itinéraire', text: "L'application représente les routes par un **graphe** : carrefours = sommets, routes = arêtes avec une durée. Un algorithme comme celui de **Dijkstra** cherche le chemin le plus court. Le projet libre **OpenStreetMap** fournit une carte construite par des bénévoles." },
    { icon: '📍', title: 'Ce que révèle ta position', text: "Une série de positions révèle où tu dors, où tu étudies, tes horaires, tes loisirs, les personnes que tu fréquentes. Choisis « seulement pendant l'utilisation » pour les applications qui en ont besoin, désactive la localisation des photos et méfie-toi des partages de position en temps réel." }
  ],
  exercises: [
    { q: 'Un signal met 0,07 seconde pour arriver. À 300 000 km/s, à quelle distance est le satellite ? (en km)', kind: 'num', answer: 21000, solution: '0,07 × 300 000 = **21 000 km** (l\'orbite des satellites GPS est à environ 20 200 km d\'altitude).' },
    { q: 'Combien de satellites faut-il au minimum pour se positionner précisément ?', kind: 'num', answer: 4, solution: '**4** : trois pour la position, un pour corriger l\'horloge du récepteur.' },
    { q: 'Quel système de positionnement est européen ?', kind: 'text', answer: 'Galileo', solution: '**Galileo**.' }
  ],
  questions: [
    ['Ton téléphone envoie-t-il ta position aux satellites ?', ['Oui', 'Non, il reçoit seulement leurs signaux', 'La nuit seulement'], 1, 'Ce sont les applications qui partagent ta position.'],
    ['Combien de satellites minimum ?', ['1', '2', '4'], 2, 'Trois plus un pour l\'horloge.'],
    ['Quel algorithme calcule un plus court chemin ?', ['Dijkstra', 'César', 'Base64'], 0, 'Utilisé pour les itinéraires.'],
    ['Meilleur réglage de localisation pour une appli ?', ['Toujours', 'Seulement pendant l\'utilisation, si nécessaire', 'Public'], 1, 'Le strict nécessaire.']
  ] },

/* ═════════ PHOTO NUMÉRIQUE ═════════ */
{ level: 'lycee', category: 'Photo numérique', duration: 20, icon: '📸', title: 'La photographie numérique',
  summary: 'Pixels, codage des couleurs, poids des images, métadonnées et images truquées.',
  intro: "Une photo numérique n'est qu'une grande grille de nombres. Ce cours t'explique comment une image est codée, pourquoi elle pèse ce qu'elle pèse, et comment vérifier une image qui semble trop belle (ou trop choquante) pour être vraie.",
  objectives: ["Expliquer ce qu'est un **pixel** et le codage **RVB**", "Calculer le **poids** d'une image", "Repérer les **métadonnées EXIF**", "Vérifier l'origine d'une image"],
  prerequisites: ["Aucun"],
  steps: [
    { icon: '📸', title: 'Du capteur aux pixels', text: "Un appareil numérique possède un **capteur** : une grille de millions de cellules sensibles à la lumière. Chaque cellule devient un **pixel**. Un capteur de 12 mégapixels compte environ 12 millions de pixels, par exemple 4 000 × 3 000." },
    { icon: '🎨', title: 'Coder une couleur', text: "Chaque pixel est codé en **RVB** : rouge, vert, bleu, chacun de 0 à 255 (1 octet). `(255, 0, 0)` = rouge, `(255, 255, 255)` = blanc, `(0, 0, 0)` = noir. Soit 256³ = plus de **16 millions** de couleurs. En HTML : `#FF0000` pour le rouge.",
      schema: { type: 'table', head: ['Couleur', 'R', 'V', 'B', 'Hexadécimal'], rows: [['Rouge', '255', '0', '0', '#FF0000'], ['Vert', '0', '255', '0', '#00FF00'], ['Blanc', '255', '255', '255', '#FFFFFF'], ['Orange', '255', '122', '46', '#FF7A2E']] } },
    { icon: '🗜️', title: 'Poids et compression', text: "Sans compression, une image pèse **largeur × hauteur × 3 octets**. Une photo de 4 000 × 3 000 pèse donc 36 millions d'octets, soit environ 36 Mo. D'où la **compression** : **JPEG** (avec perte, pour les photos), **PNG** (sans perte, pour les captures d'écran et schémas)." },
    { icon: '🏷️', title: 'Les métadonnées EXIF', text: "Une photo contient des **métadonnées EXIF** : date, modèle d'appareil, réglages, et souvent les **coordonnées GPS** du lieu. Certains réseaux sociaux les suppriment, mais pas toutes les messageries." },
    { icon: '🎭', title: 'Images truquées et générées', text: "Une image peut être retouchée, sortie de son contexte ou **générée par IA**. Pour vérifier : **recherche d'image inversée**, recherche d'incohérences (mains, textes, ombres), vérification de la source et de la date de première publication." }
  ],
  exercises: [
    { q: 'Combien d\'octets faut-il pour coder **un** pixel en RVB ?', kind: 'num', answer: 3, solution: '**3 octets** : un pour le rouge, un pour le vert, un pour le bleu.' },
    { q: 'Quel est le poids, en octets, d\'une image non compressée de **100 × 50** pixels ?', kind: 'num', answer: 15000, hint: 'largeur × hauteur × 3', solution: '100 × 50 × 3 = **15 000 octets**.' },
    { q: 'Quelle couleur obtient-on avec (0, 0, 255) ?', kind: 'text', answer: 'bleu', solution: '**Bleu** pur.' },
    { q: 'Quel format choisir pour une capture d\'écran avec du texte ?', kind: 'choice', options: ['JPEG', 'PNG'], answer: 1, solution: '**PNG** : sans perte, le texte reste net.' }
  ],
  questions: [
    ['Que signifie RVB ?', ['Rouge, Vert, Bleu', 'Réseau, Virus, Bit', 'Rapide, Visible, Brillant'], 0, 'Chaque pixel mélange ces trois couleurs.'],
    ['(255, 255, 255) correspond à…', ['noir', 'blanc', 'rouge'], 1, 'Toutes les couleurs au maximum.'],
    ['Que peuvent contenir les métadonnées EXIF ?', ['Les coordonnées GPS', 'Le mot de passe du téléphone', 'Rien'], 0, 'Vérifie avant de partager.'],
    ['Comment retrouver l\'origine d\'une image ?', ['Recherche d\'image inversée', 'La zoomer', 'La renommer'], 0, 'Elle montre où l\'image a déjà été publiée.']
  ] },

/* ═════════ OBJETS CONNECTÉS ═════════ */
{ level: 'lycee', category: 'Objets connectés', duration: 20, icon: '📲', title: 'Objets connectés et informatique embarquée',
  summary: 'Capteurs, programme, actionneurs ; Internet des objets et sa sécurité.',
  intro: "Ta montre, une voiture, un thermostat, un ascenseur : des ordinateurs miniatures se cachent partout. Ce cours explique comment ils fonctionnent et pourquoi, une fois connectés, ils doivent être protégés comme de vrais ordinateurs.",
  objectives: ["Décrire la chaîne **capteur → programme → actionneur**", "Définir l'**Internet des objets**", "Citer les risques des objets connectés et les bons réflexes"],
  prerequisites: ["Aucun"],
  steps: [
    { icon: '📲', title: 'L\'informatique embarquée', text: "Un **système embarqué** est un petit ordinateur intégré dans un objet pour une tâche précise. Il fonctionne en boucle : des **capteurs** mesurent, un **programme** décide, des **actionneurs** agissent.",
      schema: { type: 'flow', title: 'Un thermostat connecté', nodes: [{ t: 'Capteur', s: 'température : 18 °C' }, { t: 'Programme', s: 'si < 19 °C → chauffer', hl: true }, { t: 'Actionneur', s: 'allume le chauffage' }], edges: ['mesure', 'commande'] } },
    { icon: '🏠', title: 'L\'Internet des objets', text: "Connectés à Internet, ces objets forment l'**Internet des objets** (IoT) : caméras, enceintes, thermostats, jouets. Pratiques, ils collectent aussi des **données** (sons, images, habitudes) et sont souvent **peu protégés** : mots de passe par défaut, mises à jour rares." },
    { icon: '🚨', title: 'Quand les objets sont attaqués', text: "En **2016**, le réseau de machines piratées **Mirai** a infecté des centaines de milliers de caméras et de box qui utilisaient leurs **identifiants par défaut** (admin/admin), puis les a utilisées pour saturer de grands services Internet.\n\nRéflexes : changer le mot de passe par défaut, installer les mises à jour, désactiver les fonctions inutiles, isoler les objets sur le **réseau invité** de la box." },
    { icon: '🖱️', title: 'Interfaces homme-machine', text: "Une **interface homme-machine** permet d'interagir avec un système : écran tactile, boutons, voix, application. Une bonne interface est claire et accessible ; les **dark patterns**, au contraire, sont conçus pour manipuler (bouton « refuser » caché, abonnement difficile à résilier)." }
  ],
  exercises: [
    { q: 'Dans un éclairage automatique, le détecteur de mouvement est-il un capteur ou un actionneur ?', kind: 'choice', options: ['Capteur', 'Actionneur'], answer: 0, solution: 'Un **capteur** : il mesure ; la lampe est l\'actionneur.' },
    { q: 'Quelle est la première chose à faire en installant une caméra connectée ?', kind: 'choice', options: ['Changer le mot de passe par défaut', 'La placer dans la chambre', 'Désactiver les mises à jour'], answer: 0, solution: 'Changer le **mot de passe par défaut**, connu de tous.' },
    { q: 'En quelle année le botnet Mirai a-t-il frappé ?', kind: 'num', answer: 2016, solution: 'En **2016**.' }
  ],
  questions: [
    ['Quel élément mesure la température ?', ['Un actionneur', 'Un capteur', 'Un écran'], 1, 'Le capteur mesure.'],
    ['Pourquoi Mirai a-t-il pu infecter tant d\'objets ?', ['Mots de passe par défaut', 'Objets éteints', 'Objets trop récents'], 0, 'Les identifiants d\'usine sont publics.'],
    ['Qu\'est-ce qu\'un dark pattern ?', ['Une interface conçue pour manipuler', 'Un thème sombre', 'Un virus'], 0, 'Ex. : bouton « refuser » caché.'],
    ['Pourquoi le réseau invité pour les objets ?', ['Pour les isoler de tes ordinateurs', 'Pour la vitesse', 'Pour l\'énergie'], 0, 'Un objet piraté n\'atteint pas tes autres appareils.']
  ] }
];
