// Catalogue des cours : uniquement l'enseignement supérieur (BTS, Licence, BUT, Bachelor, Master).
// Format question : [énoncé, [options], index de la bonne réponse, explication]
// Cours universitaires (BTS, Licence, BUT, Bachelor, Master).
// Un cours peut décrire : intro + objectives + prerequisites (→ page d'introduction), des steps (avec « schema »),
// et des exercises (→ page d'exercices corrigés avant le quiz).
// Ajoute les compléments (content-extra/) : pages de cours avant les défis interactifs, exercices à la suite.
const EXTRA = require('./content-extra');
function enrich(m) {
  const x = EXTRA[m.title]; if (!x) return m;
  const steps = [...m.steps], firstChallenge = steps.findIndex(s => s.kind);
  if (x.steps) steps.splice(firstChallenge < 0 ? steps.length : firstChallenge, 0, ...x.steps);
  const pages = steps.filter(s => !s.kind).length;   // environ 3 minutes par page de cours
  return { ...m, steps, exercises: [...(m.exercises || []), ...(x.exercises || [])], duration: Math.max(m.duration || 15, pages * 3) };
}
function build(m) {
  m = enrich(m);
  const steps = [...m.steps];
  if (m.objectives || m.intro) steps.unshift({ kind: 'intro', icon: '🎯', title: 'Introduction', text: m.intro || m.summary, objectives: m.objectives || [], prerequisites: m.prerequisites || [], plan: m.steps.map(x => x.title) });
  if (m.exercises && m.exercises.length) steps.push({ kind: 'exercises', icon: '🧪', title: 'Exercices', text: 'Entraîne-toi avant le quiz : questions à réponse courte, QCM, questions ouvertes et études de cas. Ces exercices ne sont pas notés ; tes réponses sont enregistrées et la correction s\'affiche après chaque réponse.', items: m.exercises });
  return { level: m.level, title: m.title, summary: m.summary, icon: m.icon, category: m.category || 'Sensibilisation', duration: m.duration || 15, steps, questions: m.questions };
}
// Plateforme 100 % enseignement supérieur : seuls les cours du supérieur sont publiés.
module.exports = require('./content-captures').apply([
  ...[...require('./courses-superieur'),
    ...require('./courses-superieur-2'), ...require('./courses-superieur-3'), ...require('./courses-dev-ia'), ...require('./courses-filieres'),
    ...require('./courses-parcours-bts'), ...require('./courses-parcours-licence'), ...require('./courses-parcours-but'),
    ...require('./courses-parcours-bachelor'), ...require('./courses-parcours-master'),
    ...require('./courses-parcours-2a'), ...require('./courses-parcours-2b'), ...require('./courses-parcours-2c'),
    ...require('./courses-parcours-3a'), ...require('./courses-parcours-3b'),
    ...require('./courses-15-bts-cyber'), ...require('./courses-15-bts-iadata'), ...require('./courses-15-bts-dev')].map(build)
].filter(m => m.level === 'superieur'));
