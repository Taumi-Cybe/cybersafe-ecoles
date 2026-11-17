'use strict';
// VRAIES CAPTURES D'ÉCRAN d'outils du métier (figures « ecran-*.svg ») : chaque outil est réellement lancé en local
// (JupyterLab, documentation Swagger de FastAPI, tableau de bord Streamlit, suivi d'expériences MLflow), avec de vraies
// données publiques (jeux « vins » et « cancer du sein » de scikit-learn), puis photographié par un navigateur.
// L'image est enveloppée dans un SVG pour s'afficher dans les cours et les fiches PDF comme les autres illustrations.
//
// À relancer à la main : pip install jupyterlab fastapi uvicorn streamlit mlflow scikit-learn pandas matplotlib
//   node scripts/generation/gen-real-screens.js            (ou SCREENS=jupyter,swagger node …)
const fs = require('fs'), os = require('os'), path = require('path'), { spawn, execSync } = require('child_process');
const { chromium } = require('playwright');
const OUT = path.join(__dirname, '..', '..', 'public', 'figures');
const W0 = fs.mkdtempSync(path.join(os.tmpdir(), 'scr-'));
const wait = ms => new Promise(r => setTimeout(r, ms));
const port = () => 47000 + Math.floor(Math.random() * 2000);
const env = { ...process.env, MLFLOW_DISABLE_AGENT_HINT: '1', MLFLOW_DISABLE_TELEMETRY: 'true', DO_NOT_TRACK: '1', PYTHONWARNINGS: 'ignore' };
async function up(url, tries = 120) { for (let i = 0; i < tries; i++) { try { const r = await fetch(url); if (r.status < 500) return; } catch {} await wait(500); } throw new Error('Service injoignable : ' + url); }
function wrap(name, jpg, w, h, title) {
  const b64 = jpg.toString('base64');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}">
<title>${title}</title><image x="0" y="0" width="${w}" height="${h}" href="data:image/jpeg;base64,${b64}" xlink:href="data:image/jpeg;base64,${b64}"/><rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" fill="none" stroke="#d3d3d3"/></svg>\n`;
  fs.writeFileSync(path.join(OUT, name + '.svg'), svg); console.log('✓', name, Math.round(svg.length / 1024) + ' Ko');
}
async function shot(browser, url, name, title, prepare, { w = 1360, h = 820 } = {}) {
  const p = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
  await p.goto(url, { waitUntil: 'networkidle', timeout: 90000 }).catch(() => {});
  if (prepare) await prepare(p);
  const jpg = await p.screenshot({ type: 'jpeg', quality: 82 });
  wrap(name, jpg, w, h, title); await p.context().close();
}

/* ── JupyterLab : un vrai carnet exécuté ── */
async function jupyter(browser) {
  const d = path.join(W0, 'jl'); fs.mkdirSync(d);
  const cell = (src, type = 'code') => ({ cell_type: type, metadata: {}, source: src, ...(type === 'code' ? { outputs: [], execution_count: null } : {}) });
  const nb = { nbformat: 4, nbformat_minor: 5, metadata: { kernelspec: { name: 'python3', display_name: 'Python 3' } }, cells: [
    cell('# Analyse du jeu de données « vins »\nObjectif : repérer les variables qui distinguent les trois cépages.', 'markdown'),
    cell('import pandas as pd\nimport matplotlib.pyplot as plt\nfrom sklearn.datasets import load_wine\n\ndf = load_wine(as_frame=True).frame.rename(columns={"alcohol": "alcool", "color_intensity": "couleur", "target": "cepage"})\ndf[["alcool", "couleur", "proline", "cepage"]].head()'),
    cell('df.groupby("cepage")[["alcool", "couleur", "proline"]].mean().round(2)'),
    cell('fig, ax = plt.subplots(figsize=(6, 3))\nfor c in range(3):\n    d = df[df.cepage == c]\n    ax.scatter(d.alcool, d.proline, s=14, label=f"cépage {c}")\nax.set_xlabel("alcool (%)"); ax.set_ylabel("proline"); ax.legend(); plt.show()')] };
  fs.writeFileSync(path.join(d, 'analyse-vins.ipynb'), JSON.stringify(nb));
  execSync('jupyter nbconvert --to notebook --execute --inplace analyse-vins.ipynb', { cwd: d, env, stdio: 'ignore' });
  const P = port();
  const s = spawn('jupyter', ['lab', '--no-browser', '--allow-root', `--port=${P}`, '--ServerApp.token=', '--ServerApp.password=', '--ServerApp.disable_check_xsrf=True', `--ServerApp.root_dir=${d}`], { cwd: d, env, stdio: 'ignore' });
  try {
    await up(`http://127.0.0.1:${P}/lab`);
    await shot(browser, `http://127.0.0.1:${P}/lab/tree/analyse-vins.ipynb`, 'ecran-jupyterlab', 'JupyterLab : carnet d\'analyse de données exécuté', async p => {
      await p.waitForSelector('.jp-OutputArea-output img', { timeout: 60000 }).catch(() => {});
      await wait(2500);
      for (const t of ['No', 'Non', 'Dismiss']) await p.getByRole('button', { name: t, exact: true }).first().click({ timeout: 800 }).catch(() => {});
      await p.evaluate(() => document.querySelectorAll('.jp-Notification-Toast, .Toastify').forEach(e => e.remove()));
      await p.mouse.move(800, 500); await p.mouse.wheel(0, 420); await wait(1200);
    }, { h: 900 });
  } finally { s.kill(); }
}

