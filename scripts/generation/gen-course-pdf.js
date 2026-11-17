'use strict';
// Génère une « fiche de cours » PDF détaillée pour CHAQUE cours (content.js), dans public/fiches/<slug>.pdf.
// Contenu : couverture (module, objectifs), chaque page du cours (texte + schéma rendu), illustrations
// originales des outils, et un rappel des mots-clés. Les PDF sont servis en statique depuis public/fiches/.
const fs = require('fs'), path = require('path');
const PDFDocument = require('pdfkit');
const SVGtoPDF = require('svg-to-pdfkit');
const content = require('../../content');
const modmap = require('../../public/js/modmap');
const { schemaToSvg } = require('./schemasvg');

const OUT = path.join(__dirname, '..', '..', 'public', 'fiches');
const FIG = path.join(__dirname, '..', '..', 'public', 'figures');
const FONTS = path.join(__dirname, '..', '..', 'server', 'assets', 'fonts');
fs.mkdirSync(OUT, { recursive: true });

// Couleurs des modules (reprises de public/app.css).
const MC = { m1: '#3466ff', m2: '#8a4dff', m3: '#12b07a', m4: '#ff9a1a', m5: '#f0428f' };
const INK = '#141414', MUTE = '#5e5e5e', LINE = '#e2e2e2', SOFT = '#f5f6f8';
const A4 = { w: 595.28, h: 841.89 }, M = 52, CW = A4.w - 2 * M;

const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'cours';

// Quelle illustration d'outil insérer dans quel cours (par titre).
const TOOL = {
  'Systèmes Linux : administration et durcissement': ['outil-terminal', 'Un terminal Debian : commandes réseau et services système.'],
  'Python pour l : automatisation': ['outil-terminal', ''],
  'Python pour l\'automatisation et l\'administration': ['outil-terminal', 'Un terminal : exécuter et automatiser des commandes.'],
  'Backend : concevoir une API REST avec Node.js': ['outil-editeur', 'Un éditeur de code : une route d\'API sécurisée.'],
  'Frontend moderne : composants, état et accessibilité': ['outil-editeur', 'Un éditeur de code moderne.'],
  'Vibe coding : développer avec un assistant IA': ['outil-editeur', 'Un éditeur de code, où l\'assistant propose et où l\'on relit.'],
  'Développement web : HTML, CSS, JavaScript et applications': ['outil-editeur', 'Un éditeur de code web.'],
  'Créer sa première page web : HTML et CSS': ['outil-editeur', 'Un éditeur de code : HTML et CSS.'],
  'Réseaux 2 : transport et services (TCP, DNS, HTTP, TLS)': ['outil-wireshark', 'Un analyseur de paquets : lire les échanges réseau.'],
  'Détection et réponse aux incidents': ['outil-wireshark', 'Un analyseur de paquets : repérer une anomalie.'],
  'Réseaux 1 : modèles en couches, adressage IPv4 et routage': ['outil-packettracer', 'Un simulateur réseau : construire et tester une topologie.'],
  'Architecture et sécurité des infrastructures': ['outil-packettracer', 'Une topologie segmentée en zones.'],
  'Internet et les réseaux : du câble au cloud': ['outil-packettracer', 'Une petite topologie réseau.'],
  'Windows Server et Active Directory': ['outil-winserver', 'Active Directory : l\'annuaire et ses stratégies.'],
  'Git, DevOps et intégration continue': ['outil-git', 'L\'historique Git : branches et fusion.'],
  'Conteneurs et déploiement : Docker, CI/CD et supervision': ['outil-docker', 'Docker : d\'une image en couches à un conteneur.'],
  'Bases de données relationnelles et SQL': ['outil-sql', 'Une console SQL : requête et résultat.'],
  'Analyse de données avec Python : pandas et visualisation': ['outil-pandas', 'Une table de données et un graphique.'],
  'Machine learning en pratique : de la donnée au modèle': ['outil-pandas', 'Des données tabulaires, point de départ d\'un modèle.'],
  'Réseaux et services pour le BTS SIO': ['outil-packettracer', 'Une topologie réseau d\'établissement, segmentée.'],
  'Programmation et développement d\'applications (BUT)': ['outil-editeur', 'Un éditeur de code : classes, fonctions et tests.'],
  'Déploiement et cloud pour applications web (Bachelor)': ['outil-docker', 'Du code au conteneur déployé en ligne.'],
  "Pare-feu, VPN et segmentation du réseau (BTS)": ["outil-packettracer", "Une topologie segmentée en VLAN et zones."],
  "Sauvegarde, supervision et continuité de service (BTS)": ["outil-terminal", "Un terminal : script de sauvegarde et supervision."],
  "Modéliser les données : MCD, MLD et méthode Merise (BTS)": ["outil-sql", "Une console SQL : création des tables issues du MLD."],
  "Python pour traiter des fichiers de données (BTS)": ["outil-pandas", "Un tableau de données traité avec pandas."],
  "Tableur avancé : tableaux croisés et reporting (BTS)": ["outil-pandas", "Des données tabulaires et un graphique de synthèse."],
  "Programmation orientée objet (BTS SLAM)": ["outil-editeur", "Un éditeur de code : classes et objets."],
  "Application de gestion avec PHP et MySQL (BTS SLAM)": ["outil-editeur", "Un éditeur de code : contrôleur et requête préparée."],
  "Tests, Git et documentation d'une application (BTS)": ["outil-git", "L'historique Git : branches et fusion."],
  "Sécurité des systèmes d'exploitation (Licence)": ["outil-terminal", "Un terminal : audit de durcissement."],
  "Protocoles réseau et sécurité (Licence)": ["outil-wireshark", "Un analyseur de paquets : clair contre chiffré."],
  "Bases de données avancées et NoSQL (Licence)": ["outil-sql", "Une console SQL : plan d'exécution et index."],
  "Statistiques et probabilités pour la data (Licence)": ["outil-pandas", "Des données et leur distribution."],
  "Programmation orientée objet en Java (Licence)": ["outil-editeur", "Un éditeur de code Java."],
  "Programmation système en C sous Linux (Licence)": ["outil-terminal", "Un terminal : compiler et déboguer en C."],
  "Services réseau sous Linux : DHCP, DNS et Web (BUT)": ["outil-terminal", "Un terminal Debian : services réseau."],
  "Réseaux sans fil et Wi-Fi sécurisé (BUT)": ["outil-packettracer", "Une topologie avec points d'accès Wi-Fi."],
  "Bases de données : du modèle aux requêtes (BUT)": ["outil-sql", "Une console SQL : jointures et agrégats."],
  "Statistique descriptive et exploration de données (BUT)": ["outil-pandas", "Exploration d'un jeu de données."],
  "Développement web côté serveur (BUT)": ["outil-editeur", "Un éditeur de code : routes et gabarits."],
  "Qualité de développement : tests et revue de code (BUT)": ["outil-git", "Branches, demande de fusion et revue."],
  "Sécurité des réseaux d'entreprise (Bachelor)": ["outil-packettracer", "Un réseau d'entreprise découpé en zones."],
  "SQL pour l'analyse métier (Bachelor)": ["outil-sql", "Une console SQL : indicateurs métier."],
  "Python data pour l'entreprise (Bachelor)": ["outil-pandas", "Un rapport automatisé avec pandas."],
  "Développement mobile multiplateforme (Bachelor)": ["outil-editeur", "Un éditeur de code : composants React Native."],
  "Analyse forensique et gestion de crise (Master)": ["outil-terminal", "Un terminal : analyse d'artefacts."],
  "Sécurité des systèmes industriels et de l'IoT (Master)": ["outil-wireshark", "Un analyseur de paquets : trafic Modbus."],
  "Ingénierie des données : pipelines et entrepôts (Master)": ["outil-sql", "Une console SQL : modèles de transformation."],
  "Big data et traitement distribué (Master)": ["outil-pandas", "Des données tabulaires traitées à grande échelle."],
  "MLOps : industrialiser les modèles (Master)": ["outil-docker", "Un modèle empaqueté et déployé en conteneur."],
  "Conception d'API et systèmes distribués (Master)": ["outil-editeur", "Un éditeur de code : une API idempotente."],
  "Performance, scalabilité et observabilité (Master)": ["outil-docker", "Des services conteneurisés observés."]
};

