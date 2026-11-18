'use strict';
// Contrôles du contenu pédagogique : séparation des niveaux, 15 pages minimum au supérieur, exercices et schémas bien formés.
const testDb = require('./testdb');
const test = require('node:test');
const assert = require('node:assert/strict');
const content = require('../content');

const SCHEMA = {
  flow: s => Array.isArray(s.nodes) && s.nodes.length >= 2,
  stack: s => Array.isArray(s.layers) && s.layers.length >= 2,
  seq: s => Array.isArray(s.actors) && Array.isArray(s.msgs) && s.msgs.every(m => m.from < s.actors.length && m.to < s.actors.length),
  zones: s => Array.isArray(s.zones) && s.zones.every(z => z.t && Array.isArray(z.items)),
  table: s => Array.isArray(s.head) && Array.isArray(s.rows) && s.rows.every(r => r.length === s.head.length),
  tree: s => s.root && typeof s.root === 'object' && s.root.t,
  cycle: s => Array.isArray(s.nodes) && s.nodes.length >= 3,
  img: s => typeof s.src === 'string' && /\.svg$/.test(s.src) && typeof (s.alt || s.caption) === 'string'
};
const KINDS = ['num', 'text', 'choice', 'open', 'case'];

test('plateforme 100 % supérieur : un catalogue complet, aucun cours de lycée', () => {
  assert.ok(content.every(m => m.level === 'superieur'));
  assert.ok(content.length >= 126);
  const P = require('../content/programmes'); assert.equal(content.length, P.IDS.reduce((n, p) => n + Object.values(P.TRACKS[p]).reduce((a, l) => a + l.length, 0), 0), 'chaque cours dans un parcours');
  assert.equal(new Set(content.map(m => m.title)).size, content.length, 'titres uniques');
});

test('la page d\'accueil affiche la liste de cours à jour (node scripts/generation/gen-sample.js)', () => {
  global.window = {}; new Function(require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'js', 'sample.js'), 'utf8'))();
  assert.deepEqual(Object.keys(window.LEVEL_MODULES), ['superieur']);
  assert.deepEqual(window.LEVEL_MODULES.superieur, content.map(m => m.title));
  assert.equal(window.LEVEL_STATS.superieur.courses, content.length);
  assert.equal(window.LEVEL_STATS.superieur.pages, content.reduce((a, m) => a + m.steps.filter(x => !x.kind).length, 0));
  assert.deepEqual(Object.keys(window.SAMPLE), ['superieur']);
});

test('regroupement de cours : progrès, devoirs, PDF et visibilité passent au cours regroupé', async () => {
  const { open, syncContent } = require('../server/core/db');
  const db = testDb();
  const mod = (title, extra = {}) => ({ level: 'superieur', title, summary: '', icon: '', category: 'Réseaux', duration: 15, steps: [], questions: [['q', ['a', 'b'], 0, '']], ...extra });
  // Ancien catalogue : trois cours séparés + un autre ; nouveau catalogue : les trois sont regroupés en un seul.
  await syncContent(db, [mod('Partie C'), mod('Partie B'), mod('Partie A'), mod('Autre')]);
  const id = async t => (await db.prepare('SELECT id FROM modules WHERE title=?').get(t))?.id;
  const [a, b, c] = await Promise.all(['Partie A', 'Partie B', 'Partie C'].map(id)), other = await id('Autre');
  await db.exec(`INSERT INTO schools (id,name) VALUES (1,'U'); INSERT INTO classes (id,school_id,name,level) VALUES (1,1,'L1','superieur');
    INSERT INTO users (id,school_id,role,name,email,password_hash,class_id) VALUES (1,1,'student','E','e',' ',1),(2,1,'student','F','f',' ',1);
    INSERT INTO files (id,school_id,name,size,sha256,storage,created_at) VALUES (1,1,'cours.pdf',1,'x','1/x.pdf','2026-01-01')`);
  const ins = db.prepare('INSERT INTO progress (user_id,module_id,score,total) VALUES (?,?,?,?)');
  await ins.run(1, a, 2, 6); await ins.run(1, b, 6, 6); await ins.run(2, c, 3, 6); await ins.run(1, other, 5, 6);
  await db.prepare("INSERT INTO assignments (school_id,class_id,title,kind,ref,due_at) VALUES (1,1,'Devoir','module',?,'2026-12-01')").run(String(c));
  await db.prepare('INSERT INTO class_modules (class_id,module_id,visible) VALUES (1,?,0)').run(b);
  await db.prepare('INSERT INTO course_files (module_id,file_id) VALUES (?,1)').run(c);
  const merged = mod('Cours regroupé', { formerly: ['Partie A', 'Partie B', 'Partie C'], questions: [['q1', ['a', 'b'], 0, ''], ['q2', ['a', 'b'], 1, '']] });
  const next = [merged, mod('Autre')];
  await syncContent(db, next);
  assert.deepEqual((await db.prepare('SELECT title FROM modules ORDER BY position').all()).map(r => r.title), ['Cours regroupé', 'Autre']);
  const m = await id('Cours regroupé');
  assert.equal(m, a, 'le cours regroupé garde l\'identifiant de sa première partie');
  for (const t of merged.formerly) assert.equal(await id(t), undefined);
  const p = (await db.prepare('SELECT user_id, score, total FROM progress WHERE module_id=? ORDER BY user_id').all(m)).map(r => ({ ...r }));
  assert.deepEqual(p, [{ user_id: 1, score: 6, total: 6 }, { user_id: 2, score: 3, total: 6 }], 'meilleur résultat conservé');
  assert.equal((await db.prepare('SELECT score FROM progress WHERE user_id=1 AND module_id=?').get(other)).score, 5, 'les autres cours gardent leurs résultats');
  assert.equal((await db.prepare('SELECT ref FROM assignments').get()).ref, String(m));
  assert.equal((await db.prepare('SELECT visible FROM class_modules WHERE module_id=?').get(m)).visible, 0);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM course_files WHERE module_id=?').get(m)).n, 1);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM questions WHERE module_id=?').get(m)).n, 2);
  assert.equal(await syncContent(db, next), false, 'rien à refaire au démarrage suivant');
});


