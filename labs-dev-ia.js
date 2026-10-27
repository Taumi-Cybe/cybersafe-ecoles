'use strict';
// TP des modules Développement et IA & Data (en plus des TP cyber de labs.js / labs-extra.js).
// 100 % sur de vrais outils (Git, SQLite, Python, pandas, scikit-learn, un navigateur) et vérifiables :
// les données sont fournies dans public/labs/ et les réponses en dérivent. Corrigés réservés aux enseignants.
const F = (name, desc) => ({ name, src: '/labs/' + name, desc });
const fig = (src, caption) => ({ src, caption });

module.exports = [
/* ═══════════════ LYCÉE ═══════════════ */
{ id: 'tp-l-html', level: 'lycee', niveau: 1, category: 'Développement web', tool: 'Éditeur de texte + navigateur', duration: 45,
  title: 'TP : créer sa première page web (HTML & CSS)',
  summary: "Écrire une page HTML, l'habiller en CSS et l'afficher dans le navigateur.",
  intro: "Toutes les pages web sont faites de **HTML** (le contenu) et de **CSS** (l'apparence). Ici, tu crées la page de présentation d'un club, tu l'ouvres dans ton navigateur, puis tu la mets en couleur. Aucun logiciel à installer : un éditeur de texte (Bloc-notes, TextEdit, Gedit) et un navigateur suffisent.",
  material: ["Un éditeur de texte", "Un navigateur web"],
  figures: [fig('/figures/outil-editeur.svg', "Un éditeur de code : à gauche les fichiers, à droite le code.")],
  steps: [
    "1. Crée un fichier **index.html**. Écris-y la structure de base : `<!doctype html>`, `<html lang=\"fr\">`, `<head>` avec `<meta charset=\"utf-8\">` et un `<title>`, puis `<body>`.",
    "2. Dans le `<body>`, ajoute un titre `<h1>`, un paragraphe `<p>`, une liste `<ul>` de 3 activités et un lien `<a href=\"...\">`.",
    "3. **Ouvre index.html dans ton navigateur** (double-clic). Observe le résultat.",
    "4. Crée **style.css** et relie-le dans le `<head>` : `<link rel=\"stylesheet\" href=\"style.css\">`. Donne une couleur au `<h1>` et une police au `body`.",
    "5. Ajoute une image avec `<img src=\"...\" alt=\"...\">` et vérifie que le texte **alt** décrit bien l'image." ],
  deliverable: "Une capture de ta page affichée dans le navigateur, et une capture de ton code HTML.",
  questions: [
    { q: "Quelle balise crée un lien hypertexte ?", kind: 'text', answer: 'a', accept: ['<a>', 'balise a', '<a href>'], solution: "La balise **`<a>`** avec l'attribut `href`." },
    { q: "Combien de balises <h1> une page bien structurée contient-elle ?", kind: 'num', answer: 1, solution: "**Une seule** : c'est le titre principal." },
    { q: "À quoi sert l'attribut alt d'une image ?", kind: 'choice', options: ['À l\'agrandir', 'À la décrire pour ceux qui ne la voient pas', 'À la rendre cliquable'], answer: 1, solution: "Le texte **alt** est lu par les lecteurs d'écran et s'affiche si l'image ne charge pas." },
    { q: "Quel fichier décrit l'apparence (couleurs, polices) ?", kind: 'text', answer: 'style.css', accept: ['css', 'le css', 'fichier css'], solution: "Le **CSS** (style.css) ; le HTML décrit le contenu." } ],
  correction: "Vérifier : doctype + lang + charset présents, un seul `<h1>`, liste et lien valides, CSS relié par `<link>`, `alt` renseigné. À l'oral : rappeler que le code source d'une page est **visible par tous** (clic droit → code source), donc jamais de mot de passe dedans." },

{ id: 'tp-l-python', level: 'lycee', niveau: 1, category: 'Programmation', tool: 'Python (en ligne ou installé)', duration: 45,
  title: 'TP : premiers programmes en Python',
  summary: "Variables, condition, boucle et une petite fonction, exécutés pas à pas.",
  intro: "**Python** est un langage simple et très répandu. Dans ce TP, tu écris tes premiers programmes : afficher du texte, utiliser des variables, une condition, une boucle, puis une fonction. Tu peux travailler **en ligne** (un interpréteur Python dans le navigateur) ou avec Python installé.",
  material: ["Python 3 (python.org) ou un interpréteur en ligne"],
  steps: [
    "1. Affiche un message : `print(\"Bonjour\")`.",
    "2. Variables et calcul : `a = 7` puis `b = 5`, affiche `a * b`.",
    "3. Condition : demande un nombre `n = int(input())`, puis affiche « pair » si `n % 2 == 0`, sinon « impair ».",
    "4. Boucle : affiche les nombres de 1 à 5 avec `for i in range(1, 6): print(i)`.",
    "5. Fonction : écris `def double(x): return x * 2` et affiche `double(9)`." ],
  deliverable: "Une capture montrant ton programme et son résultat dans la console.",
  questions: [
    { q: "Quelle fonction affiche du texte à l'écran en Python ?", kind: 'text', answer: 'print', accept: ['print()', 'la fonction print'], solution: "**`print(...)`**." },
    { q: "Que vaut 7 * 5 dans ton programme ?", kind: 'num', answer: 35, solution: "**35**." },
    { q: "Que teste la condition n % 2 == 0 ?", kind: 'choice', options: ['Si n est pair', 'Si n est négatif', 'Si n est grand'], answer: 0, solution: "`%` est le reste de la division : un reste nul par 2 signifie **pair**." },
    { q: "Que renvoie double(9) avec def double(x): return x * 2 ?", kind: 'num', answer: 18, solution: "**18** (9 × 2)." } ],
  correction: "Objectif : manipuler variable, condition, boucle, fonction. Vérifier que l'élève distingue `=` (affectation) de `==` (test), et comprend `range(1,6)` = 1 à 5. Bonus : refactoriser le test pair/impair en fonction." },

{ id: 'tp-l-donnees', level: 'lycee', niveau: 1, category: 'Données', tool: 'Tableur (LibreOffice Calc, Excel ou Google Sheets)', duration: 40,
  title: 'TP : lire et représenter des données (tableur)',
  summary: "Ouvrir un fichier CSV, calculer une moyenne et un maximum, puis tracer un graphique.",
  intro: "Les données sont partout : relevés, notes, mesures. Un **tableur** permet de les organiser, de les calculer et de les représenter. Ici, tu ouvres un relevé de températures de la semaine, tu calcules quelques indicateurs et tu traces une courbe.",
  material: ["Un tableur (LibreOffice Calc, Excel ou Google Sheets)"],
  files: [F('tp-l-temperatures.csv', "Relevé des températures de la semaine (jour ; température °C).")],
  figures: [fig('/figures/outil-pandas.svg', "Une table de données et un graphique (ici produit en Python, mais un tableur fait pareil).")],
  steps: [
    "1. **Ouvre** tp-l-temperatures.csv dans ton tableur (séparateur « point-virgule »).",
    "2. Dans une cellule, calcule la **moyenne** de la colonne température : `=MOYENNE(B2:B8)`.",
    "3. Calcule le **maximum** : `=MAX(B2:B8)`, et repère le jour correspondant.",
    "4. Sélectionne les deux colonnes et **insère un graphique** en courbe.",
    "5. Donne un titre au graphique et un libellé aux axes." ],
  deliverable: "Une capture du tableur montrant la moyenne, le maximum et le graphique.",
  questions: [
    { q: "Combien de jours (lignes de données) contient le relevé ?", kind: 'num', answer: 7, solution: "**7** jours (du lundi au dimanche)." },
    { q: "Quelle est la température maximale de la semaine (°C) ?", kind: 'num', answer: 26, solution: "**26 °C**, le samedi (=MAX)." },
    { q: "Quelle fonction calcule une moyenne dans un tableur ?", kind: 'text', answer: 'moyenne', accept: ['=moyenne', 'average', '=average', 'moyenne()'], solution: "**MOYENNE** (AVERAGE en anglais)." },
    { q: "Quel type de graphique convient pour une évolution dans le temps ?", kind: 'choice', options: ['Un camembert', 'Une courbe', 'Un nuage de points'], answer: 1, solution: "La **courbe** montre une évolution jour après jour." } ],
  correction: "Réponses : moyenne ≈ 21,9 °C, max 26 °C (samedi), 7 jours. Vérifier que l'élève a bien choisi la plage B2:B8 et une courbe. À l'oral : différence moyenne / maximum, et pourquoi une courbe (temps) plutôt qu'un camembert (parts d'un tout)." },

/* ═══════════════ SUPÉRIEUR · DÉVELOPPEMENT ═══════════════ */
{ id: 'tp-s-git', level: 'superieur', niveau: 1, category: 'DevOps', tool: 'Git', duration: 50,
  title: 'TP : versionner un projet avec Git',
  summary: "Initialiser un dépôt, committer, travailler en branche, fusionner et annuler.",
  intro: "**Git** garde l'historique de chaque modification et permet de travailler à plusieurs sans s'écraser. Dans ce TP, tu crées un dépôt, tu enregistres des versions, tu travailles sur une **branche** puis tu la **fusionnes**, et tu apprends à **revenir en arrière**.",
  material: ["Git installé (git --version)", "Un terminal"],
  figures: [fig('/figures/outil-git.svg', "L'historique Git : la branche de travail rejoint main par une fusion.")],
  steps: [
    "1. `git init` dans un dossier vide. Crée un fichier **notes.md**, puis `git add notes.md` et `git commit -m \"Première version\"`.",
    "2. Modifie notes.md, observe `git status` et `git diff`, puis commit à nouveau.",
    "3. Crée une branche : `git switch -c idee`. Ajoute une ligne, commit.",
    "4. Reviens sur main (`git switch main`) et **fusionne** : `git merge idee`.",
    "5. Fais une modification volontairement mauvaise, commit, puis **annule-la** avec `git revert` (sans effacer l'historique). Observe `git log --oneline`." ],
  deliverable: "Une capture de `git log --oneline --graph` montrant les commits, la branche et la fusion.",
  questions: [
    { q: "Quelle commande crée une nouvelle branche et s'y place (forme moderne) ?", kind: 'text', answer: 'git switch -c', accept: ['git checkout -b', 'switch -c'], solution: "**`git switch -c nom`** (ancienne forme : `git checkout -b`)." },
    { q: "Quelle commande enregistre une version dans l'historique ?", kind: 'text', answer: 'git commit', accept: ['commit', 'git commit -m'], solution: "**`git commit`** (avec un message `-m`)." },
    { q: "Comment annuler une modification déjà commitée sans réécrire l'historique ?", kind: 'text', answer: 'git revert', accept: ['revert'], solution: "**`git revert`** crée un commit qui défait le précédent. `reset` réécrirait l'historique." },
    { q: "Quand apparaît un conflit de fusion ?", kind: 'choice', options: ['Quand deux branches modifient les mêmes lignes', 'Quand une branche est trop ancienne', 'Quand le dépôt est privé'], answer: 0, solution: "Git ne peut pas choisir entre deux versions des mêmes lignes : c'est à l'humain de trancher." } ],
  correction: "Vérifier sur le graphe : au moins 3 commits sur main, une branche `idee` fusionnée, un commit de `revert`. À l'oral : différence `revert` (sûr, public) / `reset` (réécrit, privé), et bon message de commit (impératif, explique le pourquoi)." },

{ id: 'tp-s-python-auto', level: 'superieur', niveau: 1, category: 'Programmation', tool: 'Python 3', duration: 60,
  title: 'TP : automatiser une tâche en Python',
  summary: "Lire un fichier, traiter ses lignes et produire un résumé, avec un petit script réutilisable.",
  intro: "Beaucoup de tâches répétitives (trier des fichiers, extraire des informations d'un journal, produire un rapport) s'automatisent en quelques lignes de **Python**. Dans ce TP, tu écris un script qui lit un fichier CSV de notes et affiche un résumé par classe.",
  material: ["Python 3", "Le fichier tp-pandas-notes.csv (fourni)"],
  files: [F('tp-pandas-notes.csv', "Notes d'une promo (matricule ; classe ; moyenne ; retards).")],
  figures: [fig('/figures/outil-terminal.svg', "Un terminal : exécuter et relancer son script.")],
  steps: [
    "1. Lis le fichier avec le module standard `csv` : `import csv` puis `csv.DictReader(open('tp-pandas-notes.csv'), delimiter=';')`.",
    "2. Parcours les lignes et compte le **nombre d'élèves** et le **nombre de classes distinctes**.",
    "3. Calcule la **moyenne par classe** (somme des notes / effectif).",
    "4. Affiche un résumé trié par moyenne décroissante.",
    "5. Transforme ton code en **fonction** `resume(fichier)` et appelle-la depuis `if __name__ == '__main__':`." ],
  deliverable: "Ton script .py et une capture de sa sortie (résumé par classe).",
  questions: [
    { q: "Combien d'élèves contient le fichier ?", kind: 'num', answer: 10, solution: "**10** lignes de données." },
    { q: "Combien de classes distinctes ?", kind: 'num', answer: 3, solution: "**3** : L1, L2, M1." },
    { q: "Quelle est la moyenne de la classe L1 (1 décimale) ?", kind: 'num', answer: 11, accept: ['11.0', '11,0'], solution: "(12 + 14 + 10 + 8) / 4 = **11,0**." },
    { q: "Quel module standard lit un fichier CSV en Python ?", kind: 'text', answer: 'csv', accept: ['le module csv', 'import csv'], solution: "Le module **`csv`** (DictReader lit chaque ligne comme un dictionnaire)." } ],
  correction: "Réponses : 10 élèves, 3 classes, L1 = 11,0 (M1 = 13,0 meilleure, L2 ≈ 12,7). Vérifier l'usage de `delimiter=';'`, la conversion `float(note)`, et la mise en fonction. Bonus : gérer une note vide sans planter." },

{ id: 'tp-s-api', level: 'superieur', niveau: 2, category: 'Backend', tool: 'curl + jq (ou navigateur)', duration: 60,
  title: 'TP : interroger et lire une API REST',
  summary: "Comprendre une réponse d'API (codes d'état, JSON), et repérer un défaut de contrôle d'accès.",
  intro: "Une **API REST** répond à des requêtes HTTP par du **JSON**. Dans ce TP, tu analyses une réponse d'API fournie, tu identifies ses éléments (code d'état, données, pagination), et tu réfléchis à un piège classique de sécurité : l'accès à une ressource qui ne nous appartient pas (**IDOR**).",
  material: ["La réponse d'API fournie (tp-api-reponse.json)", "Optionnel : curl et jq pour s'entraîner sur une API publique de test"],
  files: [F('tp-api-reponse.json', "Réponse de GET /api/classes/3/eleves.")],
  figures: [fig('/figures/outil-editeur.svg', "Lire une réponse JSON : status, data, count…")],
  steps: [
    "1. Ouvre tp-api-reponse.json. Repère le **code d'état** (`status`), la **route** appelée et le champ **count**.",
    "2. Compte les éléments de `data` et vérifie qu'il correspond à `count`.",
    "3. Avec `jq` (optionnel) : `jq '.data[].nom' tp-api-reponse.json` pour extraire les noms.",
    "4. Réflexion : si un élève appelle `GET /api/classes/9/eleves` (une autre classe), que **devrait** répondre un serveur correct ? Quel code d'état ?",
    "5. Rédige en 3 lignes comment le serveur garantit qu'un élève ne voit que **sa** classe." ],
  deliverable: "Tes réponses aux étapes 1 à 5, et la commande jq (ou la capture) d'extraction des noms.",
  questions: [
    { q: "Quel code d'état renvoie la réponse fournie ?", kind: 'num', answer: 200, solution: "**200** (succès)." },
    { q: "Combien d'élèves contient le champ data ?", kind: 'num', answer: 3, solution: "**3**, cohérent avec `count: 3`." },
    { q: "Quel code renvoyer quand un utilisateur demande une ressource qui n'est pas la sienne ?", kind: 'choice', options: ['200 OK', '404 (ou 403)', '500'], answer: 1, solution: "**404** (ou 403) : on ne révèle pas la ressource d'autrui. Répondre 404 évite même de confirmer qu'elle existe." },
    { q: "Comment s'appelle la faille où l'on accède à la ressource d'un autre en changeant l'identifiant de l'URL ?", kind: 'text', answer: 'idor', accept: ['idor', 'reference directe non securisee', 'insecure direct object reference'], solution: "**IDOR** : le serveur vérifie qu'on est connecté, mais pas que la ressource nous appartient." } ],
  correction: "Réponses : status 200, data = 3 (= count), ressource d'autrui → 404/403, faille = IDOR. Le serveur doit filtrer par l'identité **de la session** (`WHERE classe = classe_de_l_utilisateur`), jamais par un paramètre choisi par le client. Lien direct avec le cours Backend." },

/* ═══════════════ SUPÉRIEUR · IA & DATA ═══════════════ */
{ id: 'tp-s-sql', level: 'superieur', niveau: 2, category: 'Données', tool: 'SQLite (sqlite3)', duration: 70,
  title: 'TP : interroger une base de données en SQL',
  summary: "Importer une base, écrire des requêtes SELECT, filtres, agrégats et jointures.",
  intro: "Le **SQL** est le langage des bases de données relationnelles. Dans ce TP, tu importes une petite base « école » dans **SQLite** (léger, sans serveur) et tu écris des requêtes : sélection, filtre, agrégation avec `GROUP BY`, et jointure entre deux tables.",
  material: ["SQLite (sqlite3)", "Le fichier tp-sql-ecole.sql (fourni)"],
  files: [F('tp-sql-ecole.sql', "Base « école » : tables classes et eleves, avec des données.")],
  figures: [fig('/figures/outil-sql.svg', "Une console SQL : une requête et son résultat.")],
  steps: [
    "1. Importe la base : `sqlite3 ecole.db < tp-sql-ecole.sql`, puis ouvre-la : `sqlite3 ecole.db`.",
    "2. Compte les élèves : `SELECT COUNT(*) FROM eleves;`.",
    "3. Moyenne générale : `SELECT ROUND(AVG(note),1) FROM eleves;`.",
    "4. Filtre : `SELECT nom, note FROM eleves WHERE note < 10;` (élèves en difficulté).",
    "5. Jointure + agrégat : `SELECT c.nom, ROUND(AVG(e.note),1) AS moy FROM eleves e JOIN classes c ON c.id = e.classe_id GROUP BY c.id ORDER BY moy DESC;`." ],
  deliverable: "Une capture de tes requêtes et de leurs résultats (étapes 2 à 5).",
  questions: [
    { q: "Combien d'élèves contient la base (COUNT) ?", kind: 'num', answer: 10, solution: "**10**." },
    { q: "Quelle est la moyenne générale arrondie à 1 décimale ?", kind: 'num', answer: 12.1, accept: ['12,1'], solution: "`AVG(note)` ≈ **12,1**." },
    { q: "Quelle clause SQL regroupe les lignes pour calculer une valeur par catégorie ?", kind: 'text', answer: 'group by', accept: ['groupby', 'group by'], solution: "**`GROUP BY`** (ici, une moyenne par classe)." },
    { q: "Quelle classe a la meilleure moyenne ?", kind: 'text', answer: 'reseaux m1', accept: ['reseaux m1', 'm1', 'réseaux m1', 'reseaux'], solution: "**Réseaux M1** (13,0), devant L2 (≈12,7) et L1 (11,0)." } ],
  correction: "Réponses : 10 élèves, moyenne 12,1 ; GROUP BY ; meilleure classe Réseaux M1 (13,0). Vérifier la jointure `ON c.id = e.classe_id` et l'usage d'ORDER BY DESC. À l'oral : différence WHERE (filtre les lignes) / HAVING (filtre les groupes)." },

{ id: 'tp-s-pandas', level: 'superieur', niveau: 2, category: 'Analyse de données', tool: 'Python + pandas', duration: 75,
  title: 'TP : analyser des données avec pandas',
  summary: "Charger un CSV, nettoyer, agréger par groupe et visualiser une moyenne par classe.",
  intro: "**pandas** est la bibliothèque de référence pour analyser des données en Python. Dans ce TP, tu charges un fichier de notes, tu l'inspectes, tu calcules des indicateurs par classe avec `groupby`, et tu traces un graphique avec matplotlib.",
  material: ["Python 3 avec pandas et matplotlib (`pip install pandas matplotlib`)", "Le fichier tp-pandas-notes.csv (fourni)"],
  files: [F('tp-pandas-notes.csv', "Notes d'une promo (matricule ; classe ; moyenne ; retards).")],
  figures: [fig('/figures/outil-pandas.svg', "Une table (DataFrame) et un graphique des moyennes par classe.")],
  steps: [
    "1. Charge : `import pandas as pd` puis `df = pd.read_csv('tp-pandas-notes.csv', sep=';')`. Inspecte avec `df.head()`, `df.info()`, `df.shape`.",
    "2. Combien de lignes, combien de classes (`df['classe'].nunique()`) ?",
    "3. Moyenne par classe : `df.groupby('classe')['moyenne'].mean().round(1)`.",
    "4. Ajoute une colonne `admis = df['moyenne'] >= 10` et calcule le **taux d'admis** par classe.",
    "5. Trace un graphique en barres des moyennes par classe (`.plot.bar()`), avec titre et axe." ],
  deliverable: "Ton script (ou carnet), la sortie du groupby et le graphique exporté en image.",
  questions: [
    { q: "Combien de lignes (élèves) contient le DataFrame ?", kind: 'num', answer: 10, solution: "`df.shape` = (10, 4) → **10** lignes." },
    { q: "Combien de classes distinctes ?", kind: 'num', answer: 3, solution: "`df['classe'].nunique()` = **3**." },
    { q: "Quelle est la moyenne de la classe L1 (1 décimale) ?", kind: 'num', answer: 11, accept: ['11.0', '11,0'], solution: "`groupby` donne L1 = **11,0**." },
    { q: "Quelle méthode pandas regroupe puis résume par catégorie ?", kind: 'text', answer: 'groupby', accept: ['group by', 'df.groupby', '.groupby()'], solution: "**`groupby`** (diviser, appliquer, combiner)." } ],
  correction: "Réponses : 10 lignes, 3 classes, L1 = 11,0 (M1 = 13,0, L2 ≈ 12,7). Taux d'admis : L1 3/4, L2 3/3, M1 2/3. Vérifier `sep=';'`, le round(1), et un graphique lisible (axe 0–20, titre). À l'oral : moyenne vs médiane sur les petits effectifs." },

{ id: 'tp-s-ml', level: 'superieur', niveau: 3, category: 'Machine learning', tool: 'Python + scikit-learn', duration: 90,
  title: 'TP : entraîner et évaluer un modèle (scikit-learn)',
  summary: "Séparer entraînement/test, entraîner un classifieur, l'évaluer honnêtement face à une référence.",
  intro: "On construit un modèle qui prédit le **risque d'échec** d'un étudiant à partir de son assiduité et de ses premières notes. L'enjeu de ce TP n'est pas d'« avoir un bon score » mais d'**évaluer honnêtement** : séparer les données, comparer à une référence simple, et regarder les bonnes métriques (les classes sont déséquilibrées).",
  material: ["Python 3 avec scikit-learn et pandas (`pip install scikit-learn pandas`)", "Le fichier tp-ml-eleves.csv (fourni)"],
  files: [F('tp-ml-eleves.csv', "20 exemples : assiduite ; devoir1 ; devoir2 ; ajourne (1 = ajourné).")],
  figures: [fig('/figures/outil-pandas.svg', "Des données tabulaires étiquetées : le point de départ d'un modèle.")],
  steps: [
    "1. Charge le CSV avec pandas. Combien d'exemples ? Combien d'**ajournés** (`ajourne == 1`) ?",
    "2. Sépare X (les 3 colonnes de features) et y (`ajourne`), puis `train_test_split(..., test_size=0.3, stratify=y, random_state=42)`.",
    "3. **Référence** : `DummyClassifier(strategy='most_frequent')`. Quelle exactitude obtient-elle ? (indice : part de la classe majoritaire)",
    "4. Entraîne une `LogisticRegression` et compare son exactitude à la référence.",
    "5. Affiche `classification_report` : regarde le **rappel** sur la classe « ajourné ». Pourquoi est-il plus important ici que l'exactitude ?" ],
  deliverable: "Ton script, l'exactitude de la référence et du modèle, et le classification_report commenté.",
  questions: [
    { q: "Combien d'exemples contient le jeu de données ?", kind: 'num', answer: 20, solution: "**20** lignes." },
    { q: "Combien d'étudiants ajournés (classe 1) ?", kind: 'num', answer: 6, solution: "**6** ajournés sur 20 (et 14 réussis)." },
    { q: "Quelle exactitude (%) atteint la référence « toujours la classe majoritaire » ?", kind: 'num', answer: 70, solution: "14 réussis / 20 = **70 %** sans rien prédire d'utile : d'où l'importance de comparer à cette référence." },
    { q: "Pour repérer les étudiants à aider, quelle métrique privilégier ?", kind: 'choice', options: ['L\'exactitude', 'Le rappel sur la classe « ajourné »', 'La vitesse'], answer: 1, solution: "Le **rappel** : manquer un étudiant en difficulté coûte plus cher qu'une fausse alerte." },
    { q: "Quelle fonction sépare entraînement et test dans scikit-learn ?", kind: 'text', answer: 'train_test_split', accept: ['train test split'], solution: "**`train_test_split`** ; `stratify=y` garde les mêmes proportions." } ],
  correction: "Réponses : 20 exemples, 6 ajournés, référence 70 %, privilégier le rappel. Points clés à l'oral : ne jamais régler sur le test, l'exactitude trompe en classes déséquilibrées, et une telle prédiction **aide** un humain (accompagnement) — elle ne décide pas seule. Vérifier `stratify=y` et `random_state` pour la reproductibilité." }
];
