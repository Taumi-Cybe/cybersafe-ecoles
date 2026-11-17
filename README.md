# CyberSafe Écoles

Plateforme de formation à la cybersécurité, à l'IA & Data et au développement **réservée à l'enseignement supérieur** (BTS, Licence, BUT, Bachelor, Master : universités, grandes écoles, instituts et centres de formation). L'établissement s'abonne (essai gratuit de 30 jours, puis abonnement annuel par carte via Stripe, ou par virement / mandat administratif sur devis) ; enseignants et étudiants se connectent avec leurs propres comptes.

- **15 formations** : filière (BTS, Licence, BUT, Bachelor, Master) × spécialité (Cybersécurité, IA & Data, Développement & vibe coding). Chaque classe suit une seule formation et ne voit que ses cours (de 6 à 10 selon le niveau) ; voir `docs/socle-des-formations.md`.
- **Cours structurés** : introduction (objectifs, prérequis, plan), pages d'explication illustrées de **schémas** (couches, échanges client-serveur, zones de sécurité, tableaux, arbres, cycles), **exercices corrigés**, puis quiz noté.
- **Défis interactifs** dans les cours : repérer les pièges d'un message, classer des cartes, remettre des étapes dans l'ordre, labo de mots de passe.
- **Quiz final** par niveau (10 questions tirées au sort, jeton signé anti-triche, meilleur score conservé).
- **Mini-CTF** : plus de 60 défis défensifs (tronc commun + Cybersécurité, Développement, IA & Data ; niveaux Facile, Intermédiaire, Avancé) : analyse de journaux, réseau, web, code, données personnelles, IA. Indices payants, points, rang dans la classe, boîte à outils intégrée.
- **Espace étudiant** : accueil, cours (filtres par domaine), devoirs, notes, défis, documentation (fiches mémo + glossaire).
- **Devoirs** : l'enseignant donne un cours à terminer, le quiz final, un défi CTF ou une réponse écrite, avec date limite et barème ; statut automatique, note et commentaire de l'enseignant.
- **Bulletins PDF** : notes sur 20, moyennes (cours, devoirs, quiz final, CTF), appréciation de la période, signature de la direction ; par étudiant ou par classe entière.
- **Cours de l'établissement** : enseignants et direction créent leurs propres cours (pages, quiz noté), en brouillon puis publiés ; ils s'intègrent au suivi, aux devoirs et aux relevés.
- **Demandes de devis** : formulaire depuis les tarifs, consultation et suivi sur `/owner.html` (jeton `OWNER_TOKEN`).
- **Virement / mandat administratif** : la direction obtient un devis PDF (pro forma avec RIB, SIRET, bon de commande) ; le propriétaire marque le paiement reçu, l'accès est activé pour un an et une facture numérotée sans trou (`F-AAAA-NNNN`) est émise.
- **E-mails** (SMTP) : bienvenue, mot de passe oublié (lien à usage unique, 1 h), alertes et confirmation de devis, commande par virement, paiement reçu.
- **Export des données** : la direction télécharge toutes les données de l'établissement en JSON.
- **Pages légales** : mentions légales, CGV, confidentialité, contrat de sous-traitance RGPD (art. 28) et cookies, remplis automatiquement à partir des variables `COMPANY_*` (`public/legal.html`).
- **Conservation des données** : suppression automatique d'un établissement 30 jours après la fin de son accès (e-mail d'avertissement 7 jours avant, jamais tant qu'un abonnement Stripe est actif), suppression à la demande par la direction, purge des devis sans suite après 3 ans. Les factures sont conservées.
- **Pilotes** : depuis `/owner.html`, prolonger un essai, augmenter le nombre d'étudiants pendant l'essai, offrir une formule pour quelques mois, noter le suivi.
- **Accessibilité** : 26 vues auditées avec axe-core (WCAG 2.1 AA), 0 erreur.
- **Espace établissement** : suivi, classes, comptes (import CSV), devoirs, bulletins, facturation. **Espace enseignant** : suivi, devoirs, bulletins.
- Tout est auto-hébergé : aucune police, image ou script externe.

