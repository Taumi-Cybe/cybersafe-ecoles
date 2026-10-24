'use strict';
// Génère les fichiers de données téléchargeables des TP dans public/labs/.
// Tout est fictif et défensif : adresses des plages de documentation (RFC 5737), aucune cible réelle.
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'public', 'labs');
fs.mkdirSync(OUT, { recursive: true });

/* ───────── Écriture d'un fichier .pcap (format libpcap classique) ─────────
   Ethernet II + IPv4 + TCP (+ charge utile). Les sommes de contrôle sont à 0 :
   Wireshark affiche la trame normalement (vérification désactivée par défaut). */
const be16 = n => Buffer.from([n >> 8 & 255, n & 255]);
const be32 = n => Buffer.from([n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]);
const le16 = n => Buffer.from([n & 255, n >> 8 & 255]);
const le32 = n => Buffer.from([n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24 & 255]);
const mac = s => Buffer.from(s.split(':').map(h => parseInt(h, 16)));
const ip = s => Buffer.from(s.split('.').map(Number));

function eth(dst, src, payload) { return Buffer.concat([mac(dst), mac(src), be16(0x0800), payload]); }
function ipv4(src, dst, proto, payload) {
  const total = 20 + payload.length;
  // 0x45 version/IHL · DSCP · longueur totale · identification · flags(0x4000=DF) · TTL 0x40 · protocole · somme 0 · src · dst (20 octets)
  const h = Buffer.concat([Buffer.from([0x45, 0x00]), be16(total), be16(1 + (Math.random() * 0xfffe | 0)), be16(0x4000), Buffer.from([0x40, proto]), be16(0), ip(src), ip(dst)]);
  return Buffer.concat([h, payload]);
}
function tcp(sport, dport, seq, ack, flags, payload = Buffer.alloc(0)) {
  // offset 5 (20 octets), fenêtre 64240
  const h = Buffer.concat([be16(sport), be16(dport), be32(seq), be32(ack), Buffer.from([0x50, flags]), be16(64240), be16(0), be16(0)]);
  return Buffer.concat([h, payload]);
}
const FLAG = { SYN: 0x02, ACK: 0x10, PSH: 0x18, FIN: 0x11, RST: 0x04 };
function writePcap(file, packets) {
  const parts = [Buffer.concat([le32(0xa1b2c3d4), le16(2), le16(4), le32(0), le32(0), le32(65535), le32(1)])]; // en-tête global, link type 1 = Ethernet
  let t = 1_730_000_000;   // base de temps (époque fictive, octobre 2026 approx.)
  for (const p of packets) {
    t += 0.001 + Math.random() * 0.4;
    const sec = Math.floor(t), usec = Math.floor((t - sec) * 1e6);
    parts.push(Buffer.concat([le32(sec), le32(usec), le32(p.length), le32(p.length)]), p);
  }
  fs.writeFileSync(path.join(OUT, file), Buffer.concat(parts));
}

// TP Wireshark : une série de connexions, dont des tentatives répétées sur /login.php depuis une seule IP.
(() => {
  const CLIENT = 'ca:fe:11:22:33:44', SRV = 'de:ad:be:ef:00:10', ATT = 'ca:fe:99:88:77:66';
  const srvIP = '192.0.2.10', okIP = '198.51.100.9', atkIP = '203.0.113.42';
  const http = s => Buffer.from(s, 'ascii');
  const pkts = [];
  // trafic légitime (TLS simulé par une connexion 443 établie)
  pkts.push(eth(SRV, CLIENT, ipv4(okIP, srvIP, 6, tcp(51530, 443, 1000, 0, FLAG.SYN))));
  pkts.push(eth(CLIENT, SRV, ipv4(srvIP, okIP, 6, tcp(443, 51530, 5000, 1001, FLAG.SYN | FLAG.ACK))));
  pkts.push(eth(SRV, CLIENT, ipv4(okIP, srvIP, 6, tcp(51530, 443, 1001, 5001, FLAG.ACK))));
  // attaque : de nombreuses requêtes POST /login.php avec des mots de passe différents, depuis atkIP
  let seq = 2000;
  const tries = ['Automne2026', 'Password1', 'azerty123', 'admin', 'Soleil2026', 'Intranet!', '123456', 'bonjour'];
  tries.forEach((pw, i) => {
    const sp = 40000 + i;
    pkts.push(eth(SRV, ATT, ipv4(atkIP, srvIP, 6, tcp(sp, 80, seq, 0, FLAG.SYN))));
    pkts.push(eth(ATT, SRV, ipv4(srvIP, atkIP, 6, tcp(80, sp, 9000 + i, seq + 1, FLAG.SYN | FLAG.ACK))));
    const body = `user=admin&password=${pw}`;
    const req = http(`POST /login.php HTTP/1.1\r\nHost: intranet.exemple\r\nUser-Agent: python-requests/2.31\r\nContent-Type: application/x-www-form-urlencoded\r\nContent-Length: ${body.length}\r\n\r\n${body}`);
    pkts.push(eth(SRV, ATT, ipv4(atkIP, srvIP, 6, tcp(sp, 80, seq + 1, 9001 + i, FLAG.PSH | FLAG.ACK, req))));
    const resp = http('HTTP/1.1 401 Unauthorized\r\nContent-Length: 13\r\n\r\nLogin refuse.');
    pkts.push(eth(ATT, SRV, ipv4(srvIP, atkIP, 6, tcp(80, sp, 9001 + i, seq + 1 + req.length, FLAG.PSH | FLAG.ACK, resp))));
    seq += 200;
  });
  writePcap('tp-wireshark-intranet.pcap', pkts);
  // export texte (pour qui n'a pas encore installé Wireshark)
  const lines = ['N°;Temps;Source;Destination;Proto;Info'];
  let n = 1, tt = 2.0;
  const push = (s, d, p, info) => lines.push(`${n++};${(tt += 0.3 + Math.random() * .3).toFixed(3)};${s};${d};${p};${info}`);
  push(okIP, srvIP, 'TCP', '51530 → 443 [SYN]'); push(srvIP, okIP, 'TCP', '443 → 51530 [SYN, ACK]'); push(okIP, srvIP, 'TLSv1.3', 'Client Hello');
  tries.forEach(() => { push(atkIP, srvIP, 'HTTP', 'POST /login.php'); push(srvIP, atkIP, 'HTTP', '401 Unauthorized'); });
  fs.writeFileSync(path.join(OUT, 'tp-wireshark-intranet.csv'), lines.join('\n'));
})();

