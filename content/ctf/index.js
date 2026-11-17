'use strict';
// Mini-CTF pédagogiques : énigmes à « drapeau » (flag) au format CS{...}, résolues dans le navigateur.
// Tout est fictif et sans danger : aucune cible réelle, adresses IP issues des plages réservées à la documentation.
// Les drapeaux et les règles de validation restent côté serveur ; l'API n'envoie jamais la solution.
const crypto = require('crypto');

const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const b64url = s => Buffer.from(s, 'utf8').toString('base64url');
const hex = s => Buffer.from(s, 'utf8').toString('hex');
const caesar = (s, k) => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 97 + k + 26) % 26 + 97))
  .replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + k + 26) % 26 + 65));
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
// XOR avec clé répétée, sortie en hexadécimal (pour le défi XOR).
const xorHex = (text, key) => Buffer.from(text, 'utf8').map((b, i) => b ^ key.charCodeAt(i % key.length)).reduce((a, b) => a + b.toString(16).padStart(2, '0'), '');

// « CS{abc} », « cs{ABC} » ou « abc » sont acceptés.
const inner = s => String(s ?? '').trim().toLowerCase().replace(/^cs\{(.*)\}$/s, '$1').trim();
const flag = f => input => inner(input) === f.toLowerCase();

/* ───── Journaux fictifs ───── */
const lyceeLogs = [
  ['07:58:12', 'SUCCES', 'c.dupont', '192.0.2.14'], ['02:14:07', 'ECHEC', 'admin', '203.0.113.57'], ['02:14:09', 'ECHEC', 'admin', '203.0.113.57'],
  ['02:14:12', 'ECHEC', 'direction', '203.0.113.57'], ['09:03:44', 'ECHEC', 't.lambert', '198.51.100.8'], ['09:03:59', 'SUCCES', 't.lambert', '198.51.100.8'],
  ['02:14:15', 'ECHEC', 'admin', '203.0.113.57'], ['02:14:19', 'ECHEC', 'root', '203.0.113.57'], ['11:20:31', 'ECHEC', 's.benali', '198.51.100.77'],
  ['11:20:40', 'ECHEC', 's.benali', '198.51.100.77'], ['02:14:22', 'ECHEC', 'admin', '203.0.113.57'], ['11:21:02', 'SUCCES', 's.benali', '198.51.100.77'],
  ['02:14:26', 'ECHEC', 'secretariat', '203.0.113.57'], ['14:47:10', 'SUCCES', 'j.mercier', '192.0.2.88']
].sort((a, b) => a[0].localeCompare(b[0])).map(([t, r, u, ip]) => `2026-03-14 ${t}  ${r.padEnd(6)}  utilisateur=${u.padEnd(12)} ip=${ip}`).join('\n');

const supLogs = (() => {
  const L = [['01:12:40', 'SUCCES', 'backup', '192.0.2.50'], ['03:39:58', 'ECHEC', 'support', '203.0.113.9']];
  ['03:41:02', '03:41:31', '03:42:05', '03:42:40', '03:43:12', '03:43:49', '03:44:20', '03:44:58', '03:45:31', '03:46:03', '03:46:55']
    .forEach(t => L.push([t, 'ECHEC', 'admin', '198.51.100.23']));
  L.push(['03:47:10', 'SUCCES', 'admin', '198.51.100.23'], ['03:44:11', 'ECHEC', 'admin', '203.0.113.9'], ['08:02:17', 'SUCCES', 'mlefort', '192.0.2.50'],
    ['08:15:03', 'ECHEC', 'jdurand', '192.0.2.61'], ['08:15:20', 'SUCCES', 'jdurand', '192.0.2.61']);
  return L.sort((a, b) => a[0].localeCompare(b[0])).map(([t, r, u, ip]) => `Mar 14 ${t} srv-intranet sshd: ${r === 'SUCCES' ? 'Accepted password' : 'Failed password'} for ${u} from ${ip}`).join('\n');
})();

const HASH_WORDS = ['azerty123', 'motdepasse', 'football', 'soleil2024', 'bonjour!', 'licence2025'];

