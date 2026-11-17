'use strict';
const { seq } = require('../core/db');
// Notes, devoirs et relevé de notes en PDF (signé par la direction).
const path = require('path');
const PDFDocument = require('pdfkit');
const ctf = require('../../content/ctf');
const labs = require('../../content/labs');
const modmap = require('../../public/js/modmap');

const LEVEL_NAME = { superieur: 'Enseignement supérieur' };
const on20 = (s, t) => t ? Math.round(200 * s / t) / 10 : null;
const mean = xs => { const v = xs.filter(x => x != null); return v.length ? Math.round(10 * v.reduce((a, b) => a + b, 0) / v.length) / 10 : null; };
const schoolYear = (d = new Date()) => { const y = d.getFullYear(); return d.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`; };

// Périodes du bulletin : semestres par défaut, réglable par l'établissement.
const SCHEMES = { trimestres: ['Trimestre 1', 'Trimestre 2', 'Trimestre 3'], semestres: ['Semestre 1', 'Semestre 2'] };
const periodsFor = school => [...(SCHEMES[school?.period_scheme] || (school?.type === 'superieur' ? SCHEMES.semestres : SCHEMES.trimestres)), 'Année'];

// Modules masqués pour une classe (visibilité réglée par l'enseignant ou la direction).
const hiddenFor = async (db, classId) => new Set(classId ? (await db.prepare('SELECT module_id FROM class_modules WHERE class_id=? AND visible=0').all(classId)).map(r => r.module_id) : []);

// Note d'un devoir, ramenée sur 20 pour les moyennes.
async function assignmentGrade(db, a, uid) {
  const g = await db.prepare('SELECT score,feedback,graded_at FROM assignment_grades WHERE assignment_id=? AND user_id=?').get(a.id, uid);
  if (!g) return null;
  const max = a.max_score || 20;
  return { score: g.score, max_score: max, on20: Math.round(200 * g.score / max) / 10, feedback: g.feedback || '', graded_at: g.graded_at };
}

// Statut d'un devoir pour un étudiant : fait (et quand), à faire, en retard.
async function assignmentStatus(db, a, uid) {
  let doneAt = null;
  if (a.kind === 'module') doneAt = (await db.prepare('SELECT updated_at d FROM progress WHERE user_id=? AND module_id=?').get(uid, Number(a.ref)))?.d;
  else if (a.kind === 'exam') doneAt = (await db.prepare('SELECT updated_at d FROM exams WHERE user_id=?').get(uid))?.d;
  else if (a.kind === 'ctf') doneAt = (await db.prepare('SELECT solved_at d FROM ctf_state WHERE user_id=? AND challenge_id=? AND solved_at IS NOT NULL').get(uid, a.ref))?.d;
  else if (a.kind === 'lab') doneAt = (await db.prepare('SELECT submitted_at d FROM lab_state WHERE user_id=? AND lab_id=?').get(uid, a.ref))?.d;
  else if (a.kind === 'text') doneAt = (await db.prepare('SELECT submitted_at d FROM submissions WHERE assignment_id=? AND user_id=?').get(a.id, uid))?.d;
  else if (a.kind === 'file') doneAt = (await db.prepare('SELECT submitted_at d FROM submissions WHERE assignment_id=? AND user_id=? AND file_id IS NOT NULL').get(a.id, uid))?.d;
  // SQLite écrit « AAAA-MM-JJ HH:MM:SS » en UTC : on normalise en ISO.
  if (doneAt && !doneAt.includes('T')) doneAt = doneAt.replace(' ', 'T') + 'Z';
  const due = Date.parse(a.due_at), now = Date.now();
  const status = doneAt ? (Date.parse(doneAt) > due ? 'late_done' : 'done') : (now > due ? 'late' : 'todo');
  return { done: !!doneAt, done_at: doneAt || null, status };
}

// Toutes les données du relevé d'un étudiant.
async function grades(db, uid) {
  const u = await db.prepare(`SELECT u.id,u.name,u.email,u.school_id,u.class_id,c.name class_name,c.level,c.programme,c.specialite FROM users u LEFT JOIN classes c ON c.id=u.class_id WHERE u.id=? AND u.role='student'`).get(uid);
  if (!u) return null;
  const school = await db.prepare('SELECT name,city,director_name,director_title,signature,school_year FROM schools WHERE id=?').get(u.school_id);
  const hidden = await hiddenFor(db, u.class_id);
  // Filière (BTS, Licence…) ET spécialité (domaine : Cybersécurité, IA & Data, Développement) : l'étudiant ne voit que les cours correspondants.
  const DOMAINS = { cyber: 'Cybersécurité', iadata: 'IA & Data', dev: 'Développement' };
  const inProg = p => !u.programme || !p || p.split(',').includes(u.programme);
  // Supérieur : uniquement la formation (spécialité) de la classe ; sans spécialité, aucun cours attendu.
  const inDomain = cat => u.level === 'superieur' ? !!DOMAINS[u.specialite] && modmap.groupOf(u.level, cat) === DOMAINS[u.specialite]
    : (!u.specialite || !DOMAINS[u.specialite] || modmap.groupOf(u.level, cat) === DOMAINS[u.specialite]);
  const mods = u.level ? (await db.prepare(`SELECT m.id,m.title,m.category,m.programmes,m.school_id,p.score,p.total,p.updated_at FROM modules m LEFT JOIN progress p ON p.module_id=m.id AND p.user_id=?
    WHERE m.level=? AND (m.school_id IS NULL OR (m.school_id=? AND m.published=1)) ORDER BY m.position`).all(uid, u.level, u.school_id))
    .filter(m => (m.school_id ? !!DOMAINS[u.specialite] : inProg(m.programmes) && inDomain(m.category)) || m.total != null)
    .filter(m => !hidden.has(m.id) || m.total != null) : [];   // un cours masqué (ou hors filière/domaine) n'apparaît que s'il a déjà été fait
  const exr = new Map((await db.prepare('SELECT module_id, COUNT(*) n, SUM(CASE WHEN correct=1 THEN 1 ELSE 0 END) ok FROM exercise_responses WHERE user_id=? GROUP BY module_id').all(uid)).map(r => [r.module_id, r]));
  const courses = mods.map(m => ({ id: m.id, title: m.title, category: m.category, score: m.score ?? null, total: m.total ?? null, note: m.total ? on20(m.score, m.total) : null,
    exercises: exr.get(m.id)?.n || 0 }));
  const ex = await db.prepare('SELECT best,total,attempts FROM exams WHERE user_id=?').get(uid);
  // CTF : défis de la formation ; note sur 20 rapportée à l'objectif (1 200 pts), plafonnée à 20.
  const list = u.level ? ctf.forTrack(u.level, u.specialite) : [], max = ctf.goal(list);
  const st = await db.prepare('SELECT COUNT(*) n, COALESCE(SUM(points),0) p FROM ctf_state WHERE user_id=? AND solved_at IS NOT NULL').get(uid);
  const tried = (await db.prepare('SELECT COUNT(*) n FROM ctf_state WHERE user_id=?').get(uid)).n;
  // Bulletin par module : les cours sont regroupés dans leurs grands modules ; la note d'un module est la moyenne
  // des cours faits, et la moyenne « Cours » est la moyenne des modules (chaque module pèse autant).
  const meta = modmap.MODULES[u.level] || [], order = meta.map(x => x[0]), byMod = new Map();
  courses.forEach(c => { const n = modmap.groupOf(u.level, c.category); if (!byMod.has(n)) byMod.set(n, []); byMod.get(n).push(c); });
  const modules = [...byMod.entries()].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99))
    .map(([name, list]) => ({ name, hue: (meta.find(x => x[0] === name) || [])[3] || null, done: list.filter(c => c.total).length, total: list.length, note: mean(list.map(c => c.note)),
      courses: list.map(c => ({ title: c.title, note: c.note, score: c.score, total: c.total })) }));
  const coursesAvg = mean(modules.map(m => m.note));
  const exam = ex ? { best: ex.best, total: ex.total, attempts: ex.attempts, note: on20(ex.best, ex.total) } : null;
  const ctfRes = { points: st.p, max, solved: st.n, count: list.length, note: (st.n || tried) && max ? Math.min(20, on20(st.p, max)) : null };
  // Travaux pratiques : la note saisie par l'enseignant (TP donné en devoir ou compte rendu noté) prime sur le score automatique des questions.
  const labList = labs.LABS.filter(l => l.level === u.level);
  const auto = new Map((await db.prepare('SELECT lab_id,score,total FROM lab_state WHERE user_id=?').all(uid)).map(r => [r.lab_id, r]));
  const freeG = new Map((await db.prepare('SELECT lab_id,score,max_score,feedback FROM lab_report_grades WHERE user_id=?').all(uid)).map(r => [r.lab_id, r]));
  const labAssigned = new Map(u.class_id ? (await db.prepare("SELECT ref, id, max_score FROM assignments WHERE class_id=? AND kind='lab' ORDER BY due_at").all(u.class_id)).map(a => [a.ref, a]) : []);
  const labItems = (await seq(labList, async l => {
    const a = labAssigned.get(l.id), ag = a ? await assignmentGrade(db, a, uid) : null, fg = freeG.get(l.id), at = auto.get(l.id);
    const teacher = ag ? { score: ag.score, max: ag.max_score, feedback: ag.feedback } : fg ? { score: fg.score, max: fg.max_score, feedback: fg.feedback || '' } : null;
    const note = teacher ? on20(teacher.score, teacher.max) : at ? on20(at.score, at.total) : null;
    return note == null ? null : { id: l.id, title: l.title, note, by: teacher ? 'enseignant' : 'auto', score: teacher ? teacher.score : at.score, max: teacher ? teacher.max : at.total, feedback: teacher ? teacher.feedback : '' };
  })).filter(Boolean);
  const labsRes = { done: labItems.length, count: labList.length, note: mean(labItems.map(x => x.note)), list: labItems };
  const assigns = u.class_id ? await db.prepare('SELECT * FROM assignments WHERE class_id=? ORDER BY due_at').all(u.class_id) : [];
  const stats = await seq(assigns, async a => await assignmentStatus(db, a, uid));
  const graded = (await seq(assigns.filter(a => a.kind !== 'lab'), async a => ({
    a,
    g: await assignmentGrade(db, a, uid)
  }))).filter(x => x.g);   // TP en devoir : comptés avec les TP
  const homeworkAvg = mean(graded.map(x => x.g.on20));
  const comments = await db.prepare('SELECT period, text, updated_at FROM report_comments WHERE user_id=?').all(uid);
  const periods = periodsFor(await db.prepare('SELECT type, period_scheme FROM schools WHERE id=?').get(u.school_id));
  comments.sort((x, y) => periods.indexOf(x.period) - periods.indexOf(y.period));
  const history = (await db.prepare('SELECT day, general, courses, homework FROM grades_history WHERE user_id=? ORDER BY day DESC LIMIT 90').all(uid)).reverse();
  return {
    student: { id: u.id, name: u.name, login: u.email, class_name: u.class_name, level: u.level, level_name: LEVEL_NAME[u.level] || '' },
    school: { name: school.name, city: school.city || '', director_name: school.director_name || '', director_title: school.director_title || 'Le chef d\'établissement',
      school_year: school.school_year || schoolYear(), signature: school.signature || null },
    courses, modules, exam, ctf: ctfRes, labs: labsRes,
    homework: graded.map(({ a, g }) => ({ id: a.id, title: a.title, due_at: a.due_at, ...g })),
    averages: { courses: coursesAvg, homework: homeworkAvg, exam: exam ? exam.note : null, ctf: ctfRes.note, labs: labsRes.note, general: mean([coursesAvg, homeworkAvg, exam ? exam.note : null, ctfRes.note, labsRes.note]) },
    progress: { done: courses.filter(c => c.total).length, total: courses.length },
    assignments: { done: stats.filter(s => s.done).length, total: stats.length, late: stats.filter(s => s.status === 'late' || s.status === 'late_done').length },
    periods, comments, history,
    // Appréciation affichée par défaut : la dernière période renseignée.
    appreciation: comments.length ? comments[comments.length - 1].text : '', appreciation_period: comments.length ? comments[comments.length - 1].period : ''
  };
}

// Enregistre le point du jour dans l'évolution des moyennes (appelé après chaque nouvelle note).
async function recordHistory(db, uid) {
  const g = await grades(db, uid); if (!g) return;
  const day = new Date().toISOString().slice(0, 10);
  await db.prepare(`INSERT INTO grades_history (user_id,day,general,courses,homework) VALUES (?,?,?,?,?)
    ON CONFLICT(user_id,day) DO UPDATE SET general=excluded.general, courses=excluded.courses, homework=excluded.homework`)
    .run(uid, day, g.averages.general, g.averages.courses, g.averages.homework);
}

/* ───── PDF ───── */
const FONT = path.join(__dirname, '..', 'assets', 'fonts');
const ACCENT = '#0a0a0a', INK = '#101010', MUTE = '#5e5e5e', LINE = '#e4e4e4';
const fmt = n => n == null ? '–' : String(n).replace('.', ',');

function page(doc, g) {
  const L = 50, W = doc.page.width - 100;
  // En-tête
  doc.rect(0, 0, doc.page.width, 6).fill(ACCENT);
  doc.fillColor(INK).font('B').fontSize(15).text(g.school.name, L, 34, { width: W * 0.65 });
  doc.font('R').fontSize(9).fillColor(MUTE).text([g.school.city, `Année scolaire ${g.school.school_year}`].filter(Boolean).join(' · '), L, doc.y + 2, { width: W * 0.65 });
  doc.font('B').fontSize(9).fillColor(ACCENT).text('CyberSafe Écoles', L, 36, { width: W, align: 'right' });
  doc.font('R').fontSize(8).fillColor(MUTE).text('Cybersécurité et numérique', L, 48, { width: W, align: 'right' });
  let y = 92;
  doc.font('B').fontSize(19).fillColor(INK).text('Relevé de notes', L, y); y = doc.y + 6;
  // Bloc étudiant
  doc.roundedRect(L, y, W, 54, 8).fill('#f5f5f5');
  const col = (lab, val, x) => { doc.font('R').fontSize(8).fillColor(MUTE).text(lab, x, y + 11); doc.font('B').fontSize(11).fillColor(INK).text(val || '–', x, y + 24, { width: W / 3 - 14 }); };
  col('Étudiant', g.student.name, L + 14); col('Classe', g.student.class_name, L + 14 + W / 3); col('Niveau', g.student.level_name, L + 14 + 2 * W / 3);
  y += 72;
  // Tableau des cours
  const cx = [L, L + W * 0.55, L + W * 0.78, L + W * 0.9];
  const head = () => {
    doc.font('B').fontSize(8).fillColor(MUTE);
    doc.text('MODULE', cx[0] + 6, y, { width: W * 0.5 }); doc.text('TYPE', cx[1], y); doc.text('RÉSULTAT', cx[2], y); doc.text('NOTE /20', cx[3], y, { width: W * 0.1, align: 'right' });
    y += 14; doc.moveTo(L, y).lineTo(L + W, y).strokeColor(LINE).lineWidth(1).stroke(); y += 5;
  };
  head();
  const row = (title, cat, res, note, bold) => {
    if (y > doc.page.height - 260) { doc.addPage(); y = 50; head(); }
    // Intitulés longs : retour à la ligne et hauteur de ligne adaptée (sinon le texte chevauche la ligne suivante).
    doc.font(bold ? 'B' : 'R').fontSize(9);
    const h = doc.heightOfString(title, { width: W * 0.53 });
    doc.fillColor(INK).text(title, cx[0] + 6, y, { width: W * 0.53 });
    doc.font('R').fillColor(MUTE).text(cat, cx[1], y, { width: W * 0.22, height: 11, lineBreak: false, ellipsis: true }).text(res, cx[2], y, { width: W * 0.12 });
    doc.font('B').fillColor(note == null ? MUTE : INK).text(fmt(note), cx[3], y, { width: W * 0.1, align: 'right' });
    y += Math.max(16, h + 6); doc.moveTo(L, y - 4).lineTo(L + W, y - 4).strokeColor('#eeeeee').lineWidth(.6).stroke();
  };
  (g.modules || []).forEach(m => row(m.name, 'Module', `${m.done}/${m.total} cours`, m.note));
  y += 4;
  row('Quiz final du niveau', 'Évaluation', g.exam ? `${g.exam.best}/${g.exam.total}` : 'Non passé', g.averages.exam, true);
  row('Défis CTF', 'Pratique', `${g.ctf.points} pts (objectif ${g.ctf.max})`, g.averages.ctf, true);
  if (g.labs && g.labs.count) row('Travaux pratiques', 'Pratique', `${g.labs.done}/${g.labs.count} TP notés`, g.averages.labs, true);
  if (g.homework.length) row(`Devoirs notés (${g.homework.length})`, 'Travail personnel', '', g.averages.homework, true);
  // Synthèse
  y += 10;
  const box = (lab, val, x, w, strong) => {
    doc.roundedRect(x, y, w, 50, 8).fill(strong ? ACCENT : '#f5f5f5');
    doc.font('R').fontSize(8).fillColor(strong ? '#e6e6e6' : MUTE).text(lab, x + 10, y + 9, { width: w - 20, height: 10, lineBreak: false, ellipsis: true });
    doc.font('B').fontSize(17).fillColor(strong ? '#ffffff' : INK).text(val, x + 10, y + 22, { width: w - 20 });
  };
  const cells = [['Cours', fmt(g.averages.courses)], ['Devoirs', fmt(g.averages.homework)], ['Quiz final', fmt(g.averages.exam)], ['Défis CTF', fmt(g.averages.ctf)]];
  if (g.labs && g.labs.count) cells.push(['TP', fmt(g.averages.labs)]);
  cells.push(['Moyenne générale', fmt(g.averages.general) + (g.averages.general == null ? '' : ' / 20'), true]);
  // La moyenne générale a une case plus large : « 15,3 / 20 » et son libellé tiennent sur une ligne.
  const unit = (W - 10 * (cells.length - 1)) / (cells.length - 1 + 1.7);
  let bx = L; cells.forEach(c => { const w = c[2] ? unit * 1.7 : unit; box(c[0], c[1], bx, w, c[2]); bx += w + 10; });
  y += 62;
  doc.font('R').fontSize(8.5).fillColor(MUTE).text(`Cours terminés : ${g.progress.done}/${g.progress.total}   ·   Devoirs rendus : ${g.assignments.done}/${g.assignments.total}${g.assignments.late ? ` (dont ${g.assignments.late} en retard)` : ''}`, L, y);
  y += 18;
  // Appréciation
  doc.font('B').fontSize(9).fillColor(INK).text('Appréciation' + (g.appreciation_period ? ` · ${g.appreciation_period}` : ''), L, y); y += 14;
  const ah = Math.max(46, doc.font('R').fontSize(9.5).heightOfString(g.appreciation || '–', { width: W - 20 }) + 20);
  doc.roundedRect(L, y, W, ah, 8).strokeColor(LINE).lineWidth(1).stroke();
  doc.fillColor(g.appreciation ? INK : MUTE).text(g.appreciation || 'Aucune appréciation saisie.', L + 10, y + 10, { width: W - 20 });
  y += ah + 18;
  // Signature
  const sx = L + W * 0.55, sw = W * 0.45;
  const date = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  doc.font('R').fontSize(9).fillColor(MUTE).text(`Fait${g.school.city ? ' à ' + g.school.city : ''}, le ${date}`, sx, y, { width: sw });
  doc.font('B').fontSize(9.5).fillColor(INK).text(g.school.director_title, sx, doc.y + 4, { width: sw });
  const sy = doc.y + 4;
  if (g.school.signature) {
    try { doc.image(Buffer.from(g.school.signature.split(',')[1], 'base64'), sx, sy, { fit: [sw * 0.8, 60] }); } catch {}
  }
  doc.font('R').fontSize(9.5).fillColor(INK).text(g.school.director_name || '', sx, sy + 64, { width: sw });
  // Pied de page (écrit dans la marge basse : on la libère pour éviter une page blanche)
  const mb = doc.page.margins.bottom; doc.page.margins.bottom = 0;
  doc.font('R').fontSize(7).fillColor(MUTE).text('Document édité par CyberSafe Écoles à partir des résultats enregistrés sur la plateforme. Notes ramenées sur 20. Note d’un module = moyenne de ses cours faits ; moyenne générale = moyenne des modules, des devoirs, des TP, du quiz final et des défis CTF disponibles.',
    L, doc.page.height - 44, { width: W, align: 'center', lineBreak: true });
  doc.page.margins.bottom = mb;
}

// Génère un PDF (un étudiant par page) et l'envoie dans la réponse HTTP.
// period : période dont l'appréciation figure sur le bulletin (par défaut, la dernière renseignée).
function withPeriod(g, period) {
  if (!period || !g) return g;
  const c = g.comments.find(x => x.period === period);
  return { ...g, appreciation: c ? c.text : '', appreciation_period: period };
}
function sendPdf(res, list, filename) {
  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: 'Relevé de notes', Author: 'CyberSafe Écoles' } });
  doc.registerFont('R', path.join(FONT, 'lexend-latin-400-normal.woff'));
  doc.registerFont('B', path.join(FONT, 'lexend-latin-600-normal.woff'));
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
  doc.pipe(res);
  list.forEach((g, i) => { if (i) doc.addPage(); page(doc, g); });
  if (!list.length) doc.font('R').fontSize(12).text('Aucun étudiant.');
  doc.end();
}
const fileSlug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'eleve';

module.exports = { grades, assignmentStatus, assignmentGrade, recordHistory, hiddenFor, periodsFor, withPeriod, sendPdf, fileSlug, schoolYear };
