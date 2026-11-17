'use strict';
// Base de test : SQLite en mémoire par défaut, ou un schéma PostgreSQL neuf si TEST_DATABASE_URL est défini
// (ex. TEST_DATABASE_URL=postgres://postgres:motdepasse@127.0.0.1:5432/cybersafe npm test).
const crypto = require('crypto');
const { open } = require('../server/core/db');
module.exports = function testDb() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return open(':memory:');
  return open(url + (url.includes('?') ? '&' : '?') + 'schema=t_' + crypto.randomBytes(6).toString('hex'));
};

// Stockage de test : dossier temporaire par défaut, ou un serveur compatible S3 si TEST_S3_ENDPOINT est défini
// (préfixe aléatoire par instance pour isoler les tests).
module.exports.testS3 = () => !process.env.TEST_S3_ENDPOINT ? {} : {
  S3_ENDPOINT: process.env.TEST_S3_ENDPOINT, S3_BUCKET: process.env.TEST_S3_BUCKET || 'cybersafe-test', S3_REGION: 'us-east-1', S3_FORCE_PATH_STYLE: '1',
  S3_ACCESS_KEY_ID: process.env.TEST_S3_KEY || 'S3RVER', S3_SECRET_ACCESS_KEY: process.env.TEST_S3_SECRET || 'S3RVER', S3_PREFIX: 't' + crypto.randomBytes(5).toString('hex')
};
