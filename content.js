// Cours de sensibilisation, par public. Chaque module : étapes de leçon + quiz.
// Format question : [énoncé, [options], index de la bonne réponse, explication]
module.exports = [
/* ───────── LYCÉE ───────── */
{ level:'lycee', title:'Mots de passe solides', summary:'Créer, retenir et protéger des mots de passe que personne ne devine.', icon:'🔐',
  steps:[
   { icon:'🔑', title:'Pourquoi un mot de passe tombe', text:'Les pirates n\'essaient pas au hasard : ils testent d\'abord les mots de passe **les plus courants** (123456, azerty, prénom + année) et ceux **déjà volés** lors de fuites de données. Un mot de passe court ou prévisible tombe en quelques secondes.', tip:'Le plus long gagne : chaque caractère en plus rend le mot de passe bien plus difficile à trouver.' },
   { icon:'🧠', title:'La phrase de passe', text:'Plutôt qu\'un mot compliqué, utilise **4 mots sans lien** : « cheval-pomme-nuage-guitare ». Elle est **longue**, facile à retenir et très difficile à deviner. Évite les infos que d\'autres connaissent : prénom, date de naissance, nom de ton animal.', tip:'4 mots au hasard valent mieux qu\'un « P@ssw0rd! » compliqué.' },
   { icon:'🔄', title:'Un compte = un mot de passe', text:'Si tu réutilises le même mot de passe et qu\'un site est piraté, les pirates l\'essaient **partout ailleurs** : réseaux sociaux, messagerie, jeux. Un **gestionnaire de mots de passe** retient tout à ta place : tu n\'en retiens qu\'un seul, solide.', tip:'Ta messagerie ouvre la porte de tous tes comptes : donne-lui le mot de passe le plus solide, unique.' },
   { kind:"lab", icon:"🧪", title:"Défi : le labo des mots de passe", text:"Teste des mots de passe (rien n'est envoyé, tout reste sur ton appareil). **Objectif : atteindre « Très solide »** sans utiliser ton vrai mot de passe." }
  ],
  questions:[
   ['Quel mot de passe est le plus solide ?', ['azerty2008','Lea2008!','cheval-pomme-nuage-guitare'], 2, 'La longueur compte plus que les symboles : 4 mots sans lien sont longs et faciles à retenir.'],
   ['Tu utilises le même mot de passe sur 10 sites. Quel est le risque ?', ['Aucun','Si un site est piraté, tous tes comptes sont en danger','Ton téléphone va ralentir'], 1, 'Les pirates testent les mots de passe volés sur d\'autres services.'],
   ['À qui peux-tu donner ton mot de passe ?', ['À ton meilleur ami','À personne, même pas à un « support » qui te le demande','À un camarade pour un projet'], 1, 'Aucun service sérieux ne te demande ton mot de passe.'],
   ['À quoi sert un gestionnaire de mots de passe ?', ['À les partager','À créer et retenir un mot de passe unique par compte','À accélérer Internet'], 1, 'Tu retiens un seul mot de passe maître.'],
   ['Quel compte mérite le mot de passe le plus solide ?', ['Un jeu mobile','Ta messagerie','Une appli de recettes'], 1, 'Avec ta messagerie, on peut réinitialiser presque tous tes autres comptes.'],
   ['« Mistigri2009 » (nom du chat + année) est un mot de passe...', ['Solide','Faible : facile à deviner avec tes infos publiques','Impossible à trouver'], 1, 'Prénom, animal, année : ces infos se trouvent souvent sur les profils.']
  ]},
{ level:'lycee', title:'Données personnelles et RGPD', summary:'Comprendre ses droits et son empreinte numérique.', icon:'🧬',
  steps:[
   { icon:'🧬', title:'Tes données ont de la valeur', text:'Nom, photo, localisation, historique de navigation : ce sont des **données personnelles**. Beaucoup de services gratuits gagnent leur argent en les exploitant.', tip:'Quand c\'est gratuit, c\'est souvent toi, le produit.' },
   { icon:'⚖️', title:'Tes droits avec le RGPD', text:'Le RGPD te permet d\'**accéder** à tes données, de les **corriger**, de demander leur **effacement**, de t\'**opposer** à leur usage et de les **récupérer** (portabilité). En France, la **CNIL** veille au respect de ces règles.' },
   { icon:'👣', title:'Ton empreinte numérique', text:'Recruteurs, écoles et employeurs cherchent souvent un profil en ligne avant de répondre. Ce que tu publies à 16 ans peut être retrouvé à 25.' },
   { icon:'🛠️', title:'Reprendre la main', text:'Vérifie tes **paramètres de confidentialité**, refuse les cookies non essentiels, fais le tri dans les applications qui ont accès à ta position ou à tes contacts.' },
   { kind:"swipe", icon:"🧩", title:"Défi : donnée personnelle ou pas ?", text:"Pour chaque carte, choisis si c'est une **donnée personnelle** (qui peut t'identifier, seule ou recoupée) ou non.", labels:["Donnée personnelle","Pas personnelle"], cards:[
     { t:"Ton adresse e-mail", a:0, why:"Elle t'identifie directement." },
     { t:"La météo de demain à Lyon", a:1, why:"Aucun lien avec une personne." },
     { t:"Une photo de toi en classe", a:0, why:"Ton visage est une donnée personnelle." },
     { t:"Ta position GPS en temps réel", a:0, why:"Elle révèle où tu es, et donc tes habitudes." },
     { t:"Le nom du lycée", a:1, why:"Une organisation n'est pas une personne." },
     { t:"Ton numéro de téléphone", a:0, why:"Il permet de te joindre et de te retrouver." }] }
  ],
  questions:[
   ['Que permet le RGPD ?', ['Publier sans limite','Demander l\'effacement de ses données','Pirater un compte'], 1, 'Le droit à l\'effacement en fait partie.'],
   ['Quelle autorité française veille à la protection des données ?', ['La CNIL','La SNCF','La Poste'], 0, 'La CNIL contrôle et sanctionne les organismes.'],
   ['Pourquoi trier les applications qui ont accès à ta position ?', ['Pour économiser la batterie seulement','Pour limiter les données collectées','Ça n\'a aucun effet'], 1, 'Moins d\'accès, moins de données exposées.'],
   ['L\'empreinte numérique, c\'est...', ['L\'ensemble des traces laissées en ligne','Une empreinte de doigt','Un mot de passe'], 0, 'Publications, likes, recherches et métadonnées.'],
   ['Un site te demande ta date de naissance pour un simple quiz. Que fais-tu ?', ['Je la donne sans réfléchir','Je me demande si c\'est vraiment nécessaire','Je donne une fausse date sur tous les sites'], 1, 'Le principe de minimisation : on ne doit collecter que ce qui est utile.'],
   ['Que fait le bandeau « Accepter les cookies » ?', ['Il demande ton accord pour certains traceurs','Il installe un antivirus','Il bloque la publicité'], 0, 'Tu peux souvent refuser les cookies non essentiels.']
  ]},
{ level:'lycee', title:'Comptes protégés : la double authentification', summary:'Verrouiller ses comptes importants.', icon:'🛡️',
  steps:[
   { icon:'🔓', title:'Un mot de passe ne suffit plus', text:'Les mots de passe fuitent, se devinent ou se volent par phishing. Il faut une **deuxième barrière**.' },
   { icon:'📲', title:'Le second facteur', text:'La **double authentification (2FA)** demande un code ou une validation en plus du mot de passe. Même si ton mot de passe fuit, le pirate reste bloqué.', tip:'Préfère une application d\'authentification ou une clé de sécurité au code par SMS.' },
   { icon:'🎯', title:'Protéger d\'abord l\'essentiel', text:'Active la 2FA en priorité sur ta **messagerie** (elle sert à réinitialiser tout le reste), tes **réseaux sociaux**, tes comptes **cloud** et **bancaires**.' },
   { icon:'🧯', title:'Se préparer à l\'incident', text:'Garde tes **codes de secours** hors ligne, vérifie les **appareils connectés** à tes comptes, et change immédiatement ton mot de passe si une connexion te paraît suspecte.' },
   { kind:"order", icon:"🧩", title:"Défi : active la double authentification", text:"Touche les étapes **dans le bon ordre** pour sécuriser un compte.", items:["Ouvrir les paramètres de sécurité du compte","Choisir « Validation en deux étapes »","Scanner le QR code avec une appli d'authentification","Saisir le code à 6 chiffres affiché","Enregistrer les codes de secours en lieu sûr"] }
  ],
  questions:[
   ['La 2FA sert à...', ['Ajouter une protection en plus du mot de passe','Remplacer ton compte','Accélérer la connexion'], 0, 'Un mot de passe volé ne suffit plus.'],
   ['Quel compte protéger en priorité ?', ['Ta messagerie principale','Un jeu oublié','Un forum fermé'], 0, 'Elle permet de réinitialiser tous les autres comptes.'],
   ['Quel second facteur est généralement le plus sûr ?', ['Une application d\'authentification','Le prénom de ton chien','Une question secrète simple'], 0, 'Les codes SMS peuvent être détournés.'],
   ['Une connexion inconnue apparaît sur ton compte. Tu...', ['Ignores','Changes le mot de passe et déconnectes les appareils','Attends'], 1, 'Agir vite limite les dégâts.'],
   ['Quelle méthode de double authentification est la plus sûre ?', ['Un code envoyé par SMS','Une appli d\'authentification ou une clé physique','Une question secrète'], 1, 'Les SMS peuvent être détournés (SIM swap) ; une appli ou une clé résiste mieux.'],
   ['Tu reçois un code de connexion alors que tu ne te connectes pas. Que fais-tu ?', ['Je le donne à la personne qui le demande','Je ne le donne à personne et je change mon mot de passe','J\'ignore, ce n\'est pas grave'], 1, 'Quelqu\'un connaît ton mot de passe : change-le tout de suite.']
  ]},
{ level:'lycee', title:'Arnaques, deepfakes et infox', summary:'Garder l\'esprit critique face aux contenus manipulés.', icon:'🎭',
  steps:[
   { icon:'🎭', title:'Voir n\'est plus croire', text:'Avec l\'IA, on peut fabriquer des **photos, voix et vidéos truquées** (deepfakes) très réalistes : fausse pub avec une célébrité, faux appel d\'un proche, faux discours.' },
   { icon:'🔎', title:'Les réflexes de vérification', text:'Qui publie ? Quelle est la **source d\'origine** ? D\'autres médias fiables en parlent ? Fais une **recherche d\'image inversée** et cherche les détails étranges : mains, ombres, voix.' },
   { icon:'💸', title:'Les arnaques qui en profitent', text:'Faux investissements, faux gains, faux « proche en difficulté » : toutes jouent sur l\'**émotion** et l\'**urgence** pour obtenir de l\'argent ou des codes.', tip:'Un proche demande de l\'argent par message ? Rappelle-le sur son vrai numéro.' },
   { icon:'🚦', title:'Ralentir avant de partager', text:'Un contenu qui te met en colère ou te choque est fait pour être partagé. **Prends 30 secondes** pour vérifier avant de relayer.' },
   { kind:"spot", icon:"🔎", title:"Défi : repère les pièges", text:"Touche tous les éléments **suspects** de ce message, puis vérifie ton analyse.", from:"Concours Gagnant <promo@giveaway-gagnant.ru>", subject:"🎁 Tu as été sélectionné(e) : iPhone offert !", lines:[
     { t:"Expéditeur : promo@giveaway-gagnant.ru", trap:true, why:"Domaine étranger et inconnu, sans rapport avec une marque." },
     { t:"Félicitations ! Tu as gagné un iPhone sans avoir participé.", trap:true, why:"On ne gagne pas un concours auquel on n'a pas joué." },
     { t:"Réponds dans les 10 minutes sinon le lot est perdu.", trap:true, why:"L'urgence empêche de réfléchir : technique classique." },
     { t:"Pour recevoir ton lot, paie 4,99 € de frais de port ici.", trap:true, why:"Demande de paiement ou de carte bancaire : arnaque." },
     { t:"Ce message t'est adressé à l'adresse que tu utilises pour tes cours.", trap:false, why:"Ce n'est pas un indice : les arnaqueurs achètent des listes d'adresses." }] }
  ],
  questions:[
   ['Un deepfake est...', ['Un contenu truqué par IA','Un virus','Un réseau social'], 0, 'Il imite un visage ou une voix de façon réaliste.'],
   ['Quel est le bon réflexe face à une vidéo choc ?', ['La partager vite','Vérifier la source d\'origine','La commenter d\'abord'], 1, 'Vérifier avant de relayer limite la désinformation.'],
   ['Un « proche » te demande de l\'argent par message. Tu...', ['Envoies vite','Le rappelles sur son numéro habituel','Réponds par SMS'], 1, 'Un appel sur le vrai numéro confirme l\'identité.'],
   ['Pourquoi ces arnaques mettent-elles la pression ?', ['Pour jouer sur l\'émotion','Par politesse','Ça n\'a pas de raison'], 0, 'L\'urgence empêche de réfléchir.'],
   ['Une vidéo montre une célébrité qui te demande de l\'argent. Premier réflexe ?', ['Envoyer l\'argent vite','Vérifier la source et chercher si c\'est un deepfake','Partager la vidéo à tes amis'], 1, 'Les voix et visages peuvent être imités par IA : vérifie sur les canaux officiels.'],
   ['Quel indice peut trahir une image générée par IA ?', ['Des mains ou des textes déformés','Une image trop nette','Un format carré'], 0, 'Doigts en trop, textes illisibles, reflets incohérents : cherche les détails.']
  ]},

{ level:'lycee', title:'Wi-Fi public, malwares et téléchargements', summary:'Se connecter et télécharger sans se faire piéger.', icon:'📶',
  steps:[
   { icon:'📶', title:'Le Wi-Fi public, un lieu ouvert', text:'Sur un Wi-Fi ouvert (gare, café, centre commercial), d\'autres personnes peuvent **espionner** ce qui circule ou t\'inciter à te connecter à un **faux réseau** au nom crédible. Évite d\'y saisir des mots de passe ou des infos bancaires.', tip:'Pas de Wi-Fi sûr ? Utilise ta 4G/5G pour les actions sensibles.' },
   { icon:'📥', title:'Télécharger sans se faire infecter', text:'Les **logiciels piratés**, les « cracks » de jeux et les faux sites de téléchargement cachent souvent un **malware** : virus qui vole tes comptes, espionne ton écran ou bloque tes fichiers contre rançon. Télécharge depuis les **sites officiels** et les magasins d\'applications.', tip:'Un jeu « gratuit » sur un site inconnu a presque toujours un prix caché.' },
   { icon:'🚩', title:'Les signaux d\'alerte', text:'Fenêtre qui annonce « Ton appareil est infecté ! », application qui demande des droits inutiles (une lampe de poche qui veut tes contacts), appareil soudain très lent, publicités partout : **arrête, déconnecte et demande de l\'aide**.' },
   { kind:"swipe", icon:"🧩", title:"Défi : sûr ou piège ?", text:"Décide pour chaque situation.", labels:["Sûr","Piège"], cards:[
     { t:"Télécharger un jeu depuis le magasin officiel du téléphone", a:0, why:"Les magasins officiels vérifient les applications." },
     { t:"Installer un « crack » gratuit d'un logiciel payant", a:1, why:"Les cracks sont l'une des premières sources de malwares." },
     { t:"Une pop-up : « Ton PC est infecté, appelle ce numéro ! »", a:1, why:"C'est une arnaque au faux support technique." },
     { t:"Mettre à jour ton téléphone quand il le propose", a:0, why:"Les mises à jour corrigent des failles." },
     { t:"Saisir ton mot de passe bancaire sur le Wi-Fi gratuit de la gare", a:1, why:"Un Wi-Fi ouvert peut être espionné." }] }
  ],
  questions:[
   ['Quel est le plus grand risque d\'un jeu piraté ?', ['Il est en anglais','Il peut contenir un malware','Il prend de la place'], 1, 'Les cracks cachent souvent des logiciels malveillants.'],
   ['Sur le Wi-Fi gratuit d\'une gare, tu peux...', ['Faire un virement','Consulter un site sans te connecter à un compte','Saisir tes mots de passe'], 1, 'Évite les actions sensibles sur un réseau ouvert.'],
   ['Un appli lampe de poche demande l\'accès à tes contacts. Tu...', ['Acceptes','Refuses : ce n\'est pas nécessaire','Acceptes pour la 2ᵉ fois'], 1, 'Un droit inutile est un signal d\'alerte.'],
   ['Ton appareil devient soudainement très lent et affiche des pubs partout. Que faire ?', ['Ignorer','Déconnecter, lancer une analyse et demander de l\'aide','Cliquer sur les pubs'], 1, 'Agis vite et demande à un adulte ou au service informatique.'],
   ['Qu\'est-ce qu\'un ransomware ?', ['Un logiciel qui bloque tes fichiers contre rançon','Un jeu vidéo','Un type de câble'], 0, 'Il chiffre tes données et exige de l\'argent pour les rendre.'],
   ['Où télécharger une application en sécurité ?', ['Sur le site officiel ou le magasin officiel','Sur le premier lien trouvé','Dans un message privé'], 0, 'La source compte autant que le fichier.']
  ]},

{ level:'lycee', title:'Cyberharcèlement et droit à l\'image', summary:'Réagir, protéger les autres et connaître la loi.', icon:'📱',
  steps:[
   { icon:'📸', title:'Ce qui est publié reste', text:'Une photo supprimée peut survivre dans des **captures d\'écran** ou des copies. Avant de publier, demande-toi : « Est-ce que je serais à l\'aise si tout le monde la voyait dans cinq ans ? »', tip:'Pas d\'accord de la personne, pas de publication.' },
   { icon:'🤝', title:'Le droit à l\'image', text:'Publier la photo ou la vidéo d\'une personne identifiable demande son **accord**. Diffuser une image humiliante ou intime est sanctionné par la loi, même « pour rire ».' },
   { icon:'🛑', title:'Face au cyberharcèlement', text:'Ne réponds pas par la violence. **Capture** les messages, **bloque** et **signale** le compte, puis parles-en à un adulte de confiance. Le **3018** est gratuit, anonyme et ouvert à tous.', tip:'Les captures sont des preuves : garde-les avant de bloquer.' },
   { icon:'🧍', title:'Ne reste pas témoin', text:'Ne partage pas, ne commente pas, ne « like » pas. Soutenir la victime en privé et signaler le contenu change vraiment les choses.' },
   { kind:"swipe", icon:"🧩", title:"Défi : bonne ou mauvaise réaction ?", text:"Un camarade est moqué dans un groupe. Juge chaque réaction.", labels:["Bonne réaction","Mauvaise réaction"], cards:[
     { t:"Faire une capture d'écran avant de signaler", a:0, why:"Une preuve est précieuse pour être protégé." },
     { t:"Partager la vidéo « pour rire »", a:1, why:"Partager amplifie le harcèlement, même sans méchanceté." },
     { t:"Envoyer un message de soutien en privé à la victime", a:0, why:"Ne pas rester seul·e face au harcèlement aide énormément." },
     { t:"Répondre en insultant l'auteur", a:1, why:"La violence entretient le conflit et te met en faute." },
     { t:"Appeler le 3018 ou prévenir un adulte de confiance", a:0, why:"Des professionnels peuvent agir, y compris faire retirer des contenus." }] }
  ],
  questions:[
   ['Tu es victime de harcèlement en ligne. Que fais-tu ?', ['Je réponds par des insultes','Je capture, je bloque, j\'en parle','Je supprime mon compte et je me tais'], 1, 'Les captures servent de preuves, et en parler aide à être protégé.'],
   ['Quel numéro aide en cas de cyberharcèlement ?', ['3018','112 uniquement','3615'], 0, 'Le 3018 est gratuit, anonyme et confidentiel.'],
   ['Avant de poster la photo d\'un camarade, tu...', ['La postes directement','Demandes son accord','La floutes pour rire'], 1, 'Le droit à l\'image s\'applique aussi en ligne.'],
   ['Une vidéo humiliante circule. Le bon réflexe ?', ['La partager à ton groupe','La signaler et soutenir la victime','La commenter'], 1, 'Partager ou commenter amplifie le harcèlement.'],
   ['Une photo humiliante de toi circule. Que peux-tu demander ?', ['Rien, c\'est trop tard','Son retrait aux plateformes et à l\'auteur','Que tout le monde l\'oublie'], 1, 'Tu peux demander la suppression, et le 3018 peut t\'aider à l\'obtenir.'],
   ['Un compte te harcèle. Que fais-tu en premier ?', ['Je le bloque en gardant des captures','Je réponds jusqu\'à ce qu\'il arrête','Je supprime mon compte'], 0, 'Garde les preuves, puis bloque et signale.']
  ]},

/* ───────── ÉTUDES SUPÉRIEURES ───────── */
{ level:'superieur', title:'Mots de passe, gestionnaire et passkeys', summary:'Passer à des identifiants solides, uniques et simples à gérer.', icon:'🔐',
  steps:[
   { icon:'🔑', title:'Ce que les attaquants exploitent', text:'La plupart des intrusions n\'utilisent pas de « piratage de génie » : elles réutilisent des **mots de passe déjà volés** (credential stuffing) ou devinent des mots de passe faibles. Un mot de passe réutilisé sur deux services double le risque.', tip:'Vérifie si tes e-mails figurent dans une fuite connue avec un service reconnu de vérification.' },
   { icon:'🧠', title:'Gestionnaire et phrase maîtresse', text:'Un **gestionnaire de mots de passe** génère et stocke un identifiant **unique et aléatoire** par compte. Tu protèges le coffre par une **phrase maîtresse** longue (5 mots ou plus) et la **double authentification**.', tip:'Sauvegarde ta phrase maîtresse hors ligne : aucun support ne peut la récupérer.' },
   { icon:'🔓', title:'Les passkeys : la fin du mot de passe ?', text:'Une **passkey** remplace le mot de passe par une clé cryptographique stockée sur ton appareil, déverrouillée par ton empreinte ou ton code. Elle est **résistante au phishing** : elle ne fonctionne que sur le vrai site.', tip:'Active les passkeys partout où elles sont proposées, en gardant une méthode de secours.' },
   { kind:"lab", icon:"🧪", title:"Défi : le labo des mots de passe", text:"Teste des mots de passe (rien n'est envoyé). **Objectif : atteindre « Très solide »** avec une phrase de passe de 4 mots ou plus." },
   { kind:"swipe", icon:"🧩", title:"Défi : bonne ou mauvaise pratique ?", text:"Juge chaque pratique.", labels:["Bonne pratique","Mauvaise pratique"], cards:[
     { t:"Stocker ses mots de passe dans un fichier « mdp.txt » sur le bureau", a:1, why:"Un fichier en clair est lisible par n'importe quel malware." },
     { t:"Utiliser un gestionnaire protégé par une phrase maîtresse + double authentification", a:0, why:"C'est la pratique recommandée." },
     { t:"Réutiliser un mot de passe « solide » sur plusieurs sites", a:1, why:"Une fuite sur un site expose les autres." },
     { t:"Activer une passkey pour sa messagerie", a:0, why:"Résiste au phishing." }] }
  ],
  questions:[
   ['Qu\'est-ce que le « credential stuffing » ?', ['Tester des identifiants volés sur d\'autres sites','Un jeu de rôles','Une panne réseau'], 0, 'Les attaquants rejouent des identifiants issus de fuites.'],
   ['Pourquoi une phrase maîtresse longue ?', ['La longueur augmente fortement la résistance','Pour impressionner','Parce que c\'est obligatoire'], 0, 'Plus de caractères, plus de combinaisons à tester.'],
   ['Pourquoi les passkeys résistent-elles au phishing ?', ['Elles ne fonctionnent que sur le vrai site','Elles sont plus courtes','Elles changent chaque jour'], 0, 'Elles sont liées au nom de domaine du site légitime.'],
   ['Quel est le risque d\'un fichier « mdp.txt » ?', ['Il prend de la place','Tout malware peut le lire','Il est trop lent'], 1, 'Un fichier en clair expose tous tes comptes.'],
   ['Que faire si ton e-mail apparaît dans une fuite ?', ['Rien','Changer le mot de passe concerné et activer la double authentification','Supprimer ton e-mail'], 1, 'Agis vite sur les comptes touchés et ceux qui partagent le mot de passe.'],
   ['Quel élément ne doit jamais être sauvegardé uniquement en ligne ?', ['La phrase maîtresse du gestionnaire','Tes photos','Ton emploi du temps'], 0, 'Garde-la aussi hors ligne : aucun support ne peut la récupérer.']
  ]},
{ level:'superieur', title:'Hygiène numérique de l\'étudiant', summary:'Wi-Fi public, mises à jour et sauvegardes.', icon:'💻',
  steps:[
   { icon:'🔄', title:'Mettre à jour, vraiment', text:'La plupart des attaques exploitent des **failles déjà corrigées**. Active les mises à jour automatiques de ton système, de ton navigateur et de tes applications.' },
   { icon:'📶', title:'Le Wi-Fi public', text:'Au café ou à la bibliothèque, un Wi-Fi ouvert peut être **surveillé ou imité**. Évite d\'y saisir des identifiants sensibles ; privilégie ton partage de connexion, ou un VPN de confiance.', tip:'Vérifie que les sites affichent bien « https », mais ne t\'y fie pas à 100 %.' },
   { icon:'💾', title:'La règle des sauvegardes 3-2-1', text:'**3** copies de tes fichiers, sur **2** supports différents, dont **1** hors de chez toi (cloud ou disque rangé ailleurs). Ton mémoire de fin d\'année te remerciera.' },
   { icon:'🔒', title:'Chiffrer et verrouiller', text:'Verrouille ton PC avec un mot de passe, active le **chiffrement du disque** et protège ton téléphone : en cas de vol, tes données restent illisibles.' },
   { kind:"swipe", icon:"🧩", title:"Défi : bonne ou mauvaise habitude ?", text:"Évalue ces réflexes d'étudiant.", labels:["Bonne habitude","Mauvaise habitude"], cards:[
     { t:"Activer les mises à jour automatiques", a:0, why:"Les correctifs ferment les failles connues." },
     { t:"Utiliser le même mot de passe partout", a:1, why:"Une seule fuite compromet tous tes comptes." },
     { t:"Sauvegarder ses cours sur 2 supports dont 1 hors de la maison", a:0, why:"La règle 3-2-1 protège de la panne comme du vol." },
     { t:"Brancher une clé USB trouvée sur le parking", a:1, why:"Elle peut contenir un malware : technique d'attaque connue." },
     { t:"Verrouiller son ordinateur en quittant la bibliothèque", a:0, why:"Un PC ouvert donne accès à tous tes comptes." },
     { t:"Se connecter à la banque sur le Wi-Fi ouvert de la gare", a:1, why:"Un réseau ouvert peut être espionné ; préfère la 4G ou un VPN fiable." }] }
  ],
  questions:[
   ['Pourquoi mettre à jour régulièrement ?', ['Pour de nouvelles couleurs','Pour corriger des failles de sécurité','Ça ralentit l\'appareil'], 1, 'Les correctifs ferment des portes déjà connues des pirates.'],
   ['Que signifie la règle 3-2-1 ?', ['3 copies, 2 supports, 1 hors site','3 mots de passe, 2 appareils, 1 compte','3 antivirus, 2 pare-feu, 1 VPN'], 0, 'C\'est la base d\'une sauvegarde fiable.'],
   ['Sur un Wi-Fi public, tu évites...', ['De lire un article','De saisir des identifiants sensibles','D\'utiliser un VPN'], 1, 'Le réseau peut être espionné ou imité.'],
   ['Le chiffrement du disque sert à...', ['Rendre les données illisibles en cas de vol','Accélérer le PC','Supprimer les virus'], 0, 'Sans la clé, le disque volé reste inexploitable.'],
   ['Quelle règle de sauvegarde est la plus sûre ?', ['1 copie sur le même disque','La règle 3-2-1','Une copie sur le bureau'], 1, '3 copies, 2 supports, dont 1 hors site.'],
   ['Ton mémoire est sur un seul ordinateur. Le risque principal ?', ['Aucun','Tout perdre en cas de panne, vol ou rançongiciel','Un PC plus lent'], 1, 'Sans sauvegarde, un incident peut effacer des mois de travail.']
  ]},
{ level:'superieur', title:'Ingénierie sociale et fausses offres', summary:'Faux logements, faux stages et fraudes ciblant les étudiants.', icon:'🎯',
  steps:[
   { icon:'🎯', title:'Les étudiants sont des cibles', text:'Budget serré, recherche de logement, de stage ou de job : les fraudeurs connaissent tes besoins et **fabriquent des offres sur mesure**.' },
   { icon:'🏠', title:'Faux logements', text:'Loyer trop bas, propriétaire « à l\'étranger », demande de **virement avant la visite**, pièces d\'identité envoyées trop tôt : ce sont les marqueurs classiques de l\'arnaque.', tip:'Ne verse jamais d\'argent sans avoir visité et signé un bail.' },
   { icon:'💼', title:'Faux recruteurs', text:'Une offre de job ou de stage payée très cher pour peu de travail, un entretien uniquement par messagerie, une demande de **frais de dossier** ou de **coordonnées bancaires** : méfie-toi.' },
   { icon:'🛟', title:'Vérifier et signaler', text:'Vérifie l\'entreprise (site officiel, SIREN), appelle un numéro trouvé **toi-même**, et signale sur **cybermalveillance.gouv.fr**. En cas de piratage ou fraude bancaire, contacte vite ta banque.' },
   { kind:"spot", icon:"🔎", title:"Défi : démasque la fausse offre de stage", text:"Touche les éléments **suspects** de cette offre reçue par message.", from:"Recrutement Express <jobs.recrutement.express@gmail.com>", subject:"Stage rémunéré 1 800 €/mois, démarrage immédiat", lines:[
     { t:"Expéditeur : une adresse gmail gratuite, au nom d'une « entreprise »", trap:true, why:"Une vraie entreprise écrit avec son nom de domaine." },
     { t:"1 800 €/mois pour un stage sans expérience demandée", trap:true, why:"Une rémunération trop belle pour être vraie." },
     { t:"Entretien uniquement par messagerie WhatsApp, sans visio", trap:true, why:"Refus de se montrer : signal fréquent d'arnaque." },
     { t:"Il faut avancer 90 € de « frais de dossier » avant de signer", trap:true, why:"On ne paie jamais pour obtenir un emploi." },
     { t:"L'offre indique le titre du poste et les missions principales", trap:false, why:"Un descriptif précis n'est pas un indice, les escrocs savent copier de vraies annonces." }] }
  ],
  questions:[
   ['Un « propriétaire » demande un virement avant toute visite. Tu...', ['Envoies pour réserver','Refuses et signales','Envoies la moitié'], 1, 'Payer avant de visiter est un signe d\'arnaque.'],
   ['Quel signe doit alerter dans une offre de stage ?', ['Des frais de dossier à payer','Un descriptif de mission précis','Un entretien en visio avec une personne identifiée'], 0, 'Un vrai recruteur ne te fait pas payer pour être recruté.'],
   ['Comment vérifier un recruteur ?', ['Par le numéro donné dans le message','Via le site officiel et un numéro trouvé toi-même','Au feeling'], 1, 'Les coordonnées du message peuvent être fausses.'],
   ['Où signaler une arnaque en ligne ?', ['cybermalveillance.gouv.fr','Nulle part','Dans les commentaires'], 0, 'La plateforme aide aussi à trouver des professionnels.'],
   ['Un recruteur te demande de payer pour être embauché. Tu...', ['Payes si l\'offre est belle','Refuses : c\'est une arnaque','Négocies le montant'], 1, 'Aucun employeur légitime ne te fait payer pour un poste.'],
   ['Pour vérifier une offre de logement, tu peux...', ['Verser un acompte avant la visite','Exiger une visite ou une visio et vérifier l\'annonce','Faire confiance aux photos'], 1, 'Ne verse jamais d\'argent sans visite ni contrat vérifiable.']
  ]},
{ level:'superieur', title:'Vie privée, IA et identité pro', summary:'Utiliser l\'IA sans fuite de données, soigner son image.', icon:'🧠',
  steps:[
   { icon:'🧠', title:'Ce que tu colles dans une IA', text:'Les outils d\'IA en ligne peuvent **conserver** ce que tu saisis. Ne colle pas de données personnelles, de mots de passe, de documents confidentiels ou de travaux de recherche non publiés.', tip:'Anonymise : remplace les noms et chiffres sensibles avant de demander de l\'aide.' },
   { icon:'🔍', title:'Ta réputation en ligne', text:'Un employeur ou un jury peut **chercher ton nom**. Tape-le toi-même dans un moteur de recherche, vérifie les résultats, nettoie ce qui ne te représente plus.' },
   { icon:'🎓', title:'Compte pro, compte perso', text:'Sépare tes comptes : une adresse **pro** pour les candidatures et l\'université, une **perso** pour le reste. Active la 2FA sur les deux.' },
   { icon:'📜', title:'Droits et responsabilité', text:'Le RGPD s\'applique aussi à toi quand tu manipules des données (enquêtes, projets, associations). **Informe**, **limite** la collecte et **protège** ce que tu stockes.' },
   { kind:"swipe", icon:"🧩", title:"Défi : que peux-tu confier à une IA ?", text:"Une IA en ligne peut conserver ce que tu écris. Qu'acceptes-tu de lui envoyer ?", labels:["Je peux","À éviter"], cards:[
     { t:"Lui demander d'expliquer un concept de cours", a:0, why:"Aucune donnée sensible." },
     { t:"Coller le contrat de ton stage avec noms et salaires", a:1, why:"Donnée confidentielle et personnelle." },
     { t:"Coller une clé d'API ou un mot de passe pour « déboguer »", a:1, why:"Un secret ne doit jamais être envoyé." },
     { t:"Reformuler un paragraphe de ton propre résumé de cours", a:0, why:"Contenu personnel peu sensible, à toi de juger." },
     { t:"Envoyer la liste des élèves de ta promo avec leurs e-mails", a:1, why:"Données personnelles de tiers : interdit sans accord." }] }
  ],
  questions:[
   ['Que ne faut-il pas coller dans une IA en ligne ?', ['Un texte de cours public','Des données personnelles ou confidentielles','Une question générale'], 1, 'Ces données peuvent être conservées et réutilisées.'],
   ['Comment réduire le risque avec l\'IA ?', ['Anonymiser avant d\'envoyer','Tout envoyer','Désactiver le mot de passe'], 0, 'Retire les informations qui identifient quelqu\'un.'],
   ['Pourquoi chercher son propre nom en ligne ?', ['Pour voir ce que les recruteurs voient','Pour améliorer son Wi-Fi','Pour supprimer ses cours'], 0, 'On contrôle mieux une image qu\'on connaît.'],
   ['Pourquoi séparer compte pro et perso ?', ['Pour limiter les risques et garder une image claire','Pour avoir plus de mots de passe','Ça ne change rien'], 0, 'Une compromission reste contenue, et l\'image pro est soignée.'],
   ['Quelle donnée ne dois-tu jamais coller dans une IA publique ?', ['Un concept de cours','Un mot de passe ou une clé secrète','Une recette de cuisine'], 1, 'Un secret envoyé peut être conservé ou exposé.'],
   ['Pourquoi surveiller ton image en ligne ?', ['Les recruteurs la consultent souvent','Pour gagner des abonnés','Aucune raison'], 0, 'Un profil public peut peser dans un recrutement.']
  ]},
{ level:'superieur', title:'Phishing ciblant les universités', summary:'Faux mails de scolarité, d\'ENT ou de bourse : les reconnaître.', icon:'🎣',
  steps:[
   { icon:'🎓', title:'Les étudiants sont des cibles', text:'Comptes universitaires, bourses, logements, stages : les pirates imitent la **scolarité**, l\'**ENT**, le **CROUS** ou un service informatique pour voler des identifiants.', tip:'Un vrai service ne demande jamais ton mot de passe par mail.' },
   { icon:'🔎', title:'Les indices à vérifier', text:'**Expéditeur** (domaine légèrement différent), **urgence** (« compte suspendu sous 24 h »), **lien** (survole-le avant de cliquer), **pièce jointe** inattendue, fautes ou ton inhabituel.' },
   { icon:'🔐', title:'Si tu as cliqué', text:'Change **immédiatement** ton mot de passe depuis le site officiel, active la **double authentification**, puis préviens le service informatique de ton établissement.' },
   { icon:'📣', title:'Signaler protège tout le monde', text:'Transfère le message suspect au service informatique : il pourra bloquer l\'attaque avant qu\'elle touche d\'autres comptes.' },
   { kind:"spot", icon:"🔎", title:"Défi : vrai ou faux mail de la scolarité ?", text:"Touche les éléments **suspects** de ce message.", from:"Service Scolarité <scolarite@univ-compte-verif.com>", subject:"URGENT : votre compte étudiant sera suspendu sous 24 h", lines:[
     { t:"Expéditeur : univ-compte-verif.com au lieu du domaine de l'université", trap:true, why:"Le domaine imite l'établissement sans être le sien." },
     { t:"Votre compte sera suspendu sous 24 h.", trap:true, why:"Une menace avec délai court : technique de pression." },
     { t:"Cliquez ici et saisissez votre mot de passe pour confirmer.", trap:true, why:"Un service ne demande jamais ton mot de passe par message." },
     { t:"Cordialement, le service scolarité", trap:false, why:"Une signature générique ne prouve rien dans un sens ni dans l'autre." }] }
  ],
  questions:[
   ['Un mail « scolarité » exige ton mot de passe sous 24 h. Il s\'agit probablement...', ['D\'une procédure normale','D\'un phishing','D\'une mise à jour automatique'], 1, 'L\'urgence et la demande d\'identifiants sont des signaux classiques.'],
   ['Avant de cliquer sur un lien, tu peux...', ['Le survoler pour voir l\'adresse réelle','Cliquer vite','Le transférer à tes amis'], 0, 'L\'adresse réelle apparaît au survol, sans cliquer.'],
   ['Tu as saisi ton mot de passe sur un faux site. Premier réflexe ?', ['Ne rien faire','Le changer depuis le site officiel et prévenir le service informatique','Attendre de voir'], 1, 'Chaque minute compte : change-le et signale.'],
   ['Pourquoi signaler un mail suspect ?', ['Pour protéger les autres comptes','Pour recevoir plus de mails','Ça ne sert à rien'], 0, 'Le blocage rapide limite l\'attaque.'],
   ['Tu as un doute sur un mail de ton université. Tu...', ['Cliques sur le lien pour vérifier','Ouvres le site de l\'université en tapant son adresse','Réponds au mail'], 1, 'Passe par l\'adresse officielle, jamais par le lien reçu.'],
   ['Un lien semble correct. Comment vérifier sa vraie destination ?', ['En le survolant avant de cliquer','En cliquant vite','En le transférant'], 0, 'L\'adresse réelle s\'affiche au survol.']
  ]},
{ level:'superieur', title:'Stage, alternance et données de l\'entreprise', summary:'Protéger les informations d\'une organisation dès le premier jour.', icon:'💼',
  steps:[
   { icon:'💼', title:'Tu manipules des données qui ne sont pas à toi', text:'En stage ou en alternance, tu accèdes à des **données clients, financières ou stratégiques**. Une fuite engage ton entreprise (et toi) : sanctions du **RGPD**, perte de confiance, parfois responsabilité personnelle.', tip:'En cas de doute : « Est-ce que j\'ai le droit de partager ceci ? » Si tu hésites, demande.' },
   { icon:'📲', title:'Matériel perso, télétravail, messageries', text:'Évite d\'envoyer des documents pro sur ta **messagerie personnelle** ou des applications non validées. Utilise les outils de l\'entreprise, **verrouille ton écran** et fais attention aux regards et aux conversations en public.' },
   { icon:'🧯', title:'Réagir à un incident', text:'Mail envoyé au mauvais destinataire, ordinateur perdu, lien douteux cliqué : **n\'attends pas, ne cache rien**. Plus l\'équipe sécurité est prévenue tôt, plus les dégâts sont limités. Signaler une erreur est un bon réflexe professionnel.', tip:'Personne ne reproche d\'avoir signalé trop tôt. On reproche de s\'être tu.' },
   { kind:"order", icon:"🧩", title:"Défi : gère l'incident", text:"Tu as envoyé un fichier client au mauvais destinataire. Touche les étapes **dans le bon ordre**.", items:["Ne pas paniquer et ne pas essayer de cacher l'erreur","Prévenir immédiatement ton tuteur ou l'équipe sécurité","Tenter de rappeler le message si l'outil le permet","Noter l'heure, le destinataire et le contenu envoyé","Suivre la procédure indiquée par l'équipe sécurité"] }
  ],
  questions:[
   ['Tu as envoyé un mail interne au mauvais destinataire. Que fais-tu ?', ['Rien, personne ne verra','Je préviens tout de suite mon tuteur ou l\'équipe sécurité','J\'attends la fin de la semaine'], 1, 'Signaler vite limite les dégâts.'],
   ['Peux-tu envoyer un document client sur ton e-mail personnel pour travailler le soir ?', ['Oui, c\'est pratique','Non, sauf accord et outils validés','Oui si tu le supprimes ensuite'], 1, 'Utilise les outils validés par l\'entreprise.'],
   ['Quel risque en télétravail dans un café ?', ['Qu\'on voie ton écran ou qu\'on écoute ton appel','Aucun','Que le café soit trop bruyant'], 0, 'Écran, conversations et Wi-Fi : trois risques à gérer.'],
   ['Que signifie RGPD pour un stagiaire ?', ['Il doit protéger les données personnelles qu\'il manipule','Rien du tout','C\'est réservé aux juristes'], 0, 'Toute personne qui manipule des données personnelles doit les protéger.'],
   ['Une clé USB trouvée devant l\'entreprise : tu...', ['La branches pour voir','La remets à l\'équipe sécurité sans la brancher','La gardes'], 1, 'Elle peut contenir un malware.'],
   ['Pourquoi verrouiller son écran même 2 minutes ?', ['Quelqu\'un peut accéder à tes comptes et aux données','Pour économiser de l\'énergie seulement','Ça n\'a aucun intérêt'], 0, 'Un poste ouvert est une porte ouverte.']
  ]}
];

