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
| `APP_URL` | oui | adresse publique, ex. `https://ecoles.mon-domaine.fr` (sans `/` final) |
| `DB_FILE` | oui | chemin du fichier SQLite sur le disque persistant (Docker : `/data/data.db`) |
| `PORT` | non | 3000 par défaut (la plupart des hébergeurs le fournissent) |
| `TRUST_PROXY` | non | 1 derrière un hébergeur ou Caddy/Nginx (défaut en production) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | pour la carte | voir §5 |
| `SMTP_*`, `MAIL_FROM` | conseillé | voir §7 |
| `CONTACT_EMAIL`, `OWNER_EMAIL` | conseillé | contact affiché ; destinataire des alertes (devis, commandes) |
| `OWNER_TOKEN` | conseillé | accès à l'espace propriétaire `/owner.html` |
| `COMPANY_*`, `HOSTING_*`, `DATA_LOCATION`, `MAIL_PROVIDER`… | avant l'ouverture | remplissent les pages légales, les devis et les factures (§8) |
| `BANK_HOLDER`, `BANK_IBAN`, `BANK_BIC` | pour le virement | imprimés sur les devis, jamais affichés publiquement (§6) |

Le serveur **refuse de démarrer** en production sans `JWT_SECRET` valide.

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

Mise à jour : `git pull && docker compose -f docker-compose.prod.yml up -d --build` (les données restent dans le volume `cybersafe-data`).

> Test local sans domaine : `docker compose up -d --build` puis http://localhost:3000 (fichier `docker-compose.yml`).

## 3. Option B : plateforme gérée

Les fichiers de configuration sont prêts ; dans tous les cas : **1 instance**, **un disque monté sur `/data`**, healthcheck `/api/health`.

| Plateforme | Fichier | Étapes |
|---|---|---|
| **Render** | `render.yaml` | *New + → Blueprint*, choisir le dépôt. `JWT_SECRET` et `OWNER_TOKEN` sont générés ; saisissez `APP_URL` et les autres. Disque persistant = offre payante (Starter). Région Francfort. |
| **Fly.io** | `fly.toml` | `fly launch --no-deploy --copy-config`, `fly volumes create cybersafe_data --region cdg --size 1`, `fly secrets set JWT_SECRET=… APP_URL=…`, `fly deploy`. Région Paris. |
| **Railway** | `railway.json` | Nouveau projet depuis le dépôt, puis *Volumes* → monter sur `/data`, puis renseigner les variables. |

Ajoutez ensuite votre domaine dans l'interface de la plateforme (HTTPS fourni) et mettez `APP_URL` à jour.

## 4. Option C : VPS sans Docker (PM2)

```bash
npm ci --omit=dev
npm install -g pm2
pm2 start server.js --name cybersafe --node-args="--env-file=.env --disable-warning=ExperimentalWarning"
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

## 11. Sauvegardes

L'application copie la base une fois par jour dans `backups/` (à côté de `DB_FILE`, donc `/data/backups`) et garde les 7 dernières. Ce dossier est sur le **même disque** : copiez-le régulièrement ailleurs (snapshot automatique du volume chez l'hébergeur, ou `scp` vers une autre machine).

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