/* ── FastAPI : la documentation interactive Swagger d'une vraie API ── */
async function swagger(browser) {
  const d = path.join(W0, 'api'); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'main.py'), `from fastapi import FastAPI, HTTPException, Depends
from fastapi.security import HTTPBearer
from pydantic import BaseModel, Field
from datetime import datetime
from fastapi.staticfiles import StaticFiles
from fastapi.openapi.docs import get_swagger_ui_html
app = FastAPI(title="API Covoiturage campus", version="1.0.0", description="Trajets entre le campus et les quartiers, réservés par les étudiants.", docs_url=None)
app.mount("/static", StaticFiles(directory="node_modules/swagger-ui-dist"), name="static")
@app.get("/docs", include_in_schema=False)
def docs(): return get_swagger_ui_html(openapi_url="/openapi.json", title="API Covoiturage campus", swagger_js_url="/static/swagger-ui-bundle.js", swagger_css_url="/static/swagger-ui.css", swagger_favicon_url="/static/favicon-32x32.png")
auth = HTTPBearer()
class Trajet(BaseModel):
    depart: str = Field(examples=["Campus de Cocody"]); arrivee: str = Field(examples=["Yopougon Siporex"])
    heure: datetime; places: int = Field(ge=1, le=6); prix_fcfa: int = Field(ge=0, le=5000)
class Reservation(BaseModel):
    places: int = Field(1, ge=1, le=6)
@app.get("/trajets", tags=["Trajets"], summary="Lister les trajets à venir")
def lister(depart: str | None = None, arrivee: str | None = None): return []
@app.post("/trajets", tags=["Trajets"], status_code=201, summary="Proposer un trajet")
def creer(t: Trajet, token=Depends(auth)): return t
@app.get("/trajets/{id}", tags=["Trajets"], summary="Détail d'un trajet")
def detail(id: int): raise HTTPException(404, "Trajet introuvable")
@app.delete("/trajets/{id}", tags=["Trajets"], status_code=204, summary="Annuler son trajet")
def annuler(id: int, token=Depends(auth)): return None
@app.post("/trajets/{id}/reservations", tags=["Réservations"], status_code=201, summary="Réserver des places")
def reserver(id: int, r: Reservation, token=Depends(auth)): return r
@app.post("/comptes/connexion", tags=["Comptes"], summary="Se connecter (renvoie un jeton)")
def connexion(): return {}
`);
  execSync('npm install --no-audit --no-fund --silent swagger-ui-dist@5.17.14', { cwd: d, stdio: 'ignore' });   // Swagger UI servi en local
  const P = port();
  const s = spawn('python3', ['-m', 'uvicorn', 'main:app', '--port', String(P)], { cwd: d, env, stdio: 'ignore' });
  try {
    await up(`http://127.0.0.1:${P}/openapi.json`);
    await shot(browser, `http://127.0.0.1:${P}/docs`, 'ecran-swagger', 'Swagger UI : documentation interactive d\'une API FastAPI', async p => {
      await p.waitForSelector('.opblock', { timeout: 30000 }); await wait(800);
      await p.locator('.opblock-post .opblock-summary').first().click(); await wait(900);
      await p.evaluate(() => scrollTo(0, 0)); await wait(500);
    }, { h: 960 });
  } finally { s.kill(); }
}

