'use strict';
// Cohérence des TP : chaque réponse attendue est recalculée à partir des fichiers fournis aux élèves
// (captures, journaux, configurations), puis soumise au correcteur automatique.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const labs = require('../labs');

const DIR = path.join(__dirname, '..', 'public', 'labs');
const txt = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const Q = (id, i) => { const l = labs.byId.get(id); assert.ok(l, id); return l.questions[i]; };
const ok = (id, i, value) => assert.ok(labs.checkAnswer(Q(id, i), value), `${id} q${i + 1} : « ${value} » refusé`);
const count = (arr, v) => arr.filter(x => x === v).length;

// Lecture minimale d'un fichier pcap (Ethernet / IPv4 / TCP-UDP)
function pcap(f) {
  const b = fs.readFileSync(path.join(DIR, f)); const out = []; let o = 24;
  while (o < b.length) {
    const len = b.readUInt32LE(o + 8); const p = b.subarray(o + 16, o + 16 + len); o += 16 + len;
    const ip = p.subarray(14), proto = ip[9], ihl = (ip[0] & 15) * 4, src = [...ip.subarray(12, 16)].join('.'), dst = [...ip.subarray(16, 20)].join('.'), l4 = ip.subarray(ihl);
    const pk = { proto, src, dst, sport: l4.readUInt16BE(0), dport: l4.readUInt16BE(2) };
    if (proto === 6) { pk.flags = l4[13]; pk.payload = l4.subarray((l4[12] >> 4) * 4).toString('latin1'); }
    if (proto === 17) pk.payload = l4.subarray(8);
    out.push(pk);
  }
  return out;
}
function dnsQName(buf) { const parts = []; let o = 12; while (buf[o]) { parts.push(buf.subarray(o + 1, o + 1 + buf[o]).toString()); o += buf[o] + 1; } return parts.join('.'); }

test('TP lycée Wireshark DNS/HTTP : réponses cohérentes avec la capture', () => {
  const P = pcap('tp-l-dns-web.pcap');
  const q = P.find(p => p.proto === 17 && p.dport === 53), r = P.find(p => p.proto === 17 && p.sport === 53);
  ok('tp-l-wireshark-dns', 0, dnsQName(q.payload));
  ok('tp-l-wireshark-dns', 1, [...r.payload.subarray(r.payload.length - 4)].join('.'));
  ok('tp-l-wireshark-dns', 3, q.dport);
  const resp = P.find(p => p.proto === 6 && /^HTTP\/1\.1 /.test(p.payload || ''));
  ok('tp-l-wireshark-dns', 4, Number(resp.payload.split(' ')[1]));
});

test('TP lycée Linux et hameçonnage : réponses présentes dans les fichiers', () => {
  const t = txt('tp-l-linux-terminal.txt');
  ok('tp-l-linux', 0, t.match(/\$ pwd\n(.+)/)[1]);
  ok('tp-l-linux', 1, t.match(/-rwx\S+ .* (\S+)\n/)[1]);
  ok('tp-l-linux', 2, t.match(/-rw-rw-rw- .* (\S+)\n/)[1]);
  const e = txt('tp-l-courriel-suspect.eml');
  ok('tp-l-phishing', 0, e.match(/Return-Path: <[^@]+@([^>]+)>/)[1]);
  ok('tp-l-phishing', 1, e.match(/spf=(\w+)/)[1]);
  ok('tp-l-phishing', 2, e.match(/href="https?:\/\/([^/"]+)/)[1]);
});

