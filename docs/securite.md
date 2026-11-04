# Sécurité de CyberSafe Écoles

CyberSafe Écoles traite des données personnelles d'étudiants et d'enseignants (identité, notes, appréciations, devoirs, messages). Ce document décrit les protections en place, ce que l'exploitant doit configurer, et la conduite à tenir en cas d'incident. Il ne remplace pas l'avis d'un juriste ou d'un DPO.

## 1. Protections intégrées à l'application

### Comptes et sessions
- **Mots de passe** hachés avec scrypt (sel unique, comparaison à temps constant). Jamais stockés ni journalisés en clair.
- **Politique de mot de passe** : 10 caractères minimum, refus des mots de passe les plus courants et de ceux qui contiennent l'identifiant ou le nom. Mots de passe provisoires de 10 caractères aléatoires, à changer à la première connexion.
- **Limitation des tentatives** : par compte (10 / 15 min), par adresse IP, et sur les codes de double authentification (5 / 15 min). Réponses identiques que le compte existe ou non.
- **Double authentification (TOTP, RFC 6238)** : code à 6 chiffres d'une application (Google Authenticator, Microsoft Authenticator, FreeOTP, Aegis…), un code ne peut pas être rejoué, 10 codes de secours à usage unique stockés sous forme d'empreinte. Le secret est chiffré en base.
- **Politique d'établissement** : la direction peut rendre la double authentification **obligatoire pour tout le personnel** (Classes et comptes → Sécurité). Un enseignant sans 2FA ne peut alors plus rien consulter tant qu'il ne l'a pas activée.
- **Sessions révocables** : cookie `HttpOnly`, `Secure`, `SameSite=Strict`, jeton signé HS256 (algorithme imposé), 8 h maximum. La déconnexion, un changement ou une réinitialisation de mot de passe et le retrait de la 2FA **ferment toutes les sessions** du compte, y compris un cookie volé.
- **Confirmation d'identité** (mot de passe + code 2FA) pour les actions sensibles si la connexion date de plus de 15 minutes : export complet des données, changement de la politique de sécurité, retrait de la 2FA d'un membre du personnel. La suppression de l'établissement exige toujours le mot de passe.

