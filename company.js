'use strict';
// Identité de l'éditeur (vous) : utilisée par les pages légales, les devis et les factures.
// Tout se règle par variables d'environnement : aucune donnée de société n'est écrite dans le code.
function company(env = process.env) {
  const v = (k, d = '') => String(env[k] || d).trim();
  const vatExempt = /^(1|true|oui|yes)$/i.test(v('COMPANY_VAT_EXEMPT'));
  return {
    name: v('COMPANY_NAME', '[Raison sociale à compléter]'),
    legalForm: v('COMPANY_LEGAL_FORM', '[forme juridique]'),
    address: v('COMPANY_ADDRESS', '[adresse à compléter]'),
    siren: v('COMPANY_SIREN', '[SIREN à compléter]'),
    vatNumber: v('COMPANY_VAT_NUMBER'),
    vatExempt,                         // micro-entreprise en franchise de TVA
    vatRate: vatExempt ? 0 : Number(v('COMPANY_VAT_RATE', '20')),
    director: v('COMPANY_DIRECTOR', '[directeur de la publication]'),
    email: v('CONTACT_EMAIL', '[e-mail de contact]'),
    phone: v('COMPANY_PHONE'),
    host: v('HOSTING_PROVIDER', '[hébergeur à compléter]'),
    hostAddress: v('HOSTING_ADDRESS', '[adresse de l\'hébergeur]'),
    dataLocation: v('DATA_LOCATION', '[pays / région d\'hébergement]'),
    court: v('COMPANY_COURT', '[tribunal compétent]'),
    bank: { holder: v('BANK_HOLDER') || v('COMPANY_NAME'), iban: v('BANK_IBAN'), bic: v('BANK_BIC') },
    capital: v('COMPANY_CAPITAL'),
    dpo: v('DPO_CONTACT'),
    mailProvider: v('MAIL_PROVIDER'),
    retentionDays: Math.max(0, Number(v('DATA_RETENTION_DAYS', '30'))),
    paymentDays: Math.max(0, Number(v('PAYMENT_TERMS_DAYS', '30'))),
    complete() { return !/\[/.test([this.name, this.address, this.siren].join('')) && !!this.bank.iban; }
  };
}
// Informations publiques pour les pages légales : seulement les valeurs réellement renseignées (jamais le RIB).
const PUBLIC = { name: 'COMPANY_NAME', legalForm: 'COMPANY_LEGAL_FORM', capital: 'COMPANY_CAPITAL', siren: 'COMPANY_SIREN', vatNumber: 'COMPANY_VAT_NUMBER',
  address: 'COMPANY_ADDRESS', director: 'COMPANY_DIRECTOR', email: 'CONTACT_EMAIL', phone: 'COMPANY_PHONE', host: 'HOSTING_PROVIDER',
  hostAddress: 'HOSTING_ADDRESS', dataLocation: 'DATA_LOCATION', court: 'COMPANY_COURT', dpo: 'DPO_CONTACT', mailProvider: 'MAIL_PROVIDER', mailLocation: 'MAIL_LOCATION' };
function publicInfo(env = process.env) {
  const out = {};
  for (const [k, e] of Object.entries(PUBLIC)) { const val = String(env[e] || '').trim(); if (val) out[k] = val; }
  const c = company(env);
  // Droits d'auteur : titulaire (COPYRIGHT_HOLDER, à défaut le nom de la société) et années (« 2026 » puis « 2026-2027 »…).
  const holder = String(env.COPYRIGHT_HOLDER || env.COMPANY_NAME || '').trim(); if (holder) out.copyright = holder;
  out.copyrightYears = copyrightYears();
  out.vatExempt = c.vatExempt; out.retentionDays = c.retentionDays; out.paymentDays = c.paymentDays;
  out.complete = ['name', 'legalForm', 'siren', 'address', 'director', 'email', 'host', 'hostAddress', 'dataLocation', 'court'].every(k => out[k]);
  return out;
}
const FIRST_YEAR = 2026;
const copyrightYears = (now = new Date()) => now.getFullYear() > FIRST_YEAR ? `${FIRST_YEAR}-${now.getFullYear()}` : String(FIRST_YEAR);
module.exports = { company, publicInfo, copyrightYears };