test('trois grands modules : chaque cours est rangé dans Cybersécurité, IA & Data ou Développement', () => {
  const mm = require('../public/js/modmap');
  for (const m of content) {
    const g = mm.groupOf(m.level, m.category);
    assert.ok(['Cybersécurité', 'IA & Data', 'Développement'].includes(g), `${m.title} : catégorie « ${m.category} » hors des 3 modules`);
    assert.ok(mm.themesOf(m.level, g).includes(mm.themeOf(m.level, m.category)), m.title + ' : thème inconnu');
  }
});

test('parcours : 15 parcours (filière × formation), disjoints, dans le bon domaine', () => {
  const P = require('../content/programmes'), mm = require('../public/js/modmap');
  const sup = new Map(content.filter(m => m.level === 'superieur').map(m => [m.title, m]));
  const D = { cyber: 'Cybersécurité', iadata: 'IA & Data', dev: 'Développement' }, seen = new Set();
  for (const p of P.IDS) for (const s of Object.keys(D)) {
    const t = P.TRACKS[p][s];
    assert.ok(t.length >= 5 && t.length <= 15, `${p}/${s} : entre 5 et 15 cours`);
    for (const x of t) {
      assert.ok(sup.has(x), 'cours introuvable : ' + x);
      assert.equal(mm.groupOf('superieur', sup.get(x).category), D[s], `${x} : pas dans le domaine ${D[s]}`);
      assert.ok(!seen.has(x), 'cours partagé entre deux parcours : ' + x); seen.add(x);
    }
  }
  assert.equal(seen.size, sup.size, 'chaque cours du supérieur appartient à un parcours');
});

test('supérieur : au moins 15 pages de cours par module', () => {
  for (const m of content.filter(x => x.level === 'superieur')) {
    const pages = m.steps.filter(s => !s.kind).length;
    assert.ok(pages >= 15, `${m.title} : ${pages} pages`);
  }
});

test('structure : introduction, pages, exercices puis quiz dans chaque module', () => {
  for (const m of content) {
    assert.ok(m.questions.length >= 4, m.title + ' : quiz trop court');
    const ex = m.steps.find(s => s.kind === 'exercises');
    assert.ok(ex && ex.items.length >= 3, m.title + ' : exercices manquants');
    assert.equal(m.steps[m.steps.length - 1].kind, 'exercises', m.title + ' : les exercices doivent précéder le quiz');
    for (const x of ex.items) {
      const k = x.kind || 'text';
      assert.ok(KINDS.includes(k), `${m.title} : type ${k}`);
      assert.ok((x.q || x.instruction || '').length > 10, m.title + ' : énoncé vide');
      assert.ok((x.solution || '').length > 10, `${m.title} : correction manquante (${x.q?.slice(0, 40)})`);
      if (k === 'choice') assert.ok(Array.isArray(x.options) && Number.isInteger(x.answer) && x.answer < x.options.length, m.title + ' : QCM invalide');
      if (k === 'num') assert.equal(typeof x.answer, 'number', m.title + ' : réponse numérique attendue');
      if (k === 'text') assert.ok(String(x.answer || '').length > 0, m.title + ' : réponse attendue');
      if (k === 'case') assert.ok((x.context || '').length > 30, m.title + ' : étude de cas sans contexte');
    }
    for (const s of m.steps) {
      if (!s.kind) assert.ok(s.title && s.text && s.text.length > 40, `${m.title} : page « ${s.title} » trop courte`);
      if (s.schema) assert.ok(SCHEMA[s.schema.type]?.(s.schema), `${m.title} : schéma ${s.schema.type} mal formé (« ${s.title} »)`);
    }
    for (const [q, opts, a] of m.questions) assert.ok(q && Array.isArray(opts) && a >= 0 && a < opts.length, m.title + ' : question invalide');
  }
});

