// Met à jour la liste des cours affichée sur la page d'accueil (public/sample.js) à partir de content.js.
// Usage : node scripts/gen-sample.js
const fs = require('fs'), path = require('path');
const content = require('../content');
const file = path.join(__dirname, '..', 'public', 'sample.js');
const mods = {}; for (const m of content) (mods[m.level] ||= []).push(m.title);
const lines = fs.readFileSync(file, 'utf8').split('\n').filter(l => !l.startsWith('window.LEVEL_MODULES='));
while (lines.length && lines[lines.length - 1] === '') lines.pop();
fs.writeFileSync(file, [...lines, 'window.LEVEL_MODULES=' + JSON.stringify(mods) + ';', ''].join('\n'));
console.log(Object.entries(mods).map(([l, t]) => `${l} : ${t.length} cours`).join(', '));
