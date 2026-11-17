// Met à jour la liste des cours affichée sur la page d'accueil (public/sample.js) à partir de content.js.
// Usage : node scripts/generation/gen-sample.js
const fs = require('fs'), path = require('path');
const content = require('../../content');
const file = path.join(__dirname, '..', '..', 'public', 'sample.js');
const mods = {}, stats = {};
for (const m of content) {
  (mods[m.level] ||= []).push(m.title);
  const s = stats[m.level] ||= { courses: 0, pages: 0, minutes: 0, exercises: 0, questions: 0 };
  s.courses++; s.minutes += m.duration || 15; s.questions += m.questions.length;
  s.pages += m.steps.filter(x => !x.kind).length;
  s.exercises += (m.steps.find(x => x.kind === 'exercises') || { items: [] }).items.length;
}
const lines = fs.readFileSync(file, 'utf8').split('\n').filter(l => !/^window\.(LEVEL_(MODULES|STATS)|TRACKS)=/.test(l));
while (lines.length && lines[lines.length - 1] === '') lines.pop();
fs.writeFileSync(file, [...lines, 'window.LEVEL_MODULES=' + JSON.stringify(mods) + ';', 'window.LEVEL_STATS=' + JSON.stringify(stats) + ';', 'window.TRACKS=' + JSON.stringify(require('../../content/programmes').TRACKS) + ';', ''].join('\n'));
console.log(Object.entries(stats).map(([l, s]) => `${l} : ${s.courses} cours, ${s.pages} pages, ${Math.round(s.minutes / 60)} h, ${s.exercises} exercices, ${s.questions} questions`).join('\n'));