Stack : Node 22, base SQLite intégrée (`node:sqlite`) ou PostgreSQL (`DATABASE_URL`), fichiers sur disque ou stockage S3 (`S3_BUCKET`), Express 5, PDFKit (relevés), Nodemailer (e-mails), front HTML/CSS/JS sans framework (globe 3D Globe.gl et défilement Lenis embarqués localement). Aucune compilation.

## Nouveautés (version « comme Moodle »)

| Fonction | Où | Détail |
|---|---|---|
| **Visibilité des cours par classe** | Enseignant / direction → onglet Cours | Bouton *Visible / Masqué* par cours et par classe. Un cours masqué disparaît pour les étudiants de la classe : liste, page du cours, quiz, exercices, quiz final, documentation, devoirs. Route `PATCH /api/modules/:id/visibility` `{ visible, class_id? }`. |
| **Devoirs notés** | Onglet Devoirs | Barème (*Noté sur*, 1 à 100), bouton *Corriger* : note + commentaire par étudiant. Une réponse notée est verrouillée ; *Rouvrir* retire la note. Routes `POST /api/assignments/:id/grade`, `DELETE /api/assignments/:id/grade/:studentId`, `GET /api/assignments/:id` (aussi pour l'étudiant). |
| **Appréciations par période** | Onglet Bulletins | Semestres + *Année*, réglable par la direction. Bulletin PDF par période (`?period=`). Routes `POST /api/reports`, `GET /api/reports/student/:id`, `GET /api/reports/me`, `GET /api/reports/periods`. Les anciennes appréciations sont reprises dans la période *Année*. |
| **Exercices sous chaque cours** | Élève → cours → page *Exercices* | Types : nombre, réponse courte, QCM, **question ouverte**, **étude de cas**. Corrigés côté serveur (les réponses ne sont plus envoyées à l'avance), réponses enregistrées. Route `POST /api/modules/:id/exercises/:idx`. |
| **Moyennes et évolution** | Élève → onglet *Bulletin* ; tableaux de bord | Moyennes cours / devoirs / quiz final / CTF / générale, courbe d'évolution (un point par jour), colonnes *Devoirs* et *Moyenne* côté enseignant, export CSV. |
| **Mot de passe à la première connexion** | Tous les comptes créés par la direction | Mot de passe provisoire → changement obligatoire avant tout accès (`must_change_password`). Changement à tout moment via *Mot de passe* (`POST /api/change-password` avec confirmation). |
| **Contenu** | Parcours supérieur | **22 cours** (10 au lycée), dont 7 nouveaux : Python, SQL, développement web, Active Directory, Git/DevOps, IA et données, gestion de projet et ITIL. **15 pages de cours minimum** dans chaque module (147 pages ajoutées, contenu défensif), exercices dans **tous** les modules (dont les 12 de sensibilisation). Lycée et supérieur n'ont aucun cours en commun. |
| **Lycée : 10 cours** | Parcours lycée | Les 17 anciens cours sont regroupés en 10, sans perte de contenu : *Internet et les réseaux : du câble au cloud* (réseaux + infrastructure + cloud), *Programmer* (langages + Python), *Protéger ses comptes et ses appareils* (mots de passe + double authentification + Wi-Fi et malwares), *Vie privée et comportement en ligne* (RGPD + arnaques et infox + cyberharcèlement). Au démarrage, les résultats, devoirs, PDF et réglages de visibilité des anciens cours passent automatiquement au cours regroupé (meilleur résultat conservé). Après une modification des cours : `node scripts/generation/gen-sample.js` met à jour la page d'accueil. |
| **Plusieurs enseignants par classe** | Direction → onglet Classes → bouton *Enseignants* | Cases à cocher ; chaque enseignant de la classe la suit, donne des devoirs, règle la visibilité et rédige les appréciations. Un bandeau signale les enseignants rattachés à aucune classe, et l'enseignant sans classe voit quoi demander. `POST/PATCH /api/classes` acceptent `teacher_ids`. |
| **Cours en PDF** | Enseignant / direction → onglet Cours | *Cours à partir d'un PDF*, ou *Ajouter un PDF* dans n'importe quel cours : une page « Document » lue directement dans le cours (lecteur du navigateur, plein écran, téléchargement). PDF vérifiés, 20 Mo maximum, 1 Go par établissement. Le quiz devient facultatif. Routes `POST /api/files`, `GET /api/files/:id`, `DELETE /api/files/:id`. |

Nouvelles tables : `class_teachers`, `files`, `course_files`, `class_modules`, `assignment_grades`, `report_comments`, `exercise_responses`, `grades_history` ; nouvelles colonnes `users.must_change_password`, `assignments.max_score`, `schools.period_scheme`. Les migrations sont automatiques au démarrage, les résultats existants sont conservés.

### Tester ces nouveautés en 10 minutes

1. `npm start`, inscrivez un **lycée**, créez un enseignant, une classe (avec cet enseignant) et un étudiant dans l'onglet Comptes. Notez les mots de passe provisoires.
2. Connectez-vous comme **enseignant** (fenêtre privée) : l'écran *Bienvenue* impose un nouveau mot de passe.
3. Onglet **Cours** : masquez un cours pour la classe. Onglet **Devoirs** : donnez une *Réponse écrite* notée sur 10.
4. Connectez-vous comme **étudiant** : changez le mot de passe, vérifiez que le cours masqué a disparu, ouvrez un autre cours jusqu'à la page *Exercices* et répondez, puis rendez le devoir.
5. Enseignant : **Devoirs → Corriger**, mettez une note et un commentaire. **Bulletins → Appréciation**, choisissez *Trimestre 1*.
6. Élève : onglet **Devoirs** (note, commentaire, réponse verrouillée) et onglet **Bulletin** (moyennes, appréciation, PDF).
7. Inscrivez un établissement du **supérieur** pour parcourir les cours de 15 pages et les études de cas.

Tests automatiques correspondants : `npm test` (fichiers `test/api.test.js` et `test/content.test.js`).

## Installation et lancement local

Prérequis : **Node.js 22.13 ou plus** (`node -v`).

```bash
npm install
npm start          # http://localhost:3000
```

En développement (rechargement automatique) : `npm run dev`. La configuration se fait par variables d'environnement ou fichier `.env` (modèle : `.env.example`). En local, rien n'est obligatoire.

## Tests

```bash
npm test           # lance toute la suite (≈ 10 s)
npm run test:watch # relance à chaque modification
```

Rejouer toute la suite (et `npm run pentest`) sur PostgreSQL et un stockage S3 : chaque instance de test reçoit son propre schéma et son propre préfixe.

```bash
TEST_DATABASE_URL=postgres://utilisateur:motdepasse@127.0.0.1:5432/cybersafe \
TEST_S3_ENDPOINT=http://127.0.0.1:4569 npm test   # serveur S3 local (ex. s3rver, MinIO)
```

Les tests utilisent le lanceur intégré à Node (`node:test`) et de vrais appels HTTP : aucune dépendance de test à installer, aucun accès réseau. Ils couvrent : inscription et compte admin, création de classes (niveaux lycée et supérieur uniquement, refus du reste), parcours étudiant et accès aux modules selon le niveau, quiz et progression, tableaux de bord enseignant et admin, authentification (cookies JWT, rôles, limitation des tentatives), isolation entre établissements, import CSV, abonnement (essai, Stripe avec webhooks signés, période de grâce), virement (devis, encaissement, numérotation des factures), pages légales, vérification de la configuration, sécurité et sauvegardes.

## Modifier les cours

Les cours sont dans `content/courses/` (un fichier par formation ou parcours, format commenté en tête de fichier ; mise en forme : **gras**, `code`, listes, blocs de code ; champs `intro`, `objectives`, `prerequisites`, `exercises` et `schema` par page). Au prochain démarrage, la base est mise à jour automatiquement **sans effacer les résultats des étudiants** (la mise à jour se fait seulement si le contenu a changé). Ajouter un module en fin de niveau est sans risque ; supprimer ou réordonner un module efface les résultats associés.

## Modifier les prix

Un seul fichier : `plans.js`.

## Déploiement

Voir **[docs/DEPLOY.md](docs/DEPLOY.md)** : variables d'environnement, Docker / VPS / plateformes, Stripe, sauvegardes, liste de contrôle avant ouverture.

Résumé : `cp .env.example .env`, le remplir, `npm run check`, puis `docker compose -f docker-compose.prod.yml up -d --build` (application + HTTPS automatique avec Caddy). Mises à jour : `./scripts/exploitation/deploy.sh` sur le serveur, ou automatiquement à chaque fusion sur GitHub (DEPLOY.md §2 bis). Configurations prêtes pour Render (`render.yaml`), Fly.io (`fly.toml`) et Railway (`railway.json`). Santé du service : `GET /api/health`.

Lancement commercial (statut, Stripe en test, pilote, prospection) : **[docs/LANCEMENT.md](docs/LANCEMENT.md)**.

## Organisation du projet

```
cybersafe-ecoles/
├── server/                    Backend (API Express)
│   ├── index.js               point d'entrée : routes, sessions, sécurité HTTP
│   ├── core/                  socle technique
│   │   ├── db.js              base SQLite ou PostgreSQL, schéma, migrations, sauvegardes
│   │   ├── storage.js         fichiers déposés : disque local ou stockage S3
│   │   ├── vault.js           chiffrement des fichiers (AES-256-GCM)
│   │   ├── security.js        contrôles des fichiers reçus, empreintes CSP
│   │   ├── auth.js            mots de passe (scrypt)
│   │   └── mailer.js          e-mails transactionnels
│   ├── services/              fonctions métier
│   │   ├── billing.js, plans.js        abonnements, Stripe, tarifs
│   │   ├── invoice.js, company.js      devis, factures PDF, identité de l'éditeur
│   │   ├── report.js                   notes, moyennes, bulletins PDF
│   │   ├── chat.js                     messagerie et pièces jointes
│   │   ├── purge.js                    conservation et suppression des données
│   │   └── classorder.js               ordre des cours par classe
│   └── assets/fonts/          polices des PDF générés
├── content/                   Contenu pédagogique (données)
│   ├── index.js               catalogue complet assemblé
│   ├── programmes.js          formations (BTS, BUT, Licence, Bachelor, Master) et spécialités
│   ├── courses/               cours par formation ; extra/ : compléments fusionnés par module
│   ├── labs/                  travaux pratiques (consignes ; corrigés côté serveur uniquement)
│   ├── ctf/                   défis CTF (solutions côté serveur uniquement)
│   ├── missions.js, projects.js, captures.js
├── public/                    Frontend (servi tel quel)
│   ├── index.html, legal.html, owner.html
│   ├── css/                   feuilles de style
│   ├── js/                    scripts du site (campus.js : espace étudiant, play.js : défis et CTF,
│   │                          admin.js + staff.js : établissement et enseignants…)
│   ├── figures/, fiches/, labs/, ctf/, projets/   ressources générées (npm run assets)
│   └── fonts/, vendor/        polices et bibliothèques
├── scripts/
│   ├── generation/            génération des figures, PDF et données (npm run assets)
│   └── exploitation/          contrôle de config, déploiement, migration PostgreSQL, restauration, test de charge
├── test/                      tests automatisés ; pentest/ : tests d'intrusion
├── deploy/                    Caddy, audit et durcissement du serveur
├── docs/                      DEPLOY.md, LANCEMENT.md, securite.md, socle des formations
└── Dockerfile, docker-compose*.yml, Procfile, scalingo.json, render.yaml, fly.toml, railway.json
```

## Droits d'auteur et licence

CyberSafe Écoles est un logiciel **propriétaire** : © 2026, tous droits réservés (voir [LICENSE](LICENSE)). Le dépôt est privé et aucune licence n'est accordée par sa simple consultation.

- La mention « © 2026 … Tous droits réservés » apparaît en pied de page du site, de l'espace connecté et des pages légales. Le titulaire affiché est `COPYRIGHT_HOLDER` (à défaut `COMPANY_NAME`) dans `.env` ; l'année s'étend automatiquement (« 2026-2027 »…).
- Les droits accordés aux établissements abonnés sont définis à l'**article 6 des CGV** (« Licence d'utilisation et propriété intellectuelle ») : droit d'usage non exclusif et non cessible, pendant l'abonnement, pour leurs étudiants et personnels ; les cours et PDF créés par un établissement restent sa propriété.
- Pour une preuve de date de création, une **enveloppe e-Soleau** (INPI) est possible ; pour protéger le nom « CyberSafe Écoles », un **dépôt de marque** à l'INPI.
