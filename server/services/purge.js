'use strict';
const { asStore } = require('../core/storage');
// Conservation et suppression des données (promesses des CGV et du contrat de sous-traitance RGPD) :
// - un établissement dont l'accès a pris fin est supprimé DATA_RETENTION_DAYS jours plus tard (30 par défaut),
//   après un e-mail d'avertissement 7 jours avant ;
// - la direction peut supprimer son établissement à tout moment ;
// - les demandes de devis sans suite sont effacées après 3 ans.
// Les commandes et factures sont conservées (obligation comptable de 10 ans), sans l'e-mail de contact.
const plans = require('./plans');
const DAY = 86400000;
const WARN_DAYS = 7;

const retentionDays = env => Math.max(0, Number(env.DATA_RETENTION_DAYS ?? 30) || 0);

// Fin effective de l'accès (essai ou abonnement + délai de grâce), en millisecondes ; 0 si inconnue.
function accessEnd(s) {
  if (s.status === 'deleted') return 0;
  if (s.status === 'trial') return Date.parse(s.trial_ends_at) || 0;
  const end = Date.parse(s.period_end) || 0;
  return end ? end + plans.GRACE_DAYS * DAY : 0;
}
// Date à laquelle les données seront supprimées si rien ne change (null tant que l'accès est ouvert ou si la date est inconnue).
function purgeAt(s, env, now = Date.now()) {
  const end = accessEnd(s);
  if (!end || end > now) return null;
  return new Date(end + retentionDays(env) * DAY).toISOString();
}

// Supprime toutes les données d'un établissement. L'établissement reste comme trace minimale (nom, statut « deleted »)
// pour que ses factures restent consultables.
async function deleteSchool(db, schoolId, { store, uploadDir } = {}) {
  store = asStore(store || uploadDir);
  const sid = Number(schoolId);
  const users = 'SELECT id FROM users WHERE school_id=?', mods = 'SELECT id FROM modules WHERE school_id=?';
  await db.transaction(async () => {
    await db.prepare(`DELETE FROM course_files WHERE module_id IN (${mods})`).run(sid);
    await db.prepare(`DELETE FROM class_teachers WHERE class_id IN (SELECT id FROM classes WHERE school_id=?) OR user_id IN (${users})`).run(sid, sid);
    await db.prepare(`DELETE FROM assignment_grades WHERE assignment_id IN (SELECT id FROM assignments WHERE school_id=?) OR user_id IN (${users})`).run(sid, sid);
    await db.prepare(`DELETE FROM class_modules WHERE class_id IN (SELECT id FROM classes WHERE school_id=?) OR module_id IN (${mods})`).run(sid, sid);
    await db.prepare(`DELETE FROM exercise_responses WHERE user_id IN (${users}) OR module_id IN (${mods})`).run(sid, sid);
    await db.prepare(`DELETE FROM submissions WHERE assignment_id IN (SELECT id FROM assignments WHERE school_id=?) OR user_id IN (${users})`).run(sid, sid);
    await db.prepare('DELETE FROM project_runs WHERE school_id=?').run(sid);
    await db.prepare('DELETE FROM assignments WHERE school_id=?').run(sid);
    await db.prepare(`DELETE FROM progress WHERE user_id IN (${users}) OR module_id IN (${mods})`).run(sid, sid);
    await db.prepare(`DELETE FROM questions WHERE module_id IN (${mods})`).run(sid);
    await db.prepare('DELETE FROM modules WHERE school_id=?').run(sid);
    for (const t of ['ctf_state', 'exams', 'appreciations', 'password_resets', 'report_comments', 'grades_history', 'lab_state', 'lab_reports', 'lab_report_grades']) await db.prepare(`DELETE FROM ${t} WHERE user_id IN (${users})`).run(sid);
    await require('./chat').purgeSchool(db, sid);
    // Les fichiers en dernier : rendus de devoirs et comptes rendus de TP y font référence (clés étrangères).
    await db.prepare('DELETE FROM files WHERE school_id=?').run(sid);
    await db.prepare('DELETE FROM users WHERE school_id=?').run(sid);
    await db.prepare('DELETE FROM audit_log WHERE school_id=?').run(sid);
    await db.prepare('DELETE FROM classes WHERE school_id=?').run(sid);
    await db.prepare('UPDATE orders SET contact_email=NULL WHERE school_id=?').run(sid);
    await db.prepare(`UPDATE orders SET status='canceled' WHERE school_id=? AND status='pending'`).run(sid);
    await db.prepare(`UPDATE schools SET status='deleted', deleted_at=?, director_name=NULL, director_title=NULL, signature=NULL, city=NULL,
      owner_note=NULL, purge_warned_for=NULL WHERE id=?`).run(new Date().toISOString(), sid);
  })();
  // Les fichiers déposés par l'établissement sont effacés du stockage (disque ou S3).
  if (store) await store.delPrefix(String(sid));
}