function newDoc() {
  const doc = new PDFDocument({ size: 'A4', margin: M, autoFirstPage: false, bufferPages: true });
  doc.registerFont('R', path.join(FONTS, 'lexend-latin-400-normal.woff'));
  doc.registerFont('B', path.join(FONTS, 'lexend-latin-600-normal.woff'));
  doc.registerFont('M', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf');
  return doc;
}

// Mesure/alloue l'espace : si le bloc de hauteur h ne tient pas, nouvelle page.
const need = (doc, h) => { if (doc.y + h > A4.h - 64) doc.addPage(); };

// Remplace les quelques glyphes absents de la police Lexend par un équivalent lisible.
const lx = s => String(s).replace(/⟶|→/g, '->').replace(/⇒/g, '=>').replace(/↔/g, '<->').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=');

// Rend une portion de texte avec **gras** et `code` en ligne (via runs « continued »).
function inlineRuns(doc, s, opt = {}) {
  const size = opt.size || 10.5, color = opt.color || INK;
  const parts = lx(String(s)).split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(x => x !== '');
  parts.forEach((p, i) => {
    const last = i === parts.length - 1;
    let font = 'R', col = color, txt = p;
    if (/^\*\*[^*]+\*\*$/.test(p)) { font = 'B'; txt = p.slice(2, -2); }
    else if (/^`[^`]+`$/.test(p)) { font = 'M'; col = '#b23a2e'; txt = p.slice(1, -1); }
    doc.font(font).fontSize(size).fillColor(col).text(txt, { continued: !last, lineGap: 3 });
  });
}

// Bloc de code en monospace dans un cadre gris.
function codeBlock(doc, code) {
  const lines = code.replace(/\n$/, '').split('\n');
  const fs2 = 8.6, lh = 12.4, pad = 10, h = lines.length * lh + 2 * pad;
  need(doc, h + 10);
  const y = doc.y;
  doc.roundedRect(M, y, CW, h, 7).fill('#0f1420');
  doc.font('M').fontSize(fs2).fillColor('#d6dee8');
  lines.forEach((l, i) => doc.text(l || ' ', M + pad, y + pad + i * lh, { width: CW - 2 * pad, lineBreak: false, ellipsis: false }));
  doc.y = y + h + 10; doc.x = M;
}

// Rend un schéma (image figée ou schéma structuré) centré, à la bonne échelle.
// Polices des illustrations : chasse fixe (terminaux) en DejaVu Sans Mono (flèches, cadres, ✔ ✖), le reste en Lexend.
const FONTCB = (family, bold) => /mono|consolas|courier/i.test(family || '') ? 'M' : bold ? 'B' : 'R';
function drawSchema(doc, schema) {
  let svg = null;
  if (schema.type === 'img') { const f = path.join(FIG, path.basename(schema.src)); if (fs.existsSync(f)) svg = fs.readFileSync(f, 'utf8'); }
  else svg = schemaToSvg(schema);
  if (!svg) return;
  const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) || svg.match(/width="([\d.]+)" height="([\d.]+)"/);
  const vw = m ? +m[1] : 900, vh = m ? +m[2] : 400;
  const w = Math.min(CW, vw), h = w * vh / vw;
  // Retire les attributs width/height du <svg> racine : sinon svg-to-pdfkit ignore l'échelle demandée.
  svg = svg.replace(/<svg\b[^>]*>/, tag => tag.replace(/\s(?:width|height)="[\d.]+(?:pt|px)?"/g, ''));
  need(doc, h + 14);
  const y0 = doc.y;   // svg-to-pdfkit peut déplacer doc.y en dessinant du texte : on repart de la position mémorisée
  try { SVGtoPDF(doc, svg, M + (CW - w) / 2, y0 + 4, { width: w, height: h, fontCallback: FONTCB }); } catch {}
  doc.y = y0 + h + 14; doc.x = M;
}

// Encadré « À retenir » / légende.
function tipBox(doc, label, textStr, color) {
  textStr = lx(textStr);
  const inner = CW - 46;
  doc.font('R').fontSize(10);
  const th = doc.heightOfString(textStr, { width: inner, lineGap: 3 });
  const h = th + 30;
  need(doc, h + 8);
  const y = doc.y;
  doc.roundedRect(M, y, CW, h, 8).fillAndStroke(SOFT, LINE);
  doc.rect(M, y, 4, h).fill(color);
  doc.font('B').fontSize(9).fillColor(color).text(label.toUpperCase(), M + 18, y + 11);
  doc.font('R').fontSize(10).fillColor(INK).text(textStr, M + 18, y + 24, { width: inner, lineGap: 3 });
  doc.y = y + h + 12; doc.x = M;
}

// Rend un bloc markdown (paragraphes, listes, code).
function markdown(doc, src) {
  const blocks = [];
  const s = String(src ?? '').replace(/```\n?([\s\S]*?)```/g, (_, c) => { blocks.push(c); return `\n\n\u0000${blocks.length - 1}\u0000\n\n`; });
  for (const par of s.split(/\n{2,}/)) {
    const lines = par.split('\n').filter(l => l.trim()); if (!lines.length) continue;
    const ph = lines[0].match(/^\u0000(\d+)\u0000$/);
    if (ph) { codeBlock(doc, blocks[+ph[1]]); continue; }
    const isList = lines.every(l => /^\s*(-|\d+\.)\s/.test(l));
    if (isList) {
      // Liste courte : gardée sur une seule page (pas de dernière ligne orpheline en haut de la page suivante).
      if (lines.length <= 8) {
        doc.font('R').fontSize(10.5);
        const tot = lines.reduce((a, l) => a + doc.heightOfString(l.replace(/^\s*(-|\d+\.)\s+/, '').replace(/\*\*|`/g, ''), { width: CW - 22, lineGap: 3 }) + 3, 0);
        if (tot < 420) need(doc, tot + 8);
      }
      lines.forEach((l, i) => {
        const mUl = l.match(/^\s*-\s+(.*)/), mOl = l.match(/^\s*(\d+)\.\s+(.*)/);
        const bullet = mUl ? '•' : (mOl[1] + '.'), txt = mUl ? mUl[1] : mOl[2];
        const inner = CW - 22;
        doc.font('R').fontSize(10.5);
        const hh = doc.heightOfString(txt.replace(/\*\*|`/g, ''), { width: inner, lineGap: 3 });
        need(doc, hh + 4);
        const y = doc.y;
        doc.font('B').fontSize(10.5).fillColor(MC._accent || INK).text(bullet, M, y, { width: 18 });
        doc.x = M + 22; doc.y = y;
        inlineRuns(doc, txt, { size: 10.5 });
        doc.y += 3; doc.x = M;
      });
      doc.y += 4;
    } else {
      const txt = lines.join(' ');
      const inner = CW;
      doc.font('R').fontSize(10.5);
      const hh = doc.heightOfString(txt.replace(/\*\*|`/g, ''), { width: inner, lineGap: 3 });
      need(doc, Math.min(hh, 120) + 4);
      doc.x = M; inlineRuns(doc, txt, { size: 10.5 });
      doc.y += 8; doc.x = M;
    }
  }
}