/* ── Streamlit : tableau de bord décisionnel ── */
async function streamlit(browser) {
  const d = path.join(W0, 'st'); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'app.py'), `import streamlit as st, pandas as pd, numpy as np
from sklearn.datasets import load_wine
st.set_page_config(page_title="Tableau de bord qualité", layout="wide")
df = load_wine(as_frame=True).frame.rename(columns={"alcohol": "alcool", "color_intensity": "couleur", "target": "cepage", "malic_acid": "acide_malique"})
df["cepage"] = df["cepage"].map({0: "Cépage A", 1: "Cépage B", 2: "Cépage C"})
st.title("Qualité des lots de vin")
choix = st.sidebar.multiselect("Cépages", sorted(df.cepage.unique()), default=sorted(df.cepage.unique()))
seuil = st.sidebar.slider("Alcool minimum (%)", 11.0, 15.0, 12.0)
f = df[df.cepage.isin(choix) & (df.alcool >= seuil)]
c1, c2, c3, c4 = st.columns(4)
c1.metric("Lots analysés", len(f), f"{len(f) - len(df)} filtrés")
c2.metric("Alcool moyen", f"{f.alcool.mean():.2f} %")
c3.metric("Intensité de couleur", f"{f.couleur.mean():.2f}")
c4.metric("Proline moyenne", f"{f.proline.mean():.0f}")
g1, g2 = st.columns(2)
g1.subheader("Alcool moyen par cépage"); g1.bar_chart(f.groupby("cepage").alcool.mean())
g2.subheader("Alcool et proline"); g2.scatter_chart(f, x="alcool", y="proline", color="cepage")
`);
  const P = port();
  const s = spawn('python3', ['-m', 'streamlit', 'run', 'app.py', '--server.headless', 'true', '--server.port', String(P), '--browser.gatherUsageStats', 'false'], { cwd: d, env, stdio: 'ignore' });
  try {
    await up(`http://127.0.0.1:${P}/`);
    await shot(browser, `http://127.0.0.1:${P}/`, 'ecran-streamlit', 'Streamlit : tableau de bord décisionnel', async p => {
      await p.waitForSelector('[data-testid="stMetric"]', { timeout: 60000 }); await p.waitForSelector('canvas, svg.marks', { timeout: 30000 }).catch(() => {}); await wait(3500);
    });
  } finally { s.kill(); }
}

/* ── MLflow : suivi et comparaison d'expériences ── */
async function mlflow(browser) {
  const d = path.join(W0, 'ml'); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'train.py'), `import mlflow, warnings; warnings.filterwarnings("ignore")
from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import recall_score, accuracy_score, f1_score
mlflow.set_tracking_uri("sqlite:///mlflow.db"); mlflow.set_experiment("detection-tumeurs")
X, y = load_breast_cancer(return_X_y=True); y = 1 - y   # 1 = maligne
Xa, Xt, ya, yt = train_test_split(X, y, test_size=.25, random_state=42, stratify=y)
for nom, m, p in [("regression-logistique", LogisticRegression(max_iter=5000, C=1.0), {"C": 1.0}),
                  ("regression-logistique", LogisticRegression(max_iter=5000, C=0.1), {"C": 0.1}),
                  ("foret-aleatoire", RandomForestClassifier(n_estimators=50, random_state=0), {"n_estimators": 50}),
                  ("foret-aleatoire", RandomForestClassifier(n_estimators=300, max_depth=6, random_state=0), {"n_estimators": 300, "max_depth": 6})]:
    with mlflow.start_run(run_name=f"{nom}-{'-'.join(str(v) for v in p.values())}"):
        m.fit(Xa, ya); pr = m.predict(Xt)
        mlflow.log_param("modele", nom); mlflow.log_params(p)
        mlflow.log_metrics({"rappel_maligne": recall_score(yt, pr), "accuracy": accuracy_score(yt, pr), "f1": f1_score(yt, pr)})
`);
  execSync('python3 train.py', { cwd: d, env, stdio: 'ignore' });
  const P = port();
  const s = spawn('python3', ['-m', 'mlflow', 'ui', '--port', String(P), '--backend-store-uri', 'sqlite:///mlflow.db'], { cwd: d, env, stdio: 'ignore' });
  try {
    await up(`http://127.0.0.1:${P}/`);
    await shot(browser, `http://127.0.0.1:${P}/`, 'ecran-mlflow', 'MLflow : suivi et comparaison des entraînements', async p => {
      for (let i = 0; i < 8 && await p.getByText('Something went wrong').count(); i++) { await wait(4000); await p.reload({ waitUntil: 'networkidle' }).catch(() => {}); }
      await wait(3000); await p.getByText('detection-tumeurs').first().click({ timeout: 15000 }).catch(() => {});
      await p.waitForSelector('text=foret-aleatoire', { timeout: 60000 }).catch(() => {}); await wait(3000);
      for (const t of ['Close', 'Got it', 'Dismiss', 'Skip']) await p.getByRole('button', { name: t }).first().click({ timeout: 600 }).catch(() => {});
      await wait(800);
    });
  } finally { s.kill(); }
}

// MLflow : son interface ne s'affiche pas sans accès réseau à son service de télémétrie ; à lancer sur une machine connectée (SCREENS=mlflow).
const ALL = { jupyter, swagger, streamlit };
const EXTRA = { mlflow };
(async () => {
  const browser = await chromium.launch();
  try { for (const k of (process.env.SCREENS ? process.env.SCREENS.split(',') : Object.keys(ALL))) { try { await (ALL[k] || EXTRA[k])(browser); } catch (e) { console.error('✗', k, e.message); } } }
  finally { await browser.close(); fs.rmSync(W0, { recursive: true, force: true }); }
})();
