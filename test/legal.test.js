'use strict';
const test = require('node:test'), assert = require('node:assert');
const { publicInfo, copyrightYears } = require('../server/services/company');

test('droits d\'auteur : titulaire et années', () => {
  assert.equal(copyrightYears(new Date('2026-10-22')), '2026');
  assert.equal(copyrightYears(new Date('2028-01-05')), '2026-2028');
  assert.equal(publicInfo({ COMPANY_NAME: 'Ma Société' }).copyright, 'Ma Société');
  assert.equal(publicInfo({ COMPANY_NAME: 'Ma Société', COPYRIGHT_HOLDER: 'Jean Dupont' }).copyright, 'Jean Dupont');
  assert.equal(publicInfo({}).copyright, undefined);
  assert.equal(publicInfo({ BANK_IBAN: 'FR76…' }).iban, undefined, 'le RIB n\'est jamais public');
});

test('CGV : article sur la licence d\'utilisation', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'legal.html'), 'utf8');
  assert.match(html, /id="cgv-licence">6\. Licence d'utilisation et propriété intellectuelle/);
  for (const n of [7, 8, 9, 10]) assert.match(html, new RegExp(`<h3>${n}\\. `));
  assert.match(html, /Tous droits réservés/);
});
