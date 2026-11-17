'use strict';
// Abonnement : essai gratuit, paiement annuel Stripe, accès selon l'état de l'abonnement.
const plans = require('./plans');
const DAY = 86400000;
const planById = id => plans.PLANS.find(p => p.id === id) || null;
const httpError = (status, message, extra = {}) => Object.assign(new Error(message), { status, expose: true, ...extra });

// L'établissement a-t-il le droit d'utiliser la plateforme en ce moment, et pour combien d'étudiants ?
function access(school, now = Date.now()) {
  const trialEnd = school.trial_ends_at ? Date.parse(school.trial_ends_at) : 0;
  const periodEnd = school.period_end ? Date.parse(school.period_end) : 0;
  if (school.status === 'active' || school.status === 'past_due') {
    const plan = planById(school.plan);
    if (now < periodEnd + plans.GRACE_DAYS * DAY)
      return { allowed: true, state: school.status, ends_at: school.period_end, limit: plan ? plan.students : null };
    return { allowed: false, state: 'expired', ends_at: school.period_end, limit: null };
  }
  if (school.status === 'trial') {
    if (now < trialEnd) return { allowed: true, state: 'trial', ends_at: school.trial_ends_at, limit: school.trial_limit || plans.TRIAL_MAX_STUDENTS };
    return { allowed: false, state: 'trial_expired', ends_at: school.trial_ends_at, limit: null };
  }
  return { allowed: false, state: school.status === 'canceled' ? 'canceled' : 'expired', ends_at: school.period_end, limit: null };
}

const STRIPE_STATUS = { active: 'active', trialing: 'active', past_due: 'past_due', unpaid: 'canceled', canceled: 'canceled', incomplete_expired: 'canceled', paused: 'canceled' };

function createBilling({ db, stripe, appUrl }) {
  const getSchool = async id => await db.prepare('SELECT * FROM schools WHERE id=?').get(id);
  const studentCount = async id => (await db.prepare("SELECT COUNT(*) n FROM users WHERE school_id=? AND role='student'").get(id)).n;

  async function summary(s) {
    const a = await access(s), plan = planById(s.plan);
    return {
      state: a.state, allowed: a.allowed, ends_at: a.ends_at, plan: plan ? plan.id : null, plan_name: plan ? plan.name : null,
      students: await studentCount(s.id), limit: a.limit, cancel_at_period_end: !!s.cancel_at_period_end,
      can_pay: !!stripe, can_manage: !!(stripe && s.stripe_customer_id),
      auto_renew: !!(s.stripe_subscription_id && (s.status === 'active' || s.status === 'past_due') && !s.cancel_at_period_end)
    };
  }

  async function checkout(s, adminLogin, planId, base) {
    if (!stripe) throw httpError(503, 'Le paiement en ligne n\'est pas encore activé sur cette plateforme.');
    const plan = planById(planId);
    if (!plan || !plan.price_cents) throw httpError(400, 'Formule inconnue.');
    const a = await access(s);
    if ((a.state === 'active' || a.state === 'past_due') && !s.cancel_at_period_end)
      throw httpError(409, 'Un abonnement est déjà actif. Utilisez « Gérer l\'abonnement ».');
    const n = await studentCount(s.id);
    if (plan.students != null && n > plan.students)
      throw httpError(409, `Votre établissement compte ${n} étudiants : la formule ${plan.name} en autorise ${plan.students}.`);
    const meta = { school_id: String(s.id), plan: plan.id };
    const params = {
      mode: 'subscription', locale: 'fr', allow_promotion_codes: true, billing_address_collection: 'required',
      line_items: [{ quantity: 1, price_data: { currency: plans.CURRENCY, unit_amount: plan.price_cents, recurring: { interval: 'year' },
        product_data: { name: `CyberSafe Écoles, formule ${plan.name} (1 an)` } } }],
      client_reference_id: String(s.id), metadata: meta, subscription_data: { metadata: meta },
      success_url: `${base}/?billing=success`, cancel_url: `${base}/?billing=cancel`
    };
    if (s.stripe_customer_id) params.customer = s.stripe_customer_id;
    else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminLogin)) params.customer_email = adminLogin;
    const session = await stripe.checkout.sessions.create(params);
    return session.url;
  }

  async function portal(s, base) {
    if (!stripe) throw httpError(503, 'Le paiement en ligne n\'est pas encore activé sur cette plateforme.');
    if (!s.stripe_customer_id) throw httpError(409, 'Aucun abonnement à gérer pour le moment.');
    const session = await stripe.billingPortal.sessions.create({ customer: s.stripe_customer_id, return_url: `${base}/` });
    return session.url;
  }

  // Applique l'état d'un abonnement Stripe à l'établissement, sauf si l'événement est plus ancien que le dernier appliqué.
  async function apply(schoolId, sub, at, extra = {}) {
    const s = await getSchool(schoolId); if (!s) return;
    if (s.billing_event_at && at < s.billing_event_at) return;
    const status = STRIPE_STATUS[sub.status]; if (!status) return;
    const end = sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end;
    const customer = extra.customer || (typeof sub.customer === 'string' ? sub.customer : sub.customer?.id) || null;
    await db.prepare(`UPDATE schools SET status=?, plan=COALESCE(?,plan), period_end=COALESCE(?,period_end), cancel_at_period_end=?,
      stripe_customer_id=COALESCE(?,stripe_customer_id), stripe_subscription_id=?, billing_event_at=? WHERE id=?`)
      .run(status, extra.plan || sub.metadata?.plan || null, end ? new Date(end * 1000).toISOString() : null,
        sub.cancel_at_period_end ? 1 : 0, customer, sub.id, at, schoolId);
  }
  const schoolOf = async sub => Number(sub.metadata?.school_id)
    || (await db.prepare('SELECT id FROM schools WHERE stripe_customer_id=?').get(typeof sub.customer === 'string' ? sub.customer : sub.customer?.id || ''))?.id;

  async function handleEvent(event) {
    const o = event.data.object;
    if (event.type === 'checkout.session.completed') {
      if (o.mode !== 'subscription' || !o.subscription) return;
      const id = Number(o.client_reference_id || o.metadata?.school_id); if (!id) return;
      const sub = await stripe.subscriptions.retrieve(typeof o.subscription === 'string' ? o.subscription : o.subscription.id);
      await apply(id, sub, event.created, { customer: typeof o.customer === 'string' ? o.customer : o.customer?.id, plan: o.metadata?.plan });
    } else if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated') {
      const id = await schoolOf(o); if (id) await apply(id, o, event.created);
    } else if (event.type === 'customer.subscription.deleted') {
      const id = await schoolOf(o); const s = id && (await getSchool(id)); if (!s) return;
      if (s.stripe_subscription_id && s.stripe_subscription_id !== o.id) return;   // un ancien abonnement qui se termine
      if (s.billing_event_at && event.created < s.billing_event_at) return;
      await db.prepare("UPDATE schools SET status='canceled', cancel_at_period_end=0, billing_event_at=? WHERE id=?").run(event.created, id);
    }
  }

  return { access, summary, checkout, portal, handleEvent, getSchool, studentCount, planById, httpError };
}

module.exports = { access, createBilling, planById, httpError };