### Navigateur
- **Content-Security-Policy stricte** : aucun script externe, aucun script en ligne hors ceux des pages livrées (autorisés par empreinte SHA-256), pas d'`eval`, pas de plugins, pas d'intégration de l'application dans un autre site. Une injection de HTML ne peut pas exécuter de code.
- **Protection CSRF** : toute requête qui modifie des données doit venir des pages de l'application (contrôle `Origin` / `Sec-Fetch-Site`) en plus du cookie `SameSite=Strict`.
- En-têtes : HSTS (2 ans), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Referrer-Policy`, `Permissions-Policy` (caméra, micro, géolocalisation désactivés). Réponses de l'API jamais mises en cache.
- Échappement systématique des contenus affichés ; les exports CSV neutralisent les formules (injection dans Excel).

### Données
- **Cloisonnement** : chaque requête est filtrée par établissement ; un étudiant n'accède qu'aux cours de sa formation, un enseignant qu'aux classes dont il a la charge.
- **Chiffrement au repos (AES-256-GCM)** des fichiers déposés (cours, devoirs, rendus, comptes rendus de TP, pièces jointes de la messagerie), des secrets 2FA et des sauvegardes. Un fichier modifié sur le disque est détecté et refusé.
- **Dépôts contrôlés** : taille limitée, type vérifié par la signature du fichier (pas seulement l'extension), noms de fichiers assainis, quotas par établissement.
- **Journal de sécurité** (direction → Sécurité) : connexions et échecs, déconnexions, mots de passe, 2FA, comptes créés / supprimés, imports, exports, notes saisies, changements de politique, avec date, adresse IP et navigateur. Conservé 1 an puis effacé automatiquement.
- **Minimisation et effacement** : suppression d'un compte = effacement de ses résultats, rendus, messages et fichiers ; suppression d'un établissement = effacement complet ; purge automatique après la fin d'abonnement (délai indiqué dans les CGV).
- **Limite générale de requêtes** par session (aspiration de données, robots).

## 2. À configurer par l'exploitant (avant l'ouverture)

1. `JWT_SECRET` (64 caractères aléatoires) et **`FILES_KEY`** (`openssl rand -hex 32`). Conservez une copie de `FILES_KEY` **hors du serveur** (coffre de mots de passe de l'entreprise, accès restreint). Ces secrets vont uniquement dans le fichier `.env` du serveur ou dans les secrets de l'hébergeur, **jamais** dans le dépôt Git.
2. HTTPS obligatoire (Caddy / hébergeur), `NODE_ENV=production`. Vérifier : `npm run check`.
3. **Sauvegardes hors site** : les sauvegardes quotidiennes chiffrées (`data-AAAA-MM-JJ.db.enc`, 7 jours) sont sur le même disque ; copiez-les chaque jour vers un autre lieu (stockage objet en France/UE). Testez une restauration chaque trimestre : `node scripts/restore-backup.js <fichier.db.enc> <nouveau.db>`.
4. Serveur : mises à jour de sécurité automatiques, pare-feu (ports 22, 80, 443 seulement), connexion SSH par clé uniquement, pas de compte `root` direct, 2FA sur le compte de l'hébergeur et sur GitHub.
5. Dépendances : `npm audit --omit=dev` à chaque mise à jour (0 vulnérabilité connue à la date de ce document).
6. Activer la double authentification sur le compte de direction, puis la rendre obligatoire pour le personnel.

## 3. Cadre légal (Côte d'Ivoire et Union européenne)

- **Loi n° 2013-450 du 19 juin 2013** relative à la protection des données à caractère personnel : déclaration ou demande d'autorisation auprès de l'**ARTCI** avant la mise en œuvre du traitement (données de mineurs éventuels et de personnes en formation), désignation d'un correspondant, obligation de sécurité et de confidentialité, droits d'accès, de rectification et d'opposition.
- **Loi n° 2013-451 du 19 juin 2013** relative à la lutte contre la cybercriminalité : l'accès frauduleux et l'atteinte aux données sont pénalement réprimés ; l'exploitant doit pouvoir fournir des traces (journal de sécurité) et coopérer avec la PLCC.
- Si l'hébergement ou des utilisateurs sont dans l'UE : **RGPD** (registre des traitements, contrat de sous-traitance avec chaque établissement, notification de violation à l'autorité sous 72 h et aux personnes si le risque est élevé).
- Chaque établissement est responsable de traitement pour ses étudiants ; l'éditeur est sous-traitant : formalisez-le dans le contrat (les CGV y renvoient).

## 4. En cas d'incident (fuite, compte piraté, serveur compromis)

1. **Contenir** : couper l'accès public si nécessaire (arrêt du conteneur), changer `JWT_SECRET` (toutes les sessions sont fermées), révoquer les accès SSH / hébergeur suspects. Ne changez **pas** `FILES_KEY` sans avoir déchiffré puis rechiffré les fichiers.
2. **Préserver les preuves** : copie du disque, des journaux du serveur et du journal de sécurité (export avant toute remise en état).
3. **Évaluer** : quelles données, quels établissements, depuis quand (journal de sécurité, journaux d'accès).
4. **Notifier** : les établissements concernés sans délai ; l'ARTCI (et l'autorité de l'UE sous 72 h si le RGPD s'applique) ; les personnes concernées si le risque est élevé ; plainte auprès de la PLCC en cas d'attaque.
5. **Corriger et restaurer** depuis une sauvegarde saine, réinitialiser les mots de passe concernés, imposer la 2FA, documenter l'incident et les mesures prises.

## 5. Signaler une vulnérabilité

Écrire à l'adresse de contact indiquée dans les mentions légales en précisant « Sécurité » dans l'objet. Merci de ne pas exploiter la faille au-delà de la preuve, ni d'accéder aux données d'autrui.
