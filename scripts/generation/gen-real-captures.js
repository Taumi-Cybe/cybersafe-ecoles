'use strict';
// VRAIES CAPTURES pour les cours : chaque figure « cap-*.svg » montre la sortie réelle d'un vrai outil,
// exécuté dans un dossier temporaire (git, pytest, bandit, openssl, gpg, curl sur l'application, pandas, scikit-learn,
// SQLite, Node…). Le texte affiché est copié tel quel depuis le terminal ; seule la mise en page est ajoutée.
// Les jeux de données viennent de scikit-learn (vins, cancer du sein : données publiques) ; le journal SSH est un journal d'exemple.
//
// À relancer à la main (pas dans « npm run assets ») : nécessite Python 3 avec pytest, bandit, bcrypt, pandas,
// scikit-learn et matplotlib (pip install pytest bandit bcrypt pandas scikit-learn matplotlib), plus git, openssl, gpg et curl.
//   node scripts/generation/gen-real-captures.js
const fs = require('fs'), os = require('os'), path = require('path'), { execSync, spawn } = require('child_process');
const F = require('./figlib');
const OUT = path.join(__dirname, '..', '..', 'public', 'figures');
const W0 = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-'));
const sh = (cmd, cwd = W0, env = {}) => {
  try { return execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: Object.fromEntries(Object.entries({ ...process.env, NO_COLOR: '1', TERM: 'dumb', COLUMNS: '100', ...env }).filter(([, v]) => v !== undefined)), shell: '/bin/bash' }); }
  catch (e) { return (e.stdout || '') + (e.stderr || ''); }
};
const clean = s => s.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/\r/g, '').replace(/\t/g, '    ').replace(new RegExp(W0.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '~/projet');
const write = (rel, s, dir = W0) => { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); return p; };

// Fenêtre de terminal : [commande, sortie] ; couleurs selon le contenu des lignes.
function term(name, title, blocks, { maxLines = 34, hl = [], ok = [], width = 920, prompt = '$ ' } = {}) {
  const lines = [];
  for (const [cmd, out] of blocks) {
    if (cmd) cmd.split('\n').forEach((c, i) => lines.push({ t: (i ? '> ' : prompt) + c, k: 'cmd' }));
    const o = clean(out).replace(/\n+$/, '');
    if (o) o.split('\n').forEach(t => lines.push({ t, k: 'out' }));
  }
  if (lines.length > maxLines) { const cut = lines.length - maxLines + 1; lines.splice(maxLines - 6, cut, { t: `[… ${cut} lignes masquées …]`, k: 'skip' }); }
  const cw = 7.9, maxC = Math.floor((width - 40) / cw), lh = 20;
  const H = 34 + 22 + lines.length * lh + 12;
  let inner = F.rect(0, 0, width, H - 34, { fill: '#0d1117', stroke: 'none', r: 0 });
  lines.forEach((l, i) => {
    let t = l.t.length > maxC ? l.t.slice(0, maxC - 1) + '…' : l.t;
    let fill = '#c9d4df', weight = 400;
    if (l.k === 'cmd') { fill = '#8fd694'; weight = 600; }
    else if (l.k === 'skip') fill = '#6b7785';
    else if (hl.some(r => r.test(t))) fill = '#ff8a80';
    else if (ok.some(r => r.test(t))) fill = '#8fd694';
    inner += F.text(20, 26 + i * lh, t, { size: 13, mono: true, fill, weight });   
  });
  // Espaces multiples conservés sur chaque texte (xml:space pour les PDF, white-space pour les navigateurs) : colonnes alignées.
  const s = F.svg(width, H, F.win(0, 0, width, H, title, inner, { dark: true }), title).replace(/<text /g, '<text xml:space="preserve" style="white-space:pre" ');
  fs.writeFileSync(path.join(OUT, name + '.svg'), s);
  console.log('✓', name, lines.length, 'lignes');
}

/* ── Git : historique, branche et fusion ── */
function git() {
  const d = path.join(W0, 'site-bde'); fs.mkdirSync(d);
  const env = { GIT_AUTHOR_NAME: 'Awa Traoré', GIT_AUTHOR_EMAIL: 'awa@exemple.ci', GIT_COMMITTER_NAME: 'Awa Traoré', GIT_COMMITTER_EMAIL: 'awa@exemple.ci' };
  const g = (c, e = {}) => sh(c, d, { ...env, ...e });
  g('git init -q -b main');
  write('index.html', '<h1>BDE</h1>\n', d); g('git add . && git commit -qm "Page d\'accueil du BDE"');
  write('style.css', 'body{font-family:sans-serif}\n', d); g('git add . && git commit -qm "Ajoute la feuille de style"');
  g('git switch -qc inscription');
  write('inscription.html', '<form>…</form>\n', d); g('git add . && git commit -qm "Formulaire d\'inscription"', { GIT_AUTHOR_NAME: 'Jean-Marc Yao', GIT_COMMITTER_NAME: 'Jean-Marc Yao' });
  write('inscription.js', 'validate()\n', d); g('git add . && git commit -qm "Valide l\'e-mail avant envoi"', { GIT_AUTHOR_NAME: 'Jean-Marc Yao', GIT_COMMITTER_NAME: 'Jean-Marc Yao' });
  g('git switch -q main');
  write('index.html', '<h1>BDE du lycée</h1>\n', d); g('git add . && git commit -qm "Corrige le titre"');
  const merge = g('git merge --no-edit inscription -m "Fusionne la branche inscription"');
  write('index.html', '<h1>BDE du lycée</h1>\n<a href="inscription.html">S\'inscrire</a>\n', d);
  term('cap-git', 'Terminal — git dans le projet site-bde', [
    ['git status', g('git status')],
    ['git log --oneline --graph --all', g('git log --oneline --graph --all --format="%h %s (%an)"')],
    ['git diff --stat', g('git diff --stat')]
  ], { ok: [/Merge|Fusionne/], hl: [/modified|modifié/] });
  return merge;
}

/* ── pytest : un test qui échoue, comme en vrai ── */
function pytest() {
  const d = path.join(W0, 'notes'); fs.mkdirSync(d);
  write('moyenne.py', `def moyenne(notes):
    """Moyenne sur 20, arrondie au dixième ; liste vide -> None."""
    if not notes:
        return None
    return round(sum(notes) / len(notes), 1)

def mention(m):
    if m >= 16: return "Très bien"
    if m >= 14: return "Bien"
    if m > 12: return "Assez bien"
    return "Passable" if m >= 10 else "Insuffisant"
`, d);
  write('test_moyenne.py', `from moyenne import moyenne, mention

def test_moyenne_simple():
    assert moyenne([12, 14, 16]) == 14.0

def test_liste_vide():
    assert moyenne([]) is None

def test_arrondi():
    assert moyenne([10, 11, 11]) == 10.7

def test_mention_limite():
    assert mention(12) == "Assez bien"
`, d);
  term('cap-pytest', 'Terminal — pytest sur le module moyenne.py', [['python3 -m pytest -q', sh('python3 -m pytest -q -p no:cacheprovider --no-header 2>&1', d)]],
    { hl: [/FAILED|Error|assert |^E /], ok: [/passed/] });
}

