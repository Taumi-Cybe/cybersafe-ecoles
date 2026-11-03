'use strict';
// Pages « En vrai » : chaque page montre la sortie RÉELLE d'un outil du métier (figures cap-*.svg produites par
// scripts/gen-real-captures.js), explique comment la lire et donne une tâche à refaire soi-même.
// Elles sont insérées à la fin des pages de cours, avant les défis et les exercices.
const S = (src, caption) => ({ type: 'img', src: `/figures/${src}.svg`, caption, alt: caption });

const CAP = {
  git: { icon: '🌿', title: 'En vrai : lire l\'historique d\'un projet avec Git',
    text: 'Voici le terminal d\'un vrai dépôt Git : deux élèves travaillent sur le site du BDE. **git status** dit qu\'un fichier est modifié mais pas encore indexé. **git log --graph** dessine l\'histoire : la branche **inscription** (deux commits de Jean-Marc) part de « Ajoute la feuille de style », puis revient dans **main** par un commit de fusion. **git diff --stat** résume ce qui changera au prochain commit. En entreprise, c\'est la première chose qu\'on regarde en arrivant sur un projet. **À toi** : crée un dépôt, une branche, deux commits, fusionne et retrouve exactement ce graphe.',
    schema: S('cap-git', 'Capture réelle : git status, git log --graph et git diff dans un dépôt de travail.') },
  pytest: { icon: '🧪', title: 'En vrai : un test qui échoue et ce qu\'il vous apprend',
    text: 'Sortie réelle de **pytest** : 3 tests passent, 1 échoue. La ligne qui commence par **>** montre l\'assertion fautive, les lignes **E** donnent la valeur attendue (« Assez bien ») et la valeur obtenue (« Passable »). Le bug est dans le code testé : la condition **m > 12** exclut la note 12, alors que la règle demandait **m >= 12**. Un test rouge n\'est pas un échec : c\'est un défaut trouvé avant le client. **À toi** : corrige la condition, relance **pytest -q** et obtiens « 4 passed ».',
    schema: S('cap-pytest', 'Capture réelle : pytest signale un cas limite mal traité dans une fonction de mentions.') },
  node: { icon: '🧪', title: 'En vrai : les tests automatisés de Node.js',
    text: 'Sortie réelle de **node --test** sur un module de panier d\'e-commerce : deux tests passent (✔), un échoue (✖). Le test « quantité négative refusée » attendait une **exception** et n\'en a reçu aucune : le code accepte une quantité de -3 et calcule un total négatif. C\'est exactement le genre de faille de logique métier qu\'un client exploite. **À toi** : ajoute dans **total()** un contrôle qui lève une erreur si **qte** n\'est pas un entier positif, puis relance les tests jusqu\'à « pass 3 ».',
    schema: S('cap-node-test', 'Capture réelle : node --test, un test de règle métier en échec.') },
  bandit: { icon: '🛡️', title: 'En vrai : un analyseur de sécurité lit votre code',
    text: '**Bandit** est un outil d\'analyse statique utilisé dans les chaînes CI des équipes Python. Sur ce petit fichier, il trouve réellement 5 problèmes, chacun avec sa **gravité** et sa **confiance** : mot de passe écrit en dur (**B105**), requête SQL construite par concaténation (**B608**, injection), empreinte **MD5** pour des mots de passe (**B324**) et commande lancée avec **shell=True** (**B602**, injection de commande). L\'outil ne remplace pas la revue humaine : il trie, vous corrigez. **À toi** : réécris le code avec une requête paramétrée, bcrypt et **subprocess.run([...])** sans shell, puis relance bandit jusqu\'à zéro alerte haute.',
    schema: S('cap-bandit', 'Capture réelle : bandit détecte injection SQL, MD5, secret en dur et shell=True.') },
  openssl: { icon: '📜', title: 'En vrai : inspecter un certificat avec openssl',
    text: 'Commandes réelles sur un certificat TLS : **subject** (à qui il appartient), **issuer** (qui l\'a signé), **notBefore / notAfter** (validité : 90 jours ici, comme Let\'s Encrypt), **subjectAltName** (les noms de domaine couverts, c\'est ce champ que vérifie le navigateur) et l\'**empreinte SHA-256**. La dernière commande échoue : **self-signed certificate**. Le certificat s\'est signé lui-même, aucune autorité de confiance ne le garantit : un navigateur afficherait une alerte. **À toi** : génère ton propre certificat, puis lis celui d\'un vrai site avec **openssl s_client -connect site:443** et compare l\'émetteur.',
    schema: S('cap-openssl', 'Capture réelle : lecture d\'un certificat X.509 et échec de vérification d\'un certificat auto-signé.') },
  sha256: { icon: '🧾', title: 'En vrai : prouver qu\'un fichier n\'a pas été modifié',
    text: 'On calcule l\'**empreinte SHA-256** de deux fichiers et on l\'enregistre. Tant que rien ne change, **sha256sum -c** répond **OK**. Puis quelqu\'un remplace 13,5 par 18,5 dans le bulletin : une seule lettre change, et l\'empreinte ne correspond plus (**FAILED**). C\'est ainsi qu\'on vérifie un téléchargement, une sauvegarde ou une preuve numérique en analyse forensique. Attention : une empreinte prouve qu\'un fichier a changé, pas **qui** l\'a changé ; pour cela il faut une **signature**. **À toi** : calcule l\'empreinte d\'un fichier, modifie un seul caractère et compare les deux empreintes.',
    schema: S('cap-sha256', 'Capture réelle : sha256sum détecte la modification d\'un bulletin.') },
  gpg: { icon: '✍️', title: 'En vrai : signer un document et détecter une falsification',
    text: 'La direction signe les résultats du bac blanc avec sa clé **Ed25519**. **gpg --verify** répond **Good signature** : le fichier vient bien de cette clé et n\'a pas bougé. Quelqu\'un change ensuite 31 admis en 39 : **BAD signature**. Contrairement à une simple empreinte, la signature relie le fichier à une **identité** (la clé privée de la direction). **À toi** : crée une paire de clés avec **gpg --quick-gen-key**, signe un fichier, envoie la clé publique à un camarade et faites vérifier vos signatures l\'un l\'autre.',
    schema: S('cap-gpg', 'Capture réelle : signature GPG valide, puis invalide après modification du fichier.') },
  bcrypt: { icon: '🔐', title: 'En vrai : ce qu\'un site sérieux stocke à la place de votre mot de passe',
    text: 'Un site bien conçu ne garde jamais votre mot de passe : il garde une **empreinte bcrypt**. Le même mot de passe donne ici **deux empreintes différentes** grâce au **sel** aléatoire, ce qui rend inutiles les tables précalculées. **$2b$12$** indique l\'algorithme et le **coût** : passer de 12 à 14 multiplie le temps de calcul par 4 (environ 0,3 s puis 1,2 s par essai), ce qui freine énormément un attaquant qui teste des milliards de combinaisons. La vérification accepte le bon mot de passe et refuse la version sans majuscule. **À toi** : mesure le temps pour plusieurs coûts et choisis celui qui reste sous 300 ms sur ton serveur.',
    schema: S('cap-bcrypt', 'Capture réelle : hachage bcrypt avec sel, vérification et coût mesuré.') },
  authlog: { icon: '🚨', title: 'En vrai : repérer une attaque par force brute dans les journaux',
    text: 'Trois commandes suffisent à trier un journal SSH (journal d\'exemple, commandes réelles). 68 échecs de connexion, dont **46 depuis une seule adresse** : c\'est une attaque par dictionnaire. Le plus important est la dernière ligne : l\'adresse **102.67.11.208**, qui avait échoué 19 fois, finit par réussir avec un **mot de passe** sur le compte **admin**. C\'est un incident : compte compromis probable. Réflexe d\'analyste SOC : isoler, changer le mot de passe, couper l\'accès par mot de passe (**clés SSH uniquement**), bannir l\'adresse (fail2ban) et chercher ce que l\'attaquant a fait ensuite. **À toi** : écris la commande qui liste les comptes visés, classés par nombre d\'essais.',
    schema: S('cap-authlog', 'Capture réelle de commandes grep, sort et uniq sur un journal auth.log d\'exemple.') },
  entetes: { icon: '🧱', title: 'En vrai : les en-têtes de sécurité d\'une application web',
    text: 'Requête réelle sur l\'application CyberSafe en local : la réponse porte des **en-têtes de sécurité**. **X-Frame-Options: DENY** et **frame-ancestors \'none\'** empêchent d\'afficher le site dans une page piégée (clickjacking). **X-Content-Type-Options: nosniff** interdit au navigateur de deviner le type d\'un fichier. **Content-Security-Policy** limite d\'où peuvent venir scripts, styles et formulaires, ce qui casse la plupart des attaques XSS. **Permissions-Policy** coupe caméra, micro et géolocalisation. En production, on ajoute **Strict-Transport-Security** (HTTPS obligatoire). **À toi** : lance **curl -sI** sur trois sites que tu utilises et note lesquels oublient ces protections.',
    schema: S('cap-curl-entetes', 'Capture réelle : en-têtes de sécurité renvoyés par l\'application CyberSafe.') },
  api: { icon: '🔌', title: 'En vrai : tester une API REST avec curl',
    text: 'Deux appels réels à l\'API de l\'application. Un **POST /api/login** avec un mauvais mot de passe renvoie **401 Unauthorized** et un message volontairement vague : « Identifiant ou mot de passe incorrect » (ne jamais dire lequel des deux est faux, sinon on aide à deviner les comptes). Un **GET /api/me** sans être connecté renvoie aussi **401**. Le code HTTP, l\'en-tête **Content-Type** et le corps JSON forment le contrat de l\'API : c\'est ce que testent les développeurs et les auditeurs. **À toi** : avec **curl -i**, provoque un 400, un 401 et un 404 sur une API de ton choix et explique chaque réponse.',
    schema: S('cap-curl-api', 'Capture réelle : appels curl à une API REST et réponses 401 en JSON.') },
  pandas: { icon: '🐼', title: 'En vrai : explorer un jeu de données avec pandas',
    text: 'Exécution réelle sur le jeu de données public **Wine** (UCI) : 178 vins, 5 colonnes retenues. **shape** donne la taille, **head()** montre les premières lignes, **isna().sum()** vérifie qu\'il ne manque aucune valeur et **groupby** compare les trois cépages. On voit tout de suite que le cépage 0 a beaucoup plus de **proline** (1 115 contre 520 et 630) : c\'est une variable très discriminante. Toute analyse de données en entreprise commence par ce tour d\'horizon. **À toi** : refais ces étapes sur un fichier CSV de ton choix et écris trois constats chiffrés.',
    schema: S('cap-pandas', 'Capture réelle : premières explorations pandas du jeu de données Wine.') },
  plot: { icon: '📊', title: 'En vrai : un graphique produit par le code',
    text: 'Ce graphique n\'est pas dessiné à la main : il est produit par **matplotlib** à partir des données réelles du jeu **Wine**. Trois histogrammes superposés montrent la **répartition** du taux d\'alcool par cépage. On lit que le cépage 1 se concentre entre 11,5 et 12,5 %, alors que le cépage 0 dépasse souvent 13,5 % : le taux d\'alcool aide à les distinguer, mais les cépages 0 et 2 se chevauchent. Un bon graphique répond à une question précise, avec des axes titrés et une légende. **À toi** : trace le même graphique pour la variable **couleur** et dis si elle sépare mieux les cépages.',
    schema: S('cap-matplotlib', 'Graphique réel produit par matplotlib sur le jeu de données Wine.') },
  sklearn: { icon: '🤖', title: 'En vrai : évaluer un modèle comme en entreprise',
    text: 'Entraînement réel d\'une **forêt aléatoire** sur le jeu public Breast Cancer Wisconsin (569 cas), évaluée sur 25 % des données mises de côté. La **matrice de confusion** se lit ainsi : 49 tumeurs malignes bien reconnues, **4 malignes prises pour bénignes** (faux négatifs), 2 bénignes prises pour malignes, 88 bénignes bien reconnues. L\'**accuracy** de 95,8 % semble excellente, mais le **rappel** sur « maligne » (0,925) compte davantage ici : chaque faux négatif est une malade non détectée. Choisir la bonne métrique est une décision métier. **À toi** : modifie le seuil de décision pour augmenter ce rappel et mesure ce que coûte ce choix en faux positifs.',
    schema: S('cap-sklearn', 'Capture réelle : matrice de confusion et rapport de classification scikit-learn.') },
  index: { icon: '⚡', title: 'En vrai : l\'effet d\'un index sur 500 000 lignes',
    text: 'Mesure réelle sur une table de 500 000 notes. Sans index, **EXPLAIN QUERY PLAN** affiche **SCAN notes** : la base lit toutes les lignes pour trouver celles d\'un élève (environ 24 ms par requête). Après **CREATE INDEX**, le plan devient **SEARCH … USING INDEX** et la requête tombe à environ 0,01 ms, plus de mille fois plus rapide. Sur un site avec des milliers d\'utilisateurs, c\'est la différence entre une page instantanée et un serveur saturé. Un index a un coût : il ralentit un peu les écritures et prend de la place. **À toi** : ajoute un index sur une colonne filtrée de ton projet et compare les plans avant et après.',
    schema: S('cap-sqlite-index', 'Capture réelle : plan d\'exécution et temps de requête SQLite sans puis avec index.') }
};

