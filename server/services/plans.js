// Tarifs et règles d'abonnement : c'est le SEUL fichier à modifier pour changer les prix.
// Montants en centimes d'euro. ⚠ Les prix ci-dessous (≈ 1,30 € puis ≈ 0,90 € par élève et par an) sont des valeurs de départ à confirmer avant la mise en ligne.
const content = require('../../content');
const perLevel = l => content.filter(m => m.level === l).length;
const CONTENT = `Le parcours de votre établissement : ${perLevel('lycee')} cours (lycée) ou ${perLevel('superieur')} cours (supérieur)`;

module.exports = {
  CURRENCY: 'eur',
  TRIAL_DAYS: 30,          // essai gratuit à l'inscription, sans carte bancaire
  TRIAL_MAX_STUDENTS: 50,  // nombre d'élèves autorisés pendant l'essai
  GRACE_DAYS: 7,           // accès conservé après l'échéance, le temps qu'un paiement soit relancé
  PRICE_NOTE: 'Prix annuels HT, par établissement. Essai gratuit de 30 jours, sans carte bancaire.',
  PLANS: [
    {
      id: 'ecole', name: 'École', price_cents: 39000, students: 300,
      description: 'Pour un petit lycée ou un centre de formation.',
      features: ['Jusqu\'à 300 élèves', 'Comptes enseignants illimités', CONTENT, 'Devoirs, relevés de notes signés, défis CTF', 'Support par e-mail']
    },
    {
      id: 'etablissement', name: 'Établissement', price_cents: 89000, students: 1000, popular: true,
      description: 'Pour un grand lycée, une université ou un campus.',
      features: ['Jusqu\'à 1 000 élèves', 'Comptes enseignants illimités', CONTENT, 'Devoirs, relevés de notes signés, défis CTF', 'Support prioritaire']
    },
    {
      id: 'academie', name: 'Académie', price_cents: null, students: null, contact: true,
      description: 'Pour un rectorat, une collectivité ou un réseau d\'établissements.',
      features: ['Plus de 1 000 élèves', 'Accompagnement au déploiement', 'Facturation sur devis']
    }
  ]
};