/* ── bandit : analyse de sécurité d'un code Python vulnérable ── */
function bandit() {
  const d = path.join(W0, 'api'); fs.mkdirSync(d);
  write('app.py', `import hashlib, sqlite3, subprocess

DB_PASSWORD = "admin2024"

def connexion(login, mdp):
    db = sqlite3.connect("ecole.db")
    q = "SELECT * FROM users WHERE login='" + login + "'"
    user = db.execute(q).fetchone()
    return user and user[2] == hashlib.md5(mdp.encode()).hexdigest()

def ping(hote):
    return subprocess.run("ping -c 1 " + hote, shell=True)
`, d);
  const out = sh('python3 -m bandit -q -f custom --msg-template "{relpath}:{line}  [{severity}/{confidence}] {test_id} {msg}" app.py 2>&1', d);
  term('cap-bandit', 'Terminal — bandit, analyse de sécurité du code', [['bandit -f custom app.py', out]], { hl: [/HIGH/], width: 980 });
}

/* ── openssl : certificat TLS inspecté ── */
function openssl() {
  const d = path.join(W0, 'tls'); fs.mkdirSync(d);
  sh('openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout cle.pem -out cert.pem -days 90 -subj "/C=CI/O=Lycee Exemple/CN=intranet.lycee-exemple.ci" -addext "subjectAltName=DNS:intranet.lycee-exemple.ci,DNS:www.lycee-exemple.ci" 2>&1', d);
  term('cap-openssl', 'Terminal — openssl, lecture d\'un certificat', [
    ['openssl x509 -in cert.pem -noout -subject -issuer -dates', sh('openssl x509 -in cert.pem -noout -subject -issuer -dates', d)],
    ['openssl x509 -in cert.pem -noout -ext subjectAltName', sh('openssl x509 -in cert.pem -noout -ext subjectAltName', d)],
    ['openssl x509 -in cert.pem -noout -fingerprint -sha256', sh('openssl x509 -in cert.pem -noout -fingerprint -sha256', d)],
    ['openssl verify cert.pem', sh('openssl verify cert.pem 2>&1', d)]
  ], { hl: [/error|self-signed/i], ok: [/notAfter/] });
}

/* ── Empreintes : intégrité d'un fichier ── */
function hashes() {
  const d = path.join(W0, 'integrite'); fs.mkdirSync(d);
  write('bulletin-T1.pdf', 'Bulletin T1 — moyenne 13,5\n', d); write('releve.csv', 'eleve;note\nawa;14\n', d);
  const a = sh('sha256sum bulletin-T1.pdf releve.csv | tee empreintes.sha256', d);
  const b = sh('sha256sum -c empreintes.sha256', d);
  write('bulletin-T1.pdf', 'Bulletin T1 — moyenne 18,5\n', d);
  const c = sh('sha256sum -c empreintes.sha256 2>&1', d);
  term('cap-sha256', 'Terminal — vérifier l\'intégrité avec sha256sum', [
    ['sha256sum bulletin-T1.pdf releve.csv | tee empreintes.sha256', a], ['sha256sum -c empreintes.sha256', b],
    ['# quelqu\'un modifie la moyenne dans le bulletin…', ''], ['sha256sum -c empreintes.sha256', c]
  ], { hl: [/FAILED|WARNING|ÉCHEC|ATTENTION/], ok: [/: OK$|: Réussi/] });
}

/* ── Mots de passe : bcrypt (sel, coût) ── */
function bcrypt() {
  const py = `import bcrypt, time
mdp = b"Soleil-Abidjan-2026"
for i in range(2):
    h = bcrypt.hashpw(mdp, bcrypt.gensalt(rounds=12))
    print("hash", i + 1, ":", h.decode())
print("vérif bon mot de passe   :", bcrypt.checkpw(mdp, h))
print("vérif mauvais mot de passe :", bcrypt.checkpw(b"soleil-abidjan-2026", h))
for r in (10, 12, 14):
    t = time.perf_counter(); bcrypt.hashpw(mdp, bcrypt.gensalt(rounds=r))
    print(f"coût {r} : {1000*(time.perf_counter()-t):.0f} ms par essai")
`;
  write('hachage.py', py);
  term('cap-bcrypt', 'Terminal — Python, hacher un mot de passe avec bcrypt', [['python3 hachage.py', sh('python3 hachage.py')]], { hl: [/False/], ok: [/True/] });
}

/* ── Journaux : repérer une attaque par force brute (journal d'exemple) ── */
function authlog() {
  const ips = { '197.149.90.12': 46, '41.207.44.3': 3, '102.67.11.208': 19 };
  const users = ['root', 'admin', 'test', 'oracle', 'ubuntu'];
  const L = []; let s = 8 * 3600;
  const ts = x => `Oct 21 ${String(Math.floor(x / 3600)).padStart(2, '0')}:${String(Math.floor(x / 60) % 60).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  for (const [ip, n] of Object.entries(ips)) for (let i = 0; i < n; i++) { s += 7; L.push(`${ts(s)} srv-notes sshd[${2100 + L.length}]: Failed password for ${i % 3 ? 'invalid user ' : ''}${users[i % users.length]} from ${ip} port ${40000 + i * 13} ssh2`); }
  L.push(`${ts(s + 40)} srv-notes sshd[2301]: Accepted publickey for kone from 41.207.44.3 port 51022 ssh2`);
  L.push(`${ts(s + 95)} srv-notes sshd[2340]: Accepted password for admin from 102.67.11.208 port 60212 ssh2`);
  L.sort(); write('auth.log', L.join('\n') + '\n');
  term('cap-authlog', 'Terminal — analyser /var/log/auth.log (journal d\'exemple)', [
    ['grep -c "Failed password" auth.log', sh('grep -c "Failed password" auth.log')],
    ['grep "Failed password" auth.log | grep -oE "from [0-9.]+" \\\n  | sort | uniq -c | sort -rn', sh('grep "Failed password" auth.log | grep -oE "from [0-9.]+" | sort | uniq -c | sort -rn')],
    ['grep "Accepted" auth.log', sh('grep "Accepted" auth.log')]
  ], { hl: [/Accepted password for admin/, /^\s+46 /] });
}

/* ── curl : en-têtes de sécurité et API de l'application CyberSafe elle-même ── */
async function curl() {
  const port = 48000 + Math.floor(Math.random() * 1000);
  const p = spawn(process.execPath, ['-e', `const {createApp}=require('${path.join(__dirname, '..', '..', 'server', 'index.js').replace(/\\/g, '/')}');const {open}=require('${path.join(__dirname, '..', '..', 'db.js').replace(/\\/g, '/')}');createApp({env:{JWT_SECRET:'x'.repeat(32),UPLOAD_DIR:'${W0}'},db:open(':memory:'),stripe:null}).listen(${port})`], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await new Promise(r => setTimeout(r, 200)); if (!sh(`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:${port}/api/plans`).startsWith('000')) break; }
  const head = sh(`curl -sI http://127.0.0.1:${port}/ | grep -iE "^(HTTP|content-security|strict-transport|x-frame|x-content|referrer|permissions|cross-origin)"`)
    .split('\n').map(l => l.length > 110 ? l.slice(0, 108) + '…' : l).join('\n');
  const login = sh(`curl -s -i -X POST http://127.0.0.1:${port}/api/login -H "Content-Type: application/json" -d '{"email":"awa","password":"mauvais"}' | grep -iE "^HTTP|^content-type|^\\{"`);
  const me = sh(`curl -s -i http://127.0.0.1:${port}/api/me | grep -iE "^HTTP|^\\{"`);
  p.kill();
  term('cap-curl-entetes', 'Terminal — curl, en-têtes de sécurité de l\'application CyberSafe (serveur local)', [[`curl -sI http://localhost:3000/ | grep -iE "security|frame|…"`, head]], { ok: [/^HTTP/], width: 980 });
  term('cap-curl-api', 'Terminal — curl, tester l\'API REST de l\'application CyberSafe', [
    [`curl -i -X POST http://localhost:3000/api/login \\\n  -H "Content-Type: application/json" -d '{"email":"awa","password":"mauvais"}'`, login],
    ['curl -i http://localhost:3000/api/me', me]
  ], { hl: [/^HTTP\/1.1 4/] });
}