// Collecte les mots-clés (termes en **gras**) uniques du cours.
function keywords(course) {
  const set = new Map();
  for (const st of course.steps) {
    for (const src of [st.text, st.tip]) {
      if (!src) continue;
      for (const m of String(src).matchAll(/\*\*([^*]{2,40})\*\*/g)) {
        const t = m[1].trim().replace(/[.,:;]$/, '');
        if (t.length >= 3 && !/^\d/.test(t) && !t.includes('`')) { const k = t.toLowerCase(); if (!set.has(k)) set.set(k, t); }
      }
    }
  }
  return [...set.values()].slice(0, 28);
}

function footer(doc, course, color) {
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    const y = A4.h - 40;
    // Le pied de page est sous la marge basse : sans marge à 0, PDFKit croit déborder et ajoute une page blanche à chaque page.
    const bottom = doc.page.margins.bottom; doc.page.margins.bottom = 0;
    doc.save();
    doc.moveTo(M, y).lineTo(A4.w - M, y).strokeColor(LINE).lineWidth(0.8).stroke();
    doc.font('R').fontSize(8).fillColor(MUTE);
    doc.text(course.client ? 'CyberSafe Écoles · Cahier des charges' : 'CyberSafe Écoles · Fiche de cours', M, y + 7, { width: CW / 2, lineBreak: false });
    doc.text(`${i + 1} / ${range.count}`, M + CW / 2, y + 7, { width: CW / 2, align: 'right', lineBreak: false });
    doc.restore(); doc.page.margins.bottom = bottom;
  }
}