// Un abonnement Stripe encore vivant ne doit jamais conduire à supprimer les données d'un client qui paie
// (par exemple si les webhooks ont été mal configurés) : on vérifie auprès de Stripe avant de supprimer.
async function stillPaying(s, stripe) {
  if (!s.stripe_subscription_id) return false;
  if (!stripe) return true;   // impossible de vérifier : on ne supprime pas
  try {
    const sub = await stripe.subscriptions.retrieve(s.stripe_subscription_id);
    return ['active', 'trialing', 'past_due'].includes(sub?.status);
  } catch (e) { return e?.statusCode !== 404; }
}

// Passe quotidienne. Renvoie un compte rendu (utile pour les journaux et les tests).
async function runMaintenance({ db, env = process.env, mailer, stripe, appUrl = '', store, uploadDir, now = Date.now() }) {
  store = asStore(store || uploadDir);
  const out = { warned: [], deleted: [], skipped: [], quotes: 0, resets: 0, files: 0 };
    // Seuls les fichiers réellement orphelins : PDF de cours rattachés à aucun cours, dépôts de devoir jamais validés,
  // comptes rendus de TP sans étudiant. Les rendus validés des étudiants ne sont JAMAIS effacés ici.
  const orphans = await db.prepare(`SELECT id, storage FROM files WHERE created_at < ? AND (
      (kind='course' AND id NOT IN (SELECT file_id FROM course_files))
      OR (kind='submission' AND id NOT IN (SELECT file_id FROM submissions WHERE file_id IS NOT NULL))
      OR (kind='lab-report' AND id NOT IN (SELECT file_id FROM lab_reports))
      OR (kind='subject' AND id NOT IN (SELECT file_id FROM assignments WHERE file_id IS NOT NULL)))`).all(new Date(now - DAY).toISOString());
  for (const f of orphans) {
    await db.prepare('DELETE FROM files WHERE id=?').run(f.id);
    if (store) await store.del(f.storage);
    out.files++;
  }
  if (/^(0|off|false|non)$/i.test(String(env.AUTO_PURGE ?? ''))) return out;
  const keep = retentionDays(env) * DAY;
  const schools = await db.prepare("SELECT * FROM schools WHERE status <> 'deleted'").all();
  for (const s of schools) {
    const end = accessEnd(s);
    if (!end || end > now) continue;
    const when = end + keep;
    if (now >= when) {
      if (await stillPaying(s, stripe)) { out.skipped.push(s.id); console.warn(`Suppression reportée : l'établissement n°${s.id} a encore un abonnement Stripe actif.`); continue; }
      await deleteSchool(db, s.id, { store }); out.deleted.push(s.id);
      console.log(`Données supprimées (fin d'accès + ${retentionDays(env)} j) : établissement n°${s.id}`);
    } else if (when - now <= WARN_DAYS * DAY) {
      const date = new Date(when).toISOString();
      if (s.purge_warned_for === date) continue;
      const admin = await db.prepare("SELECT name, email FROM users WHERE school_id=? AND role='admin' ORDER BY id LIMIT 1").get(s.id);
      if (admin && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email) && mailer) {
        await mailer.purgeWarning(admin.email, { name: admin.name, school: s.name, date: new Date(when).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }), url: appUrl + '/' }).catch(() => {});
      }
      await db.prepare('UPDATE schools SET purge_warned_for=? WHERE id=?').run(date, s.id);
      out.warned.push(s.id);
    }
  }
  const limit = new Date(now - 3 * 365 * DAY).toISOString().replace('T', ' ').slice(0, 19);
  out.quotes = Number((await db.prepare("DELETE FROM quotes WHERE created_at < ? AND status <> 'gagné'").run(limit)).changes);
  out.resets = Number((await db.prepare('DELETE FROM password_resets WHERE expires_at < ?').run(new Date(now).toISOString())).changes);
  return out;
}

// Lancement au démarrage (après 1 minute) puis toutes les 24 heures.
function startMaintenance(opts) {
  const run = () => runMaintenance(opts).then(r => { if (r.deleted.length || r.warned.length || r.quotes || r.files) console.log('Maintenance des données :', JSON.stringify(r)); })
    .catch(e => console.error('Maintenance des données :', e.message));
  const first = setTimeout(run, 60000); first.unref();
  const every = setInterval(run, DAY); every.unref();
  return () => { clearTimeout(first); clearInterval(every); };
}

module.exports = { deleteSchool, runMaintenance, startMaintenance, purgeAt, accessEnd, retentionDays };