/* ── GPG : signer et vérifier un document ── */
function gpg() {
  const home = path.join(W0, 'gnupg'); fs.mkdirSync(home, { mode: 0o700 });
  const env = { GNUPGHOME: home, LANG: 'fr_FR.UTF-8' };
  sh('gpg --batch --pinentry-mode loopback --passphrase "" --quick-gen-key "Direction Lycée Exemple <direction@lycee-exemple.ci>" ed25519 sign 1y 2>&1', W0, env);
  write('resultats-bac-blanc.csv', 'classe;admis\nTle C;31\nTle D;28\n');
  sh('gpg --batch --yes --detach-sign --armor resultats-bac-blanc.csv 2>&1', W0, env);
  const ok = sh('gpg --verify resultats-bac-blanc.csv.asc resultats-bac-blanc.csv 2>&1', W0, env);
  write('resultats-bac-blanc.csv', 'classe;admis\nTle C;39\nTle D;28\n');
  const bad = sh('gpg --verify resultats-bac-blanc.csv.asc resultats-bac-blanc.csv 2>&1', W0, env);
  const keep = s => s.split('\n').filter(l => !/WARNING|AVERTISSEMENT|There is no indication|Rien n'indique|Primary key fingerprint|Empreinte de clef principale|trustdb|marginals needed|depth: \d|^\s*$/.test(l)).join('\n');
  term('cap-gpg', 'Terminal — gpg, signature numérique d\'un fichier', [
    ['gpg --detach-sign --armor resultats-bac-blanc.csv', ''], ['gpg --verify resultats-bac-blanc.csv.asc resultats-bac-blanc.csv', keep(ok)],
    ['# le fichier est modifié après signature…', ''], ['gpg --verify resultats-bac-blanc.csv.asc resultats-bac-blanc.csv', keep(bad)]
  ], { hl: [/BAD|MAUVAISE/], ok: [/Good signature|Bonne signature/] });
}

/* ── pandas : explorer un vrai jeu de données ── */
function pandas() {
  write('explore.py', `import pandas as pd
from sklearn.datasets import load_wine
pd.set_option("display.width", 110); pd.set_option("display.max_columns", 8)
d = load_wine(as_frame=True)
df = d.frame.rename(columns={"alcohol": "alcool", "malic_acid": "acide_malique", "color_intensity": "couleur", "proline": "proline", "target": "cepage"})
df = df[["alcool", "acide_malique", "couleur", "proline", "cepage"]]
print(df.shape)
print(df.head(4))
print(df.isna().sum().sum(), "valeurs manquantes")
print(df.groupby("cepage")[["alcool", "couleur", "proline"]].mean().round(2))
`);
  term('cap-pandas', 'Terminal — Python, pandas sur le jeu de données « vins » (UCI)', [['python3 explore.py', sh('python3 explore.py')]], { width: 940 });
}

/* ── scikit-learn : évaluer un modèle de classification ── */
function sklearn() {
  write('modele.py', `from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, confusion_matrix
X, y = load_breast_cancer(return_X_y=True)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)
m = RandomForestClassifier(n_estimators=200, random_state=42).fit(X_tr, y_tr)
p = m.predict(X_te)
print("Matrice de confusion :")
print(confusion_matrix(y_te, p))
print(classification_report(y_te, p, target_names=["maligne", "bénigne"], digits=3))
`);
  term('cap-sklearn', 'Terminal — scikit-learn, évaluation d\'un classifieur', [['python3 modele.py', sh('python3 modele.py')]], { ok: [/accuracy/] });
}

/* ── matplotlib : un vrai graphique produit par le code ── */
function chart() {
  write('graphe.py', `import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.datasets import load_wine
plt.rcParams["svg.fonttype"] = "none"; plt.rcParams["font.family"] = "DejaVu Sans"
d = load_wine(as_frame=True).frame
fig, ax = plt.subplots(figsize=(8, 4.2), dpi=100)
for c, col in zip(range(3), ["#3466ff", "#f0428f", "#12b07a"]):
    ax.hist(d[d.target == c].alcohol, bins=12, alpha=.65, color=col, label=f"cépage {c}")
ax.set_xlabel("Taux d'alcool (%)"); ax.set_ylabel("Nombre de vins"); ax.set_title("Répartition du taux d'alcool par cépage")
ax.legend(frameon=False); ax.spines[["top", "right"]].set_visible(False)
fig.tight_layout(); fig.savefig("${path.join(OUT, 'cap-matplotlib.svg')}", format="svg")
`);
  const r = sh('python3 graphe.py'); if (r.trim()) console.log(r);
  let s = fs.readFileSync(path.join(OUT, 'cap-matplotlib.svg'), 'utf8').replace(/<\?xml[^>]*>\s*/, '').replace(/<!DOCTYPE[^>]*>\s*/, '').replace(/<metadata>[\s\S]*?<\/metadata>/, '');
  s = s.replace(/<svg ([^>]*)width="([\d.]+)pt" height="([\d.]+)pt"/, (m0, a, w, h) => `<svg ${a}width="${Math.round(w * 4 / 3)}" height="${Math.round(h * 4 / 3)}"`);
  fs.writeFileSync(path.join(OUT, 'cap-matplotlib.svg'), s); console.log('✓ cap-matplotlib');
}

/* ── SQLite : l'effet d'un index, mesuré ── */
function sqlite() {
  write('index.py', `import sqlite3, random, time
random.seed(1)
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, eleve_id INT, matiere TEXT, note REAL)")
db.executemany("INSERT INTO notes (eleve_id, matiere, note) VALUES (?,?,?)",
    [(random.randint(1, 20000), random.choice(["maths", "svt", "info", "anglais"]), random.randint(0, 40) / 2) for _ in range(500000)])
q = "SELECT AVG(note) FROM notes WHERE eleve_id = 4242"
def mesure():
    t = time.perf_counter()
    for _ in range(50): db.execute(q).fetchone()
    return (time.perf_counter() - t) / 50 * 1000
print("sqlite>", "EXPLAIN QUERY PLAN", q, ";")
for r in db.execute("EXPLAIN QUERY PLAN " + q): print("  ", r[3])
print(f"   temps moyen : {mesure():.2f} ms")
print("sqlite> CREATE INDEX idx_notes_eleve ON notes(eleve_id);")
db.execute("CREATE INDEX idx_notes_eleve ON notes(eleve_id)")
print("sqlite>", "EXPLAIN QUERY PLAN", q, ";")
for r in db.execute("EXPLAIN QUERY PLAN " + q): print("  ", r[3])
print(f"   temps moyen : {mesure():.2f} ms")
`);
  term('cap-sqlite-index', 'Terminal — SQLite, 500 000 notes : avec et sans index', [['python3 index.py', sh('python3 index.py')]], { hl: [/SCAN notes$/], ok: [/USING INDEX/] });
}

/* ── node --test : tests automatisés en JavaScript ── */
function nodetest() {
  const d = path.join(W0, 'panier'); fs.mkdirSync(d);
  write('panier.js', `exports.total = (lignes, code) => {
  const brut = lignes.reduce((s, l) => s + l.prix * l.qte, 0);
  const remise = code === 'RENTREE10' ? brut * 0.1 : 0;
  return Math.round(brut - remise);
};
`, d);
  write('panier.test.js', `const test = require('node:test'), assert = require('node:assert/strict');
const { total } = require('./panier');
test('total sans code promo', () => assert.equal(total([{ prix: 2500, qte: 2 }, { prix: 1000, qte: 1 }]), 6000));
test('code RENTREE10 : 10 % de remise', () => assert.equal(total([{ prix: 5000, qte: 1 }], 'RENTREE10'), 4500));
test('quantité négative refusée', () => assert.throws(() => total([{ prix: 5000, qte: -3 }])));
`, d);
  term('cap-node-test', 'Terminal — node --test sur le module panier.js', [['node --test', sh('node --test --test-reporter=spec 2>&1 | grep -vE "^\\s+at |node:internal|^\\s*$|generatedMessage|code:|actual:|expected:|operator:|\\}$"', d)]],
    { hl: [/✖|failing|fail [1-9]/], ok: [/✔|pass [1-9]/] });
}

/* ══════════ Série 2 ══════════ */

/* ── TLS : une vraie poignée de main entre un serveur et un client openssl ── */
async function tls() {
  const d = path.join(W0, 'tls2'); fs.mkdirSync(d);
  sh('openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout ca.key -out ca.pem -days 365 -subj "/C=CI/O=Lycee Exemple/CN=CA interne Lycee Exemple" 2>&1', d);
  sh('openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout srv.key -out srv.csr -subj "/CN=intranet.lycee-exemple.ci" 2>&1', d);
  write('ext.cnf', 'subjectAltName=DNS:intranet.lycee-exemple.ci\nextendedKeyUsage=serverAuth\n', d);
  sh('openssl x509 -req -in srv.csr -CA ca.pem -CAkey ca.key -CAcreateserial -out srv.pem -days 90 -extfile ext.cnf 2>&1', d);
  const port = 44300 + Math.floor(Math.random() * 500);
  const srv = spawn('openssl', ['s_server', '-accept', String(port), '-cert', 'srv.pem', '-key', 'srv.key', '-www', '-tls1_3', '-quiet'], { cwd: d, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1200));
  const ok = sh(`echo | openssl s_client -connect 127.0.0.1:${port} -servername intranet.lycee-exemple.ci -CAfile ca.pem -verify_hostname intranet.lycee-exemple.ci -brief 2>&1`, d);
  const bad = sh(`echo | openssl s_client -connect 127.0.0.1:${port} -servername intranet.lycee-exemple.ci -verify_hostname intranet.lycee-exemple.ci -verify_return_error -brief 2>&1 | head -3`, d);
  const old = sh(`echo | openssl s_client -connect 127.0.0.1:${port} -tls1_2 -brief 2>&1 | head -2`, d);
  srv.kill();
  term('cap-tls', 'Terminal — openssl s_client, poignée de main TLS 1.3', [
    ['openssl s_client -connect intranet:443 -CAfile ca.pem -verify_hostname intranet.lycee-exemple.ci -brief', ok],
    ['# sans l\'autorité interne dans le magasin de confiance :', ''], ['openssl s_client -connect intranet:443 -verify_return_error -brief', bad],
    ['# le serveur n\'accepte que TLS 1.3 : on tente TLS 1.2', ''], ['openssl s_client -connect intranet:443 -tls1_2 -brief', old]
  ], { hl: [/error|alert|fail/i], ok: [/Verification: OK|Protocol version: TLSv1.3/], width: 980 });
}

/* ── Adressage : découper un réseau en sous-réseaux (module ipaddress) ── */
function subnet() {
  write('vlans.py', `import ipaddress
site = ipaddress.ip_network("10.20.0.0/22")
print("Réseau du site :", site, "->", site.num_addresses, "adresses")
besoins = [("VLAN 10 Administration", 120), ("VLAN 20 Pédagogie", 250), ("VLAN 30 Wi-Fi invités", 60), ("VLAN 99 Serveurs", 20)]
libre = [site]
print(f"{'VLAN':<26}{'Besoin':>7}  {'Sous-réseau':<17}{'Passerelle':<14}{'Hôtes':>6}")
for nom, n in sorted(besoins, key=lambda b: -b[1]):
    pref = 32 - (n + 2 - 1).bit_length()
    bloc = next(b for b in libre if b.prefixlen <= pref)
    libre.remove(bloc)
    sous = list(bloc.subnets(new_prefix=pref)); net = sous[0]; libre = sous[1:] + libre
    for x in list(libre):
        pass
    print(f"{nom:<26}{n:>7}  {str(net):<17}{str(next(net.hosts())):<14}{net.num_addresses - 2:>6}")
print("Reste disponible :", ", ".join(str(b) for b in sorted(libre)))
print("10.20.1.77 appartient à", next(str(n) for n in ipaddress.ip_network("10.20.0.0/22").subnets(new_prefix=24) if ipaddress.ip_address("10.20.1.77") in n))
`);
  term('cap-subnet', 'Terminal — Python, plan d\'adressage VLSM d\'un site', [['python3 vlans.py', sh('python3 vlans.py')]], { ok: [/VLAN/] });
}

/* ── Linux : droits, comptes et fichiers sensibles ── */
function linux() {
  const d = path.join(W0, 'srv'); fs.mkdirSync(d);
  sh('id stagiaire >/dev/null 2>&1 || useradd -m -s /bin/bash stagiaire 2>/dev/null; groupadd -f compta 2>/dev/null; usermod -aG compta stagiaire 2>/dev/null');
  write('salaires.csv', 'nom;salaire\n', d); write('deploy.sh', '#!/bin/sh\necho ok\n', d);
  sh('chmod 666 salaires.csv; chmod 777 deploy.sh', d);
  const before = sh('ls -l', d);
  sh('chown root:compta salaires.csv && chmod 640 salaires.csv && chmod 750 deploy.sh', d);
  const after = sh('ls -l', d);
  const deny = sh(`su stagiaire -c "cat ${d}/salaires.csv" 2>&1; su stagiaire -c "echo test >> ${d}/salaires.csv" 2>&1`);
  term('cap-linux-droits', 'Terminal — Debian, droits sur des fichiers sensibles', [
    ['id stagiaire', sh('id stagiaire')], ['ls -l   # avant : tout le monde peut lire et écrire', before],
    ['sudo chown root:compta salaires.csv && sudo chmod 640 salaires.csv && sudo chmod 750 deploy.sh', ''],
    ['ls -l   # après', after], ['su stagiaire -c "cat salaires.csv"; su stagiaire -c "echo test >> salaires.csv"', deny],
    ['ls -l /etc/shadow /etc/passwd', sh('ls -l /etc/shadow /etc/passwd')], ['find /usr/bin -perm -4000 -type f | head -5   # programmes SUID à surveiller', sh('find /usr/bin -perm -4000 -type f | head -5')]
  ], { hl: [/rw-rw-rw-|rwxrwxrwx|Permission denied/], width: 980 });
}

/* ── Cryptographie moderne : AES-256-GCM et signature Ed25519 ── */
function aead() {
  write('chiffre.py', `import os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.exceptions import InvalidTag, InvalidSignature
cle = AESGCM.generate_key(bit_length=256); aes = AESGCM(cle)
nonce = os.urandom(12); msg = b"Virement 250 000 FCFA vers compte 0042"
c = aes.encrypt(nonce, msg, b"id=7781")
print("clé    :", cle.hex()[:32] + "…  (256 bits)")
print("nonce  :", nonce.hex(), "(jamais réutilisé avec la même clé)")
print("chiffré:", c.hex()[:64] + "…", len(c), "octets dont 16 de tag")
print("déchiffré :", aes.decrypt(nonce, c, b"id=7781").decode())
falsifie = bytearray(c); falsifie[10] ^= 0x01
try: aes.decrypt(nonce, bytes(falsifie), b"id=7781")
except InvalidTag: print("1 bit modifié -> InvalidTag : message rejeté")
try: aes.decrypt(nonce, c, b"id=9999")
except InvalidTag: print("en-tête modifié -> InvalidTag : message rejeté")
sk = Ed25519PrivateKey.generate(); pk = sk.public_key()
sig = sk.sign(msg); print("signature Ed25519 :", sig.hex()[:48] + "…", len(sig), "octets")
pk.verify(sig, msg); print("vérification : OK")
try: pk.verify(sig, msg.replace(b"250 000", b"950 000"))
except InvalidSignature: print("montant modifié -> InvalidSignature")
`);
  term('cap-aes-gcm', 'Terminal — Python (cryptography), AES-256-GCM et Ed25519', [['python3 chiffre.py', sh('python3 chiffre.py')]], { hl: [/Invalid/], ok: [/OK|déchiffré/] });
}

/* ── JWT : décoder un jeton de session (sans le valider) ── */
function jwt() {
  write('jeton.py', `import jwt, time, base64, json
secret = "change-moi-dans-le-fichier-.env-32o"
tok = jwt.encode({"sub": "1842", "role": "teacher", "school": 12, "iat": int(time.time()), "exp": int(time.time()) + 3600}, secret, algorithm="HS256")
print("jeton :", tok[:60] + "…")
h, p, s = tok.split(".")
dec = lambda x: json.loads(base64.urlsafe_b64decode(x + "=" * (-len(x) % 4)))
print("en-tête   :", dec(h)); print("contenu   :", dec(p))
print("vérifié   :", jwt.decode(tok, secret, algorithms=["HS256"])["role"])
faux = h + "." + base64.urlsafe_b64encode(json.dumps({**dec(p), "role": "admin"}).encode()).decode().rstrip("=") + "." + s
try: jwt.decode(faux, secret, algorithms=["HS256"])
except jwt.InvalidSignatureError as e: print("role modifié en admin ->", type(e).__name__)
none = base64.urlsafe_b64encode(b'{"alg":"none","typ":"JWT"}').decode().rstrip("=") + "." + p + "."
try: jwt.decode(none, secret, algorithms=["HS256"])
except jwt.InvalidAlgorithmError as e: print("alg=none ->", type(e).__name__)
except jwt.DecodeError as e: print("alg=none ->", type(e).__name__)
`);
  term('cap-jwt', 'Terminal — Python (PyJWT), anatomie et vérification d\'un jeton JWT', [['python3 jeton.py', sh('python3 jeton.py')]], { hl: [/Error|->/], ok: [/vérifié/], width: 980 });
}

/* ── Injection SQL : requête concaténée contre requête paramétrée ── */
function sqli() {
  write('connexion.py', `import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE users(login TEXT, role TEXT); INSERT INTO users VALUES ('awa','student'),('kone','teacher'),('direction','admin');")
saisie = "x' OR '1'='1"
q = f"SELECT login, role FROM users WHERE login = '{saisie}'"
print("Saisie :", saisie)
print("Requête construite :", q)
print("Résultat (concaténation) :", db.execute(q).fetchall())
print("Résultat (paramétrée)    :", db.execute("SELECT login, role FROM users WHERE login = ?", (saisie,)).fetchall())
print("Connexion normale        :", db.execute("SELECT login, role FROM users WHERE login = ?", ("awa",)).fetchall())
`);
  term('cap-sqli', 'Terminal — Python et SQLite, pourquoi paramétrer ses requêtes', [['python3 connexion.py', sh('python3 connexion.py')]], { hl: [/concaténation/], ok: [/paramétrée/] });
}

/* ── Sauvegarde : archive, empreinte, restauration vérifiée ── */
function backup() {
  const d = path.join(W0, 'partage'); fs.mkdirSync(d);
  ['compta/factures-2026.csv', 'rh/contrats.txt', 'direction/budget.xlsx'].forEach((f, i) => write(f, 'données ' + i + '\n'.repeat(200), d));
  const a = sh(`tar czf sauvegarde-$(date +%F).tar.gz -C ${d} . && sha256sum sauvegarde-*.tar.gz | tee sauvegarde.sha256 && tar tzf sauvegarde-*.tar.gz | sort`);
  fs.rmSync(path.join(d, 'compta'), { recursive: true });
  const b = sh(`ls ${d}`);
  const c = sh(`sha256sum -c sauvegarde.sha256 && mkdir -p /tmp/restore-test && tar xzf sauvegarde-*.tar.gz -C /tmp/restore-test ./compta && cp -r /tmp/restore-test/compta ${d}/ && diff -r /tmp/restore-test/compta ${d}/compta && echo "Restauration vérifiée : fichiers identiques" ; rm -rf /tmp/restore-test`);
  term('cap-sauvegarde', 'Terminal — sauvegarder et prouver qu\'on sait restaurer', [
    ['tar czf sauvegarde-$(date +%F).tar.gz -C /srv/partage . && sha256sum … | tee sauvegarde.sha256 && tar tzf …', a],
    ['# incident : le dossier compta est supprimé', ''], ['ls /srv/partage', b],
    ['sha256sum -c sauvegarde.sha256 && tar xzf … ./compta && diff -r …', c]
  ], { ok: [/OK$|vérifiée/] });
}

/* ── Segmentation de clients : k-means sur des données réelles ── */
function kmeans() {
  write('segments.py', `import pandas as pd
from sklearn.datasets import load_wine
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
X, y = load_wine(return_X_y=True)
Xs = StandardScaler().fit_transform(X)
for k in (2, 3, 4, 5):
    km = KMeans(n_clusters=k, n_init=10, random_state=0).fit(Xs)
    print(f"k={k}  inertie={km.inertia_:8.1f}  silhouette={silhouette_score(Xs, km.labels_):.3f}")
km = KMeans(n_clusters=3, n_init=10, random_state=0).fit(Xs)
print("\\nGroupes trouvés (lignes) contre vrais cépages (colonnes) :")
print(pd.crosstab(km.labels_, y, rownames=["groupe"], colnames=["cépage"]))
`);
  term('cap-kmeans', 'Terminal — scikit-learn, segmentation par k-means', [['python3 segments.py', sh('python3 segments.py')]], { ok: [/k=3/] });
}

/* ── Recherche d'information : TF-IDF et similarité cosinus ── */
function tfidf() {
  write('recherche.py', `from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
tickets = [
 "Impossible de me connecter à l'ENT, mot de passe refusé",
 "L'imprimante de la salle 12 n'imprime plus, voyant orange",
 "Mot de passe oublié pour la messagerie, comment le réinitialiser ?",
 "Le Wi-Fi invités ne donne pas d'adresse IP sur mon téléphone",
 "Écran bleu au démarrage du poste du secrétariat",
 "Compte bloqué après plusieurs essais de connexion",
 "Le vidéoprojecteur de l'amphi ne détecte pas le câble HDMI"]
v = TfidfVectorizer(strip_accents="unicode", lowercase=True)
M = v.fit_transform(tickets)
print(M.shape[0], "tickets,", M.shape[1], "termes dans le vocabulaire")
for q in ["je n'arrive plus à me connecter, mot de passe", "pas de réseau wifi sur le portable"]:
    s = cosine_similarity(v.transform([q]), M)[0]
    print("\\nRequête :", q)
    for i in s.argsort()[::-1][:3]: print(f"  {s[i]:.2f}  {tickets[i]}")
`);
  term('cap-tfidf', 'Terminal — scikit-learn, retrouver des tickets similaires (TF-IDF)', [['python3 recherche.py', sh('python3 recherche.py')]], { ok: [/^\s+0\.[3-9]/] , width: 980});
}

/* ── Apprentissage par renforcement : Q-learning sur une grille ── */
function qlearn() {
  write('qlearning.py', `import random
random.seed(3)
G = ["S..#", ".#..", "...X", ".#.B"]   # S départ, B but (+10), X piège (-10), # mur
A = {"↑": (-1, 0), "↓": (1, 0), "←": (0, -1), "→": (0, 1)}
Q = {(r, c, a): 0.0 for r in range(4) for c in range(4) for a in A}
def pas(r, c, a):
    nr, nc = r + A[a][0], c + A[a][1]
    if not (0 <= nr < 4 and 0 <= nc < 4) or G[nr][nc] == "#": nr, nc = r, c
    x = G[nr][nc]; return nr, nc, (10 if x == "B" else -10 if x == "X" else -0.1), x in "BX"
alpha, gamma, eps = 0.5, 0.9, 0.2
for ep in range(1, 501):
    r, c, total, fin = 0, 0, 0, False
    while not fin:
        a = random.choice(list(A)) if random.random() < eps else max(A, key=lambda a: Q[r, c, a])
        nr, nc, rec, fin = pas(r, c, a); total += rec
        Q[r, c, a] += alpha * (rec + gamma * max(Q[nr, nc, b] for b in A) * (not fin) - Q[r, c, a]); r, c = nr, nc
    if ep in (1, 10, 50, 200, 500): print(f"épisode {ep:>3} : récompense {total:6.1f}")
print("\\nPolitique apprise :")
for r in range(4): print("  " + " ".join(G[r][c] if G[r][c] in "#BX" else max(A, key=lambda a: Q[r, c, a]) for c in range(4)))
`);
  term('cap-qlearning', 'Terminal — Python, Q-learning sur une grille', [['python3 qlearning.py', sh('python3 qlearning.py')]], { ok: [/épisode 500/] });
}

/* ── Réseau de neurones : MLP sur les chiffres manuscrits ── */
function mlp() {
  write('mlp.py', `import warnings; warnings.filterwarnings("ignore")
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
X, y = load_digits(return_X_y=True); X = X / 16
Xa, Xt, ya, yt = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)
print("images 8x8 :", X.shape[0], "| entraînement", len(Xa), "| test", len(Xt))
for couches in [(16,), (64,), (128, 64)]:
    m = MLPClassifier(hidden_layer_sizes=couches, max_iter=300, random_state=0).fit(Xa, ya)
    print(f"couches {str(couches):<10} paramètres {sum(w.size for w in m.coefs_) + sum(b.size for b in m.intercepts_):>6}  "
          f"perte finale {m.loss_:.4f}  précision entraînement {m.score(Xa, ya):.3f}  test {m.score(Xt, yt):.3f}")
`);
  term('cap-mlp', 'Terminal — scikit-learn, réseau de neurones sur des chiffres manuscrits', [['python3 mlp.py', sh('python3 mlp.py')]], { width: 1000 });
}

/* ── Optimisation : descente de gradient pas à pas ── */
function gradient() {
  write('gradient.py', `import numpy as np
rng = np.random.default_rng(0)
x = rng.uniform(0, 10, 50); y = 3 * x + 4 + rng.normal(0, 1, 50)    # vraie droite : y = 3x + 4
for lr in (0.001, 0.02, 0.05):
    a = b = 0.0
    print(f"taux d'apprentissage {lr}")
    for it in range(1, 401):
        e = a * x + b - y
        a -= lr * 2 * (e * x).mean(); b -= lr * 2 * e.mean()
        if it in (1, 10, 100, 400): print(f"  itération {it:>3}  a={a:10.4g}  b={b:10.4g}  erreur={np.mean(e**2):10.4g}")
print("moindres carrés (solution exacte) :", np.round(np.polyfit(x, y, 1), 3))
`);
  term('cap-gradient', 'Terminal — NumPy, descente de gradient et choix du pas', [['python3 gradient.py', sh('python3 gradient.py')]], { hl: [/e\+|inf|nan/], ok: [/exacte/] });
}

/* ── Séries temporelles : CO2 de Mauna Loa (données réelles) ── */
function series() {
  write('co2.py', `import statsmodels.api as sm, pandas as pd, numpy as np
s = sm.datasets.co2.load_pandas().data["co2"].resample("MS").mean().interpolate()
print("Relevés mensuels de CO2 (ppm), Mauna Loa :", s.index[0].date(), "->", s.index[-1].date(), "|", len(s), "mois")
print(s.tail(4).round(2).to_string())
train, test = s[:-24], s[-24:]
naif = pd.Series(train.iloc[-1], index=test.index)
saison = pd.Series(train.iloc[-12:].values.tolist() * 2, index=test.index)
tend = saison + (train.iloc[-12:].mean() - train.iloc[-24:-12].mean()) * np.repeat([1, 2], 12)
mae = lambda p: np.abs(p - test).mean()
print("\\nPrévision des 24 derniers mois, erreur absolue moyenne (ppm) :")
print(f"  naïve (dernière valeur)         {mae(naif):.2f}")
print(f"  saisonnière (même mois, an -1)  {mae(saison):.2f}")
print(f"  saisonnière + tendance          {mae(tend):.2f}")
`);
  term('cap-series', 'Terminal — pandas et statsmodels, prévoir une série temporelle', [['python3 co2.py', sh('python3 co2.py')]], { ok: [/tendance/] });
}

/* ── Statistiques : test du khi-deux et intervalle de confiance ── */
function stats() {
  write('tests.py', `import numpy as np
from scipy import stats
# Enquête : accès à un ordinateur personnel selon la filière (effectifs observés)
obs = np.array([[48, 12], [31, 29], [22, 38]])
chi2, p, ddl, att = stats.chi2_contingency(obs)
print("Effectifs observés (oui / non) : Info", obs[0], "| Gestion", obs[1], "| Lettres", obs[2])
print(f"khi-deux = {chi2:.2f}, ddl = {ddl}, p-valeur = {p:.5f}")
print("=> lien significatif au seuil de 5 %" if p < 0.05 else "=> pas de lien démontré")
n, k = 180, 101
lo, hi = stats.binomtest(k, n).proportion_ci(confidence_level=0.95)
print(f"\\nProportion équipée : {k}/{n} = {k/n:.1%}, IC 95 % = [{lo:.1%} ; {hi:.1%}]")
post = stats.beta(1 + k, 1 + n - k)
print(f"Approche bayésienne (a priori uniforme) : moyenne {post.mean():.1%}, intervalle crédible 95 % [{post.ppf(.025):.1%} ; {post.ppf(.975):.1%}]")
print(f"Probabilité a posteriori que la proportion dépasse 50 % : {1 - post.cdf(0.5):.1%}")
`);
  term('cap-stats', 'Terminal — SciPy, test du khi-deux, intervalle de confiance et approche bayésienne', [['python3 tests.py', sh('python3 tests.py')]], { ok: [/significatif/], width: 1000 });
}

/* ── Recommandation : filtrage collaboratif par similarité ── */
function reco() {
  write('reco.py', `import numpy as np, pandas as pd
notes = pd.DataFrame([[5, 4, 0, 1, 0], [4, 5, 1, 0, 0], [0, 1, 5, 4, 5], [1, 0, 4, 5, 4], [5, 0, 0, 1, 1]],
    index=["Awa", "Yao", "Fatou", "Ibrahim", "Koffi"], columns=["Python", "SQL", "Réseaux", "Linux", "Cyber"])
print(notes, "\\n(0 = cours non suivi)")
M = notes.values.astype(float); n = np.linalg.norm(M, axis=0)
sim = pd.DataFrame((M.T @ M) / np.outer(n, n), index=notes.columns, columns=notes.columns).round(2)
print("\\nSimilarité cosinus entre cours :"); print(sim)
u = notes.loc["Koffi"]; vus = u[u > 0].index
score = {c: (sim.loc[c, vus] * u[vus]).sum() / sim.loc[c, vus].sum() for c in notes.columns if u[c] == 0}
print("\\nRecommandations pour Koffi :", {k: round(float(v), 2) for k, v in sorted(score.items(), key=lambda x: -x[1])})
`);
  term('cap-reco', 'Terminal — Python, recommandation par similarité entre cours', [['python3 reco.py', sh('python3 reco.py')]], { ok: [/Recommandations/] });
}

/* ── Algorithmique : la complexité se mesure ── */
function algo() {
  write('complexite.py', `import timeit, random, bisect
for n in (1_000, 10_000, 100_000):
    l = list(range(n)); s = set(l); x = n - 1
    tl = timeit.timeit(lambda: x in l, number=200) / 200 * 1e6
    ts = timeit.timeit(lambda: x in s, number=200) / 200 * 1e6
    tb = timeit.timeit(lambda: bisect.bisect_left(l, x), number=200) / 200 * 1e6
    print(f"n={n:>7}  liste (O(n)) {tl:9.1f} µs   dichotomie (O(log n)) {tb:5.2f} µs   ensemble (O(1)) {ts:5.2f} µs")
def tri_insertion(t):
    t = t[:]
    for i in range(1, len(t)):
        v, j = t[i], i - 1
        while j >= 0 and t[j] > v: t[j + 1] = t[j]; j -= 1
        t[j + 1] = v
    return t
for n in (1000, 2000, 4000):
    d = [random.random() for _ in range(n)]
    print(f"tri par insertion n={n}: {timeit.timeit(lambda: tri_insertion(d), number=1):.3f} s   sorted() : {timeit.timeit(lambda: sorted(d), number=1)*1000:.2f} ms")
`);
  term('cap-algo', 'Terminal — Python, mesurer la complexité', [['python3 complexite.py', sh('python3 complexite.py')]], { width: 1000 });
}

/* ── C : avertissements du compilateur et fuite mémoire détectée par Valgrind ── */
function cprog() {
  const d = path.join(W0, 'c'); fs.mkdirSync(d);
  write('notes.c', `#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    char nom[8];
    int *notes = malloc(5 * sizeof(int));
    strcpy(nom, "Awa");
    for (int i = 0; i < 5; i++) notes[i] = 10 + i;
    int somme = 0;
    for (int i = 0; i < 5; i++) somme += notes[i];
    printf("%s : moyenne %d\\n", nom, somme / 5);
    return 0;   /* oubli : free(notes) */
}
`, d);
  term('cap-c-valgrind', 'Terminal — gcc et Valgrind, programme C sous Linux', [
    ['gcc -Wall -Wextra -g -o notes notes.c && ./notes', sh('gcc -Wall -Wextra -g -o notes notes.c 2>&1 && ./notes', d)],
    ['valgrind --leak-check=full ./notes', sh('valgrind --leak-check=full ./notes 2>&1 | grep -E "definitely lost|at 0x|by 0x|ERROR SUMMARY|in use at exit" | sed -E "s/^==[0-9]+== //" | head -8', d)]
  ], { hl: [/definitely lost: [1-9]|ERROR SUMMARY: [1-9]/], width: 980 });
}

/* ── Java : héritage, polymorphisme et erreur de compilation ── */
function java() {
  const d = path.join(W0, 'java'); fs.mkdirSync(d);
  write('Main.java', `import java.util.List;

abstract class Compte {
    protected final String titulaire; protected double solde;
    Compte(String titulaire, double solde) { this.titulaire = titulaire; this.solde = solde; }
    abstract double frais();
    void retirer(double m) {
        if (m <= 0 || m + frais() > solde) throw new IllegalArgumentException("Retrait refusé pour " + titulaire);
        solde -= m + frais();
    }
    public String toString() { return String.format("%-8s %-14s solde %,10.0f FCFA", titulaire, getClass().getSimpleName(), solde); }
}
class CompteCourant extends Compte { CompteCourant(String t, double s) { super(t, s); } double frais() { return 200; } }
class CompteEpargne extends Compte { CompteEpargne(String t, double s) { super(t, s); } double frais() { return 0; } }

public class Main {
    public static void main(String[] args) {
        List<Compte> comptes = List.of(new CompteCourant("Awa", 50000), new CompteEpargne("Yao", 120000));
        for (Compte c : comptes) c.retirer(10000);
        comptes.forEach(System.out::println);
        try { comptes.get(0).retirer(1_000_000); } catch (IllegalArgumentException e) { System.out.println("Exception : " + e.getMessage()); }
    }
}
`, d);
  write('Faute.java', `class Faute { void f() { Compte c = new Compte("X", 0); } }\n`, d);
  term('cap-java', 'Terminal — javac et java, héritage et polymorphisme', [
    ['javac Main.java && java Main', sh('javac Main.java 2>&1 && java -Dstdout.encoding=UTF-8 Main 2>&1', d, { JAVA_TOOL_OPTIONS: undefined, LANG: 'C.UTF-8' })],
    ['javac Main.java Faute.java   # instancier une classe abstraite ?', sh('javac Main.java Faute.java 2>&1 | head -4', d, { JAVA_TOOL_OPTIONS: undefined, LANG: 'C.UTF-8' })]
  ], { hl: [/error|Exception/], width: 980 });
}

/* ── Charge : tester la tenue d'une API (autocannon, sur l'application locale) ── */
async function charge() {
  const port = 49000 + Math.floor(Math.random() * 500);
  const p = spawn(process.execPath, ['-e', `const {createApp}=require('${path.join(__dirname, '..', '..', 'server', 'index.js').replace(/\\/g, '/')}');const {open}=require('${path.join(__dirname, '..', '..', 'db.js').replace(/\\/g, '/')}');createApp({env:{JWT_SECRET:'x'.repeat(32),UPLOAD_DIR:'${W0}'},db:open(':memory:'),stripe:null}).listen(${port})`], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await new Promise(r => setTimeout(r, 200)); if (!sh(`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:${port}/api/plans`).startsWith('000')) break; }
  const out = sh(`npx -y autocannon@8.0.0 -c 50 -d 8 http://127.0.0.1:${port}/api/plans 2>&1 | grep -vE "^\\s*$|npm (warn|notice)"`, W0);
  p.kill();
  term('cap-charge', 'Terminal — autocannon, test de charge d\'une API (50 connexions, 8 s)', [['npx autocannon -c 50 -d 8 http://localhost:3000/api/plans', out]], { width: 1000, maxLines: 30 });
}

/* ── Dépendances : audit des vulnérabilités connues (npm audit) ── */
function audit() {
  const d = path.join(W0, 'vieux-projet'); fs.mkdirSync(d);
  write('package.json', JSON.stringify({ name: 'vieux-projet', version: '1.0.0', dependencies: { lodash: '4.17.15', minimist: '1.2.0', 'node-fetch': '2.6.0' } }, null, 2), d);
  sh('npm install --package-lock-only --ignore-scripts --no-audit --no-fund >/dev/null 2>&1', d);
  const out = sh('npm audit 2>&1 | grep -vE "^\\s*$" | head -26', d);
  term('cap-npm-audit', 'Terminal — npm audit, dépendances vulnérables d\'un vieux projet', [['npm audit', out]], { hl: [/[Hh]igh|[Cc]ritical/], width: 1000, maxLines: 30 });
}

// CAPS=tls,subnet node scripts/generation/gen-real-captures.js : ne régénère que certaines captures.
const ALL = { git, pytest, bandit, openssl, hashes, bcrypt, authlog, curl, gpg, pandas, sklearn, chart, sqlite, nodetest,
  tls, subnet, linux, aead, jwt, sqli, backup, kmeans, tfidf, qlearn, mlp, gradient, series, stats, reco, algo, cprog, java, charge, audit };
(async () => {
  const only = process.env.CAPS ? process.env.CAPS.split(',') : Object.keys(ALL);
  for (const k of only) await ALL[k]();
  fs.rmSync(W0, { recursive: true, force: true });
})();
