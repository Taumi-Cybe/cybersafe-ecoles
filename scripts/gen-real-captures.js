'use strict';
// VRAIES CAPTURES pour les cours : chaque figure « cap-*.svg » montre la sortie réelle d'un vrai outil,
// exécuté dans un dossier temporaire (git, pytest, bandit, openssl, gpg, curl sur l'application, pandas, scikit-learn,
// SQLite, Node…). Le texte affiché est copié tel quel depuis le terminal ; seule la mise en page est ajoutée.
// Les jeux de données viennent de scikit-learn (vins, cancer du sein : données publiques) ; le journal SSH est un journal d'exemple.
//
// À relancer à la main (pas dans « npm run assets ») : nécessite Python 3 avec pytest, bandit, bcrypt, pandas,
// scikit-learn et matplotlib (pip install pytest bandit bcrypt pandas scikit-learn matplotlib), plus git, openssl, gpg et curl.
//   node scripts/gen-real-captures.js
const fs = require('fs'), os = require('os'), path = require('path'), { execSync, spawn } = require('child_process');
const F = require('./figlib');
const OUT = path.join(__dirname, '..', 'public', 'figures');
const W0 = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-'));
const sh = (cmd, cwd = W0, env = {}) => {
  try { return execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NO_COLOR: '1', TERM: 'dumb', COLUMNS: '100', ...env }, shell: '/bin/bash' }); }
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
  // xml:space="preserve" : les espaces multiples sont gardés, les colonnes restent alignées (navigateur et PDF).
  const s = F.svg(width, H, F.win(0, 0, width, H, title, inner, { dark: true }), title).replace('<svg ', '<svg xml:space="preserve" ');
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
  const p = spawn(process.execPath, ['-e', `const {createApp}=require('${path.join(__dirname, '..', 'server.js').replace(/\\/g, '/')}');const {open}=require('${path.join(__dirname, '..', 'db.js').replace(/\\/g, '/')}');createApp({env:{JWT_SECRET:'x'.repeat(32),UPLOAD_DIR:'${W0}'},db:open(':memory:'),stripe:null}).listen(${port})`], { stdio: 'ignore' });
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

(async () => {
  git(); pytest(); bandit(); openssl(); hashes(); bcrypt(); authlog(); await curl(); gpg(); pandas(); sklearn(); chart(); sqlite(); nodetest();
  fs.rmSync(W0, { recursive: true, force: true });
})();
