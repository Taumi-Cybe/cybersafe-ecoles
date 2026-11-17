'use strict';
// Génère les fichiers téléchargeables des CTF avancés dans public/ctf/.
// Objectif pédagogique : analyse et investigation défensives (lire une capture, fouiller un historique Git,
// inspecter des métadonnées). Tout est fictif : adresses des plages de documentation (RFC 5737),
// domaines en .example / .test (RFC 2606). Les drapeaux restent aussi côté serveur (ctf.js) pour la validation.
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const OUT = path.join(__dirname, '..', '..', 'public', 'ctf');
fs.mkdirSync(OUT, { recursive: true });

/* ───────── pcap minimal (Ethernet II + IPv4 + UDP/DNS) ───────── */
const be16 = n => Buffer.from([n >> 8 & 255, n & 255]);
const be32 = n => Buffer.from([n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]);
const le16 = n => Buffer.from([n & 255, n >> 8 & 255]);
const le32 = n => Buffer.from([n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24 & 255]);
const mac = s => Buffer.from(s.split(':').map(h => parseInt(h, 16)));
const ip = s => Buffer.from(s.split('.').map(Number));
const eth = (dst, src, payload) => Buffer.concat([mac(dst), mac(src), be16(0x0800), payload]);
function ipv4(src, dst, proto, payload) {
  const h = Buffer.concat([Buffer.from([0x45, 0x00]), be16(20 + payload.length), be16(0x1234), be16(0x4000), Buffer.from([0x40, proto]), be16(0), ip(src), ip(dst)]);
  return Buffer.concat([h, payload]);
}
const udp = (sp, dp, payload) => Buffer.concat([be16(sp), be16(dp), be16(8 + payload.length), be16(0), payload]);
const dnsName = n => Buffer.concat([...n.split('.').map(l => Buffer.concat([Buffer.from([l.length]), Buffer.from(l, 'ascii')])), Buffer.from([0])]);
const dnsQuery = (id, name) => Buffer.concat([be16(id), be16(0x0100), be16(1), be16(0), be16(0), be16(0), dnsName(name), be16(1), be16(1)]);
function writePcap(file, packets) {
  const parts = [Buffer.concat([le32(0xa1b2c3d4), le16(2), le16(4), le32(0), le32(0), le32(65535), le32(1)])];
  let t = 1_730_500_000;
  for (const p of packets) {
    t += 0.05 + (p[0] % 7) / 20;
    const sec = Math.floor(t), usec = Math.floor((t - sec) * 1e6);
    parts.push(Buffer.concat([le32(sec), le32(usec), le32(p.length), le32(p.length)]), p);
  }
  fs.writeFileSync(path.join(OUT, file), Buffer.concat(parts));
}

/* ═══ CTF supérieur · DNS : un poste « bavarde » — données sorties par requêtes DNS ═══
   Chaque requête a la forme <bloc-hex>.collecte.example. En remettant les blocs dans l'ordre (champ id DNS)
   et en décodant l'hexadécimal, on retrouve une phrase contenant le drapeau. Analyse défensive : repérer une
   exfiltration de données par le DNS (technique réelle, ici reproduite de façon inoffensive). */
(() => {
  const PC = 'ca:fe:a1:b2:c3:d4', BOX = 'de:ad:be:ef:00:01', pc = '192.168.1.37', dns = '192.168.1.1';
  const secret = "Donnee sortie par le DNS -> CS{dns_exfiltration_reperee}";
  const hexAll = Buffer.from(secret, 'ascii').toString('hex');
  const blocs = hexAll.match(/.{1,20}/g);   // ~10 octets par requête
  // trafic normal au milieu, pour que l'anomalie ne saute pas aux yeux tout de suite
  const normal = ['www.lycee.example', 'ent.lycee.example', 'maj.exemple-logiciel.test', 'cdn.exemple.test'];
  const P = [];
  blocs.forEach((b, i) => {
    const name = `${b}.collecte.example`;
    P.push(eth(BOX, PC, ipv4(pc, dns, 17, udp(50000 + i, 53, dnsQuery(0x3000 + i, name)))));   // id croissant = ordre
    if (i % 3 === 1) { const n = normal[i % normal.length]; P.push(eth(BOX, PC, ipv4(pc, dns, 17, udp(51000 + i, 53, dnsQuery(0x7000 + i, n))))); }
  });
  writePcap('dns-exfil.pcap', P);
  fs.writeFileSync(path.join(OUT, 'dns-exfil-indices.txt'),
    "Capture d'un poste suspect (trafic DNS).\n\n" +
    "Ouvre-la dans Wireshark. Filtre d'affichage : dns\n" +
    "Observe les noms demandes. Un domaine revient avec des sous-domaines qui changent a chaque requete :\n" +
    "  <blocs>.collecte.example\n\n" +
    "Remets les blocs dans l'ordre (champ Transaction ID croissant), colle-les bout a bout,\n" +
    "puis decode l'ensemble en hexadecimal (outil CyberChef : From Hex). Le drapeau est dans la phrase obtenue.\n");
})();

/* ═══ CTF supérieur · Forensique Git : un secret oublié dans l'historique ═══
   Un token a été écrit en dur dans config.js, puis « retiré » dans un commit suivant.
   Il reste visible dans l'historique. Investigation : git log -p / git show. */
(() => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'ctf-git-'));
  const run = (...a) => cp.execFileSync('git', a, { cwd: repo, stdio: 'ignore', env: { ...process.env, GIT_AUTHOR_NAME: 'Dev Club', GIT_AUTHOR_EMAIL: 'club@lycee.example', GIT_COMMITTER_NAME: 'Dev Club', GIT_COMMITTER_EMAIL: 'club@lycee.example', GIT_AUTHOR_DATE: '2026-02-10T10:00:00', GIT_COMMITTER_DATE: '2026-02-10T10:00:00' } });
  const w = (f, c) => fs.writeFileSync(path.join(repo, f), c);
  run('init', '-q', '-b', 'main');
  w('README.md', "# Site du club robotique\n\nPetit site de présentation.\n");
  w('config.js', "module.exports = {\n  siteName: 'Club robotique',\n  // TODO: déplacer la clé dans une variable d'environnement\n  apiToken: 'CS{secret_dans_lhistoire_git}',\n};\n");
  run('add', '.'); run('commit', '-q', '-m', 'Première version du site');
  w('index.html', "<!doctype html><title>Club robotique</title><h1>Club robotique</h1>\n");
  run('add', '.'); run('commit', '-q', '-m', 'Ajoute la page d\'accueil');
  // « retrait » du secret : on lit la clé depuis l'environnement (mais l'ancien commit la contient encore)
  w('config.js', "module.exports = {\n  siteName: 'Club robotique',\n  apiToken: process.env.API_TOKEN,\n};\n");
  run('add', '.'); run('commit', '-q', '-m', 'Retire la clé en dur, lue depuis l\'environnement');
  // archive du dépôt complet (.git inclus)
  cp.execFileSync('zip', ['-q', '-r', path.join(OUT, 'projet-club.zip'), '.'], { cwd: repo });
  fs.rmSync(repo, { recursive: true, force: true });
  fs.writeFileSync(path.join(OUT, 'projet-club-indices.txt'),
    "Le code du site du club, avec son historique Git (.git).\n\n" +
    "Decompresse l'archive, puis dans le dossier :\n" +
    "  git log --oneline        (voir les commits)\n" +
    "  git log -p config.js     (voir toutes les versions du fichier)\n\n" +
    "Une cle d'API a ete ecrite en dur puis « retiree ». Elle reste dans l'historique : c'est le drapeau.\n" +
    "Lecon : retirer un secret dans un nouveau commit ne l'efface pas. Il faut le revoquer et nettoyer l'historique.\n");
})();

/* ═══ CTF supérieur · Métadonnées : le drapeau caché dans l'image ═══
   Le drapeau est écrit dans le champ EXIF « ImageDescription ». Inspection : exiftool. */
(() => {
  // JPEG minimal (1x1) + segment APP1/Exif contenant ImageDescription = drapeau.
  const desc = Buffer.from('CS{exif_raconte_tout}\0', 'ascii');
  // IFD0 avec une entrée : tag 0x010E (ImageDescription), type 2 (ASCII)
  const tiffHeader = Buffer.concat([Buffer.from('II', 'ascii'), le16(0x2a), le32(8)]);
  const count = le16(1);
  const valueOffset = 8 + 2 + 12 + 4; // après l'IFD
  const entry = Buffer.concat([le16(0x010e), le16(2), le32(desc.length), le32(valueOffset)]);
  const nextIfd = le32(0);
  const tiff = Buffer.concat([tiffHeader, count, entry, nextIfd, desc]);
  const exif = Buffer.concat([Buffer.from('Exif\0\0', 'ascii'), tiff]);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), be16(exif.length + 2), exif]);
  // image JPEG 1x1 noire, minimale mais valide
  const soi = Buffer.from([0xff, 0xd8]);
  const dqt = Buffer.from([0xff, 0xdb, 0x00, 0x43, 0x00, ...Array(64).fill(0x10)]);
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x11, 0x00]);
  const dht = Buffer.from([0xff, 0xc4, 0x00, 0x14, 0x00, 0x01, ...Array(16).fill(0x00), 0x00]);
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xd2, 0xcf, 0x20]);
  const eoi = Buffer.from([0xff, 0xd9]);
  fs.writeFileSync(path.join(OUT, 'photo-sortie.jpg'), Buffer.concat([soi, app1, dqt, sof, dht, sos, eoi]));
  fs.writeFileSync(path.join(OUT, 'photo-sortie-indices.txt'),
    "Une photo publiee par un compte. Les images contiennent souvent des metadonnees (EXIF) :\n" +
    "appareil, date, parfois position GPS, et des champs texte.\n\n" +
    "Inspecte-la :\n" +
    "  exiftool photo-sortie.jpg\n" +
    "ou, sans rien installer, un visualiseur de metadonnees EXIF en ligne.\n\n" +
    "Le drapeau est dans un des champs texte.\n" +
    "Lecon : verifie ce que tes photos revelent avant de les publier.\n");
})();

console.log('Fichiers CTF generes dans public/ctf/ :', fs.readdirSync(OUT).join(', '));
