'use strict';
// Compléments de contenu, rangés par thème, fusionnés dans content.js par titre de module :
// pages de cours supplémentaires (steps) et exercices (num, text, choice, open, case).
// Un même titre peut être complété par plusieurs fichiers : on concatène alors steps et exercises.
const parts = [require('./reseaux-infra'), require('./systemes-cloud-crypto'), require('./web-incidents-grc'), require('./sensibilisation'), require('./details'), require('./dev-ia'), require('./snt-approfondi')];
const out = {};
for (const part of parts) for (const [title, data] of Object.entries(part)) {
  if (!out[title]) out[title] = { steps: [], exercises: [] };
  if (data.steps) out[title].steps.push(...data.steps);
  if (data.exercises) out[title].exercises.push(...data.exercises);
}
module.exports = out;