test('titres de pages uniques dans un module', () => {
  for (const m of content) {
    const t = m.steps.map(s => s.title);
    assert.equal(new Set(t).size, t.length, m.title + ' : titres de pages en double');
  }
});

test('les illustrations (schema img) pointent vers des figures existantes', () => {
  const fs = require('fs'), path = require('path');
  let n = 0;
  for (const m of content) for (const s of m.steps) if (s.schema && s.schema.type === 'img') {
    n++;
    assert.ok(/^\/figures\/[a-z0-9-]+\.svg$/.test(s.schema.src), `${m.title} : src d'image inattendu ${s.schema.src}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', s.schema.src)), `figure manquante : ${s.schema.src} (lancez npm run assets)`);
    assert.ok((s.schema.alt || s.schema.caption), `${m.title} : image sans texte alternatif`);
  }
  assert.ok(n >= 8, 'au moins 8 pages illustrées attendues');
});

test('TP (labs) : définis, défensifs, corrigés non vides, questions auto-corrigeables', () => {
  const labs = require('../content/labs');
  assert.ok(labs.LABS.length >= 6);
  for (const l of labs.LABS) {
    assert.equal(l.level, 'superieur');
    assert.ok(l.title && l.intro && l.tool && l.steps.length >= 3, l.id + ' : TP incomplet');
    assert.ok(l.correction && l.correction.length > 40, l.id + ' : corrigé manquant');
    for (const q of l.questions) {
      assert.ok(['num', 'text', 'choice'].includes(q.kind), l.id + ' : type de question invalide');
      assert.ok(q.solution, l.id + ' : solution manquante');
      // la bonne réponse se corrige bien elle-même
      const good = q.kind === 'choice' ? q.answer : q.answer;
      assert.ok(labs.checkAnswer(q, good), l.id + ' : la réponse attendue ne valide pas');
    }
    // la vue élève ne contient jamais la correction ni les réponses
    const sv = labs.publicView(l, false);
    assert.ok(!('correction' in sv) && sv.questions.every(q => !('answer' in q) && !('solution' in q)), l.id + ' : fuite de correction côté élève');
  }
});

test('socle des formations : réseau, infrastructure et RGPD en cyber ; frontend et backend en dev ; stats, données et ML en IA & Data', () => {
  const P = require('../content/programmes');
  const cat = new Map(content.filter(m => m.level === 'superieur').map(m => [m.title, m.category]));
  const has = (list, cats) => list.some(t => cats.includes(cat.get(t)));
  for (const p of P.IDS) {
    const T = P.TRACKS[p];
    assert.ok(has(T.cyber, ['Réseaux', 'Infrastructure']), `${p} cyber : réseau`);
    assert.ok(has(T.cyber, ['Infrastructure', 'Systèmes']), `${p} cyber : infrastructure ou systèmes`);
    assert.ok(has(T.cyber, ['Gouvernance']), `${p} cyber : RGPD / gouvernance`);
    assert.ok(has(T.dev, ['Frontend', 'Développement web']), `${p} dev : frontend`);
    assert.ok(has(T.dev, ['Backend']), `${p} dev : backend`);
    assert.ok(has(T.iadata, ['Analyse de données']), `${p} data : statistiques / analyse`);
    assert.ok(has(T.iadata, ['Données']), `${p} data : bases de données`);
    assert.ok(has(T.iadata, ['Machine learning', 'Intelligence artificielle', 'IA générative']), `${p} data : apprentissage automatique`);
    assert.ok(!T.cyber.some(t => cat.get(t) === 'Sensibilisation' && !/Piloter/.test(t)), `${p} cyber : pas de sensibilisation débutant`);
  }
});

test('fiches PDF : au moins 10 pages, aucune fiche orpheline', () => {
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'public', 'fiches');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  assert.equal(Object.keys(manifest).length, content.length, 'une fiche par cours');
  for (const [title, file] of Object.entries(manifest)) {
    const pages = (fs.readFileSync(path.join(dir, file), 'latin1').match(/\/Type \/Page\b(?!s)/g) || []).length;
    assert.ok(pages >= 10, `${title} : ${pages} pages`);
  }
});

test('formation devinée du nom de classe (import de listes)', () => {
  const { guessProgramme, guessSpecialite } = require('../content/programmes');
  const cas = [
    ['Master 1 Cybersécurité', 'master', 'cyber'], ['Licence 3 Cybersecurite', 'licence', 'cyber'], ['BTS SIO SISR 1', 'bts', 'cyber'],
    ['BUT Réseaux et Télécoms 2', 'but', 'cyber'], ['Bachelor Sécurité informatique 3', 'bachelor', 'cyber'],
    ['Master 2 IA & Data', 'master', 'iadata'], ['Licence 3 Data', 'licence', 'iadata'],
    ['BTS SIO SLAM 2', 'bts', 'dev'], ['Bachelor Développement Web 1', 'bachelor', 'dev']
  ];
  for (const [nom, prog, spe] of cas) {
    assert.equal(guessProgramme(nom), prog, nom);
    assert.equal(guessSpecialite(nom), spe, nom);
  }
});