test('TP Nmap, journal Nginx et dig : réponses recalculées', () => {
  const n = txt('tp-nmap-labo.txt');
  ok('tp-s-nmap', 0, Number(n.match(/\((\d+) hosts up\)/)[1]));
  const telnetHost = n.split('Nmap scan report for ').find(b => /23\/tcp\s+open\s+telnet/.test(b));
  ok('tp-s-nmap', 1, telnetHost.match(/\(([\d.]+)\)/)[1]);
  ok('tp-s-nmap', 3, Number(n.match(/(\d+)\/tcp\s+open\s+mysql/)[1]));

  const L = txt('tp-nginx-access.log').trim().split('\n').map(l => { const m = l.match(/^(\S+) .*" (\d{3}) \d+ "[^"]*" "([^"]*)"$/); return { ip: m[1], st: +m[2], ua: m[3] }; });
  const c404 = {}; L.filter(x => x.st === 404).forEach(x => c404[x.ip] = (c404[x.ip] || 0) + 1);
  const top = Object.entries(c404).sort((a, b) => b[1] - a[1])[0];
  ok('tp-s-logs-web', 0, top[0]); ok('tp-s-logs-web', 1, top[1]);
  assert.ok(L.filter(x => x.ip === top[0]).every(x => /Nikto/.test(x.ua)));
  ok('tp-s-logs-web', 4, L.filter(x => x.st === 401).length);

  const d = txt('tp-dig.txt');
  ok('tp-s-dig', 0, Number(d.match(/^lycee\.example\.\s+(\d+)\s+IN\s+A\s/m)[1]));
  ok('tp-s-dig', 3, d.match(/p=(\w+)/)[1]);
  ok('tp-s-dig', 4, (d.match(/IN\s+NS\s/g) || []).length);
});

test('TP Wireshark scan de ports : réponses recalculées depuis la capture', () => {
  const P = pcap('tp-wireshark-scan.pcap').filter(p => p.proto === 6);
  const syn = P.filter(p => p.flags === 0x02), synack = P.filter(p => p.flags === 0x12);
  ok('tp-s-wireshark-scan', 0, syn[0].src);
  ok('tp-s-wireshark-scan', 1, new Set(syn.map(p => p.dport)).size);
  ok('tp-s-wireshark-scan', 2, synack.length);
  assert.ok(synack.some(p => p.sport === 443) && !synack.some(p => p.sport === 3306 || p.sport === 23));
  // après chaque SYN, ACK le scanner répond RST : scan semi-ouvert
  assert.equal(P.filter(p => p.flags === 0x04 && p.src === syn[0].src).length, synack.length);
});

test('TP SSH, nftables, OpenSSL, Fail2ban, Lynis, ZAP : réponses recalculées', () => {
  ok('tp-s-ssh', 2, Number(txt('tp-sshd_config').match(/^MaxAuthTries (\d+)/m)[1]));
  const nft = txt('tp-nft-ruleset.txt');
  ok('tp-s-nftables', 0, nft.match(/hook input priority filter; policy (\w+);/)[1]);
  const ss = txt('tp-ss-ecoute.txt');
  assert.ok(/0\.0\.0\.0:3306 .*mariadbd/.test(ss) && /0\.0\.0\.0:8080 .*node/.test(ss));

  const c = txt('tp-certificat.txt');
  ok('tp-s-openssl', 0, Number(c.match(/Public-Key: \((\d+) bit\)/)[1]));
  assert.ok(!/DNS:mail\.lycee\.example/.test(c));
  ok('tp-s-openssl', 2, c.match(/New, (TLSv[\d.]+),/)[1]);
  ok('tp-s-openssl', 4, c.match(/Signature Algorithm: (\S+)/)[1]);

  const j = txt('tp-jail.local'), f2b = txt('tp-fail2ban.log');
  ok('tp-s-fail2ban', 0, Number(j.match(/maxretry\s*=\s*(\d+)/)[1]));
  ok('tp-s-fail2ban', 1, Number(j.match(/bantime\s*=\s*(\d+)/)[1]));
  const bans = [...f2b.matchAll(/\] Ban (\S+)/g)].map(m => m[1]);
  ok('tp-s-fail2ban', 2, new Set(bans).size);
  ok('tp-s-fail2ban', 3, bans.find(ip => count(bans, ip) === 2));
  ok('tp-s-fail2ban', 4, f2b.match(/\[(nginx-[\w-]+)\] Ban/)[1]);

  const ly = txt('tp-lynis-rapport.txt');
  ok('tp-s-lynis', 0, Number(ly.match(/Hardening index : (\d+)/)[1]));
  ok('tp-s-lynis', 1, Number(ly.match(/Warnings \((\d+)\)/)[1]));
  ok('tp-s-lynis', 2, ly.match(/Root can directly login via SSH \[([A-Z]+-\d+)\]/)[1]);

  ok('tp-s-zap', 0, Number(txt('tp-zap-rapport.txt').match(/^Medium\s+(\d+)/m)[1]));
});

test('TP reverse proxy, Suricata, Docker, WireGuard : réponses recalculées', () => {
  const rp = txt('tp-nginx-reverse-proxy.conf');
  ok('tp-s-reverse-proxy', 0, Number(rp.match(/proxy_pass http:\/\/127\.0\.0\.1:(\d+)/)[1]));
  assert.ok(/ssl_protocols TLSv1 /.test(rp));

  const ev = txt('tp-suricata-eve.json').trim().split('\n').map(JSON.parse);
  ok('tp-s-suricata', 0, ev.length);
  const sids = ev.map(e => e.alert.signature_id), topSid = [...new Set(sids)].sort((a, b) => count(sids, b) - count(sids, a))[0];
  ok('tp-s-suricata', 1, topSid);
  ok('tp-s-suricata', 2, ev.filter(e => e.alert.severity === 1).length);
  ok('tp-s-suricata', 3, ev.find(e => /Nikto/.test(e.alert.signature)).src_ip);
  assert.ok(txt('tp-suricata-local.rules').split('\n').filter(l => l && !l.startsWith('#')).every(l => l.startsWith('alert ')));

  const dc = txt('tp-docker-compose.yml');
  assert.ok(/privileged: true/.test(dc) && /docker\.sock/.test(dc));
  ok('tp-s-docker', 3, Number(txt('tp-trivy-resume.txt').match(/CRITICAL: (\d+)/)[1]));
  ok('tp-s-docker', 5, Number(dc.match(/"(\d+):5432"/)[1]));
  assert.ok(!/^USER /m.test(txt('tp-Dockerfile')));

  const a = txt('tp-wg-siteA.conf'), b = txt('tp-wg-siteB.conf');
  ok('tp-s-wireguard', 0, Number(a.match(/ListenPort = (\d+)/)[1]));
  ok('tp-s-wireguard', 2, b.match(/Address = ([\d.]+)/)[1]);
  const lanA = a.match(/réseau local ([\d.\/]+)/)[1], allowedB = b.match(/AllowedIPs = (.+)/)[1].split(/,\s*/);
  const wrong = allowedB.find(n => !n.endsWith('/32') && n !== lanA);
  ok('tp-s-wireguard', 3, wrong); ok('tp-s-wireguard', 4, lanA);
});

test('TP investigation : chronologie recalculée depuis les pièces', () => {
  const auth = txt('tp-incident-auth.log');
  const fails = auth.split('\n').filter(l => /Failed password for deploy from 198\.51\.100\.66/.test(l));
  ok('tp-s-forensique', 2, fails.length);
  const acc = auth.split('\n').find(l => /Accepted password for (\S+) from (\S+)/.test(l));
  const [, user, from] = acc.match(/Accepted password for (\S+) from (\S+)/);
  ok('tp-s-forensique', 0, user); ok('tp-s-forensique', 1, from);
  ok('tp-s-forensique', 3, acc.split(' ')[2]);
  ok('tp-s-forensique', 4, txt('tp-incident-bash_history.txt').match(/-O (\S+)/)[1]);
  assert.ok(/^\*\/5 \* \* \* \* \/tmp\/\.maj\.sh/m.test(txt('tp-incident-crontab.txt')));
  assert.ok(/deploy\.txt HTTP\/1\.1" 200/.test(txt('tp-incident-access.log')) && /Compte de déploiement : deploy/.test(txt('tp-incident-deploy.txt')));
});

test('TP : trois niveaux, au moins 15 TP ajoutés, aucun fichier manquant', () => {
  assert.ok(labs.LABS.length >= 21);
  for (const l of labs.LABS) {
    assert.ok([1, 2, 3].includes(l.niveau), l.id + ' : niveau invalide');
    for (const f of l.files || []) assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', f.src)), l.id + ' : fichier manquant ' + f.src);
    for (const f of l.figures || []) assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', f.src)), l.id + ' : figure manquante ' + f.src);
  }
  assert.ok(new Set(labs.LABS.filter(l => l.level === 'superieur').map(l => l.niveau)).size === 3);
});