// Cours → pages « En vrai » à ajouter (titres exacts des cours).
const MAP = {
  'Les données et leur traitement': ['pandas', 'plot'],
  'Protéger ses comptes et ses appareils': ['bcrypt'],
  'Git, DevOps et intégration continue': ['git'],
  'Tests, Git et documentation d\'une application (BTS)': ['git', 'pytest'],
  'Qualité de développement : tests et revue de code (BUT)': ['pytest', 'bandit'],
  'Génie logiciel : UML, tests et qualité (Licence)': ['node', 'pytest'],
  'Vulnérabilités logicielles et développement sûr (Licence)': ['bandit'],
  'Gestion des vulnérabilités et programme de tests de sécurité (Master)': ['bandit'],
  'Cryptographie appliquée': ['sha256', 'openssl', 'gpg'],
  'Cryptographie avancée et post-quantique (Master)': ['gpg'],
  'Réseaux 2 : transport et services (TCP, DNS, HTTP, TLS)': ['openssl', 'entetes'],
  'Sécurité des applications web': ['entetes', 'api'],
  'Backend : concevoir une API REST avec Node.js': ['api', 'node'],
  'Développement web côté serveur (BUT)': ['api'],
  'Conception d\'API et systèmes distribués (Master)': ['api'],
  'Développement web full-stack (Licence)': ['api', 'node'],
  'Détection et réponse aux incidents': ['authlog'],
  'Supervision réseau et gestion des incidents (BUT)': ['authlog'],
  'Sauvegarde, supervision et continuité de service (BTS)': ['authlog', 'sha256'],
  'Analyse forensique et gestion de crise (Master)': ['sha256', 'authlog'],
  'Mots de passe, gestionnaire et passkeys': ['bcrypt'],
  'Authentification et contrôle d\'accès (Licence)': ['bcrypt'],
  'Analyse de données avec Python : pandas et visualisation': ['pandas', 'plot'],
  'Python pour traiter des fichiers de données (BTS)': ['pandas'],
  'Statistique descriptive et exploration de données (BUT)': ['pandas', 'plot'],
  'Visualisation et tableaux de bord (BUT)': ['plot'],
  'Python data pour l\'entreprise (Bachelor)': ['pandas', 'plot'],
  'Machine learning en pratique : de la donnée au modèle': ['sklearn'],
  'Introduction à l\'apprentissage automatique (BUT)': ['sklearn'],
  'MLOps : industrialiser les modèles (Master)': ['sklearn'],
  'Intelligence artificielle et science des données': ['sklearn'],
  'Bases de données relationnelles et SQL': ['index'],
  'Bases de données avancées et NoSQL (Licence)': ['index'],
  'SQL pour l\'analyse métier (Bachelor)': ['index'],
  'Application de gestion avec PHP et MySQL (BTS SLAM)': ['index'],
  'Bases de données : du modèle aux requêtes (BUT)': ['index']
};

// Insère les pages après les pages de cours (avant défis et exercices) et met à jour le plan de l'introduction.
function apply(list) {
  const byTitle = new Map(list.map(m => [m.title.replace(/ /g, ' '), m]));
  for (const [title, keys] of Object.entries(MAP)) {
    const m = byTitle.get(title); if (!m) throw new Error('Cours introuvable pour les captures : ' + title);
    const pages = keys.map(k => ({ ...CAP[k], kind: undefined }));
    pages.forEach(p => delete p.kind);
    let at = m.steps.findIndex((s, i) => i > 0 && s.kind && s.kind !== 'intro'); if (at < 0) at = m.steps.length;
    m.steps.splice(at, 0, ...pages);
    const intro = m.steps.find(s => s.kind === 'intro');
    if (intro && intro.plan) intro.plan = m.steps.filter(s => s.kind !== 'intro' && s.kind !== 'exercises').map(s => s.title);
    m.duration = (m.duration || 15) + 4 * pages.length;
  }
  return list;
}
module.exports = { apply, CAP, MAP };