// Modules de sensibilisation ci-dessus + cours d'apprentissage (lycée) et cours universitaires (supérieur).
// Un cours peut décrire : intro + objectives + prerequisites (→ page d'introduction), des steps (avec « schema »),
// et des exercises (→ page d'exercices corrigés avant le quiz).
// Ajoute les compléments (content-extra/) : pages de cours avant les défis interactifs, exercices à la suite.
const EXTRA = require('./content-extra');
function enrich(m) {
  const x = EXTRA[m.title]; if (!x) return m;
  const steps = [...m.steps], firstChallenge = steps.findIndex(s => s.kind);
  if (x.steps) steps.splice(firstChallenge < 0 ? steps.length : firstChallenge, 0, ...x.steps);
  const pages = steps.filter(s => !s.kind).length;   // environ 3 minutes par page de cours
  return { ...m, steps, exercises: [...(m.exercises || []), ...(x.exercises || [])], duration: Math.max(m.duration || 15, pages * 3) };
}
function build(m) {
  m = enrich(m);
  const steps = [...m.steps];
  if (m.objectives || m.intro) steps.unshift({ kind: 'intro', icon: '🎯', title: 'Introduction', text: m.intro || m.summary, objectives: m.objectives || [], prerequisites: m.prerequisites || [], plan: m.steps.map(x => x.title) });
  if (m.exercises && m.exercises.length) steps.push({ kind: 'exercises', icon: '🧪', title: 'Exercices', text: 'Entraîne-toi avant le quiz : questions à réponse courte, QCM, questions ouvertes et études de cas. Ces exercices ne sont pas notés ; tes réponses sont enregistrées et la correction s\'affiche après chaque réponse.', items: m.exercises });
  return { level: m.level, title: m.title, summary: m.summary, icon: m.icon, category: m.category || 'Sensibilisation', duration: m.duration || 15, steps, questions: m.questions };
}
// Regroupe plusieurs cours en un seul, sans rien perdre : une introduction commune, les pages et défis de chaque partie
// à la suite, tous les exercices, toutes les questions. « formerly » permet à la synchronisation de rattacher
// les progrès, devoirs et documents des anciens cours au cours regroupé.
function merge(spec, parts) {
  const steps = [], exercises = [], prerequisites = new Set(), merged = new Set(parts.map(p => p.title));
  for (const p of parts) {
    for (const st of p.steps) {
      if (st.kind === 'intro') { st.prerequisites.forEach(x => merged.has(x) || /^aucun$/i.test(x) || prerequisites.add(x)); continue; }
      if (st.kind === 'exercises') { exercises.push(...st.items); continue; }
      steps.push(st);
    }
  }
  const intro = { kind: 'intro', icon: '🎯', title: 'Introduction', text: spec.intro, objectives: spec.objectives,
    prerequisites: prerequisites.size ? [...prerequisites] : ['Aucun'], plan: steps.map(x => x.title) };
  const ex = { kind: 'exercises', icon: '🧪', title: 'Exercices', text: parts.find(p => p.steps.some(x => x.kind === 'exercises')).steps.find(x => x.kind === 'exercises').text, items: exercises };
  return { level: parts[0].level, title: spec.title, summary: spec.summary, icon: spec.icon, category: spec.category,
    duration: parts.reduce((a, p) => a + p.duration, 0), steps: [intro, ...steps, ex], questions: parts.flatMap(p => p.questions), formerly: parts.map(p => p.title) };
}
// Lycée : 10 cours. Les 7 thèmes du programme de SNT + la programmation, et deux grands cours de cybersécurité
// qui reprennent les 6 modules de sensibilisation.
function lycee(list) {
  const t = Object.fromEntries(list.map(m => [m.title, m])), pick = (...titles) => titles.map(x => { if (!t[x]) throw new Error('Cours introuvable : ' + x); return t[x]; });
  return [
    merge({ title: 'Internet et les réseaux\u00a0: du câble au cloud', icon: '🌍', category: 'Réseaux',
      summary: 'Comment circulent les données, qui fait tourner Internet (serveurs, centres de données) et ce qu\'est le cloud.',
      intro: "Chaque message, chaque vidéo, chaque recherche voyage à travers des réseaux, jusqu'à des serveurs installés dans des centres de données, et de plus en plus vers le « cloud ». Ce cours suit ce trajet de bout en bout : comment les données sont découpées et acheminées, quelles machines les stockent et les traitent, et ce que change le cloud pour les utilisateurs comme pour la planète.",
      objectives: ["Expliquer comment les données circulent sur **Internet** (paquets, adresses IP, routage, DNS)", "Décrire le rôle des **serveurs** et des **centres de données**", "Définir le **cloud** et ses grands types de services", "Mesurer les enjeux de **sécurité** et d'**environnement** de ces infrastructures"] },
      pick('Internet et les réseaux : comment ça marche ?', 'Infrastructure : serveurs et centres de données', 'Le cloud computing')),
    t['Le Web : pages, liens et moteurs de recherche'],
    merge({ title: 'Programmer\u00a0: des langages aux premiers pas en Python', icon: '🐍', category: 'Programmation',
      summary: 'À quoi servent les langages de programmation, comment ils se distinguent, puis premiers programmes en Python.',
      intro: "Tous les logiciels que tu utilises ont été écrits dans un langage de programmation. Ce cours explique d'abord ce qu'est un langage, pourquoi il en existe autant et comment un programme est exécuté, puis te fait écrire tes premiers programmes en Python : variables, conditions, boucles et fonctions.",
      objectives: ["Expliquer ce qu'est un **langage de programmation** et comment un programme est exécuté", "Comparer quelques **langages** et leurs usages", "Écrire un programme **Python** avec variables, conditions et boucles", "Découper un problème en **fonctions**"] },
      pick('Les langages de programmation', 'Premiers pas en programmation Python')),
    t['Les données et leur traitement'],
    t['Les réseaux sociaux : modèles et algorithmes'],
    t['Localisation, cartographie et vie privée'],
    t['La photographie numérique'],
    t['Objets connectés et informatique embarquée'],
    merge({ title: 'Protéger ses comptes et ses appareils', icon: '🔐', category: 'Sensibilisation',
      summary: 'Mots de passe solides, double authentification, Wi-Fi public, malwares et téléchargements.',
      intro: "Tes comptes (messagerie, réseaux sociaux, ENT, jeux) et tes appareils contiennent une grande partie de ta vie. Ce cours rassemble les réflexes essentiels pour les protéger : des mots de passe vraiment solides, la double authentification, et la prudence avec les Wi-Fi publics, les logiciels malveillants et les téléchargements.",
      objectives: ["Créer et gérer des **mots de passe solides** et uniques", "Activer la **double authentification** et savoir quoi faire si un compte est piraté", "Utiliser un **Wi-Fi public** sans s'exposer", "Reconnaître et éviter les **logiciels malveillants**"] },
      pick('Mots de passe solides', 'Comptes protégés : la double authentification', 'Wi-Fi public, malwares et téléchargements')),
    merge({ title: 'Vie privée et comportement en ligne', icon: '🧬', category: 'Sensibilisation',
      summary: 'Données personnelles et RGPD, arnaques, deepfakes et infox, cyberharcèlement et droit à l\'image.',
      intro: "En ligne, tes données ont de la valeur, les informations ne sont pas toutes fiables et les comportements ont des conséquences bien réelles. Ce cours t'apprend à protéger tes données personnelles et à connaître tes droits, à repérer arnaques, deepfakes et fausses informations, et à réagir face au cyberharcèlement.",
      objectives: ["Protéger ses **données personnelles** et connaître ses droits (**RGPD**)", "Repérer les **arnaques**, les **deepfakes** et les **infox**", "Réagir face au **cyberharcèlement**, pour soi ou pour un autre", "Respecter le **droit à l'image** des autres"] },
      pick('Données personnelles et RGPD', 'Arnaques, deepfakes et infox', 'Cyberharcèlement et droit à l\'image')),
    // Modules « IA & Data » et « Développement » : cours ajoutés en fin de parcours.
    ...require('./courses-lycee-2').map(build)
  ];
}
// Supérieur : les modules de sensibilisation de niveau débutant ne font plus partie des formations (remplacés par
// des cours de métier : RGPD, infrastructure, systèmes, réseau). Seul le pilotage de la sensibilisation en entreprise reste.
const RETIRED = new Set(['Mots de passe, gestionnaire et passkeys', 'Hygiène numérique de l\'étudiant', 'Ingénierie sociale et fausses offres',
  'Vie privée, IA et identité pro', 'Phishing ciblant les universités', 'Stage, alternance et données de l\'entreprise']);
const sensib = module.exports.filter(m => !(m.level === 'superieur' && RETIRED.has(m.title))).map(m => ({ ...m, category: 'Sensibilisation', duration: m.duration || 15 }));
module.exports = require('./content-captures').apply([
  ...lycee([...require('./courses-lycee'), ...sensib.filter(m => m.level === 'lycee')].map(build)),
  ...[...require('./courses-superieur'), ...sensib.filter(m => m.level === 'superieur'),
    ...require('./courses-superieur-2'), ...require('./courses-superieur-3'), ...require('./courses-dev-ia'), ...require('./courses-filieres'),
    ...require('./courses-parcours-bts'), ...require('./courses-parcours-licence'), ...require('./courses-parcours-but'),
    ...require('./courses-parcours-bachelor'), ...require('./courses-parcours-master'),
    ...require('./courses-parcours-2a'), ...require('./courses-parcours-2b'), ...require('./courses-parcours-2c'),
    ...require('./courses-parcours-3a'), ...require('./courses-parcours-3b')].map(build)
]);