// TP journaux : journal d'authentification Linux (auth.log) pour analyse défensive.
(() => {
  const L = [];
  const day = 'Mar 14';
  const add = (t, msg) => L.push(`${day} ${t} srv-intranet sshd[${1000 + (Math.random() * 8000 | 0)}]: ${msg}`);
  add('08:02:11', 'Accepted password for mlefort from 192.0.2.50 port 52110 ssh2');
  // rafale d'échecs depuis une IP
  const times = ['03:41:02', '03:41:33', '03:42:05', '03:42:41', '03:43:12', '03:43:48', '03:44:20', '03:44:59', '03:45:30', '03:46:04', '03:46:52'];
  times.forEach(t => add(t, 'Failed password for admin from 198.51.100.23 port 40522 ssh2'));
  add('03:47:10', 'Accepted password for admin from 198.51.100.23 port 40522 ssh2');
  add('09:15:03', 'Failed password for invalid user test from 192.0.2.61 port 33180 ssh2');
  add('09:15:20', 'Accepted password for jdurand from 192.0.2.61 port 33182 ssh2');
  L.sort();
  fs.writeFileSync(path.join(OUT, 'tp-linux-auth.log'), L.join('\n') + '\n');
})();

// TP CyberChef : une donnée exfiltrée, encodée en plusieurs couches (Base64 puis hexadécimal).
(() => {
  const secret = 'Exfiltration detectee : compte=svc-sauvegarde hote=192.0.2.77 CS{journal_a_surveiller}';
  const hex = Buffer.from(secret, 'utf8').toString('hex');
  const b64 = Buffer.from(hex, 'utf8').toString('base64');
  fs.writeFileSync(path.join(OUT, 'tp-cyberchef-donnee.txt'),
    "Donnée interceptée dans le trafic sortant d'un poste.\nElle a été encodée deux fois pour passer les filtres. Décode-la (sans rien installer : outil CyberChef en ligne, ou la boîte à outils des défis).\n\n" + b64 + '\n');
})();

// TP Packet Tracer : table d'adressage et plan (le .pkt se construit dans le logiciel).
(() => {
  const rows = [
    'Équipement;Interface;Adresse IP;Masque;Passerelle;VLAN',
    'SW-Élèves;VLAN10;10.10.0.2;255.255.255.0;10.10.0.1;10',
    'SW-Personnels;VLAN20;10.20.0.2;255.255.255.0;10.20.0.1;20',
    'Routeur;G0/0.10;10.10.0.1;255.255.255.0;—;10',
    'Routeur;G0/0.20;10.20.0.1;255.255.255.0;—;20',
    'Routeur;G0/1;203.0.113.2;255.255.255.252;203.0.113.1;—',
    'PC-Élève-1;Fa0;10.10.0.11;255.255.255.0;10.10.0.1;10',
    'Poste-Prof;Fa0;10.20.0.21;255.255.255.0;10.20.0.1;20',
    'Serveur-Web;Fa0;192.0.2.10;255.255.255.0;192.0.2.1;DMZ' ];
  fs.writeFileSync(path.join(OUT, 'tp-packettracer-adressage.csv'), rows.join('\n'));
})();

console.log('Fichiers de TP écrits dans public/labs/ :', fs.readdirSync(OUT).join(', '));
