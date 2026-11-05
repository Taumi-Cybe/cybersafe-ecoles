'use strict';
// Envoi d'e-mails transactionnels via SMTP (Brevo, Mailjet, OVH, Gmail Workspace…).
// Sans configuration SMTP, les messages sont seulement écrits dans le journal du serveur : rien ne casse en local.
const nodemailer = require('nodemailer');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function createMailer(env, opts = {}) {
  const from = env.MAIL_FROM || (env.CONTACT_EMAIL ? `CyberSafe Écoles <${env.CONTACT_EMAIL}>` : 'CyberSafe Écoles <no-reply@localhost>');
  let transport = opts.transport || null;
  if (!transport && env.SMTP_HOST) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), secure: Number(env.SMTP_PORT) === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS || '' } : undefined
    });
  }
  const sent = [];   // derniers messages (tests et diagnostic)

  // Gabarit HTML sobre, lisible dans tous les clients de messagerie.
  const layout = (title, body, cta) => `<!doctype html><html lang="fr"><body style="margin:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#101010">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #e4e4e4;border-radius:14px">
<tr><td style="padding:22px 28px;border-bottom:3px solid #0a0a0a;font-weight:bold;font-size:17px">CyberSafe <span style="color:#5e5e5e;font-weight:normal">Écoles</span></td></tr>
<tr><td style="padding:26px 28px;font-size:15px;line-height:1.6"><h1 style="font-size:20px;margin:0 0 14px">${esc(title)}</h1>${body}
${cta ? `<p style="margin:26px 0 8px"><a href="${esc(cta.url)}" style="background:#0a0a0a;color:#fff;text-decoration:none;padding:12px 22px;border-radius:9px;font-weight:bold;display:inline-block">${esc(cta.label)}</a></p>
<p style="font-size:12px;color:#5e5e5e;word-break:break-all">Si le bouton ne fonctionne pas, copiez ce lien : ${esc(cta.url)}</p>` : ''}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e4e4e4;font-size:12px;color:#5e5e5e">Message automatique envoyé par CyberSafe Écoles. Merci de ne pas y répondre directement.</td></tr>
</table></td></tr></table></body></html>`;

  async function send({ to, subject, title, html, text, cta, replyTo }) {
    const msg = { from, to, subject, replyTo, html: layout(title || subject, html, cta), text: text + (cta ? `\n\n${cta.label} : ${cta.url}` : '') };
    sent.push({ to, subject, text: msg.text, at: new Date().toISOString() }); if (sent.length > 50) sent.shift();
    if (!transport) {
      // En production on n'écrit jamais le contenu (il peut contenir un lien de réinitialisation) dans les journaux.
      console.log(`[e-mail non envoyé : SMTP non configuré] À : ${to} · Objet : ${subject}${env.NODE_ENV === 'production' ? '' : `\n${msg.text}\n`}`);
      return { skipped: true };
    }
    try { await transport.sendMail(msg); return { ok: true }; }
    catch (e) { console.error(`Échec d'envoi d'e-mail à ${to} : ${e.message}`); return { error: e.message }; }
  }

  return {
    configured: !!transport, sent,
    welcome: (to, { name, school, type, url }) => send({
      to, subject: 'Bienvenue sur CyberSafe Écoles', title: `Bienvenue, ${name} !`,
      html: `<p>L'espace de <b>${esc(school)}</b> est prêt (parcours <b>${type === 'superieur' ? 'Université / Supérieur' : 'Lycée'}</b>). Votre essai gratuit de 30 jours commence aujourd'hui.</p>
        <p>Pour démarrer :</p><ol><li>Créez vos classes.</li><li>Importez la liste de vos étudiants : les identifiants sont générés pour vous.</li><li>Ajoutez vos enseignants, puis donnez les premiers devoirs.</li></ol>`,
      text: `Bienvenue ${name} ! L'espace de ${school} est prêt. Votre essai gratuit de 30 jours commence aujourd'hui.\n1. Créez vos classes.\n2. Importez la liste de vos étudiants.\n3. Ajoutez vos enseignants et donnez les premiers devoirs.`,
      cta: { label: 'Ouvrir mon espace', url } }),
    reset: (to, { name, url }) => send({
      to, subject: 'Réinitialisation de votre mot de passe', title: 'Choisir un nouveau mot de passe',
      html: `<p>Bonjour ${esc(name)},</p><p>Une demande de réinitialisation du mot de passe de votre compte a été faite. Le lien ci-dessous est valable <b>1 heure</b> et ne peut servir qu'une fois.</p>
        <p>Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe reste inchangé.</p>`,
      text: `Bonjour ${name},\nUne demande de réinitialisation du mot de passe de votre compte a été faite. Le lien est valable 1 heure et ne sert qu'une fois.\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
      cta: { label: 'Choisir un nouveau mot de passe', url } }),
    // Alerte de sécurité envoyée au titulaire du compte (nouvelle connexion, mot de passe ou double authentification modifiés).
    securityAlert: (to, { name, what, when, ip, ua, url }) => send({
      to, subject: `Sécurité de votre compte : ${what}`, title: what,
      html: `<p>Bonjour ${esc(name)},</p><p><b>${esc(what)}</b> sur votre compte CyberSafe Écoles.</p>
        <ul><li>Date : ${esc(when)}</li><li>Adresse IP : ${esc(ip || 'inconnue')}</li><li>Navigateur : ${esc(String(ua || 'inconnu').slice(0, 120))}</li></ul>
        <p>Si c'est bien vous, aucune action n'est nécessaire. <b>Sinon</b>, changez immédiatement votre mot de passe (lien ci-dessous), activez la double authentification et prévenez la direction de votre établissement.</p>`,
      text: `Bonjour ${name},\n${what} sur votre compte CyberSafe Écoles.\nDate : ${when}\nAdresse IP : ${ip || 'inconnue'}\nNavigateur : ${String(ua || 'inconnu').slice(0, 120)}\nSi ce n'est pas vous : changez immédiatement votre mot de passe et prévenez la direction.`,
      cta: { label: 'Sécuriser mon compte', url } }),
    quoteAlert: (to, q, url) => send({
      to, replyTo: q.email, subject: `Nouvelle demande de devis : ${q.org}`, title: 'Nouvelle demande de devis',
      html: `<p><b>${esc(q.org)}</b><br>${esc(q.name)} · <a href="mailto:${esc(q.email)}">${esc(q.email)}</a>${q.phone ? ' · ' + esc(q.phone) : ''}</p>
        <p>Public : ${esc({ lycee: 'lycées', superieur: 'supérieur', mixte: 'les deux' }[q.type] || 'non précisé')}${q.students ? ` · environ ${Number(q.students).toLocaleString('fr-FR')} étudiants` : ''}</p>
        ${q.message ? `<p style="white-space:pre-wrap;background:#f5f5f5;border-radius:8px;padding:12px">${esc(q.message)}</p>` : ''}`,
      text: `${q.org}\n${q.name} · ${q.email}${q.phone ? ' · ' + q.phone : ''}\n${q.message || ''}`,
      cta: { label: 'Voir les demandes', url } }),
    quoteConfirm: (to, q) => send({
      to, subject: 'Votre demande de devis CyberSafe Écoles', title: 'Demande bien reçue',
      html: `<p>Bonjour ${esc(q.name)},</p><p>Merci pour votre intérêt. Nous avons bien reçu votre demande pour <b>${esc(q.org)}</b> et revenons vers vous sous 2 jours ouvrés.</p>`,
      text: `Bonjour ${q.name},\nNous avons bien reçu votre demande pour ${q.org} et revenons vers vous sous 2 jours ouvrés.` }),
    orderAlert: (to, o, url) => send({
      to, subject: `Nouvelle commande par virement : ${o.number}`, title: 'Nouvelle commande à encaisser',
      html: `<p><b>${esc(o.billing_name)}</b> a demandé un devis <b>${esc(o.number)}</b> (formule ${esc(o.plan_name)}, ${esc(o.amount)} HT).</p>
        ${o.purchase_order ? `<p>Bon de commande : ${esc(o.purchase_order)}</p>` : ''}<p>Quand le virement arrive, marquez la commande comme payée : l'accès est activé pour un an et la facture est émise.</p>`,
      text: `${o.billing_name} a demandé le devis ${o.number} (formule ${o.plan_name}, ${o.amount} HT).`,
      cta: { label: 'Voir les commandes', url } }),
    purgeWarning: (to, { name, school, date, url }) => send({
      to, subject: `Vos données seront supprimées le ${date}`, title: 'Suppression prochaine de vos données',
      html: `<p>Bonjour ${esc(name)},</p><p>L'accès de <b>${esc(school)}</b> à CyberSafe Écoles a pris fin. Comme prévu par nos conditions, ses données (classes, comptes, résultats, devoirs, cours créés) seront <b>définitivement supprimées le ${esc(date)}</b>.</p>
        <p>D'ici là, vous pouvez <b>exporter toutes vos données</b> ou <b>choisir une formule</b> pour retrouver immédiatement votre espace, depuis l'onglet « Facturation ». Les factures déjà émises restent conservées.</p>`,
      text: `Bonjour ${name},\nL'accès de ${school} a pris fin. Ses données seront définitivement supprimées le ${date}. Exportez-les ou choisissez une formule depuis l'onglet Facturation pour les conserver.`,
      cta: { label: 'Exporter ou renouveler', url } }),
    schoolDeleted: (to, { name, school }) => send({
      to, subject: 'Établissement supprimé', title: 'Vos données ont été supprimées',
      html: `<p>Bonjour ${esc(name)},</p><p>À votre demande, l'espace de <b>${esc(school)}</b> et toutes ses données (classes, comptes, résultats, devoirs, cours) ont été supprimés. Les sauvegardes qui les contiennent encore sont effacées sous 7 jours. Seules les factures émises sont conservées, comme l'exige la loi.</p><p>Merci d'avoir utilisé CyberSafe Écoles.</p>`,
      text: `Bonjour ${name},\nÀ votre demande, l'espace de ${school} et toutes ses données ont été supprimés. Les sauvegardes sont effacées sous 7 jours. Seules les factures émises sont conservées.` }),
    orderPaid: (to, o, url) => send({
      to, subject: `Paiement reçu : abonnement activé (${o.invoice_number})`, title: 'Merci, votre abonnement est actif',
      html: `<p>Nous avons bien reçu votre règlement pour la commande <b>${esc(o.number)}</b>. L'abonnement de votre établissement (formule <b>${esc(o.plan_name)}</b>) est actif jusqu'au <b>${esc(o.until)}</b>.</p>
        <p>Votre facture acquittée <b>${esc(o.invoice_number)}</b> est disponible dans l'onglet « Abonnement » de votre espace.</p>`,
      text: `Paiement reçu pour la commande ${o.number}. Abonnement ${o.plan_name} actif jusqu'au ${o.until}. Facture ${o.invoice_number} disponible dans l'onglet Abonnement.`,
      cta: { label: 'Ouvrir mon espace', url } })
  };
}

module.exports = { createMailer };
