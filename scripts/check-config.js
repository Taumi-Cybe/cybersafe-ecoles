#!/usr/bin/env node
'use strict';
// Vérifie la configuration avant la mise en ligne : `npm run check` (lit .env s'il existe).
// Bloquant = le serveur ne doit pas démarrer ainsi en production. À compléter = fonctionne, mais une fonction manque.
const fs = require('fs');
const path = require('path');
const { company, publicInfo } = require('../company');

function checkConfig(env = process.env) {
  const errors = [], warnings = [], ok = [];
  const has = k => String(env[k] || '').trim() !== '';
  // Indispensable
  if (!has('JWT_SECRET') || env.JWT_SECRET.length < 32) errors.push('JWT_SECRET : 32 caractères aléatoires minimum (générer : node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))").');
  else ok.push('Secret des sessions');
  if (!/^[0-9a-f]{64}$/i.test(String(env.FILES_KEY || '').trim())) errors.push('FILES_KEY : clé de chiffrement des fichiers et sauvegardes, 64 caractères hexadécimaux (générer : openssl rand -hex 32). Conservez-en une copie hors du serveur : sans elle, fichiers et sauvegardes sont illisibles.');
  else ok.push('FILES_KEY : fichiers déposés et sauvegardes chiffrés (AES-256-GCM)');
  if (!has('APP_URL')) errors.push('APP_URL : adresse publique du site (https://…), utilisée dans les e-mails et par Stripe.');
  else if (!/^https:\/\/[^/]+/.test(env.APP_URL)) errors.push('APP_URL doit commencer par https:// en production.');
  else if (/\/$/.test(env.APP_URL)) warnings.push('APP_URL : retirez le « / » final.');
  else ok.push('Adresse publique ' + env.APP_URL);
  // Base de données et fichiers. Un hébergeur au disque éphémère (Scalingo, Heroku…) efface tout fichier local
  // à chaque redéploiement : il faut alors PostgreSQL ET un stockage objet S3.
  const pgUrl = env.DATABASE_URL || env.SCALINGO_POSTGRESQL_URL || '';
  const ephemeral = /^(1|oui|true)$/i.test(String(env.EPHEMERAL_DISK || '')) || has('SCALINGO_POSTGRESQL_URL') || (has('CONTAINER') && has('APP') && has('REGION_NAME'));
  if (has('S3_BUCKET')) {
    const miss = ['S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'].filter(k => !has(k));
    if (miss.length) errors.push('Stockage S3 : ' + miss.join(' et ') + ' manquant(s).');
    else if (!has('S3_ENDPOINT')) warnings.push('S3_ENDPOINT vide : AWS sera utilisé. Pour Scaleway, OVH ou Outscale, indiquez l\'adresse du fournisseur (ex. https://s3.fr-par.scw.cloud).');
    else ok.push('Fichiers déposés dans le stockage S3 « ' + env.S3_BUCKET + ' » (chiffrés avant envoi)');
  } else if (ephemeral) errors.push('Disque éphémère : définissez S3_BUCKET, S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID et S3_SECRET_ACCESS_KEY, sinon les fichiers déposés seront perdus au prochain redéploiement.');
  if (pgUrl) {
    if (!/^postgres(ql)?:\/\//.test(pgUrl)) errors.push('DATABASE_URL doit commencer par postgres:// ou postgresql://.');
    else ok.push('Base PostgreSQL');
    return finish();
  }
  if (ephemeral) { errors.push('Disque éphémère : ajoutez une base PostgreSQL (addon Scalingo PostgreSQL : SCALINGO_POSTGRESQL_URL est alors fournie). Une base SQLite y serait perdue.'); return finish(); }
  const dbFile = env.DB_FILE || path.join(__dirname, '..', 'data', 'data.db');
  if (!env.DB_FILE) warnings.push('DB_FILE non défini : la base sera dans ./data. Sur un hébergeur, pointez vers un disque persistant (ex. /data/data.db).');
  try { fs.mkdirSync(path.dirname(dbFile), { recursive: true }); fs.accessSync(path.dirname(dbFile), fs.constants.W_OK); ok.push('Dossier de la base accessible en écriture (' + path.dirname(dbFile) + ')'); }
  catch { errors.push(`Le dossier de la base (${path.dirname(dbFile)}) n'est pas accessible en écriture.`); }
  return finish();
  function finish() {
  // Paiement par carte
  if (has('STRIPE_SECRET_KEY') !== has('STRIPE_WEBHOOK_SECRET')) errors.push('Stripe : STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET vont ensemble (sinon les paiements ne débloquent pas l\'accès).');
  else if (!has('STRIPE_SECRET_KEY')) warnings.push('Paiement par carte désactivé (STRIPE_SECRET_KEY vide) : seuls le virement et le devis sont proposés.');
  else if (/^sk_test_/.test(env.STRIPE_SECRET_KEY)) warnings.push('Stripe est en mode TEST (sk_test_…) : aucun vrai paiement ne sera encaissé.');
  else if (!/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY)) errors.push('STRIPE_SECRET_KEY ne ressemble pas à une clé Stripe.');
  else ok.push('Stripe en mode réel');
  if (has('STRIPE_WEBHOOK_SECRET') && !/^whsec_/.test(env.STRIPE_WEBHOOK_SECRET)) errors.push('STRIPE_WEBHOOK_SECRET doit commencer par whsec_.');
  // E-mails
  if (!has('SMTP_HOST')) warnings.push('SMTP non configuré : aucun e-mail envoyé (bienvenue, mot de passe oublié, devis, factures).');
  else { ok.push('SMTP ' + env.SMTP_HOST); if (!has('MAIL_FROM')) warnings.push('MAIL_FROM : indiquez un expéditeur de votre domaine (SPF/DKIM).'); }
  if (!has('CONTACT_EMAIL')) warnings.push('CONTACT_EMAIL vide : pas d\'adresse de contact affichée.');
  // Espace propriétaire
  if (!has('OWNER_TOKEN')) warnings.push('OWNER_TOKEN vide : l\'espace propriétaire (devis, virements) est fermé.');
  else if (env.OWNER_TOKEN.length < 16) errors.push('OWNER_TOKEN : 16 caractères minimum (le serveur refuse un jeton plus court).');
  else if (env.OWNER_TOKEN.length < 32) warnings.push('OWNER_TOKEN : préférez 32 caractères aléatoires ou plus.');
  else ok.push('Espace propriétaire protégé');
  // Société, pages légales, virement
  const L = publicInfo(env), co = company(env);
  if (!L.complete) warnings.push('Pages légales incomplètes : renseignez COMPANY_NAME, COMPANY_LEGAL_FORM, COMPANY_SIREN, COMPANY_ADDRESS, COMPANY_DIRECTOR, CONTACT_EMAIL, HOSTING_PROVIDER, HOSTING_ADDRESS, DATA_LOCATION, COMPANY_COURT.');
  else ok.push('Mentions légales complètes');
  if (has('COMPANY_SIREN') && !/^\d{9}$/.test(env.COMPANY_SIREN.replace(/\s/g, ''))) errors.push('COMPANY_SIREN : 9 chiffres.');
  if (!co.vatExempt && !has('COMPANY_VAT_NUMBER')) warnings.push('TVA : indiquez COMPANY_VAT_NUMBER, ou COMPANY_VAT_EXEMPT=oui si vous êtes en franchise en base.');
  if (!has('BANK_IBAN')) warnings.push('BANK_IBAN vide : les devis par virement n\'auront pas de coordonnées bancaires.');
  else if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(env.BANK_IBAN.replace(/\s/g, '').toUpperCase())) errors.push('BANK_IBAN ne ressemble pas à un IBAN.');
  else ok.push('Coordonnées bancaires pour les virements');
  if (env.NODE_ENV !== 'production') warnings.push('NODE_ENV n\'est pas « production ».');
  return { errors, warnings, ok };
  }
}

if (require.main === module) {
  try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch {}
  const { errors, warnings, ok } = checkConfig(process.env);
  for (const m of ok) console.log('  ✔ ' + m);
  for (const m of warnings) console.log('  ⚠ ' + m);
  for (const m of errors) console.log('  ✘ ' + m);
  console.log(errors.length ? `\n${errors.length} problème(s) bloquant(s) à corriger avant la mise en ligne.` : `\nConfiguration utilisable${warnings.length ? ` (${warnings.length} point(s) à compléter)` : ''}.`);
  process.exit(errors.length ? 1 : 0);
}
module.exports = { checkConfig };
