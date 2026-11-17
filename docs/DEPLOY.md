# Mettre CyberSafe Écoles en ligne

L'application tient en **un seul service** (Node 22) et **un seul fichier de données** (SQLite). Il n'y a ni base à installer ni service externe obligatoire. Stripe (carte bancaire) et un fournisseur d'e-mails sont facultatifs mais conseillés.

> ⚠️ Deux règles à ne jamais oublier :
> 1. **Une seule instance** de l'application (SQLite = un seul processus qui écrit).
> 2. Le dossier de données (`DB_FILE`, `/data` dans Docker) doit être sur un **disque persistant**. Sans cela, tout est perdu à chaque redémarrage.

## 0. Vérifier la configuration

```bash
cp .env.example .env    # puis remplissez-le
npm run check           # ✔ ce qui est prêt · ⚠ ce qui manque · ✘ ce qui bloque
```

Le même contrôle s'affiche dans les journaux à chaque démarrage en production.

## 1. Variables d'environnement

Modèle complet et commenté : `.env.example`.

| Variable | Obligatoire | Rôle |
|---|---|---|
| `NODE_ENV=production` | oui | active HTTPS forcé, cookies sécurisés, HSTS |
| `JWT_SECRET` | oui | 32 caractères aléatoires ou plus : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `FILES_KEY` | oui | clé de chiffrement (AES-256-GCM) des fichiers déposés, des pièces jointes, des secrets de double authentification et des sauvegardes : `openssl rand -hex 32`. **Gardez-en une copie hors du serveur** (gestionnaire de mots de passe de l'entreprise) : sans elle, fichiers et sauvegardes sont illisibles. Ne la changez pas après l'ouverture. |
| `SECURITY_EMAIL` | non | adresse publiée dans `/.well-known/security.txt` pour signaler une faille (à défaut : `CONTACT_EMAIL`) |
| `SESSION_IDLE_STAFF_MIN` / `SESSION_IDLE_STUDENT_MIN` | non | fermeture des sessions inactives (30 et 60 minutes par défaut) |
| `APP_URL` | oui | adresse publique, ex. `https://ecoles.mon-domaine.fr` (sans `/` final) |
| `DB_FILE` | sans PostgreSQL | chemin du fichier SQLite sur le disque persistant (Docker : `/data/data.db`) |
| `DATABASE_URL` | sur Scalingo | base PostgreSQL `postgres://…` (Scalingo la fournit avec l'addon, ainsi que `SCALINGO_POSTGRESQL_URL`). Si elle est définie, SQLite n'est pas utilisé. Voir §3 bis |
| `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | sur Scalingo | stockage objet des fichiers déposés (Scaleway, OVH, Outscale…). Si `S3_BUCKET` est défini, plus rien n'est écrit sur le disque. `S3_PREFIX` (facultatif) range les fichiers dans un sous-dossier ; `S3_FORCE_PATH_STYLE=1` pour certains fournisseurs |
| `PG_POOL_MAX`, `PG_STATEMENT_TIMEOUT_MS`, `PG_SSL_CA` | non | connexions PostgreSQL simultanées (10), durée maximale d'une requête (15 000 ms), certificat de l'autorité (PEM) pour vérifier le serveur |
| `PORT` | non | 3000 par défaut (la plupart des hébergeurs le fournissent) |
| `TRUST_PROXY` | non | 1 derrière un hébergeur ou Caddy/Nginx (défaut en production) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | pour la carte | voir §5 |
| `SMTP_*`, `MAIL_FROM` | conseillé | voir §7 |
| `CONTACT_EMAIL`, `OWNER_EMAIL` | conseillé | contact affiché ; destinataire des alertes (devis, commandes) |
| `OWNER_TOKEN` | conseillé | accès à l'espace propriétaire `/owner.html` |
| `COMPANY_*`, `HOSTING_*`, `DATA_LOCATION`, `MAIL_PROVIDER`… | avant l'ouverture | remplissent les pages légales, les devis et les factures (§8) |
| `BANK_HOLDER`, `BANK_IBAN`, `BANK_BIC` | pour le virement | imprimés sur les devis, jamais affichés publiquement (§6) |

Le serveur **refuse de démarrer** en production sans `JWT_SECRET` valide. Les mesures de sécurité (chiffrement, double authentification, journal, sauvegardes chiffrées, réponse à incident) sont décrites dans [`docs/securite.md`](docs/securite.md). Sur un VPS, lancez `sudo bash deploy/durcir-serveur.sh` puis `sudo bash deploy/auditer-serveur.sh votre-domaine.fr`.

## 2. Option A (recommandée) : VPS en France avec Docker et HTTPS automatique

Pour des établissements français, un hébergement en France simplifie le dialogue avec les DPO et les acheteurs publics (OVHcloud, Scaleway, o2switch…). Un VPS de 1 à 2 Go de RAM suffit largement.

1. Louez un VPS (Ubuntu ou Debian), installez Docker : `curl -fsSL https://get.docker.com | sh`.
2. Faites pointer votre domaine (enregistrement **A**, et **AAAA** si IPv6) vers l'adresse IP du VPS.
3. Sur le serveur :

```bash
git clone <votre-depot> cybersafe && cd cybersafe
cp .env.example .env && nano .env      # APP_URL=https://ecoles.mon-domaine.fr, DOMAIN=ecoles.mon-domaine.fr, JWT_SECRET…
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f app   # « prête sur le port 3000 » et les rappels de configuration
```

`docker-compose.prod.yml` lance l'application et **Caddy**, qui obtient et renouvelle le certificat HTTPS tout seul (`deploy/Caddyfile`). Ouvrez les ports 80 et 443 du pare-feu, et seulement ceux-là.

Mise à jour : `./scripts/exploitation/deploy.sh` (sauvegarde de la base, récupération de la dernière version, reconstruction, contrôle de santé et retour automatique à la version précédente en cas d'échec ; les données restent dans le volume `cybersafe-data`). Pour que cela se fasse tout seul à chaque fusion sur GitHub, voir §2 bis.

> Test local sans domaine : `docker compose up -d --build` puis http://localhost:3000 (fichier `docker-compose.yml`).

## 2 bis. Mise en ligne automatique depuis GitHub (option A)

Une fois en place, chaque pull request fusionnée dans `main` part toute seule sur le serveur, après que les tests sont passés (workflow `.github/workflows/deploy.yml`, qui lance `scripts/exploitation/deploy.sh` sur le serveur). Si la nouvelle version ne répond pas, le serveur revient à la précédente et GitHub affiche l'échec en rouge.

**Sur le serveur (une fois)**

1. Donnez au serveur le droit de **lire** le dépôt privé avec une *clé de déploiement* :
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/github_cybersafe -N ""
   cat ~/.ssh/github_cybersafe.pub          # à copier
   printf 'Host github.com
  IdentityFile ~/.ssh/github_cybersafe
' >> ~/.ssh/config
   ```
   Sur GitHub : dépôt → **Settings → Deploy keys → Add deploy key**, collez la clé, **ne cochez pas** « Allow write access ».
2. Clonez le dépôt et lancez une première fois :
   ```bash
   git clone git@github.com:Taumi-Cybe/cybersafe-ecoles.git cybersafe && cd cybersafe
   cp .env.example .env && nano .env
   FORCE=1 ./scripts/exploitation/deploy.sh
   ```
   L'utilisateur doit pouvoir lancer Docker sans `sudo` (`sudo usermod -aG docker $USER`, puis se reconnecter).

**Une clé pour que GitHub se connecte au serveur**

3. Sur votre ordinateur : `ssh-keygen -t ed25519 -f cybersafe_actions -N ""`. Ajoutez le contenu de `cybersafe_actions.pub` à la fin du fichier `~/.ssh/authorized_keys` **du serveur**.
4. Toujours sur votre ordinateur : `ssh-keyscan -H ADRESSE_DU_SERVEUR` (copiez le résultat : c'est l'empreinte du serveur, elle évite de se connecter à un imposteur).

**Sur GitHub** : dépôt → **Settings → Secrets and variables → Actions**

| Onglet | Nom | Valeur |
|---|---|---|
| Secrets | `DEPLOY_HOST` | adresse IP ou nom du serveur |
| Secrets | `DEPLOY_USER` | utilisateur SSH du serveur |
| Secrets | `DEPLOY_SSH_KEY` | contenu **complet** du fichier `cybersafe_actions` (clé privée) |
| Secrets | `DEPLOY_KNOWN_HOSTS` | résultat de l'étape 4 |
| Variables | `APP_URL` | `https://ecoles.mon-domaine.fr` (contrôle final depuis Internet) |
| Variables | `DEPLOY_PATH` | dossier du dépôt sur le serveur, si ce n'est pas `~/cybersafe` |
| Variables | `DEPLOY_SSH_PORT` | port SSH, si ce n'est pas 22 |

5. Testez : onglet **Actions → Deploy → Run workflow**. Supprimez ensuite `cybersafe_actions` de votre ordinateur ou rangez-le en lieu sûr.

Tant que ces secrets ne sont pas définis, le workflow ne fait rien (simple note « non configurée »). Ne modifiez pas les fichiers du dépôt directement sur le serveur : le script refuse alors la mise à jour pour ne rien écraser (le fichier `.env`, lui, n'est pas concerné).

## 3. Option B : plateforme gérée

Les fichiers de configuration sont prêts ; dans tous les cas : **1 instance**, **un disque monté sur `/data`**, healthcheck `/api/health`.

| Plateforme | Fichier | Étapes |
|---|---|---|
| **Render** | `render.yaml` | *New + → Blueprint*, choisir le dépôt. `JWT_SECRET` et `OWNER_TOKEN` sont générés ; saisissez `APP_URL` et les autres. Disque persistant = offre payante (Starter). Région Francfort. |
| **Fly.io** | `fly.toml` | `fly launch --no-deploy --copy-config`, `fly volumes create cybersafe_data --region cdg --size 1`, `fly secrets set JWT_SECRET=… APP_URL=…`, `fly deploy`. Région Paris. |
| **Railway** | `railway.json` | Nouveau projet depuis le dépôt, puis *Volumes* → monter sur `/data`, puis renseigner les variables. |

Ajoutez ensuite votre domaine dans l'interface de la plateforme (HTTPS fourni) et mettez `APP_URL` à jour.

## 3 bis. Option D : Scalingo (hébergeur français, disque éphémère)

Sur Scalingo, **le disque des conteneurs est effacé à chaque redéploiement ou redémarrage**. Une base SQLite ou des fichiers enregistrés sur place y seraient perdus. L'application utilise donc :

- **PostgreSQL** (addon Scalingo) pour les données ;
- un **stockage objet compatible S3** pour les fichiers déposés (cours PDF, sujets, rendus, comptes rendus de TP, pièces jointes). Les fichiers sont **chiffrés par l'application avant l'envoi** (AES-256-GCM, `FILES_KEY`) : le fournisseur de stockage ne peut pas les lire.

Le serveur refuse de considérer la configuration comme prête (`npm run check`) s'il détecte Scalingo sans PostgreSQL ou sans S3.

**Étapes**

1. **Stockage S3** (exemple Scaleway, données à Paris) : console Scaleway → *Object Storage* → créer un compartiment privé (ex. `cybersafe-fichiers`, région `fr-par`), puis *IAM* → une application avec une clé API limitée à *ObjectStorage* de ce projet. Notez la clé d'accès et la clé secrète. OVHcloud (`https://s3.gra.io.cloud.ovh.net`, région `gra`) et Outscale (`https://oos.eu-west-2.outscale.com`, région `eu-west-2`) fonctionnent de la même façon.
2. **Application** : `scalingo create cybersafe-ecoles --region osc-fr1` (ou depuis le tableau de bord), puis ajoutez l'addon PostgreSQL : `scalingo --app cybersafe-ecoles addons-add postgresql postgresql-starter-512`. Les variables `SCALINGO_POSTGRESQL_URL` et `DATABASE_URL` sont créées automatiquement.
3. **Variables** (tableau de bord → *Environment*, ou `scalingo env-set`), **sans jamais les écrire dans le dépôt** :
   `NODE_ENV=production`, `TRUST_PROXY=1`, `JWT_SECRET` (`openssl rand -hex 32`), `FILES_KEY` (`openssl rand -hex 32`, **copie hors de Scalingo**), `APP_URL=https://….osc-fr1.scalingo.io`, `S3_BUCKET`, `S3_ENDPOINT=https://s3.fr-par.scw.cloud`, `S3_REGION=fr-par`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, puis Stripe, SMTP, `OWNER_TOKEN`, `COMPANY_*` comme au §1.
4. **Déploiement** : `git push scalingo main` (ou liaison GitHub dans le tableau de bord). `Procfile` et `scalingo.json` sont fournis ; Node 22 est choisi via `package.json`. Au premier démarrage, les tables sont créées automatiquement (verrou PostgreSQL : deux conteneurs qui démarrent ensemble ne se gênent pas).
5. **Vérification** : `scalingo --app cybersafe-ecoles logs` doit afficher `Base : PostgreSQL ; fichiers : stockage S3 (…)`, sans « Stockage S3 inaccessible ». Puis déposez un PDF de test, redémarrez l'application (`scalingo restart`) et vérifiez qu'il est toujours là.

**Un seul conteneur web** (taille M) : les compteurs anti-force brute et de limitation sont en mémoire, propres à chaque conteneur. Avec plusieurs conteneurs, un attaquant disposerait de plusieurs fois plus d'essais. Pour la charge visée (quelques centaines d'utilisateurs simultanés), un conteneur M suffit ; augmentez sa taille plutôt que leur nombre.

**Sauvegardes** : PostgreSQL est sauvegardé par Scalingo (sauvegardes quotidiennes, restauration à un instant donné selon l'offre). Activez le **versionnage** du compartiment S3 (ou une réplication vers une autre région) pour protéger les fichiers contre une suppression accidentelle. Conservez `FILES_KEY` hors de Scalingo : sans elle, les fichiers sont illisibles.

**Migrer une installation existante** (SQLite + dossier `uploads`) : application arrêtée, depuis une machine qui voit l'ancien disque et peut joindre la base (`scalingo --app … db-tunnel SCALINGO_POSTGRESQL_URL` ouvre un tunnel local) :

```
DB_FILE=./data/data.db UPLOAD_DIR=./data/uploads DATABASE_URL=postgres://…@127.0.0.1:10000/… \
S3_BUCKET=… S3_ENDPOINT=… S3_REGION=… S3_ACCESS_KEY_ID=… S3_SECRET_ACCESS_KEY=… npm run migrer:postgres
```

Les identifiants, mots de passe, factures et le journal de sécurité chaîné sont conservés à l'identique ; le script compare le nombre de lignes de chaque table et refuse d'écraser une base qui contient déjà des établissements (option `--ecraser`). Gardez la même `FILES_KEY`.

## 4. Option C : VPS sans Docker (PM2)

```bash
npm ci --omit=dev
npm install -g pm2
pm2 start server/index.js --name cybersafe --node-args="--env-file=.env --disable-warning=ExperimentalWarning"
pm2 save && pm2 startup
```
Placez Caddy devant (`reverse_proxy localhost:3000`).

## 5. Paiement par carte (Stripe)

1. Créez un compte sur stripe.com, activez-le (informations de l'entreprise, compte bancaire).
2. **Clé secrète** : Développeurs → Clés API → `STRIPE_SECRET_KEY` (`sk_test_…` pour essayer, `sk_live_…` ensuite).
3. **Webhook** : Développeurs → Webhooks → *Ajouter un endpoint* :
   - URL : `https://VOTRE-DOMAINE/api/stripe/webhook`
   - Événements : `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
   - Copiez la *clé de signature* (`whsec_…`) dans `STRIPE_WEBHOOK_SECRET`.
4. **Portail client** : Paramètres → Facturation → *Portail client* → activez-le. C'est ce qu'ouvre « Gérer l'abonnement ».
5. Redémarrez l'application. La procédure de test pas à pas est dans `LANCEMENT.md`.

Sans Stripe, l'espace « Abonnement » propose seulement le virement (et le devis pour la formule Académie).

**Prix** : modifiez uniquement `plans.js` (montants en centimes, nombre d'élèves, textes). Redémarrez : la page d'accueil, l'espace établissement, le paiement et les devis suivent.

## 6. Paiement par virement / mandat administratif

C'est le mode de paiement habituel des lycées et universités publics.

1. Renseignez `BANK_HOLDER`, `BANK_IBAN`, `BANK_BIC`, `PAYMENT_TERMS_DAYS` (30 par défaut) et les variables `COMPANY_*`.
2. La direction choisit « Virement ou mandat administratif » dans l'onglet **Abonnement**, saisit l'adresse de facturation, le SIRET, le n° de bon de commande ou d'engagement et le code service Chorus Pro éventuels, et télécharge un **devis PDF** (facture pro forma avec vos coordonnées bancaires). Vous recevez une alerte par e-mail.
3. Quand le virement arrive, ouvrez `/owner.html` → **Commandes par virement** → « Paiement reçu ». L'abonnement est activé pour un an (ajouté à la suite si un abonnement court encore), la **facture** est numérotée (`F-2026-0001`, `F-2026-0002`… sans trou, comme l'exige la loi) et la direction est prévenue par e-mail ; la facture acquittée apparaît dans son espace.
4. Établissements publics : certains exigent le dépôt de la facture sur **Chorus Pro** (portail de l'État). Créez votre compte fournisseur sur chorus-pro.gouv.fr et déposez-y le PDF de la facture avec le SIRET de l'acheteur, le code service et le n° d'engagement (voir `LANCEMENT.md` §2).

## 7. E-mails

L'application envoie : **bienvenue** à l'inscription, **mot de passe oublié** (lien valable 1 h, usage unique), **alertes** de demande de devis et de commande par virement (à `OWNER_EMAIL` ou `CONTACT_EMAIL`), **confirmation** au demandeur de devis, **paiement reçu** à la direction.

1. Créez un compte chez un fournisseur d'envoi (Brevo, Mailjet, Scaleway TEM, OVH…). Brevo et Mailjet ont une offre gratuite suffisante pour démarrer.
2. Déclarez votre domaine et ajoutez les enregistrements **SPF** et **DKIM** indiqués par le fournisseur : sans eux, vos messages arrivent en indésirables.
3. Renseignez `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, et `MAIL_PROVIDER` / `MAIL_LOCATION` (affichés dans le contrat de sous-traitance), puis redémarrez.
4. Testez « Mot de passe oublié » depuis la page de connexion.

Sans SMTP, rien n'est envoyé : le serveur écrit seulement une ligne dans ses journaux.

## 8. Pages légales et RGPD

`/legal.html` contient les mentions légales, les CGV, la politique de confidentialité, le **contrat de sous-traitance RGPD (article 28)** et la note sur les cookies. Les passages surlignés se remplissent tout seuls à partir des variables `COMPANY_*`, `HOSTING_*`, `DATA_LOCATION`, `MAIL_*`, `DPO_CONTACT`, `DATA_RETENTION_DAYS`. Quand tout est renseigné, le bandeau « modèle à compléter » disparaît. Ces textes sont un modèle : faites-les relire par un professionnel du droit.

## 9. Conservation et suppression des données

Comme promis dans les CGV et le contrat de sous-traitance, une tâche tourne chaque jour (1 minute après le démarrage, puis toutes les 24 h) :
- un établissement dont l'accès a pris fin (essai terminé, ou abonnement échu + 7 jours de grâce) est **supprimé `DATA_RETENTION_DAYS` jours plus tard** (30 par défaut) ; la direction reçoit un **e-mail 7 jours avant** et voit la date dans l'onglet Facturation ;
- un établissement qui a encore un abonnement Stripe actif n'est **jamais** supprimé (vérification auprès de Stripe) ;
- les demandes de devis sans suite de plus de 3 ans et les liens de réinitialisation expirés sont effacés.

Les commandes et factures sont toujours conservées (obligation comptable), sans l'e-mail de contact. La direction peut aussi supprimer son établissement à tout moment (onglet Facturation, mot de passe + nom à recopier). Pour suspendre la suppression automatique (migration, litige…) : `AUTO_PURGE=off`.

Pour garder un établissement pilote au-delà de son essai, prolongez-le depuis `/owner.html` → **Établissements** → **Gérer** : la suppression est repoussée d'autant.

## 10. Export des données

La direction peut télécharger toutes les données de son établissement (onglet Abonnement → « Exporter toutes les données », JSON, sans mots de passe), commandes et factures comprises. C'est la réversibilité promise dans les CGV.

## 10 bis. Cours en PDF

Les PDF déposés par les enseignants sont stockés dans `UPLOAD_DIR` (par défaut `/data/uploads` en Docker, sur le même volume persistant que la base), un dossier par établissement. Chaque fichier est vérifié (signature PDF), limité à `UPLOAD_MAX_MB` (20 Mo) et l'espace par établissement à `UPLOAD_QUOTA_MB` (par défaut automatique : 1 Go + 100 Mo par élève, pour les cours, les rendus et les comptes rendus de TP). Un élève ne peut ouvrir un PDF que s'il a accès au cours qui le contient. Les fichiers qui ne servent plus à aucun cours sont effacés par la maintenance quotidienne après 24 h, et tous les PDF d'un établissement supprimé sont effacés du disque.

Si vous placez un autre reverse proxy que Caddy devant l'application, autorisez des requêtes d'au moins 25 Mo (Nginx : `client_max_body_size 25m;`).

## 11. Sauvegardes

Avec PostgreSQL et S3 (Scalingo) : voir §3 bis, les sauvegardes sont celles de l'hébergeur et du stockage objet. Ce qui suit concerne SQLite.

Les PDF des cours (`/data/uploads`) ne sont pas dans la base : copiez **tout le dossier `/data`** hors du serveur (snapshot du volume), pas seulement les sauvegardes de la base. L'application copie la base une fois par jour dans `backups/` (à côté de `DB_FILE`, donc `/data/backups`) et garde les 7 dernières. Ce dossier est sur le **même disque** : copiez-le régulièrement ailleurs (snapshot automatique du volume chez l'hébergeur, ou `scp` vers une autre machine).

Restaurer : arrêtez l'application, remplacez `data.db` par une sauvegarde (supprimez `data.db-wal` et `data.db-shm`), redémarrez.

## 12. Intégration continue

`.github/workflows/ci.yml` : à chaque envoi sur GitHub, tous les tests tournent, les dépendances sont auditées, l'image Docker est construite puis démarrée et sa santé vérifiée. Gardez la branche `main` verte avant chaque mise à jour du serveur.

## 13. Avant d'ouvrir au public

- [ ] `npm run check` : aucun ✘, et les ⚠ restants sont des choix assumés.
- [ ] HTTPS actif, `https://VOTRE-DOMAINE/api/health` répond `{"status":"ok"}`.
- [ ] Paiement par carte testé en mode test, puis clés `live` (voir `LANCEMENT.md`).
- [ ] Un devis par virement créé, marqué payé depuis `/owner.html`, facture téléchargée et vérifiée.
- [ ] Prix de `plans.js` validés.
- [ ] Pages légales complètes (bandeau disparu) et relues.
- [ ] SMTP testé (mot de passe oublié, demande de devis).
- [ ] Sauvegardes copiées hors du serveur (au moins une fois par semaine).


## Capacité : combien d'élèves en même temps ?

Mesures faites sur un serveur de **2 cœurs** (équivalent d'un petit VPS), avec un établissement de **1 000 élèves** :

| Scénario | Résultat |
|---|---|
| 1 000 élèves connectés **en même temps** pendant 5 min (une page toutes les 5 à 25 s, quiz et TP validés) | **0 erreur** sur 16 000 requêtes ; pages : médiane **3 ms**, 99 % < **25 ms** ; connexion : médiane 54 ms ; ≈ **⅓ d'un cœur**, 250 Mo de mémoire |
| Pire cas : 1 000 élèves qui enchaînent 16 pages **sans aucune pause** | ≈ 700 requêtes/s ; pas d'erreur de données, mais une file d'attente de plusieurs secondes |
| 1 000 connexions **dans la même seconde** | toutes réussies, mais jusqu'à ≈ 20 s d'attente (le chiffrement des mots de passe est volontairement coûteux). La session dure 8 h : en pratique, les élèves se connectent une fois par journée de cours, au fil de l'eau |
| 300 comptes rendus PDF de 2 Mo déposés en même temps | tous acceptés, ≈ 2 s |

Le serveur n'utilise qu'un cœur : la marge est d'environ **10 fois** la charge d'un établissement de 1 000 élèves. Pour plusieurs grands établissements sur le même serveur, prévoir 4 cœurs, 4 Go de mémoire et un disque dimensionné pour les fichiers (≈ 100 Go pour 1 000 élèves).

Refaire la mesure sur votre serveur : `npm run charge` (ou `node scripts/exploitation/test-charge.js 1000 60 120` : élèves, arrivée en secondes, durée en secondes).

Limites anti-abus : un établissement entier sort souvent par **une seule adresse IP**. Les limites par IP sont donc larges (`LOGIN_IP_LIMIT`, `FORGOT_IP_LIMIT`) ; la protection contre la force brute repose sur la limite **par compte** (10 échecs en 15 min).
