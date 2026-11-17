'use strict';
// Devis / facture pro forma et facture définitive en PDF, pour le paiement par virement ou mandat administratif.
const path = require('path');
const PDFDocument = require('pdfkit');

const FONT = path.join(__dirname, '..', 'assets', 'fonts');
const ACCENT = '#0a0a0a', INK = '#101010', MUTE = '#5e5e5e', LINE = '#e4e4e4';
const eur = c => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const dfr = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

function totals(order, co) {
  const ht = order.amount_cents, tva = Math.round(ht * co.vatRate / 100);
  return { ht, tva, ttc: ht + tva };
}

// kind : 'quote' (devis / facture pro forma) ou 'invoice' (facture acquittée ou à payer après service fait)
function sendDocument(res, { kind, order, school, co, planName }) {
  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: kind === 'invoice' ? 'Facture' : 'Devis', Author: co.name } });
  doc.registerFont('R', path.join(FONT, 'lexend-latin-400-normal.woff'));
  doc.registerFont('B', path.join(FONT, 'lexend-latin-600-normal.woff'));
  const number = kind === 'invoice' ? order.invoice_number : order.number;
  const file = `${kind === 'invoice' ? 'facture' : 'devis'}-${number}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${file}"`);
  doc.pipe(res);
  const L = 50, W = doc.page.width - 100;
  doc.rect(0, 0, doc.page.width, 6).fill(ACCENT);

  // Émetteur
  doc.font('B').fontSize(14).fillColor(INK).text(co.name, L, 34);
  doc.font('R').fontSize(8.5).fillColor(MUTE).text([co.legalForm, co.address, `SIREN ${co.siren}`, co.vatNumber ? `TVA ${co.vatNumber}` : '', co.email, co.phone].filter(Boolean).join('\n'), L, doc.y + 2, { width: W * 0.5 });
  // Titre
  doc.font('B').fontSize(20).fillColor(ACCENT).text(kind === 'invoice' ? 'FACTURE' : 'DEVIS · FACTURE PRO FORMA', L, 34, { width: W, align: 'right' });
  doc.font('R').fontSize(9.5).fillColor(INK).text(`N° ${number}`, L, 62, { width: W, align: 'right' })
    .text(`Date : ${dfr(kind === 'invoice' ? order.paid_at || order.invoiced_at || Date.now() : order.created_at)}`, { width: W, align: 'right' });
  if (kind === 'invoice') doc.text(`Devis d'origine : ${order.number}`, { width: W, align: 'right' });
  if (kind === 'quote') doc.text(`Valable jusqu'au : ${dfr(Date.parse(order.created_at) + 30 * 864e5)}`, { width: W, align: 'right' });

  // Client
  let y = 150;
  doc.roundedRect(L + W * 0.5, y, W * 0.5, 92, 8).fill('#f5f5f5');
  doc.font('R').fontSize(8).fillColor(MUTE).text('CLIENT', L + W * 0.5 + 14, y + 12);
  doc.font('B').fontSize(10.5).fillColor(INK).text(order.billing_name || school.name, L + W * 0.5 + 14, y + 26, { width: W * 0.5 - 28 });
  doc.font('R').fontSize(9).fillColor(INK).text([order.billing_address, order.siret ? `SIRET ${order.siret}` : ''].filter(Boolean).join('\n'), { width: W * 0.5 - 28 });
  const refs = [order.purchase_order && `Bon de commande / n° d'engagement : ${order.purchase_order}`, order.service_code && `Code service : ${order.service_code}`].filter(Boolean);
  if (refs.length) doc.font('R').fontSize(9).fillColor(MUTE).text(refs.join('\n'), L, y + 12, { width: W * 0.45 });

  // Lignes
  y = 270;
  const cols = [L, L + W * 0.58, L + W * 0.7, L + W * 0.84];
  doc.font('B').fontSize(8).fillColor(MUTE);
  ['DÉSIGNATION', 'QTÉ', 'PRIX UNIT. HT', 'TOTAL HT'].forEach((h, i) => doc.text(h, cols[i] + (i ? 0 : 6), y, { width: i ? W * 0.14 : W * 0.55, align: i > 1 ? 'right' : 'left' }));
  y += 16; doc.moveTo(L, y).lineTo(L + W, y).strokeColor(LINE).lineWidth(1).stroke(); y += 10;
  const start = order.period_start ? dfr(order.period_start) : 'la date de paiement';
  doc.font('B').fontSize(10).fillColor(INK).text(`Abonnement annuel CyberSafe Écoles · formule ${planName}`, cols[0] + 6, y, { width: W * 0.55 });
  doc.font('R').fontSize(8.5).fillColor(MUTE).text(`${school.name} · parcours ${school.type === 'superieur' ? 'Université / Supérieur' : 'Lycée'} · 12 mois à compter de ${start}`, cols[0] + 6, doc.y + 2, { width: W * 0.55 });
  doc.font('R').fontSize(10).fillColor(INK);
  doc.text('1', cols[1], y, { width: W * 0.12, align: 'left' }).text(eur(order.amount_cents), cols[2], y, { width: W * 0.14, align: 'right' }).text(eur(order.amount_cents), cols[3], y, { width: W * 0.16, align: 'right' });
  y += 56; doc.moveTo(L, y).lineTo(L + W, y).strokeColor(LINE).stroke(); y += 12;

  // Totaux
  const t = totals(order, co);
  const line = (lab, val, bold) => { doc.font(bold ? 'B' : 'R').fontSize(bold ? 11 : 10).fillColor(INK).text(lab, L + W * 0.55, y, { width: W * 0.25 }).text(val, L + W * 0.8, y, { width: W * 0.2, align: 'right' }); y += bold ? 20 : 17; };
  line('Total HT', eur(t.ht));
  line(co.vatExempt ? 'TVA' : `TVA ${co.vatRate} %`, co.vatExempt ? '0,00 €' : eur(t.tva));
  line(co.vatExempt ? 'Total à payer' : 'Total TTC', eur(t.ttc), true);
  if (co.vatExempt) { doc.font('R').fontSize(8.5).fillColor(MUTE).text('TVA non applicable, article 293 B du CGI.', L + W * 0.55, y, { width: W * 0.45 }); y += 16; }

  // Paiement
  y += 18;
  if (kind === 'invoice' && order.status === 'paid') {
    doc.roundedRect(L, y, W, 40, 8).fill('#e7f6f0');
    doc.font('B').fontSize(10).fillColor('#0d8a60').text(`ACQUITTÉE · paiement reçu le ${dfr(order.paid_at)}`, L + 14, y + 14);
    y += 56;
  } else {
    const due = Date.parse(kind === 'invoice' ? (order.invoiced_at || Date.now()) : order.created_at) + co.paymentDays * 864e5;
    doc.font('B').fontSize(10).fillColor(INK).text('Règlement par virement ou mandat administratif', L, y); y = doc.y + 6;
    doc.roundedRect(L, y, W, 66, 8).strokeColor(LINE).stroke();
    doc.font('R').fontSize(9.5).fillColor(INK).text(`Titulaire : ${co.bank.holder || '[à compléter]'}\nIBAN : ${co.bank.iban || '[à compléter]'}\nBIC : ${co.bank.bic || '[à compléter]'}`, L + 14, y + 10, { width: W - 28 });
    doc.font('R').fontSize(9).fillColor(MUTE).text(`Référence à indiquer : ${number}`, L + W * 0.55, y + 10, { width: W * 0.42 })
      .text(`Échéance : ${dfr(due)} (${co.paymentDays} jours)`, L + W * 0.55, doc.y + 2, { width: W * 0.42 });
    y += 82;
    doc.font('R').fontSize(9).fillColor(MUTE).text(kind === 'quote'
      ? 'Pour accepter ce devis, retournez-le signé ou transmettez votre bon de commande. L\'accès est activé dès réception du paiement. Établissements publics : la facture définitive peut être déposée sur Chorus Pro sur demande.'
      : 'Établissements publics : facture déposée sur Chorus Pro sur demande.', L, y, { width: W });
    y = doc.y + 10;
  }
  // Mentions obligatoires entre professionnels
  const mb = doc.page.margins.bottom; doc.page.margins.bottom = 0;
  doc.font('R').fontSize(7).fillColor(MUTE).text(`En cas de retard de paiement : pénalités au taux de trois fois le taux d'intérêt légal et indemnité forfaitaire pour frais de recouvrement de 40 € (art. L441-10 du Code de commerce). Pas d'escompte pour paiement anticipé. ${co.name} · SIREN ${co.siren}.`,
    L, doc.page.height - 58, { width: W, align: 'center' });
  doc.page.margins.bottom = mb;
  if (kind === 'quote') { doc.font('R').fontSize(9).fillColor(INK).text('Bon pour accord (date, nom, signature et cachet) :', L, Math.min(y + 8, doc.page.height - 150)); }
  doc.end();
}

module.exports = { sendDocument, totals };