// ── Compléments de fiche : synthèse, TP guidé, mise en situation, révision, ressources ──
const LABS = require('../../content/labs').LABS, MISSIONS = require('../../content/missions'), PROG = require('../../content/programmes');
const words = t => new Set(String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 3));
// TP le plus proche du cours : même niveau, même catégorie (sinon même domaine), titres les plus proches.
function labFor(course) {
  const g = modmap.groupOf(course.level, course.category), W0 = words(course.title + ' ' + course.summary);
  const pool = LABS.filter(l => l.level === course.level && l.category === course.category);
  const cand = pool.length ? pool : LABS.filter(l => l.level === course.level && modmap.groupOf(l.level, l.category) === g);
  let best = null, sc = -1;
  for (const l of cand) { const n = [...words(l.title + ' ' + l.summary)].filter(w => W0.has(w)).length; if (n > sc) { sc = n; best = l; } }
  return best;
}
// Mission professionnelle de la formation du cours (tournante pour varier d'un cours à l'autre).
function missionFor(course) {
  if (course.level === 'lycee') { const L = MISSIONS.forClass({ level: 'lycee' }); return L[Math.abs(hash(course.title)) % L.length]; }
  for (const p of PROG.IDS) for (const sp of Object.keys(PROG.TRACKS[p])) {
    const i = PROG.TRACKS[p][sp].indexOf(course.title);
    if (i >= 0) { const L = MISSIONS.forClass({ level: 'superieur', programme: p, specialite: sp }); return L.length ? L[i % L.length] : null; }
  }
  return null;
}
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0);
const RESSOURCES = {
  'Cybersécurité': ['ANSSI (cyber.gouv.fr) : guides d\'hygiène, de configuration et méthode EBIOS RM', 'ARTCI (artci.ci) : protection des données et régulation en Côte d\'Ivoire', 'Cybermalveillance.gouv.fr : fiches pratiques et conduite à tenir face aux incidents', 'OWASP (owasp.org) : Top 10, ASVS, cheat sheets de développement sécurisé', 'MITRE ATT&CK (attack.mitre.org) : techniques des attaquants et détections', 'CIS Benchmarks et CIS Controls : durcissement mesurable'],
  'Développement': ['MDN Web Docs (developer.mozilla.org) : la référence HTML, CSS, JavaScript et API web', 'Documentation officielle du langage ou du framework utilisé (Node.js, PHP, Java, React…)', 'OWASP Cheat Sheet Series : sécurité de chaque fonctionnalité', 'web.dev : performance et Core Web Vitals', 'Référentiel RGAA / WCAG : accessibilité numérique', 'Git (git-scm.com/book) : le livre Pro Git, gratuit'],
  'IA & Data': ['Documentation pandas et scikit-learn : guides utilisateur et exemples', 'Kaggle (kaggle.com) : jeux de données et carnets d\'entraînement', 'Données ouvertes de Côte d\'Ivoire et de l\'Union africaine, INS (ins.ci)', 'Cours en ligne « Elements of AI » (gratuit, en français)', 'ARTCI et CNIL : protection des données dans les projets d\'IA', 'Papers with Code : état de l\'art et code des modèles']
};
function extras(doc, course, color) {
  const intro = course.steps.find(s => s.kind === 'intro') || {};
  const pages = course.steps.filter(s => !s.kind);
  // Fiche de synthèse : ce qu'il faut savoir faire, et l'essentiel de chaque page.
  doc.addPage();
  doc.font('B').fontSize(16).fillColor(INK).text('Fiche de synthèse', M, doc.y); doc.y += 2;
  doc.font('R').fontSize(10).fillColor(MUTE).text('À relire avant le quiz et les évaluations. Cochez ce que vous savez faire sans le cours.', M, doc.y, { width: CW }); doc.y += 8;
  (intro.objectives || []).forEach(o => {
    doc.font('R').fontSize(10.5); const hh = doc.heightOfString(o.replace(/\*\*|`/g, ''), { width: CW - 24, lineGap: 3 }); need(doc, hh + 6);
    const y = doc.y; doc.save().roundedRect(M, y + 1, 11, 11, 2).lineWidth(1.2).strokeColor(color).stroke().restore();
    doc.x = M + 22; doc.y = y; inlineRuns(doc, 'Je sais ' + o.charAt(0).toLowerCase() + o.slice(1), { size: 10.5 }); doc.y += 5; doc.x = M;
  });
  doc.y += 6;
  const recap = pages.filter(p => /^(À retenir|Synthèse|En résumé)/i.test(p.title)).map(p => p.text).join('\n\n');
  const lines = pages.filter(p => !/^(À retenir|Synthèse|En résumé)/i.test(p.title)).map(p => {
    const first = String(p.text || '').split(/\n{2,}/)[0].replace(/\n/g, ' ');
    const sent = (first.match(/^.{20,}?[.!?](\s|$)/) || [first])[0].trim();
    return `- **${p.title}** : ${sent.length > 260 ? sent.slice(0, 257) + '…' : sent}`;
  });
  section(doc, 'L\'essentiel, page par page', color); markdown(doc, lines.join('\n'));
  if (recap) { section(doc, 'À retenir', color); markdown(doc, recap); }

  // TP guidé lié au cours.
  const lab = labFor(course);
  if (lab) {
    doc.addPage();
    doc.font('B').fontSize(10).fillColor(color).text('TRAVAUX PRATIQUES GUIDÉS', M, doc.y); doc.y += 2;
    doc.font('B').fontSize(16).fillColor(INK).text(lab.title, M, doc.y, { width: CW }); doc.y += 2;
    doc.font('R').fontSize(10).fillColor(MUTE).text(`Outil : ${lab.tool}  ·  durée : ${lab.duration} min`, M, doc.y, { width: CW }); doc.y += 6;
    markdown(doc, lab.intro);
    if (lab.material && lab.material.length) { section(doc, 'Matériel', color); bullets(doc, lab.material, color); }
    if (lab.figures && lab.figures[0]) { doc.y += 4; drawSchema(doc, { type: 'img', src: lab.figures[0].src }); if (lab.figures[0].caption) { doc.font('R').fontSize(9).fillColor(MUTE).text(lab.figures[0].caption, M, doc.y - 8, { width: CW, align: 'center' }); doc.y += 6; } }
    section(doc, 'Étapes', color); markdown(doc, lab.steps.map(x => /^\d+\./.test(x) ? x : '- ' + x).join('\n'));
    if (lab.deliverable) { doc.y += 4; tipBox(doc, 'À rendre', String(lab.deliverable).replace(/\*\*|`/g, ''), color); }
    if (lab.questions && lab.questions.length) { section(doc, 'Questions du compte rendu', color); markdown(doc, lab.questions.map((q, i) => `${i + 1}. ${typeof q === 'string' ? q : q.q || q[0]}`).join('\n')); }
  }

  // Mise en situation professionnelle.
  const ms = missionFor(course);
  if (ms) {
    doc.addPage();
    doc.font('B').fontSize(10).fillColor(color).text('MISE EN SITUATION PROFESSIONNELLE', M, doc.y); doc.y += 2;
    doc.font('B').fontSize(16).fillColor(INK).text(ms.title, M, doc.y, { width: CW }); doc.y += 2;
    doc.font('R').fontSize(10).fillColor(MUTE).text(`Durée conseillée : ${ms.duration}`, M, doc.y); doc.y += 6;
    tipBox(doc, 'Le client', ms.client, color);
    section(doc, 'Votre travail', color); markdown(doc, ms.tasks.map((t, i) => `${i + 1}. ${t}`).join('\n'));
    section(doc, 'À rendre', color); bullets(doc, ms.deliverables, color);
    section(doc, 'Outils du métier', color); bullets(doc, ms.tools, color);
    section(doc, 'Grille d\'évaluation (sur 20)', color); bullets(doc, ms.rubric.map(r => `${r[0]} : **${r[1]} pts**`), color);
  }

  // Questions de révision (sans les réponses : le quiz en ligne les corrige).
  if (course.questions && course.questions.length) {
    doc.addPage();
    doc.font('B').fontSize(16).fillColor(INK).text('Questions de révision', M, doc.y); doc.y += 2;
    doc.font('R').fontSize(10).fillColor(MUTE).text('Répondez par écrit, puis vérifiez avec le quiz du cours dans votre espace : il corrige et explique chaque réponse.', M, doc.y, { width: CW }); doc.y += 8;
    course.questions.forEach((q, i) => {
      doc.font('R').fontSize(10.5); need(doc, 24 + q[1].length * 16);
      doc.font('B').fontSize(10.5).fillColor(INK).text(`${i + 1}. ${lx(q[0])}`, M, doc.y, { width: CW, lineGap: 2 }); doc.y += 2;
      q[1].forEach((o, k) => { doc.font('R').fontSize(10.2).fillColor(INK).text(`${String.fromCharCode(97 + k)})  ${lx(o)}`, M + 16, doc.y, { width: CW - 16, lineGap: 2 }); });
      doc.y += 6;
    });
  }

  // Pour aller plus loin.
  const g = modmap.groupOf(course.level, course.category);
  const res = RESSOURCES[g] || RESSOURCES['Cybersécurité'];
  section(doc, 'Pour aller plus loin', color); bullets(doc, res, color);
}

