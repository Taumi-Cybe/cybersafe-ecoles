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
- **Chiffrement au repos (AES-256-GCM)** des fichiers déposés (cours, devoirs, rendus, comptes rendus de TP, pièces jointes de la messagerie), des secrets 2FA et des sauvegardes. Un fichier modifié sur le disque est détecté et refusé. Avec un stockage objet S3 (Scalingo), les fichiers y sont envoyés **déjà chiffrés** : le fournisseur ne détient jamais la clé (`FILES_KEY`), et une clé d'objet est validée (pas de « ../ ») avant tout accès. PostgreSQL : connexion chiffrée (TLS), requêtes paramétrées uniquement, délai maximal par requête (`PG_STATEMENT_TIMEOUT_MS`).
- **Dépôts contrôlés** : taille limitée, type vérifié par la signature du fichier (pas seulement l'extension), noms de fichiers assainis, quotas par établissement.
- **Journal de sécurité** (direction → Sécurité) : connexions et échecs, déconnexions, mots de passe, 2FA, comptes créés / supprimés, imports, exports, notes saisies, changements de politique, avec date, adresse IP et navigateur. Conservé 1 an puis effacé automatiquement.
- **Minimisation et effacement** : suppression d'un compte = effacement de ses résultats, rendus, messages et fichiers ; suppression d'un établissement = effacement complet ; purge automatique après la fin d'abonnement (délai indiqué dans les CGV).
- **Limite générale de requêtes** par session (aspiration de données, robots).

## 2. À configurer par l'exploitant (avant l'ouverture)

1. `JWT_SECRET` (64 caractères aléatoires) et **`FILES_KEY`** (`openssl rand -hex 32`). Conservez une copie de `FILES_KEY` **hors du serveur** (coffre de mots de passe de l'entreprise, accès restreint). Ces secrets vont uniquement dans le fichier `.env` du serveur ou dans les secrets de l'hébergeur, **jamais** dans le dépôt Git.
2. HTTPS obligatoire (Caddy / hébergeur), `NODE_ENV=production`. Vérifier : `npm run check`.
3. **Sauvegardes hors site** : les sauvegardes quotidiennes chiffrées (`data-AAAA-MM-JJ.db.enc`, 7 jours) sont sur le même disque ; copiez-les chaque jour vers un autre lieu (stockage objet en France/UE). Testez une restauration chaque trimestre : `node scripts/exploitation/restore-backup.js <fichier.db.enc> <nouveau.db>`.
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

## 5. Tests d'intrusion automatisés

Un banc d'essai rejoue des attaques contre une **copie locale isolée** de l'application (base en mémoire, deux établissements fictifs) : `npm test` exécute les trois premières campagnes à chaque modification, `npm run pentest` les lance toutes, y compris l'essai XSS dans un vrai navigateur.

| Campagne | Ce qui est tenté | Fichier |
|---|---|---|
| Contrôle d'accès | 223 accès non autorisés : autre étudiant, autre classe, autre enseignant, autre établissement, rôle inférieur, anonyme, sur devoirs, rendus, notes, bulletins, messages, fichiers, cours, TP, facturation, administration | `test/pentest/access-matrix.js` |
| Attaques applicatives | injections SQL et JSON, affectation de masse (rôle, abonnement, montant), jetons falsifiés ou expirés, force brute, énumération de comptes, empoisonnement du lien de réinitialisation, jeton propriétaire, webhook non signé, fichiers piégés (polyglotte, SVG, faux PNG, exécutable, injection d'en-tête, fichiers géants), traversée de répertoires, divulgation d'erreurs, fuite des réponses (quiz, examen, CTF, TP), logique métier | `test/pentest/attack-suite.js` |
| Concurrence et pulvérisation | 20 rendus et 20 drapeaux simultanés, même mot de passe essayé sur tous les comptes | `test/pentest/race-spray.js` |
| XSS stockée | charges utiles dans les noms, devoirs, messages, appréciations, cours et nom d'établissement, puis parcours de toutes les vues (direction, enseignant, étudiant) dans Chromium | `test/pentest/xss-browser.js` |

**Campagne du 5 novembre 2026 : failles trouvées et corrigées**

1. **Empoisonnement du lien de réinitialisation (élevée)** : sans `APP_URL`, le lien envoyé par e-mail était construit avec l'en-tête Host fourni par le client ; un attaquant pouvait faire envoyer à sa victime un lien pointant vers son propre site et récupérer le jeton. Correction : `APP_URL` (https) obligatoire en production, le serveur refuse de démarrer sans ; en développement seul un hôte local est accepté ; la redirection HTTPS utilise aussi `APP_URL`.
2. **Force brute du jeton propriétaire (moyenne)** : les essais étaient comptés mais jamais bloqués. Correction : blocage après 10 essais par quart d'heure, comparaison à temps constant sur des empreintes (la longueur du jeton ne fuit plus), alerte dans les journaux.
3. **Pulvérisation de mots de passe (moyenne)** : un même mot de passe pouvait être essayé sur des centaines de comptes depuis une adresse. Correction : blocage de l'adresse quand un même mot de passe échoue sur 12 comptes existants (les fautes de frappe des élèves derrière la box de l'école ne déclenchent rien).
4. **Réponses aux exercices en rafale (faible)** : limite de 40 réponses par minute.
5. **Modification d'un compte sans classe indiquée (faible, intégrité)** : un appel sans `class_id` retirait l'étudiant de sa classe ; il est désormais refusé.

Résultat après correction : 223 accès non autorisés refusés, 55 attaques applicatives bloquées, aucune exécution de script injecté, 0 vulnérabilité connue dans les dépendances (`npm audit`), aucun secret dans l'historique Git.

**Deuxième campagne, 6 novembre 2026 : application, conteneurs, mandataire HTTPS et serveur**

Méthodes : fuzzing de toutes les routes (119 routes, 3 808 requêtes malformées par rôle : types inattendus, valeurs extrêmes, JSON cassé ou profondément imbriqué), analyse statique (eslint-plugin-security, no-unsanitized), construction et attaque de l'image Docker de production, mise en place locale de Caddy devant l'application (TLS, en-têtes, usurpation d'adresse IP, connexions lentes « slowloris », corps géants), déluge de connexions, tentatives d'altération et d'évasion depuis le conteneur.

Failles trouvées et corrigées :

1. **Injection HTML dans la fenêtre « Réinitialiser le mot de passe » de la direction** (élevée, limitée par la CSP) : le nom de l'étudiant était réinséré sans échappement. Corrigé, et un test interdit désormais tout `${…dataset.name}` non échappé dans l'interface.
2. **Code de l'application modifiable dans le conteneur** (élevée) : les 4 025 fichiers de `/app` appartenaient à l'utilisateur qui exécute le serveur ; une intrusion aurait pu réécrire le code durablement. Le code est maintenant en lecture seule, seul `/data` est modifiable, et `docker-compose.prod.yml` impose : système de fichiers en lecture seule, aucune capacité noyau, `no-new-privileges`, `/tmp` non exécutable, limites de processus, mémoire et processeur. Dépendances installées sans exécuter leurs scripts (`npm ci --ignore-scripts`).
3. **Connexions lentes jamais coupées par Caddy** (moyenne, déni de service) : 400 connexions « slowloris » restaient ouvertes indéfiniment. Délais imposés (en-têtes 10 s, corps 2 min, inactivité 2 min) : toutes coupées. Caddy ne révèle plus son nom (`Server`, `Via`).
4. **Blocage d'un compte à distance par un tiers** (moyenne) : 10 mauvais mots de passe bloquaient le compte pour tout le monde. Désormais le blocage ne vise que l'adresse de l'attaquant ; seule une attaque distribuée (50 échecs, toutes adresses) bloque le compte.
5. **Saturation par le hachage des mots de passe** (moyenne) : au-delà de 24 vérifications simultanées, réponse « occupé » immédiate au lieu d'une file d'attente sans fin.
6. **Fichiers piégés** (moyenne) : PDF contenant du JavaScript, une action de lancement ou un fichier embarqué (y compris obfusqués ou compressés), archives contenant des exécutables, raccourcis, images disque ou macros Office, chemins « ../ » : refusés à tous les dépôts et tracés dans le journal. Le code source des projets (.js, .py, .ps1, .sh) reste accepté.

Protections ajoutées :

- **Fermeture des sessions inactives** : 30 min pour le personnel, 60 min pour les étudiants (`SESSION_IDLE_STAFF_MIN`, `SESSION_IDLE_STUDENT_MIN`), 8 h au maximum ; les actualisations automatiques de la messagerie ne prolongent pas la session.
- **Journal de sécurité inviolable** : chaque entrée est scellée (HMAC) avec la précédente ; une modification, suppression ou insertion directe en base est détectée et affichée en alerte à la direction (`/api/audit/verify`).
- **Alertes e-mail** au titulaire : connexion du personnel depuis une nouvelle adresse, mot de passe modifié ou réinitialisé, double authentification activée ou désactivée.
- `JWT_SECRET` : 32 caractères minimum en production. `/.well-known/security.txt` (RFC 9116) publié (`SECURITY_EMAIL` ou `CONTACT_EMAIL`).

Ce qui a résisté sans modification : aucune erreur serveur ni fuite technique sous fuzzing ; aucune évasion du conteneur (écriture dans `/app`, `/etc`, `/usr`, exécution dans `/tmp`, changement de propriétaire, socket Docker : tous refusés) ; TLS 1.0 et 1.1 refusés, HTTP redirigé vers HTTPS, adresse IP non falsifiable derrière Caddy ; 1 500 connexions en rafale sans dégradation du site.

**Serveur (VPS)** : je n'ai pas accès à votre serveur. Deux scripts sont fournis :

- `sudo bash deploy/auditer-serveur.sh votre-domaine.fr` : audit en **lecture seule** (mises à jour, SSH, fail2ban, pare-feu et ports exposés, API Docker, durcissement des conteneurs, droits de `.env`, secrets, sauvegardes, disque, en-têtes, TLS, certificat, fichiers sensibles accessibles, security.txt, Lynis si installé) ;
- `sudo bash deploy/durcir-serveur.sh` puis `--appliquer` : mises à jour automatiques, SSH par clé uniquement et root interdit (seulement si un utilisateur possède déjà une clé, pour ne jamais vous bloquer), fail2ban, pare-feu (SSH, 80, 443), options de sécurité Docker, réglages noyau, `chmod 600 .env`.

**Risques résiduels connus**

- **Attaque distribuée** : un attaquant disposant de nombreuses adresses peut bloquer un compte 15 minutes (50 échecs). La réinitialisation par e-mail et la direction restent disponibles.
- **TRUST_PROXY** doit correspondre au nombre réel de mandataires (1 derrière Caddy ou l'hébergeur). Exposé directement sur Internet avec cette valeur, un attaquant pourrait falsifier son adresse IP et contourner les limites par adresse.
- Les compteurs de tentatives sont **en mémoire** : remis à zéro au redémarrage, non partagés entre plusieurs instances.
- Ces tests couvrent l'**application**. Le serveur (système, SSH, pare-feu, hébergeur) et le facteur humain (hameçonnage du personnel) ne sont pas testés : faites réaliser un **audit d'intrusion par un prestataire qualifié** avant l'ouverture, avec autorisation écrite.

## 6. Signaler une vulnérabilité

Écrire à l'adresse de contact indiquée dans les mentions légales en précisant « Sécurité » dans l'objet. Merci de ne pas exploiter la faille au-delà de la preuve, ni d'accéder aux données d'autrui.