const CHALLENGES = [
  /* ───────── LYCÉE ───────── */
  { id: 'l-cesar', level: 'lycee', category: 'Crypto', points: 50, title: 'Le message de César',
    description: 'Jules César décalait chaque lettre de **3 positions** dans l\'alphabet pour cacher ses messages. Déchiffre ce message pour trouver le drapeau.',
    kind: 'text', data: caesar('Bravo ! Le drapeau est CS{veni_vidi_decode}', 3),
    hints: ['Avec un décalage de 3, A devient D. Pour déchiffrer, il faut reculer de 3 : D redevient A.', 'Utilise l\'outil « César » avec un décalage de -3 (ou 23).'],
    check: flag('veni_vidi_decode'),
    lesson: 'Le chiffre de César se casse en quelques secondes : il n\'y a que 25 décalages possibles. Les vrais chiffrements (AES) reposent sur des clés impossibles à deviner.' },
  { id: 'l-b64', level: 'lycee', category: 'Encodage', points: 50, title: 'Ce n\'est pas un secret',
    description: 'Un camarade pense avoir « crypté » son mot de passe. Il a juste utilisé le **Base64**. Décode-le.',
    kind: 'text', data: b64('Encoder n\'est pas chiffrer : CS{base64_nest_pas_secret}'),
    hints: ['Le Base64 utilise les lettres, les chiffres, + et / ; il finit souvent par =.', 'Utilise l\'outil « Base64 → texte ».'],
    check: flag('base64_nest_pas_secret'),
    lesson: 'Le Base64 sert à transporter des données, pas à les protéger : n\'importe qui peut le décoder.' },
  { id: 'l-source', level: 'lycee', category: 'Web', points: 75, title: 'Dans les coulisses d\'une page',
    description: 'Le site du club de théâtre a été mis en ligne un peu vite. Le développeur a peut-être oublié quelque chose dans le **code source** de la page.',
    kind: 'source', data: `<!doctype html>\n<html lang="fr">\n<head>\n  <title>Club théâtre : espace membres</title>\n</head>\n<body>\n  <h1>Espace membres</h1>\n  <form action="/connexion" method="post">\n    <input name="identifiant" placeholder="Identifiant">\n    <input name="mdp" type="password" placeholder="Mot de passe">\n    <button>Se connecter</button>\n  </form>\n  <!-- TODO : retirer avant la mise en ligne !\n       compte de test : admin / CS{commentaire_oublie} -->\n</body>\n</html>`,
    hints: ['Tout ce qui est envoyé au navigateur est lisible, même ce qui ne s\'affiche pas.', 'Cherche un commentaire HTML : il commence par <!--'],
    check: flag('commentaire_oublie'),
    lesson: 'Ne jamais laisser de secret dans le code d\'une page : le code source est visible par tous (clic droit → « Afficher le code source »).' },
  { id: 'l-osint', level: 'lycee', category: 'OSINT', points: 75, title: 'Le mot de passe de Chloé',
    description: 'Chloé dit que son mot de passe est « impossible à deviner » : le **nom de son animal suivi de son année de naissance**, en minuscules. Son profil public suffit-il à le trouver ? Le drapeau est ce mot de passe : CS{...}.',
    kind: 'profile', data: 'Chloé M. · 2nde 4 · Lycée Jean Moulin\n\n📌 Danse, mangas et mon chat 🐱\n\n— Joyeux anniversaire à moi ! 17 ans aujourd\'hui 🎂 (12 mars)\n— Mistigri a encore dormi sur mes cours de maths 😹\n— Vivement les vacances de printemps 2026 !',
    hints: ['Quel est le nom de son chat ?', 'Elle a 17 ans en mars 2026 : en quelle année est-elle née ?'],
    check: flag('mistigri2009'),
    lesson: 'Prénoms, animaux, dates : ces informations sont souvent publiques. Un bon mot de passe ne contient rien de ce que l\'on publie.' },
  { id: 'l-lien', level: 'lycee', category: 'Phishing', points: 75, title: 'Le lien piégé',
    description: 'Ces liens ont été reçus par SMS. Un seul mène vers un faux site qui imite un service officiel. Le drapeau est son **nom de domaine** (ce qui précède le premier « / »), par exemple CS{exemple.fr}.',
    kind: 'text', data: 'A. https://www.impots.gouv.fr/accueil\nB. https://www.ameli.fr/assure/remboursements\nC. https://ameli.remboursement-dossier.com/ameli.fr/connexion\nD. https://www.service-public.fr/particuliers\nE. https://www.laposte.fr/outils/suivre-vos-envois',
    hints: ['Le vrai domaine est la partie juste avant le premier « / » après https://', 'Dans C, « ameli.fr » apparaît… mais après le domaine réel.'],
    check: flag('ameli.remboursement-dossier.com'),
    lesson: 'Le nom d\'une marque peut apparaître n\'importe où dans une adresse. Seul le domaine (juste avant le premier /) indique qui possède le site.' },
  { id: 'l-logs', level: 'lycee', category: 'Logs', points: 100, title: 'Qui frappe à la porte ?',
    description: 'Voici le journal des connexions de l\'ENT d\'un lycée (fictif). Quelqu\'un a tenté de deviner des mots de passe en pleine nuit. Le drapeau est son **adresse IP** : CS{adresse}.',
    kind: 'logs', data: lyceeLogs,
    hints: ['Repère les lignes ECHEC et regarde les heures.', 'Une même adresse essaie plusieurs comptes (admin, root, direction…) en quelques secondes.'],
    check: flag('203.0.113.57'),
    lesson: 'Les journaux (logs) révèlent les attaques : beaucoup d\'échecs en peu de temps sur des comptes sensibles = tentative de force brute.' },
  { id: 'l-binaire', level: 'lycee', category: 'Encodage', points: 50, title: 'Un, zéro, un, zéro…',
    description: 'Un ami t\'envoie un mot « codé par l\'ordinateur ». Chaque groupe de 8 chiffres est un caractère en **binaire** (code ASCII). Décode le mot. Le drapeau est ce mot en minuscules : CS{...}.',
    kind: 'text', data: Buffer.from('cyber', 'utf8').toString().split('').map(c => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' '),
    hints: ['Chaque groupe de 8 bits est un nombre : convertis-le en décimal.', 'Ce nombre est un code ASCII : 99 = « c », 121 = « y »…'],
    check: flag('cyber'),
    lesson: 'Le binaire n\'est pas un secret : c\'est juste une autre écriture des nombres. Des outils comme la boîte à outils des défis le convertissent en un clic.' },
  { id: 'l-entete', level: 'lycee', category: 'Phishing', points: 75, title: 'Qui envoie vraiment ?',
    description: 'Ce courriel se présente comme venant de ton lycée. Regarde les informations techniques ci-dessous. Le drapeau est le **domaine réel de l\'expéditeur** (après le @ de « Return-Path »), par exemple CS{exemple.fr}.',
    kind: 'logs', data: 'De (affiché) : Vie scolaire <vie-scolaire@lycee-jean-moulin.fr>\nReturn-Path : <envoi@notif-scolaire-xz.ru>\nSPF : FAIL (expéditeur non autorisé)\nDKIM : none\nObjet : Votre dossier d\'inscription est bloqué\nLien : https://lycee-jean-moulin.fr.securite-eleves.ru/connexion',
    hints: ['Le nom affiché peut être écrit librement : regarde plutôt le « Return-Path ».', 'Le domaine réel est après le @ : notif-scolaire-xz.ru'],
    check: flag('notif-scolaire-xz.ru'),
    lesson: 'Le nom affiché d\'un expéditeur se falsifie facilement. Le Return-Path et les contrôles SPF/DKIM révèlent le véritable envoyeur : ici, un domaine étranger sans rapport.' },
  { id: 'l-exif', level: 'lycee', category: 'Métadonnées', points: 100, title: 'Ce que révèle une photo',
    description: 'Une photo a été publiée en ligne. Les images contiennent souvent des **métadonnées** (EXIF) cachées : appareil, date, parfois position, et des champs texte. **Télécharge l\'image** et inspecte ses métadonnées pour trouver le drapeau. C\'est un vrai réflexe d\'enquête (et de prudence avant de publier).',
    kind: 'file', data: 'Télécharge la photo, puis ouvre ses métadonnées EXIF (voir l\'indice pour les outils).',
    files: [{ name: 'photo-sortie.jpg', src: '/ctf/photo-sortie.jpg', desc: 'La photo à inspecter' }, { name: 'photo-sortie-indices.txt', src: '/ctf/photo-sortie-indices.txt', desc: 'Aide : quels outils utiliser' }],
    hints: ['Sur ordinateur : la commande `exiftool photo-sortie.jpg`. Sans rien installer : un « visualiseur EXIF en ligne » (cherche « exif viewer »).', 'Le drapeau est écrit dans le champ texte « ImageDescription » (ou « Description »).'],
    check: flag('exif_raconte_tout'),
    lesson: 'Les métadonnées EXIF peuvent révéler où et quand une photo a été prise. Avant de publier, pense à les vérifier et, au besoin, à les effacer.' },

  /* ───────── SUPÉRIEUR ───────── */
  { id: 's-rot', level: 'superieur', tracks: ['cyber'], category: 'Crypto', points: 75, title: 'César, clé inconnue',
    description: 'Ce message a été chiffré par décalage, mais **le décalage est inconnu**. Montre qu\'une clé de 25 possibilités ne protège rien.',
    kind: 'text', data: caesar('Rapport confidentiel. Drapeau : CS{force_brute_25_essais}', 7),
    hints: ['Il n\'y a que 25 décalages possibles : essaie-les tous.', 'Le mot « CS{ » chiffré devient « JZ{ » : quel décalage transforme C en J ?'],
    check: flag('force_brute_25_essais'),
    lesson: 'Un espace de clés minuscule se teste en entier (force brute). La sécurité vient de clés longues et aléatoires.' },
  { id: 's-chaine', level: 'superieur', tracks: ['all'], category: 'Encodage', points: 100, title: 'Poupées russes',
    description: 'Une donnée exfiltrée a été encodée **deux fois** pour échapper à un filtre trop naïf. Retrouve le texte d\'origine.',
    kind: 'text', data: b64(hex('Encodages superposés, aucune sécurité : CS{deux_couches_zero_secret}')),
    hints: ['Commence par Base64 → texte : tu obtiens une suite de chiffres et de lettres a-f.', 'Une suite de 0-9 et a-f, c\'est de l\'hexadécimal : utilise « Hex → texte ».'],
    check: flag('deux_couches_zero_secret'),
    lesson: 'Empiler des encodages ne chiffre rien. Les filtres de sécurité doivent décoder avant d\'analyser.' },
  { id: 's-jwt', level: 'superieur', tracks: ['cyber', 'dev'], category: 'Web', points: 100, title: 'Un jeton bavard',
    description: 'Ce jeton de session (JWT) a été intercepté. Beaucoup pensent que son contenu est chiffré. Lis ce qu\'il contient.',
    kind: 'text', data: [b64url('{"alg":"HS256","typ":"JWT"}'), b64url('{"sub":"etudiant42","role":"user","debug":"CS{jwt_lisible_par_tous}","exp":1773532800}'), b64url('signature-factice-non-verifiable')].join('.'),
    hints: ['Un JWT a 3 parties séparées par des points : en-tête, contenu, signature.', 'La 2ᵉ partie est du Base64 « URL » : décode-la avec « Base64 → texte ».'],
    check: flag('jwt_lisible_par_tous'),
    lesson: 'Un JWT est signé, pas chiffré : n\'y mettez jamais de donnée sensible. La signature empêche seulement de le modifier.' },
  { id: 's-ssh', level: 'superieur', tracks: ['cyber'], category: 'Logs', points: 125, title: 'Force brute sur le serveur',
    description: 'Extrait du journal SSH d\'un serveur (fictif). Un attaquant a fini par entrer sur le compte **admin**. Le drapeau est **son IP et l\'heure de la connexion réussie** au format CS{ip_HHMM}, par exemple CS{192.0.2.1_0915}.',
    kind: 'logs', data: supLogs,
    hints: ['Cherche une série de « Failed password for admin » depuis la même adresse.', 'Puis la ligne « Accepted password for admin » qui suit, depuis cette même adresse.'],
    check: flag('198.51.100.23_0347'),
    lesson: 'Limiter les tentatives, bloquer les IP suspectes, imposer des clés SSH et la double authentification auraient empêché l\'intrusion.' },
  { id: 's-sqli', level: 'superieur', tracks: ['cyber', 'dev'], category: 'Web', points: 125, title: 'Une requête trop confiante',
    description: 'Le formulaire de connexion d\'une appli de TP construit sa requête SQL en **collant directement** ce que tape l\'utilisateur :\n\n`SELECT * FROM comptes WHERE login = \'[saisie]\' AND mdp = \'[mot de passe]\'`\n\nQuelle saisie dans le champ login permet d\'entrer comme **admin** sans connaître son mot de passe ? Ta réponse est la saisie elle-même (pas de CS{}).',
    kind: 'code', data: 'SELECT * FROM comptes\nWHERE login = \'[saisie]\'\n  AND mdp = \'[mot de passe]\'',
    hints: ['En SQL, « -- » transforme la fin de la ligne en commentaire.', 'Ferme la chaîne après admin avec une apostrophe, puis neutralise la condition sur le mot de passe.'],
    check: input => { const v = String(input ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
      return /^admin' ?(--|#|;--)/.test(v) || /^admin' or '?1'? ?= ?'?1/.test(v) || /^admin' or 1 ?= ?1 ?(--|#)/.test(v); },
    lesson: 'C\'est une injection SQL. La parade : des requêtes préparées (paramètres) qui ne mélangent jamais code et saisie utilisateur.' },
  { id: 's-hash', level: 'superieur', tracks: ['cyber', 'iadata'], category: 'Crypto', points: 150, title: 'Le hash qui parle',
    description: 'Une base de données fuitée contient l\'empreinte **SHA-256** (sans sel) d\'un mot de passe. Il fait partie de la liste des mots de passe courants ci-dessous. Lequel est-ce ? Drapeau : CS{mot_de_passe}.',
    kind: 'text', data: `Empreinte : ${sha256('soleil2024')}\n\nListe : ${HASH_WORDS.join(', ')}`,
    hints: ['Calcule l\'empreinte SHA-256 de chaque mot avec l\'outil « SHA-256 » et compare.', 'Compare les premiers caractères : c\'est plus rapide.'],
    check: flag('soleil2024'),
    lesson: 'Sans « sel » et sans algorithme lent (Argon2, scrypt, bcrypt), un mot de passe courant se retrouve instantanément à partir de son empreinte.' },
  { id: 's-vigenere', level: 'superieur', tracks: ['cyber'], category: 'Cryptographie', points: 100, title: 'Vigenère : la clé est dans la note',
    description: 'Un message a été chiffré par **Vigenère** avec la clé **CLE**. Déchiffre-le (outil CyberChef « Vigenère Decode » ou la boîte à outils). Le drapeau est dans le texte clair : CS{...}.',
    kind: 'text', data: (() => { const key = 'CLE', t = 'Rapport interne. Drapeau : CS{vigenere_clef_courte}'; let j = 0; return t.replace(/[a-z]/gi, c => { const up = c === c.toUpperCase(), base = up ? 65 : 97, k = key[j++ % key.length].toUpperCase().charCodeAt(0) - 65; return String.fromCharCode((c.toLowerCase().charCodeAt(0) - 97 + k) % 26 + base); }); })(),
    hints: ['Vigenère décale chaque lettre selon une lettre de la clé, répétée : C=+2, L=+11, E=+4.', 'Avec CyberChef : opération « Vigenère Decode », clé CLE.'],
    check: flag('vigenere_clef_courte'),
    lesson: 'Vigenère résiste mieux que César, mais une clé courte et réutilisée se casse par analyse de fréquences. La vraie sécurité vient de clés longues et aléatoires.' },
  { id: 's-dns', level: 'superieur', tracks: ['cyber'], category: 'Logs', points: 125, title: 'Des requêtes DNS trop bavardes',
    description: 'Extrait d\'un journal **DNS** (fictif). Un poste envoie des requêtes anormales : un même domaine revient avec des sous-domaines qui changent à chaque fois — un signe classique d\'**exfiltration par DNS**. Le drapeau est ce **domaine** (les deux derniers niveaux), par exemple CS{exemple.com}.',
    kind: 'logs', data: ['12:01:03  A      www.universite-exemple.fr', '12:01:05  A      maj.windows.com', '12:01:07  A      a7f3k2.tunnel-data.xyz', '12:01:07  A      b1c9d4.tunnel-data.xyz', '12:01:08  A      e5f2a8.tunnel-data.xyz', '12:01:09  A      cdn.universite-exemple.fr', '12:01:09  A      9d2e1f.tunnel-data.xyz', '12:01:10  A      7c4b6a.tunnel-data.xyz', '12:01:11  AAAA   mail.universite-exemple.fr'].join('\n'),
    hints: ['Cherche le domaine qui revient le plus souvent en très peu de temps.', 'Le sous-domaine (devant le domaine) change à chaque requête : il transporte des données codées.'],
    check: flag('tunnel-data.xyz'),
    lesson: 'L\'exfiltration par DNS cache des données dans les sous-domaines. On la repère par le volume et l\'entropie des requêtes ; on s\'en protège en filtrant le DNS et en journalisant les résolutions.' },
  { id: 's-integrite', level: 'superieur', tracks: ['cyber', 'dev', 'iadata'], category: 'Crypto', points: 100, title: 'Le fichier qui a changé',
    description: 'Après une mise à jour, on vérifie l\'**intégrité** des fichiers avec leur empreinte **SHA-256**. On te donne l\'empreinte **de référence** du fichier sain et les empreintes actuelles. Quel fichier a été modifié ? Le drapeau est son nom : CS{nom.ext}.',
    kind: 'logs', data: (() => { const ref = sha256('login-page-v2'); const alt = sha256('login-page-v2-modifie'); return `Référence (fichier sain) : index.php = ${sha256('index-v2')}\n\nEmpreintes actuelles :\n  style.css   = ${sha256('style-v2')}\n  index.php   = ${alt}\n  logo.svg    = ${sha256('logo-v2')}\n\n(Référence de index.php rappelée ci-dessus)\nindex.php (référence) = ${ref}`; })(),
    hints: ['Compare, pour chaque fichier, son empreinte actuelle à sa référence.', 'Seul index.php est fourni avec sa référence : son empreinte actuelle diffère-t-elle ?'],
    check: input => /^index\.php$/i.test(inner(input)) || /^cs\{index\.php\}$/i.test(String(input).trim().toLowerCase()),
    lesson: 'Une empreinte change entièrement dès qu\'un octet change : comparer les empreintes détecte toute altération. C\'est le principe des contrôles d\'intégrité (et des signatures de mises à jour).' },

  /* ───── CTF avancés : vrais fichiers, vrais outils (Wireshark, Git, CyberChef) ───── */
  { id: 's-xor', level: 'superieur', tracks: ['cyber'], category: 'Crypto', points: 150, title: 'XOR à clé répétée',
    description: 'Un message a été « chiffré » par **XOR avec une clé courte répétée**, puis donné en hexadécimal. Le XOR seul, avec une clé réutilisée, ne protège rien : on le casse par **attaque à texte clair connu** (on sait que le message contient `CS{`) ou par force brute de la clé. Retrouve le drapeau.',
    kind: 'text', data: xorHex('Note interne. XOR a clef repetee : aucune securite. CS{xor_clef_courte_cassee}', 'lycee'),
    hints: ['Dans CyberChef : opération « XOR Brute Force » (longueur de clé 1 à 6), ou « XOR » avec une clé devinée.', 'Le message est en français et contient « CS{ » : le repère pour reconnaître le bon résultat. La clé fait 5 lettres.'],
    check: flag('xor_clef_courte_cassee'),
    lesson: 'Le XOR à clé répétée (chiffre de Vigenère binaire) se casse dès qu\'on connaît un bout du texte clair ou que la clé est courte. Le chiffrement sérieux (AES) utilise des clés longues et un mode qui ne réutilise jamais le même flux.' },
  { id: 's-pcap-dns', level: 'superieur', tracks: ['cyber'], category: 'Réseau', points: 150, title: 'Le poste qui parle au DNS',
    description: 'Un poste est suspecté d\'**exfiltrer des données par le DNS**. **Télécharge la capture** et ouvre-la dans **Wireshark**. Un domaine revient avec des sous-domaines qui changent à chaque requête : ils transportent les données. Reconstitue-les pour trouver le drapeau. (Technique réelle, reproduite ici de façon inoffensive.)',
    kind: 'file', data: 'Capture réseau à analyser dans Wireshark (filtre : dns).',
    files: [{ name: 'dns-exfil.pcap', src: '/ctf/dns-exfil.pcap', desc: 'La capture réseau (ouvrir dans Wireshark)' }, { name: 'dns-exfil-indices.txt', src: '/ctf/dns-exfil-indices.txt', desc: 'Méthode pas à pas' }],
    hints: ['Dans Wireshark, filtre d\'affichage : `dns`. Repère le domaine `*.collecte.example` et lis les sous-domaines (les blocs) dans l\'ordre du champ « Transaction ID ».', 'Colle les blocs bout à bout : c\'est de l\'hexadécimal. Décode-le (CyberChef : « From Hex »). Le drapeau est dans la phrase.'],
    check: flag('dns_exfiltration_reperee'),
    lesson: 'L\'exfiltration par DNS cache des données dans les noms demandés. On la détecte par le volume et l\'irrégularité des requêtes, et on s\'en protège en filtrant et journalisant les résolutions DNS.' },
  { id: 's-git', level: 'superieur', tracks: ['all'], category: 'Forensique', points: 150, title: 'Le secret oublié dans Git',
    description: 'Voici le code d\'un petit site, **avec son historique Git**. Une clé d\'API avait été écrite en dur, puis « retirée » dans un commit suivant — mais elle reste dans l\'historique. **Télécharge l\'archive**, décompresse-la et fouille l\'historique pour retrouver la clé (c\'est le drapeau).',
    kind: 'file', data: 'Dépôt Git à analyser : décompresse, puis `git log -p config.js`.',
    files: [{ name: 'projet-club.zip', src: '/ctf/projet-club.zip', desc: 'Le dépôt Git (contient le dossier .git)' }, { name: 'projet-club-indices.txt', src: '/ctf/projet-club-indices.txt', desc: 'Les commandes à utiliser' }],
    hints: ['Décompresse, va dans le dossier, puis : `git log --oneline` et `git log -p config.js` pour voir toutes les versions du fichier.', 'La clé a la forme CS{...} ; elle apparaît dans un ancien commit de config.js, en rouge (ligne retirée).'],
    check: flag('secret_dans_lhistoire_git'),
    lesson: 'Retirer un secret dans un nouveau commit ne l\'efface pas : il reste dans l\'historique, clonable par tous. Il faut le révoquer immédiatement, puis nettoyer l\'historique (git filter-repo, BFG).' }
];

// Plateforme 100 % supérieur : seuls les défis du supérieur sont proposés, complétés par les défis par formation.
for (let i = CHALLENGES.length - 1; i >= 0; i--) if (CHALLENGES[i].level !== 'superieur') CHALLENGES.splice(i, 1);
CHALLENGES.push(...require('./superieur').CHALLENGES);
const byId = new Map(CHALLENGES.map(c => [c.id, c]));
// Défis d'une formation : tronc commun + défis de la spécialité (cyber, dev, iadata). Sans spécialité : tout le catalogue.
const TRACKS = { all: 'Tronc commun', cyber: 'Cybersécurité', dev: 'Développement', iadata: 'IA & Data' };
const forTrack = (level, spec) => CHALLENGES.filter(c => c.level === level && (!spec || !TRACKS[spec] || c.tracks.includes('all') || c.tracks.includes(spec)));
// Difficulté affichée, déduite des points.
const difficulty = c => c.points <= 75 ? 'Facile' : c.points <= 100 ? 'Intermédiaire' : 'Avancé';
// Note sur 20 : objectif de 1 200 points (environ 12 défis), au-delà les points restent acquis mais la note est plafonnée.
const GOAL = 1200;
const goal = list => Math.min(GOAL, list.reduce((a, c) => a + c.points, 0));
const HINT_COST = 0.2;   // chaque indice retire 20 % des points (minimum 40 %)
const worth = (c, hints) => Math.max(Math.round(c.points * 0.4), Math.round(c.points * (1 - HINT_COST * hints)));
// Vue publique : jamais de drapeau ni de fonction de vérification.
const publicView = c => ({ id: c.id, level: c.level, tracks: c.tracks, category: c.category, points: c.points, difficulty: difficulty(c), title: c.title, description: c.description, kind: c.kind, data: c.data, files: c.files || null, hints_total: c.hints.length,
  answer: c.id === 's-sqli' || (c.solution && !/^CS\{/.test(c.solution)) ? 'text' : 'flag' });

module.exports = { CHALLENGES, byId, worth, publicView, inner, forTrack, TRACKS, difficulty, goal, GOAL };