function buildCourse(course) {
  const mod = modmap.groupOf(course.level, course.category);
  const theme = modmap.themeOf(course.level, course.category);
  const hueKey = (modmap.MODULES[course.level].find(x => x[0] === mod) || [])[3] || 'm1';
  const color = MC[hueKey];
  MC._accent = color;
  const doc = newDoc();
  doc.addPage();

  // ── Couverture ──
  doc.rect(0, 0, A4.w, 10).fill(color);
  doc.font('B').fontSize(10).fillColor(color).text(mod.toUpperCase() + '  ·  ' + theme.toUpperCase(), M, 54);
  doc.font('B').fontSize(23).fillColor(INK).text(course.title, M, doc.y + 6, { width: CW, lineGap: 1 });
  doc.font('R').fontSize(11.5).fillColor(MUTE).text(course.summary, M, doc.y + 8, { width: CW, lineGap: 3 });
  const lvl = course.level === 'lycee' ? 'Lycée' : 'Université / Supérieur';
  const pages = course.steps.filter(s => !s.kind).length;
  doc.font('R').fontSize(9.5).fillColor(MUTE).text(`${lvl}  ·  ~${course.duration || 15} min  ·  ${pages} pages de cours`, M, doc.y + 10);
  doc.moveDown(0.8);

  const intro = course.steps.find(s => s.kind === 'intro');
  const objectives = intro ? intro.objectives : course.objectives;
  const prereq = intro ? intro.prerequisites : course.prerequisites;
  if (objectives && objectives.length) {
    doc.y += 6; const y = doc.y;
    doc.font('B').fontSize(12).fillColor(INK).text('Objectifs', M, y);
    doc.y += 4;
    objectives.forEach(o => {
      const inner = CW - 24; doc.font('R').fontSize(10.5);
      const hh = doc.heightOfString(o.replace(/\*\*|`/g, ''), { width: inner, lineGap: 3 });
      need(doc, hh + 5); const yy = doc.y;
      doc.save(); doc.circle(M + 6, yy + 6, 5).lineWidth(1.5).strokeColor(color).stroke();
      doc.moveTo(M + 3.5, yy + 6).lineTo(M + 5.5, yy + 8).lineTo(M + 9, yy + 3.5).strokeColor(color).lineWidth(1.4).stroke(); doc.restore();
      doc.x = M + 24; doc.y = yy; inlineRuns(doc, o, { size: 10.5 }); doc.y += 5; doc.x = M;
    });
  }
  if (prereq && prereq.length && !(prereq.length === 1 && /^aucun$/i.test(prereq[0]))) {
    doc.y += 6;
    tipBox(doc, 'Prérequis', prereq.join('  ·  '), MUTE);
  }

  // Illustration d'outil (le cas échéant), juste après la couverture.
  const tool = TOOL[course.title];
  if (tool && fs.existsSync(path.join(FIG, tool[0] + '.svg'))) {
    doc.y += 4; drawSchema(doc, { type: 'img', src: tool[0] + '.svg' });
    if (tool[1]) { doc.font('R').fontSize(9).fillColor(MUTE).text(tool[1], M, doc.y - 8, { width: CW, align: 'center' }); doc.y += 6; }
  }

  // ── Pages de cours ──
  let n = 0;
  for (const st of course.steps) {
    if (st.kind) continue;   // on saute intro, exercices et défis interactifs
    n++;
    // Un titre ne reste jamais seul en bas de page : il part avec le début de son texte (ou de son illustration).
    doc.font('R').fontSize(10.5);
    const first = String(st.text || '').split(/\n{2,}/)[0].replace(/\*\*|`/g, '');
    need(doc, 40 + Math.min(doc.heightOfString(first, { width: CW, lineGap: 3 }), 140) + (st.schema && !st.text ? 160 : 0));
    doc.y += 6;
    doc.font('B').fontSize(13.5).fillColor(color).text(`${n}. ${st.title}`, M, doc.y, { width: CW });
    doc.y += 4;
    if (st.text) markdown(doc, st.text);
    if (st.schema) drawSchema(doc, st.schema);
    if (st.tip) tipBox(doc, 'À retenir', String(st.tip).replace(/\*\*|`/g, ''), color);
  }

  extras(doc, course, color);

  // ── Exercices, puis corrigés sur une page à part (pour s'entraîner avant de regarder les réponses) ──
  const ex = (course.steps.find(s => s.kind === 'exercises') || {}).items || [];
  if (ex.length) {
    doc.addPage();
    doc.font('B').fontSize(16).fillColor(INK).text('Exercices', M, doc.y); doc.y += 2;
    doc.font('R').fontSize(10).fillColor(MUTE).text('Faites-les sans regarder le cours, puis comparez avec les corrigés en fin de fiche.', M, doc.y, { width: CW }); doc.y += 8;
    ex.forEach((e, i) => {
      need(doc, 70); doc.y += 6;
      doc.font('B').fontSize(11.5).fillColor(color).text(`Exercice ${i + 1}${e.kind === 'case' && e.title ? ' · ' + e.title : ''}`, M, doc.y, { width: CW }); doc.y += 3;
      if (e.kind === 'case' && e.context) tipBox(doc, 'Situation', String(e.context).replace(/\*\*|`/g, ''), MUTE);
      markdown(doc, e.q);
      if (e.kind === 'choice' && e.options) markdown(doc, e.options.map((o, k) => `${String.fromCharCode(97 + k)}) ${o}`).join('\n'));
      if (e.hint) { doc.font('R').fontSize(9.5).fillColor(MUTE).text('Indice : ' + String(e.hint).replace(/\*\*|`/g, ''), M, doc.y, { width: CW }); doc.y += 4; }
    });
    doc.addPage();
    doc.font('B').fontSize(16).fillColor(INK).text('Corrigés', M, doc.y); doc.y += 8;
    ex.forEach((e, i) => {
      const ans = e.kind === 'choice' && e.options ? `Réponse ${String.fromCharCode(97 + e.answer)}) ${e.options[e.answer]}. ` : (e.kind === 'num' || e.kind === 'text') && e.answer != null ? `Réponse : ${e.answer}. ` : '';
      need(doc, 50); doc.y += 4;
      doc.font('B').fontSize(11).fillColor(color).text(`Exercice ${i + 1}`, M, doc.y, { width: CW }); doc.y += 2;
      markdown(doc, ans + (e.solution || ''));
    });
  }

  // ── Mots-clés ──
  const kw = keywords(course);
  if (kw.length) {
    need(doc, 90); doc.y += 10;
    doc.font('B').fontSize(12).fillColor(INK).text('Mots-clés à retenir', M, doc.y); doc.y += 8;
    let x = M, y = doc.y;
    doc.font('R').fontSize(9.5);
    for (const t of kw) {
      const w = doc.widthOfString(t) + 20;
      if (x + w > M + CW) { x = M; y += 26; }
      if (y > A4.h - 70) { doc.addPage(); y = doc.y; x = M; }
      doc.roundedRect(x, y, w, 20, 10).fillAndStroke(SOFT, LINE);
      doc.fillColor(INK).text(t, x + 10, y + 5.5, { lineBreak: false });
      x += w + 8;
    }
    doc.y = y + 28;
  }

  footer(doc, course, color);
  return doc;
}

// ── Génération de tous les cours ──
// ── Cahiers des charges des projets de soutenance (public/projets/<id>.pdf) ──
function bullets(doc, list, color) {
  doc.font('R').fontSize(10.5);
  const tot = list.reduce((a, t) => a + doc.heightOfString(String(t).replace(/\*\*|`/g, ''), { width: CW - 16, lineGap: 3 }) + 3, 0);
  if (list.length <= 8 && tot < 420) need(doc, tot + 6);
  for (const t of list) {
    doc.font('R').fontSize(10.5);
    const h = doc.heightOfString(t, { width: CW - 16, lineGap: 3 }); need(doc, h + 4);
    const y = doc.y; doc.save().circle(M + 4, y + 6, 2.2).fill(color).restore();
    doc.x = M + 14; doc.y = y; inlineRuns(doc, t, { size: 10.5 }); doc.y += 3; doc.x = M;
  }
}
function section(doc, title, color) { need(doc, 110); doc.y += 10; doc.font('B').fontSize(14).fillColor(color).text(title, M, doc.y, { width: CW }); doc.y += 5; }
function buildProject(p) {
  const color = { cyber: MC.m5, iadata: MC.m1, dev: MC.m3 }[p.specialite] || MC.m2;
  const LVL = { bts: 'BTS (Bac+2)', licence: 'Licence (Bac+3)', but: 'BUT (Bac+3)', bachelor: 'Bachelor (Bac+3)', master: 'Master (Bac+5)' }[p.programme];
  const SP = { cyber: 'Cybersécurité', iadata: 'IA & Data', dev: 'Développement & vibe coding' }[p.specialite];
  const doc = newDoc(); doc.addPage();
  doc.rect(0, 0, A4.w, 10).fill(color);
  doc.font('B').fontSize(10).fillColor(color).text(`PROJET DE SOUTENANCE  ·  ${LVL.toUpperCase()}  ·  ${SP.toUpperCase()}`, M, 54);
  doc.font('B').fontSize(22).fillColor(INK).text(p.title, M, doc.y + 6, { width: CW, lineGap: 1 });
  doc.font('R').fontSize(11).fillColor(MUTE).text(`Cahier des charges  ·  Client : ${p.client}  ·  ${p.duration} semaines  ·  ${p.team}`, M, doc.y + 8, { width: CW });
  doc.y += 8;
  section(doc, '1. Contexte', color); markdown(doc, p.context);
  section(doc, '2. L\'existant', color); bullets(doc, p.existing, color);
  if (p.figure && fs.existsSync(path.join(FIG, p.figure + '.svg'))) { doc.y += 4; drawSchema(doc, { type: 'img', src: p.figure + '.svg' }); }
  section(doc, '3. Ce que le client attend', color); bullets(doc, p.requirements, color);
  section(doc, '4. Contraintes', color); bullets(doc, p.constraints, color);
  section(doc, '5. Environnement de travail', color); bullets(doc, p.lab, color);
  section(doc, '6. Organisation de l\'équipe', color); bullets(doc, p.roles, color);
  section(doc, '7. Jalons et livrables', color);
  p.milestones.forEach((m, i) => {
    need(doc, 60); doc.y += 4;
    doc.font('B').fontSize(11.5).fillColor(INK).text(`Jalon ${i + 1} · fin de semaine ${m.week} · ${m.title}  (${m.points} pts)`, M, doc.y, { width: CW }); doc.y += 3;
    bullets(doc, m.deliverables, color);
  });
  section(doc, '8. Soutenance', color);
  markdown(doc, `**${p.defense.minutes} minutes** de présentation par toute l'équipe, puis **${p.defense.questions} minutes** de questions du jury.`);
  bullets(doc, p.defense.plan, color);
  doc.y += 4; doc.font('B').fontSize(11).fillColor(INK).text('Exemples de questions du jury', M, doc.y); doc.y += 3; bullets(doc, p.defense.jury, color);
  section(doc, '9. Évaluation (sur 20)', color);
  bullets(doc, [...p.milestones.map((m, i) => `Jalon ${i + 1} · ${m.title} : **${m.points} pts**`), `Soutenance : **4 pts**`], color);
  doc.y += 6; tipBox(doc, 'Règles', 'Travail en équipe, chaque membre doit pouvoir expliquer tout le projet. Toute la partie technique se fait en laboratoire : aucune action sur un système réel sans autorisation écrite. Les sources et outils d\'IA utilisés sont cités.', color);
  footer(doc, p, color);
  return doc;
}
function writeProjects() {
  const PJ = require('../../content/projects'), dir = path.join(__dirname, '..', '..', 'public', 'projets');
  fs.mkdirSync(dir, { recursive: true });
  return Promise.all(PJ.PROJECTS.map(p => new Promise(res => { const d = buildProject(p), st = fs.createWriteStream(path.join(dir, p.id + '.pdf')); d.pipe(st); d.end(); st.on('finish', res); })))
    .then(() => { const keep = new Set(PJ.PROJECTS.map(p => p.id + '.pdf')); for (const f of fs.readdirSync(dir)) if (!keep.has(f)) fs.unlinkSync(path.join(dir, f)); console.log(`${PJ.PROJECTS.length} cahiers des charges de projet écrits dans public/projets/`); });
}

const manifest = {};
let done = 0;
const tasks = content.map(course => new Promise(resolve => {
  const name = slug(course.title) + '.pdf';
  const doc = buildCourse(course);
  const stream = fs.createWriteStream(path.join(OUT, name));
  doc.pipe(stream);
  doc.end();
  stream.on('finish', () => { manifest[course.title] = name; done++; resolve(); });
}));
Promise.all(tasks).then(() => {
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 0));
  // Supprime les fiches de cours qui n'existent plus (cours renommés ou regroupés).
  const keep = new Set(Object.values(manifest)); for (const f of fs.readdirSync(OUT)) if (f.endsWith('.pdf') && !keep.has(f)) fs.unlinkSync(path.join(OUT, f));
  console.log(`${done} fiches de cours PDF écrites dans public/fiches/`);
}).then(writeProjects);
