'use strict';
// Base de test : SQLite en mémoire par défaut, ou un schéma PostgreSQL neuf si TEST_DATABASE_URL est défini
// (ex. TEST_DATABASE_URL=postgres://postgres:motdepasse@127.0.0.1:5432/cybersafe npm test).
const crypto = require('crypto');
const { open } = require('../db');
module.exports = function testDb() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return open(':memory:');
  return open(url + (url.includes('?') ? '&' : '?') + 'schema=t_' + crypto.randomBytes(6).toString('hex'));
};
