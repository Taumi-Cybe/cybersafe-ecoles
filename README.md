# CyberSafe Écoles

Plateforme de sensibilisation à la cybersécurité pour les **lycées** et l'**enseignement supérieur** (universités, écoles, centres de formation). L'établissement s'abonne (essai gratuit de 30 jours, puis abonnement annuel par carte via Stripe, ou par virement / mandat administratif sur devis) ; enseignants et élèves se connectent avec leurs propres comptes.

- **Deux parcours distincts** : à l'inscription, l'établissement choisit **Lycée** ou **Université / Supérieur**. Ce choix fixe le parcours de toutes ses classes : cours, devoirs, quiz final et défis CTF ne se mélangent pas.
- **Cours structurés** : introduction (objectifs, prérequis, plan), pages d'explication illustrées de **schémas** (couches, échanges client-serveur, zones de sécurité, tableaux, arbres, cycles), **exercices corrigés**, puis quiz noté.
  - Supérieur (niveau licence / BUT / BTS SIO) : Réseaux 1 (adressage, sous-réseaux, routage), Réseaux 2 (TCP, DNS, HTTP, TLS), architecture et sécurité des infrastructures, Linux, virtualisation et cloud, cryptographie appliquée, sécurité web (OWASP), réponse aux incidents, gouvernance et RGPD, + 6 modules de sensibilisation.
  - Lycée (culture informatique, programme SNT et au-delà) : Internet et réseaux, Web, infrastructure et datacenters, cloud, langages de programmation, Python, données, réseaux sociaux, localisation, photo numérique, objets connectés, + 6 modules de sensibilisation.
- **Défis interactifs** dans les cours : repérer les pièges d'un message, classer des cartes, remettre des étapes dans l'ordre, labo de mots de passe.
- **Quiz final** par niveau (10 questions tirées au sort, jeton signé anti-triche, meilleur score conservé).
- **Mini-CTF** : 6 énigmes par niveau (crypto, encodage, web, OSINT, logs, injection SQL, hachage), indices payants, points et rang dans la classe, boîte à outils intégrée (Base64, hexadécimal, César, SHA-256).
- **Espace élève** : accueil, cours (filtres par domaine), devoirs, notes, défis, documentation (fiches mémo + glossaire).
- **Devoirs** : l'enseignant donne un cours à terminer, le quiz final, un défi CTF ou une réponse écrite, avec date limite ; statut (à faire / rendu / en retard) automatique.
- **Relevé de notes PDF** : notes sur 20, moyennes, appréciation, signature de la direction (dessinée ou importée) ; par élève ou par classe entière.
- **Cours de l'établissement** : enseignants et direction créent leurs propres cours (pages, quiz noté), en brouillon puis publiés ; ils s'intègrent au suivi, aux devoirs et aux relevés.
- **Demandes de devis** : formulaire depuis les tarifs, consultation et suivi sur `/owner.html` (jeton `OWNER_TOKEN`).
- **Virement / mandat administratif** : la direction obtient un devis PDF (pro forma avec RIB, SIRET, bon de commande) ; le propriétaire marque le paiement reçu, l'accès est activé pour un an et une facture numérotée sans trou (`F-AAAA-NNNN`) est émise.
- **E-mails** (SMTP) : bienvenue, mot de passe oublié (lien à usage unique, 1 h), alertes et confirmation de devis, commande par virement, paiement reçu.
- **Export des données** : la direction télécharge toutes les données de l'établissement en JSON.
- **Pages légales** : mentions légales, CGV, confidentialité, contrat de sous-traitance RGPD (art. 28) et cookies, remplis automatiquement à partir des variables `COMPANY_*` (`public/legal.html`).
- **Conservation des données** : suppression automatique d'un établissement 30 jours après la fin de son accès (e-mail d'avertissement 7 jours avant, jamais tant qu'un abonnement Stripe est actif), suppression à la demande par la direction, purge des devis sans suite après 3 ans. Les factures sont conservées.
- **Pilotes** : depuis `/owner.html`, prolonger un essai, augmenter le nombre d'élèves pendant l'essai, offrir une formule pour quelques mois, noter le suivi.
- **Accessibilité** : 26 vues auditées avec axe-core (WCAG 2.1 AA), 0 erreur.
- **Espace établissement** : suivi, classes, comptes (import CSV), devoirs, bulletins, facturation. **Espace enseignant** : suivi, devoirs, bulletins.
- Tout est auto-hébergé : aucune police, image ou script externe.

