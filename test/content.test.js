'use strict';
// Contrôles du contenu pédagogique : séparation des niveaux, 15 pages minimum au supérieur, exercices et schémas bien formés.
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
  cycle: s => Array.isArray(s.nodes) && s.nodes.length >= 3
};
const KINDS = ['num', 'text', 'choice', 'open', 'case'];

test('niveaux : aucun cours partagé entre lycée et supérieur', () => {
  const by = l => new Set(content.filter(m => m.level === l).map(m => m.title));
  const L = by('lycee'), S = by('superieur');
  assert.ok(L.size >= 15 && S.size >= 15);
  assert.deepEqual([...L].filter(t => S.has(t)), []);
  assert.ok(content.every(m => ['lycee', 'superieur'].includes(m.level)));
});

test('le supérieur propose plus de cours que le lycée', () => {
  const n = l => content.filter(m => m.level === l).length;
  assert.ok(n('superieur') > n('lycee'), `supérieur ${n('superieur')} / lycée ${n('lycee')}`);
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