Stack : Node 22 (SQLite intégré `node:sqlite`), Express 5, PDFKit (relevés), Nodemailer (e-mails), front HTML/CSS/JS sans framework (globe 3D Globe.gl et défilement Lenis embarqués localement). Aucune compilation.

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

Les tests utilisent le lanceur intégré à Node (`node:test`) et de vrais appels HTTP : aucune dépendance de test à installer, aucun accès réseau. Ils couvrent : inscription et compte admin, création de classes (niveaux lycée et supérieur uniquement, refus du reste), parcours élève et accès aux modules selon le niveau, quiz et progression, tableaux de bord enseignant et admin, authentification (cookies JWT, rôles, limitation des tentatives), isolation entre établissements, import CSV, abonnement (essai, Stripe avec webhooks signés, période de grâce), virement (devis, encaissement, numérotation des factures), pages légales, vérification de la configuration, sécurité et sauvegardes.

## Modifier les cours

Les cours sont dans `content.js` (sensibilisation), `courses-lycee.js` et `courses-superieur.js` (format commenté en tête de fichier ; mise en forme : **gras**, `code`, listes, blocs de code ; champs `intro`, `objectives`, `prerequisites`, `exercises` et `schema` par page). Au prochain démarrage, la base est mise à jour automatiquement **sans effacer les résultats des élèves** (la mise à jour se fait seulement si le contenu a changé). Ajouter un module en fin de niveau est sans risque ; supprimer ou réordonner un module efface les résultats associés.

## Modifier les prix

Un seul fichier : `plans.js`.

## Déploiement

Voir **[DEPLOY.md](DEPLOY.md)** : variables d'environnement, Docker / VPS / plateformes, Stripe, sauvegardes, liste de contrôle avant ouverture.

Résumé : `cp .env.example .env`, le remplir, `npm run check`, puis `docker compose -f docker-compose.prod.yml up -d --build` (application + HTTPS automatique avec Caddy). Mises à jour : `./scripts/deploy.sh` sur le serveur, ou automatiquement à chaque fusion sur GitHub (DEPLOY.md §2 bis). Configurations prêtes pour Render (`render.yaml`), Fly.io (`fly.toml`) et Railway (`railway.json`). Santé du service : `GET /api/health`.

Lancement commercial (statut, Stripe en test, pilote, prospection) : **[LANCEMENT.md](LANCEMENT.md)**.

## Fichiers principaux

| Fichier | Rôle |
|---|---|
| `server.js` | API Express, sécurité, sessions |
| `billing.js`, `plans.js` | abonnement, Stripe, tarifs |
| `purge.js` | conservation et suppression des données, tâche quotidienne |
| `company.js`, `invoice.js` | identité de l'éditeur, devis et factures PDF |
| `mailer.js` | e-mails transactionnels |
| `scripts/check-config.js` | contrôle de la configuration (`npm run check`) |
| `scripts/deploy.sh` | mise à jour du serveur avec sauvegarde et retour arrière automatique |
| `Dockerfile`, `docker-compose*.yml`, `deploy/`, `render.yaml`, `fly.toml`, `railway.json`, `.github/` | hébergement et intégration continue |
| `db.js` | SQLite, migrations, sauvegardes |
| `content.js`, `courses-lycee.js`, `courses-superieur.js` | cours, défis interactifs et quiz |
| `ctf.js` | énigmes CTF (drapeaux côté serveur uniquement) |
| `report.js` | notes, statut des devoirs, relevés PDF |
| `public/` | site ; `campus.js` (espace élève), `play.js` (défis, quiz final, CTF), `admin.js` + `staff.js` (établissement, enseignants) |
| `test/` | tests automatisés |
