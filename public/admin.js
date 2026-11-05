// Espace établissement (suivi, classes, comptes, facturation) et espace enseignant.
// Utilise les fonctions globales de index.html : $, app, esc, api, me, LV, ROLE, init, render.
(function () {
  const fmtDate = d => d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const daysLeft = d => Math.max(0, Math.ceil((Date.parse(d) - Date.now()) / 864e5));
  const money = (c, cur = 'eur') => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: cur.toUpperCase(), maximumFractionDigits: 0 });
  const field = (id, label, attrs = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" ${attrs}></div>`;
  const sel = (id, name, opts, label) => `<div class="field"><label for="${id}">${label}</label><select id="${id}" name="${name}">${opts}</select></div>`;
  const scoreClass = s => s === null ? '' : s >= 75 ? 'good' : s >= 50 ? 'mid' : 'low';
  const levelOpts = () => Object.entries(LV).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');

  /* ── Fichiers CSV (séparateur « ; » et BOM pour Excel en français) ── */
  const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  function download(name, rows) {
    const blob = new Blob(['﻿' + rows.map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ── Boîtes de dialogue ── */
  function modal(title, body, buttons) {
    return new Promise(resolve => {
      const d = document.createElement('dialog'); d.className = 'dlg';
      d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><div class="dlg-body">${body}</div><div class="dlg-act">${buttons.map(b => `<button class="btn ${b.cls || 'secondary'} sm" value="${b.value}">${esc(b.label)}</button>`).join('')}</div></form>`;
      document.body.appendChild(d);
      d.addEventListener('close', () => { resolve(d.returnValue); d.remove(); });
      d.showModal();
    });
  }
  const confirmBox = (title, text, label) => modal(title, `<p>${text}</p>`, [{ label: 'Annuler', value: 'no' }, { label, value: 'yes', cls: 'danger' }]).then(v => v === 'yes');
  const credBox = (title, rows) => modal(title, `<p class="mute">Notez ou téléchargez ces identifiants : le mot de passe ne sera plus affiché ensuite. C'est un mot de passe provisoire : il faudra en choisir un nouveau à la première connexion.</p>
    <div class="tbl-wrap"><table class="tbl"><tbody>${rows.map(r => `<tr><td>${esc(r[0])}</td><td><code>${esc(r[1])}</code></td><td><code>${esc(r[2])}</code></td></tr>`).join('')}</tbody></table></div>`, [{ label: 'Fermer', value: 'ok', cls: '' }]);

  function passwordDialog() {
    const d = document.createElement('dialog'); d.className = 'dlg';
    const rec = (me && me.recovery_email) || '';
    d.innerHTML = `<div class="dlg-in"><h2>Mon compte</h2>
      <form id="pwf" class="acc-sec"><h3>Changer mon mot de passe</h3>
        ${field('pw0', 'Mot de passe actuel', 'type="password" autocomplete="current-password" required')}
        ${field('pw1', 'Nouveau mot de passe (10 caractères minimum)', 'type="password" autocomplete="new-password" minlength="10" required')}
        ${field('pw2', 'Confirmer le nouveau mot de passe', 'type="password" autocomplete="new-password" minlength="10" required')}
        <div class="err" id="pwerr" role="alert"></div>
        <div class="right"><button class="btn sm">Enregistrer le mot de passe</button></div></form>
      <form id="ref" class="acc-sec"><h3>E-mail de récupération</h3>
        <p class="mute sm">Renseigne une adresse e-mail personnelle : si tu oublies ton mot de passe, tu pourras le réinitialiser toi-même depuis « Mot de passe oublié ? », sans attendre ton établissement.</p>
        ${field('re0', 'Adresse e-mail de récupération', `type="email" autocomplete="email" value="${esc(rec)}" placeholder="prenom.nom@exemple.fr"`)}
        <div class="err" id="reerr" role="alert"></div>
        <div class="right"><button class="btn secondary sm">Enregistrer l'e-mail</button></div></form>
      <section class="acc-sec" id="t2sec"></section>
      <div class="dlg-act"><button type="button" class="btn secondary sm" id="pwx">Fermer</button></div></div>`;
    document.body.appendChild(d); d.showModal();
    d.querySelector('#pwx').onclick = () => { d.close(); d.remove(); };
    Security.accountSection(d.querySelector('#t2sec'));
    d.querySelector('#pwf').onsubmit = async e => {
      e.preventDefault();
      try { await api('/api/change-password', 'POST', { currentPassword: d.querySelector('#pw0').value, newPassword: d.querySelector('#pw1').value, confirmPassword: d.querySelector('#pw2').value }); toast('Mot de passe modifié.'); d.querySelector('#pwf').reset(); }
      catch (x) { if (!x.handled) d.querySelector('#pwerr').textContent = x.message; }
    };
    d.querySelector('#ref').onsubmit = async e => {
      e.preventDefault(); d.querySelector('#reerr').textContent = '';
      try { const r = await api('/api/me/recovery-email', 'PUT', { email: d.querySelector('#re0').value.trim() }); if (me) me.recovery_email = r.recovery_email; toast(r.recovery_email ? 'E-mail de récupération enregistré.' : 'E-mail de récupération retiré.'); }
      catch (x) { if (!x.handled) d.querySelector('#reerr').textContent = x.message; }
    };
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 4000);
  }

  /* ── Suivi (tableau de bord) ── */
  function metrics(d) {
    const students = d.reduce((a, c) => a + c.students.length, 0), scored = d.filter(c => c.avgScore !== null);
    const avg = scored.length ? Math.round(scored.reduce((a, c) => a + c.avgScore, 0) / scored.length) : null;
    const comp = d.length ? Math.round(d.reduce((a, c) => a + c.completion, 0) / d.length) : 0;
    return `<div class="metrics"><div class="metric"><b>${d.length}</b><span>Classes</span></div><div class="metric"><b>${students}</b><span>Étudiants</span></div><div class="metric"><b>${comp}%</b><span>Avancement moyen</span></div><div class="metric"><b>${avg === null ? '–' : avg + '%'}</b><span>Score moyen</span></div></div>`;
  }
  function dashHTML(d) {
    if (!d.length) return '<div class="empty">Aucune classe pour le moment.</div>';
    const open = d.length === 1;
    return d.map(c => `<details class="card dash-cls"${open ? ' open' : ''}><summary class="class-head"><h3>${icon('chevron-right', 18, 2)}${esc(c.name)}</h3>
        <span class="dash-mini"><span>${c.students.length} étudiant${c.students.length > 1 ? 's' : ''}</span><span>Avancement <b>${c.completion}%</b></span><span>Score <b>${c.avgScore == null ? '–' : c.avgScore + '%'}</b></span><span>Moyenne <b>${c.average == null ? '–' : String(c.average).replace('.', ',')}</b></span></span></summary>
        <div class="right"><a class="btn secondary sm" href="/api/report/class/${c.id}.pdf" download>${icon('download', 15)} Relevés de la classe (PDF)</a></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Étudiant</th><th>Cours terminés</th><th>Score cours</th><th>Quiz final</th><th>CTF</th><th>Devoirs /20</th><th>Moyenne /20</th><th><span class="sr-only">Mot de passe</span></th></tr></thead><tbody>${c.students.map(s => `<tr><td>${esc(s.name)}</td>
        <td><div class="prog-cell"><div class="meter"><i style="width:${s.modulesTotal ? 100 * s.modulesDone / s.modulesTotal : 0}%"></i></div><span>${s.modulesDone}/${s.modulesTotal}</span></div></td>
        <td><span class="pill ${scoreClass(s.avgScore)}">${s.avgScore === null ? '–' : s.avgScore + '%'}</span></td>
        <td><span class="pill ${scoreClass(s.exam ?? null)}">${s.exam == null ? '–' : s.exam + '%'}</span></td><td>${s.ctf ? `<b>${s.ctf}</b> pts` : '<span class="mute">–</span>'}</td>
        <td>${s.homework == null ? '<span class="mute">–</span>' : String(s.homework).replace('.', ',')}</td><td><b>${s.average == null ? '–' : String(s.average).replace('.', ',')}</b></td>
        <td class="right nowrap"><button class="mini-btn" data-rsx="${s.id}" data-name="${esc(s.name)}" title="Réinitialiser le mot de passe de ${esc(s.name)}">${icon('key-round', 14, 2)} Mot de passe</button></td></tr>`).join('') || '<tr><td colspan="8" class="mute">Aucun étudiant dans cette classe</td></tr>'}</tbody></table></div></details>`).join('');
  }
  // Réinitialise le mot de passe d'un étudiant (direction ou enseignant de la classe) et affiche l'identifiant provisoire.
  function wireDashReset(pane) {
    pane.querySelectorAll('[data-rsx]').forEach(b => b.onclick = async () => {
      if (!await confirmBox('Réinitialiser le mot de passe', `Un nouveau mot de passe provisoire sera créé pour <b>${esc(b.dataset.name)}</b>. L'ancien ne fonctionnera plus. ${esc(b.dataset.name)} devra en choisir un nouveau à la prochaine connexion.`, 'Réinitialiser')) return;
      try { const r = await api(`/api/users/${b.dataset.rsx}/reset-password`, 'POST'); await credBox('Nouveau mot de passe', [[b.dataset.name, r.login, r.password]]); }
      catch (x) { if (!x.handled) toast(x.message); }
    });
  }
  const exportResults = d => download('resultats-cybersafe.csv', [['Classe', 'Filière', 'Étudiant', 'Cours terminés', 'Cours au total', 'Score cours (%)', 'Quiz final (%)', 'Points CTF', 'Devoirs (/20)', 'Moyenne générale (/20)'],
    ...d.flatMap(c => c.students.map(s => [c.name, c.programme || '', s.name, s.modulesDone, s.modulesTotal, s.avgScore ?? '', s.exam ?? '', s.ctf || 0, s.homework ?? '', s.average ?? '']))]);

  /* ── Accès suspendu / expiré ── */
  function gateScreen(info) {
    if (me && me.role === 'admin') { adminView('billing', 'Votre accès est suspendu : choisissez une formule pour le rétablir.'); return; }
    app.innerHTML = `<div class="container"><div class="card gate"><span class="gate-ic">${icon('lock', 26, 2)}</span><h1>Accès suspendu</h1>
      <p class="mute">L'abonnement de votre établissement n'est plus actif. Vos résultats sont conservés : prévenez l'administrateur de l'établissement pour rétablir l'accès.</p></div></div>`;
  }

  /* ── Espace établissement ── */
  let tab = 'follow';
  // Navigation courte : quelques grandes rubriques, et leurs pages en second niveau (boutons sous les onglets).
  // [clé, libellé, icône, [[page, libellé], …]] — une rubrique d'une seule page n'affiche pas de second niveau.
  const ADMIN_NAV = [
    ['home', 'Accueil', 'house', [['follow', 'Suivi']]],
    ['school', 'Classes et comptes', 'users', [['classes', 'Classes'], ['accounts', 'Comptes'], ['security', 'Sécurité']]],
    ['teach', 'Pédagogie', 'graduation-cap', [['courses', 'Cours'], ['homework', 'Devoirs'], ['labs', 'TP']]],
    ['notes', 'Notes', 'pen-line', [['rendus', 'À corriger'], ['book', 'Carnet de notes'], ['reports', 'Bulletins']]],
    ['messages', 'Messages', 'message-circle', [['messages', 'Messages']]],
    ['billing', 'Abonnement', 'receipt', [['billing', 'Facturation']]]];
  const TEACH_NAV = [
    ['home', 'Accueil', 'house', [['follow', 'Suivi']]],
    ['teach', 'Pédagogie', 'graduation-cap', [['courses', 'Mes cours'], ['homework', 'Devoirs'], ['labs', 'TP']]],
    ['notes', 'Notes', 'pen-line', [['rendus', 'À corriger'], ['book', 'Carnet de notes'], ['reports', 'Bulletins']]],
    ['messages', 'Messages', 'message-circle', [['messages', 'Messages']]]];
  const groupOf = (nav, page) => nav.find(g => g[3].some(p => p[0] === page)) || nav[0];
  const lastPage = {};   // dernière page ouverte dans chaque rubrique
  // Onglets de rubrique + second niveau. go(page) ouvre une page ; locked(page) grise une rubrique.
  function navHTML(nav, page, locked = () => false) {
    const g = groupOf(nav, page); lastPage[g[0]] = page;
    const badge = k => k === 'messages' ? ' data-chat-tab' : k === 'notes' ? ' data-rendus-tab' : '';
    return `<nav class="atabs gtabs" role="tablist" aria-label="Rubriques">${nav.map(([k, v, ic, pages]) => `<button role="tab" data-g="${k}" data-page="${lastPage[k] || pages[0][0]}" aria-selected="${k === g[0]}" ${locked(k) ? 'disabled' : ''}${badge(k)}>${icon(ic, 17, 2)}<span>${v}</span></button>`).join('')}</nav>
      ${g[3].length > 1 ? `<div class="seg subnav" role="tablist" aria-label="${esc(g[1])}">${g[3].map(([k, v]) => `<button role="tab" data-page="${k}" aria-selected="${k === page}">${v}</button>`).join('')}</div>` : ''}`;
  }
  const wireNav = go => app.querySelectorAll('[data-page]').forEach(b => b.onclick = () => go(b.dataset.page));
  // Compteur « à corriger » sur la rubrique Notes.
  const rendusBadge = () => Rendus.count().then(n => { const b = app.querySelector('[data-rendus-tab]'); if (!b) return; b.querySelector('.tab-n')?.remove(); if (n) b.insertAdjacentHTML('beforeend', ` <span class="tab-n">${n}</span>`); }).catch(() => {});

  async function adminView(want, notice) {
    if (want) tab = want === 'notes' ? 'rendus' : want;
    const bill = await api('/api/billing');
    if (!bill.allowed && tab !== 'billing') tab = 'billing';
    app.innerHTML = `<div class="container stack"><div class="page-title"><h1>Espace établissement</h1><p class="mute">${esc(me.school || '')}</p></div>
      ${navHTML(ADMIN_NAV, tab, k => !bill.allowed && k !== 'billing')}
      ${tab === 'follow' || tab === 'billing' || bill.state !== 'trial' ? banner(bill) : ''}${notice ? `<div class="notice warn" role="alert">${esc(notice)}</div>` : ''}<div id="pane" class="stack"></div></div>`;
    wireNav(adminView);
    if (bill.allowed) { Chat.badge(); rendusBadge(); }
    const pane = $('#pane');
    ({ follow: p => followPane(p, true), classes: classesPane, accounts: accountsPane, courses: p => Staff.coursesPane(p), homework: p => Staff.homeworkPane(p), labs: p => Labs.teacherPane(p, () => api('/api/classes')),
      rendus: p => Rendus.pane(p, 'inbox'), book: p => Rendus.pane(p, 'book'), messages: p => Chat.pane(p), reports: p => Staff.reportsPane(p, true), billing: billingPane, security: p => Security.pane(p) })[tab](pane, bill);
  }

  function banner(b) {
    if (b.state === 'trial') { const n = daysLeft(b.ends_at); return `<div class="notice">Essai gratuit : <b>${n} jour${n > 1 ? 's' : ''}</b> restant${n > 1 ? 's' : ''} (${b.students}/${b.limit} étudiants). <a href="#" data-admin-go="billing">Voir les formules</a></div>`; }
    if (b.state === 'past_due') return `<div class="notice warn">Le dernier paiement n'a pas abouti. Mettez à jour votre moyen de paiement dans l'onglet Facturation pour éviter la suspension.</div>`;
    if (b.cancel_at_period_end && b.allowed) return `<div class="notice">Votre abonnement prend fin le ${fmtDate(b.ends_at)}.</div>`;
    return '';
  }

  // Accueil : ce qui demande une action (à corriger, messages, réglages manquants), puis les résultats par classe.
  async function followPane(pane, isAdmin) {
    const [d, todo, unread, users, classes] = await Promise.all([api('/api/dashboard'), Rendus.count().catch(() => 0), api('/api/chat/unread').then(r => r.unread).catch(() => 0),
      isAdmin ? api('/api/users') : [], isAdmin ? api('/api/classes') : []]);
    const go = isAdmin ? adminView : teacherView;
    const noClass = users.filter(u => u.role === 'student' && !u.class_id).length;
    const noSpec = classes.filter(c => c.level === 'superieur' && !c.specialite).length;
    const noTeacher = classes.filter(c => !(c.teacher_ids || []).length).length;
    const acts = [
      todo && ['rendus', 'inbox', `${todo} rendu${todo > 1 ? 's' : ''} à corriger`, 'm4'],
      unread && ['messages', 'message-circle', `${unread} message${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''}`, 'm1'],
      noClass && ['accounts', 'users', `${noClass} étudiant${noClass > 1 ? 's' : ''} sans classe : ${noClass > 1 ? 'ils ne voient' : 'il ne voit'} aucun cours`, 'm5'],
      noSpec && ['classes', 'compass', `${noSpec} classe${noSpec > 1 ? 's' : ''} sans formation choisie`, 'm5'],
      noTeacher && ['classes', 'graduation-cap', `${noTeacher} classe${noTeacher > 1 ? 's' : ''} sans enseignant`, 'm2']].filter(Boolean);
    const quick = isAdmin ? [['accounts', 'user-plus', 'Ajouter des étudiants'], ['homework', 'clock', 'Donner un devoir'], ['reports', 'file-text', 'Préparer les bulletins']]
      : [['homework', 'clock', 'Donner un devoir'], ['rendus', 'inbox', 'Corriger les rendus'], ['messages', 'message-circle', 'Écrire à une classe']];
    pane.innerHTML = `<section class="todo-row">${acts.length ? acts.map(([pg, ic, t, h]) => `<button class="todo" data-go="${pg}" style="--h:var(--${h});--h-soft:var(--${h}-soft);--h-ink:var(--${h}-ink)">${icon(ic, 18, 2)}<span>${esc(t)}</span>${icon('arrow-right', 16, 2)}</button>`).join('')
        : `<div class="todo ok">${icon('check', 18, 2)}<span>Rien d'urgent : tout est à jour.</span></div>`}</section>
      <div class="quick">${quick.map(([pg, ic, t]) => `<button class="btn secondary sm" data-go="${pg}">${icon(ic, 16, 2)} ${t}</button>`).join('')}</div>
      ${d.length ? metrics(d) : ''}<div class="toolbar"><h2>Résultats par classe</h2><button class="btn secondary sm" id="exp" ${d.length ? '' : 'disabled'}>${icon('download', 16)} Exporter (CSV)</button></div>
      ${d.length ? dashHTML(d) : isAdmin ? '<div class="empty">Aucune classe pour le moment. Commencez par <b>Classes et comptes</b>.</div>' : Staff.NO_CLASS()}`;
    pane.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    $('#exp').onclick = () => exportResults(d); wireDashReset(pane);
  }

  // Cases à cocher des enseignants (une classe peut en avoir plusieurs).
  const teacherChecks = (teachers, ids = [], prefix = 'tc') => teachers.length
    ? `<fieldset class="t-checks"><legend>Enseignants de la classe</legend>${teachers.map(t => `<label><input type="checkbox" name="teacher_ids" value="${t.id}" id="${prefix}${t.id}" ${ids.includes(t.id) ? 'checked' : ''}> ${esc(t.name)}</label>`).join('')}</fieldset>`
    : `<p class="note">Aucun enseignant pour l'instant : créez leurs comptes dans l'onglet <b>Comptes</b>, puis associez-les à la classe.</p>`;
  const checkedIds = form => [...form.querySelectorAll('input[name=teacher_ids]:checked')].map(i => Number(i.value));

  async function classesPane(pane) {
    const sup = me.school_type === 'superieur';
    const [classes, users, progData] = await Promise.all([api('/api/classes'), api('/api/users'), api('/api/programmes')]);
    const PROGS = progData.programmes, SPECS = progData.specialites || [];
    const progName = id => (PROGS.find(p => p.id === id) || {}).short || '';
    const progSelect = (id, cur, attrs = '') => `<select ${attrs}><option value="__auto">Automatique (d'après le nom)</option><option value="" ${cur === '' ? 'selected' : ''}>Aucune (tout le catalogue)</option>${PROGS.map(p => `<option value="${p.id}" ${p.id === cur ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`;
    const specName = id => (SPECS.find(x => x.id === id) || {}).name || '';
    // Supérieur : la formation (spécialité) est obligatoire — Cybersécurité, IA & Data ou Développement & vibe coding.
    const specSelect = (cur, attrs = '', auto = false) => `<select ${attrs}>${auto ? '<option value="__auto" selected>Automatique (d\'après le nom)</option>' : ''}${sup ? (!cur && !auto ? '<option value="" selected disabled>— À choisir —</option>' : '') : `<option value="" ${!cur ? 'selected' : ''}>Toutes (générale)</option>`}${SPECS.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
    // Parcours = filière × spécialité : 6 cours propres. Nombre de cours vus par la classe selon ses réglages.
    const TR = progData.tracks || {};
    const nCours = (p, sp) => { const ps = p ? [p] : Object.keys(TR), ss = sp ? [sp] : SPECS.map(x => x.id); return ps.reduce((n, a) => n + ss.reduce((k, b) => k + ((TR[a] || {})[b] || []).length, 0), 0); };
    const parcoursCell = c => c.level !== 'superieur' ? '' : `<td class="nowrap" data-pc="${c.id}">${c.programme && c.specialite ? `<span class="tag">${esc(progName(c.programme))} · ${esc(specName(c.specialite))}</span> ` : ''}${c.specialite ? `<span class="mute">${nCours(c.programme, c.specialite)} cours</span>` : '<span class="warn-t">Formation à choisir</span>'}</td>`;
    const teachers = users.filter(u => u.role === 'teacher');
    const without = teachers.filter(t => !classes.some(c => c.teacher_ids.includes(t.id)));
    pane.innerHTML = `<div class="grid2"><form class="card" id="cf"><h2>Nouvelle classe</h2>
      ${field('cn', 'Nom de la classe', `name="name" placeholder="${'Ex : Licence 2 Cybersécurité'}" required maxlength="80"`)}
      ${sup ? `<div class="field"><label for="cprog">Filière <span class="mute">— définit le catalogue de cours</span></label>${progSelect('cprog', '__auto', 'id="cprog"')}</div>` : ''}
      <div class="field"><label for="cspec">${sup ? 'Formation <span class="mute">— les étudiants ne verront que ses cours</span>' : 'Spécialité <span class="mute">— restreint à un domaine</span>'}</label>${specSelect('', 'id="cspec"', sup)}</div>${teacherChecks(teachers, [], 'nt')}
      <div class="err" id="cerr" role="alert"></div><button class="btn">Ajouter la classe</button></form>
      <div class="card hint"><h2>Comment ça marche</h2><p class="mute">${me.school_type === 'superieur' ? ' Chaque classe suit <b>une seule formation</b> : <b>Cybersécurité</b>, <b>IA & Data</b> ou <b>Développement & vibe coding</b>. Ses étudiants ne voient <b>que</b> les cours de cette formation. La <b>filière</b> (BTS, Licence, BUT, Bachelor, Master) fixe le niveau : de 5 cours en BTS à 10 en Master. Les deux sont devinés du nom de la classe (« BTS SIO SISR » → BTS · Cybersécurité) et restent modifiables ci-dessous.' : ' Chaque classe reçoit les cours du parcours, son quiz final et ses défis.'} Une classe peut avoir <b>plusieurs enseignants</b> : chacun suit la classe, donne des devoirs, masque ou affiche des cours et rédige les appréciations.</p></div></div>
      ${without.length ? `<p class="notice warn" role="status">${without.length === 1 ? `<b>${esc(without[0].name)}</b> n'est associé à aucune classe` : `${without.length} enseignants ne sont associés à aucune classe (${without.map(t => esc(t.name)).join(', ')})`} : sans classe, un enseignant ne peut ni donner de devoirs ni suivre d'étudiants. Cliquez sur <b>Enseignants</b> à côté d'une classe pour l'y ajouter.</p>` : ''}
      <section class="card"><h2>Vos classes</h2>${classes.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Classe</th>${sup ? '<th>Filière</th>' : ''}<th>${sup ? 'Formation' : 'Spécialité'}</th>${sup ? '<th>Parcours</th>' : ''}<th>Enseignants</th><th>Étudiants</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${classes.map(c => `<tr><td><span class="cls-dot" style="--mc:var(--${classHue(c)})"></span>${esc(c.name)}</td>
        ${sup ? `<td>${progSelect('p' + c.id, c.programme || '', `class="mini" data-pf="${c.id}" aria-label="Filière de ${esc(c.name)}"`).replace('<option value="__auto">Automatique (d\'après le nom)</option>', '')}</td>` : ''}
        <td>${specSelect(c.specialite || '', `class="mini${sup && !c.specialite ? ' need' : ''}" data-sf="${c.id}" aria-label="Formation de ${esc(c.name)}"`)}</td>${sup ? parcoursCell(c) : ''}
        <td>${c.teachers.length ? c.teachers.map(t => esc(t.name)).join(', ') : '<span class="mute">Aucun</span>'}</td><td>${c.students}</td>
        <td class="right nowrap"><button class="btn secondary sm" data-team="${c.id}">Enseignants</button> <button class="btn secondary sm" data-del="${c.id}" data-name="${esc(c.name)}">Supprimer</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Aucune classe : créez la première ci-dessus.</div>'}</section>`;
    $('#cf').onsubmit = async e => {
      e.preventDefault();
      const pv = $('#cprog') ? $('#cprog').value : '__auto';
      const body = { name: e.target.name.value, teacher_ids: checkedIds(e.target) };
      if (pv !== '__auto') body.programme = pv;
      if ($('#cspec') && $('#cspec').value !== '__auto') body.specialite = $('#cspec').value;
      try { await api('/api/classes', 'POST', body); adminView('classes'); } catch (x) { if (!x.handled) $('#cerr').textContent = x.message; }
    };
    pane.querySelectorAll('[data-team]').forEach(b => b.onclick = () => {
      const c = classes.find(x => x.id === +b.dataset.team);
      const d = document.createElement('dialog'); d.className = 'dlg';
      d.innerHTML = `<form id="tmf"><h2>Enseignants · ${esc(c.name)}</h2><p class="mute">Cochez tous les enseignants qui interviennent dans cette classe.</p>
        ${teacherChecks(teachers, c.teacher_ids, 'et')}<div class="err" id="tmerr" role="alert"></div>
        <div class="dlg-act"><button type="button" class="btn secondary sm" id="tmx">Annuler</button><button class="btn sm">Enregistrer</button></div></form>`;
      document.body.appendChild(d); d.showModal();
      const close = () => { d.close(); d.remove(); };
      d.querySelector('#tmx').onclick = close;
      d.querySelector('#tmf').onsubmit = async e => {
        e.preventDefault();
        try { await api('/api/classes/' + c.id, 'PATCH', { teacher_ids: checkedIds(e.target) }); close(); toast('Enseignants de la classe mis à jour.'); adminView('classes'); }
        catch (x) { if (!x.handled) d.querySelector('#tmerr').textContent = x.message; }
      };
    });
    function refreshParcours(id, patch) {
      const c = classes.find(x => x.id === id); Object.assign(c, patch);
      const cell = pane.querySelector(`[data-pc="${id}"]`); if (cell) cell.outerHTML = parcoursCell(c);
      const n = nCours(c.level === 'superieur' ? c.programme : null, c.specialite);
      toast(c.programme && c.specialite ? `Parcours ${progName(c.programme)} · ${specName(c.specialite)} : la classe voit ses ${n} cours.` : `Réglage enregistré : la classe voit ${n} cours.`);
    }
    pane.querySelectorAll('[data-pf]').forEach(sel => sel.onchange = async () => {
      try { await api('/api/classes/' + sel.dataset.pf, 'PATCH', { programme: sel.value }); refreshParcours(+sel.dataset.pf, { programme: sel.value || null }); } catch (x) { if (!x.handled) toast(x.message); }
    });
    pane.querySelectorAll('[data-sf]').forEach(sel => sel.onchange = async () => {
      try { await api('/api/classes/' + sel.dataset.sf, 'PATCH', { specialite: sel.value }); refreshParcours(+sel.dataset.sf, { specialite: sel.value || null }); } catch (x) { if (!x.handled) toast(x.message); }
    });
    pane.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!await confirmBox('Supprimer la classe', `La classe <b>${esc(b.dataset.name)}</b> sera supprimée. Les étudiants restent dans l'établissement, sans classe.`, 'Supprimer')) return;
      try { await api('/api/classes/' + b.dataset.del, 'DELETE'); adminView('classes'); } catch (x) { if (!x.handled) toast(x.message); }
    });
  }

  const IMPORT_MAX = 1000;
  // Couleur d'une classe : par formation.
  const classHue = c => {
    if (c.year_rank < 30) return ['m1', 'm2', 'm5', 'm4', 'm3'][(c.year_rank % 10) % 5];
    let h = 0; for (const ch of c.formation_key || c.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 'm' + (h % 5 + 1);
  };

  async function accountsPane(pane) {
    const [classes, users] = await Promise.all([api('/api/classes'), api('/api/users')]);
    const cOpts = (cur, none = 'Aucune') => `<option value="">${none}</option>` + classes.map(c => `<option value="${c.id}" ${c.id === cur ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    pane.innerHTML = `<div class="grid2">
      <form class="card" id="uf"><h2>Nouveau compte</h2>${sel('ur', 'role', '<option value="student">Étudiant</option><option value="teacher">Enseignant</option>', 'Rôle')}
        ${field('un', 'Nom complet', 'name="name" required maxlength="100"')}${field('ue', 'Identifiant de connexion (e-mail ou pseudo)', 'name="email" required minlength="3" autocapitalize="none" autocomplete="off"')}
        ${sel('uc', 'class_id', cOpts(0), 'Classe (pour un étudiant)')}
        <p class="note">Un mot de passe provisoire est généré et affiché une seule fois.</p>
        <div class="err" id="uerr" role="alert"></div><button class="btn">Créer le compte</button></form>
      <form class="card" id="imp"><h2>Importer une liste de classe</h2>
        <p class="mute">Déposez le fichier exporté du logiciel de scolarité ou du tableur : les étudiants sont enregistrés et répartis automatiquement dans leurs classes, par formation et par niveau.</p>
        <label class="roster-drop" id="rdrop"><input type="file" id="rfile" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="sr-only">
          <span class="roster-ic">${icon('file-spreadsheet', 26)}</span><span><b id="rname">Choisir un fichier Excel ou CSV</b><small>ou le glisser ici · plusieurs onglets acceptés (un par classe)</small></span></label>
        <details class="roster-paste"><summary>Ou coller la liste</summary>
          <div class="field"><label for="itx" class="sr-only">Liste collée</label><textarea id="itx" rows="5" placeholder="Copiez les colonnes depuis Excel, en-têtes compris&#10;Nom	Prénoms	Formation	Niveau&#10;KOUASSI	Aya	Informatique	Licence 1"></textarea></div></details>
        ${sel('ic', 'class_id', cOpts(0, 'Aucune : ligne ignorée'), 'Classe à utiliser si le fichier n\'en indique pas')}
        <p class="note">Colonnes reconnues : Nom, Prénom(s), Classe, Formation ou Filière, Niveau, Matricule ou e-mail (devient l'identifiant). ${IMPORT_MAX} étudiants maximum par import. <a href="#" id="rmodel">Télécharger un modèle</a></p>
        <div class="err" id="ierr" role="alert"></div><button class="btn">Analyser la liste</button></form></div>
      <section class="card"><div class="toolbar"><h2>Comptes</h2><input id="q" type="search" placeholder="Rechercher…" aria-label="Rechercher" class="search"></div>
      <div class="tbl-wrap"><table class="tbl" id="ut"><thead><tr><th>Nom</th><th>Rôle</th><th>Identifiant</th><th>Classe</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${users.map(u => `<tr data-s="${esc((u.name + ' ' + u.email).toLowerCase())}"><td>${esc(u.name)}</td><td>${ROLE[u.role] || ''}</td><td><code>${esc(u.email)}</code></td>
        <td>${u.role === 'student' ? `<select class="mini" data-mv="${u.id}" aria-label="Classe de ${esc(u.name)}">${cOpts(u.class_id)}</select>` : '–'}</td>
        <td class="right nowrap">${u.role !== 'admin' ? `<button class="btn secondary sm" data-rs="${u.id}" data-name="${esc(u.name)}">Nouveau mot de passe</button> <button class="btn secondary sm" data-rm="${u.id}" data-name="${esc(u.name)}" aria-label="Supprimer ${esc(u.name)}">${icon('trash-2', 15)}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
      ${users.length ? '' : '<div class="empty">Aucun compte pour le moment.</div>'}</section>`;

    $('#uf').onsubmit = async e => {
      e.preventDefault(); $('#uerr').textContent = '';
      try {
        const r = await api('/api/users', 'POST', Object.fromEntries(new FormData(e.target)));
        await credBox('Compte créé', [[e.target.name.value, r.login, r.password || '']]); adminView('accounts');
      } catch (x) { if (!x.handled) $('#uerr').textContent = x.message; }
    };
    let picked = null;
    const fileIn = $('#rfile'), drop = $('#rdrop');
    const pick = f => { picked = f || null; $('#rname').textContent = f ? f.name : 'Choisir un fichier Excel ou CSV'; drop.classList.toggle('on', !!f); $('#ierr').textContent = ''; };
    fileIn.onchange = () => pick(fileIn.files[0]);
    ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => pick(e.dataTransfer.files[0]));
    $('#rmodel').onclick = e => { e.preventDefault(); download('modele-liste-eleves.csv', [['Nom', 'Prénoms', 'Formation', 'Niveau', 'Matricule'], ['KOUASSI', 'Aya Marie', 'Informatique', 'Licence 1', '24INF001'], ['BAMBA', 'Ali', 'Informatique', 'Licence 2', '23INF042'], ['TRAORÉ', 'Awa', 'Réseaux et télécoms', 'Master 1', '']]); };
    $('#imp').onsubmit = async e => {
      e.preventDefault(); const err = $('#ierr'); err.textContent = '';
      let sheets;
      try {
        if (picked) sheets = await Roster.read(picked);
        else if ($('#itx').value.trim()) sheets = [{ name: '', rows: Roster.parseDelimited($('#itx').value) }];
        else return err.textContent = 'Choisissez un fichier ou collez la liste.';
      } catch (x) { return err.textContent = x.message; }
      const R = Roster.extract(sheets);
      if (!R.rows.length) return err.textContent = 'Aucun étudiant trouvé dans ce fichier. Vérifiez qu\'il contient une colonne « Nom ».';
      const class_id = Number($('#ic').value) || undefined;
      try {
        const dry = await api('/api/users/import', 'POST', { rows: R.rows, class_id, dry: true });
        if (!await rosterPreview(dry, R)) return;
        const btn = e.target.querySelector('button.btn'); btn.disabled = true;
        btn.textContent = dry.total > 100 ? `Création de ${dry.total} comptes… (jusqu'à une minute)` : 'Création des comptes…';
        try { showImport(await api('/api/users/import', 'POST', { rows: R.rows, class_id })); } finally { btn.disabled = false; btn.textContent = 'Analyser la liste'; }
      } catch (x) {
        if (x.handled) return;
        err.textContent = x.message;
        if (x.data?.skipped?.length) err.textContent += ' ' + x.data.skipped.slice(0, 8).map(s => `Ligne ${s.line} : ${s.reason}.`).join(' ');
      }
    };
    $('#q').oninput = e => { const v = e.target.value.trim().toLowerCase(); pane.querySelectorAll('#ut tbody tr').forEach(tr => tr.hidden = v && !tr.dataset.s.includes(v)); };
    pane.querySelectorAll('[data-mv]').forEach(s => s.onchange = async () => {
      try { await api('/api/users/' + s.dataset.mv, 'PATCH', { class_id: s.value }); toast('Classe mise à jour.'); } catch (x) { if (!x.handled) toast(x.message); }
    });
    pane.querySelectorAll('[data-rs]').forEach(b => b.onclick = async () => {
      if (!await confirmBox('Nouveau mot de passe', `Un nouveau mot de passe provisoire sera créé pour <b>${esc(b.dataset.name)}</b>. L'ancien ne fonctionnera plus.`, 'Générer')) return;
      try { const r = await api(`/api/users/${b.dataset.rs}/reset-password`, 'POST'); await credBox('Nouveau mot de passe', [[b.dataset.name, r.login, r.password]]); } catch (x) { if (!x.handled) toast(x.message); }
    });
    pane.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
      if (!await confirmBox('Supprimer le compte', `Le compte de <b>${esc(b.dataset.name)}</b> et tous ses résultats seront effacés définitivement.`, 'Supprimer')) return;
      try { await api('/api/users/' + b.dataset.rm, 'DELETE'); adminView('accounts'); } catch (x) { if (!x.handled) toast(x.message); }
    });
  }

  const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  function rosterPreview(d, R) {
    const fresh = d.classes.filter(c => !c.exists).length;
    const body = `<p>${plural(d.total, 'étudiant')} réparti${d.total > 1 ? 's' : ''} dans ${plural(d.classes.length, 'classe')}${fresh ? `, dont ${fresh} à créer` : ''}. Les classes sont rangées par formation et par niveau.</p>
      <ol class="roster-cls">${d.classes.map(c => `<li><div><b>${esc(c.name)}</b> <span class="pill ${c.exists ? '' : 'good'}">${c.exists ? 'Existante' : 'Nouvelle'}</span><small>${c.sample.map(esc).join(', ')}${c.count > c.sample.length ? '…' : ''}</small></div><span class="roster-n">${c.count}</span></li>`).join('')}</ol>
      ${R.cols.length ? `<p class="note">Colonnes lues : ${R.cols.map(esc).join(', ')}.</p>` : ''}${R.notes.map(n => `<p class="note">${esc(n)}</p>`).join('')}
      ${d.homonyms.length ? `<p class="notice">${plural(d.homonyms.length, 'homonyme')} dans la même classe (${d.homonyms.slice(0, 3).map(h => esc(h.name)).join(', ')}) : ${d.homonyms.length > 1 ? 'ils recevront' : 'il recevra'} un identifiant distinct.</p>` : ''}
      ${d.skipped.length ? `<p class="notice warn">${plural(d.skipped.length, 'ligne')} ignorée${d.skipped.length > 1 ? 's' : ''} : ${d.skipped.slice(0, 6).map(s => `ligne ${s.line}${s.name ? ' (' + esc(s.name) + ')' : ''} : ${esc(s.reason.toLowerCase())}`).join(' ; ')}${d.skipped.length > 6 ? '…' : ''}.</p>` : ''}`;
    return modal('Vérifier avant l\'import', body, [{ label: 'Annuler', value: 'no' }, { label: `Importer ${plural(d.total, 'étudiant')}`, value: 'yes', cls: '' }]).then(v => v === 'yes');
  }

  async function showImport(r) {
    const rows = [['Classe', 'Nom', 'Identifiant', 'Mot de passe'], ...r.created.map(c => [c.class, c.name, c.login, c.password])];
    const skipped = r.skipped.length ? `<p class="notice warn">${r.skipped.length} ligne(s) ignorée(s) : ${r.skipped.slice(0, 10).map(s => `ligne ${s.line} (${esc(s.reason)})`).join(', ')}${r.skipped.length > 10 ? '…' : ''}.</p>` : '';
    const byClass = []; r.created.forEach(c => { const g = byClass.at(-1); if (g && g.name === c.class) g.list.push(c); else byClass.push({ name: c.class, list: [c] }); });
    const head = r.new_classes ? `<p>${plural(r.new_classes, 'classe')} créée${r.new_classes > 1 ? 's' : ''} automatiquement.</p>` : '';
    const p = modal(`${plural(r.created.length, 'compte')} créé${r.created.length > 1 ? 's' : ''}`, `${head}${skipped}<p class="mute">Téléchargez la liste maintenant : les mots de passe ne seront plus affichés. Ce sont des mots de passe provisoires : chaque étudiant choisira le sien à sa première connexion.</p>
      <div class="tbl-wrap short"><table class="tbl"><tbody>${byClass.map(g => `<tr class="grp"><th colspan="3">${esc(g.name)} · ${g.list.length}</th></tr>` + g.list.map(c => `<tr><td>${esc(c.name)}</td><td><code>${esc(c.login)}</code></td><td><code>${esc(c.password)}</code></td></tr>`).join('')).join('')}</tbody></table></div>`,
      [{ label: 'Télécharger (CSV)', value: 'dl', cls: '' }, { label: 'Fermer', value: 'ok' }]);
    const v = await p; if (v === 'dl') download('identifiants-eleves.csv', rows);
    adminView('accounts');
  }

  /* ── Facturation ── */
  const STATE = {
    trial: 'Essai gratuit', active: 'Abonnement actif', past_due: 'Paiement en échec', trial_expired: 'Essai terminé', expired: 'Abonnement expiré', canceled: 'Abonnement résilié'
  };
  async function billingPane(pane, bill) {
    const P = await api('/api/plans');
    const live = bill.state === 'active' || bill.state === 'past_due';
    const status = `<section class="card"><div class="toolbar"><h2>${STATE[bill.state] || 'Abonnement'}</h2>${bill.can_manage ? `<button class="btn secondary sm" id="portal">Gérer l'abonnement et les factures</button>` : ''}</div>
      <p class="mute">${bill.state === 'trial' ? `Votre essai se termine le <b>${fmtDate(bill.ends_at)}</b> (${daysLeft(bill.ends_at)} jours). Pendant l'essai : ${bill.limit} étudiants maximum.`
        : live ? `Formule <b>${esc(bill.plan_name || '')}</b>, valable jusqu'au <b>${fmtDate(bill.ends_at)}</b>${bill.cancel_at_period_end ? ' (non renouvelée).' : bill.auto_renew ? ', renouvelée automatiquement.' : '. Pas de renouvellement automatique : demandez un nouveau devis avant l\'échéance.'}`
        : 'L\'accès est suspendu. Choisissez une formule pour retrouver immédiatement vos classes et vos résultats.'}</p>
      ${bill.limit ? `<div class="seats"><div class="meter"><i style="width:${Math.min(100, 100 * bill.students / bill.limit)}%"></i></div><span>${bill.students} / ${bill.limit} étudiants</span></div>` : `<p class="note">${bill.students} étudiant${bill.students > 1 ? 's' : ''} enregistré${bill.students > 1 ? 's' : ''}.</p>`}</section>`;
    const showPlans = !live || bill.cancel_at_period_end || (!bill.auto_renew && daysLeft(bill.ends_at) <= 60);
    const cardOk = bill.can_pay && (!live || bill.cancel_at_period_end);
    const purgeNote = bill.purge_at ? `<p class="notice warn" role="status">Sans nouvelle formule, toutes les données de l'établissement seront <b>définitivement supprimées le ${fmtDate(bill.purge_at)}</b>. Exportez-les ci-dessous si vous souhaitez les garder.</p>` : '';
    const cards = showPlans ? `<div class="bgrid">${P.plans.map(p => `<article class="bplan ${p.popular ? 'pop' : ''}"><h3>${esc(p.name)}</h3><p class="mute">${esc(p.description)}</p>
      <div class="bprice">${p.price_cents ? `<b>${money(p.price_cents, P.currency)}</b> <span>/ an HT</span>` : '<b>Sur devis</b>'}</div>
      <ul>${p.features.map(f => `<li>${icon('check', 15, 2.2)}<span>${esc(f)}</span></li>`).join('')}</ul>
      ${p.contact ? `<button type="button" class="btn secondary block" data-quote>Demander un devis</button>`
        : `${cardOk ? `<button class="btn block" data-plan="${p.id}">Payer par carte</button>` : ''}
          <button type="button" class="btn ${cardOk ? 'secondary' : ''} block" data-order="${p.id}">Virement ou mandat administratif</button>`}</article>`).join('')}</div>
      <p class="note">${esc(P.note)} Établissements publics : le virement sur devis (bon de commande, mandat administratif) est accepté, l'accès est activé à réception du paiement.</p>` : '';
    const O = await api('/api/billing/orders').catch(() => ({ orders: [] }));
    const OST = { pending: ['En attente de paiement', 'mid'], paid: ['Payée', 'good'], canceled: ['Annulée', ''] };
    const ordersCard = O.orders.length ? `<section class="card"><h2>Devis et factures</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col">N°</th><th scope="col">Formule</th><th scope="col">Montant HT</th><th scope="col">Date</th><th scope="col">État</th><th scope="col"><span class="sr-only">Documents</span></th></tr></thead><tbody>
      ${O.orders.map(o => `<tr><td><code>${esc(o.number)}</code></td><td>${esc(o.plan_name)}</td><td>${esc(o.amount)}</td><td>${fmtDate(o.created_at)}</td>
        <td><span class="pill ${OST[o.status][1]}">${OST[o.status][0]}</span></td>
        <td class="row-act"><a class="btn secondary sm" href="/api/billing/orders/${o.id}/quote.pdf" download>Devis PDF</a>
        ${o.has_invoice ? `<a class="btn secondary sm" href="/api/billing/orders/${o.id}/invoice.pdf" download>Facture ${esc(o.invoice_number)}</a>` : ''}
        ${o.status === 'pending' ? `<button class="btn ghost sm" data-ocancel="${o.id}">Annuler</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
      ${O.orders.some(o => o.status === 'pending') ? `<p class="note">Virement à ${O.terms_days} jours, en indiquant le numéro du devis. L'abonnement démarre dès que le paiement est reçu, et la facture acquittée apparaît ici.</p>` : ''}</section>` : '';
    const exportCard = `<section class="card"><div class="toolbar"><div><h2>Vos données</h2><p class="mute">Téléchargez à tout moment l'ensemble des données de l'établissement : classes, comptes, résultats, devoirs, appréciations et cours créés (format JSON, sans les mots de passe).</p></div>
      <a class="btn secondary sm" href="/api/export" data-secure-dl="/api/export">${icon('download', 16)} Exporter toutes les données</a></div></section>`;
    const dangerCard = `<section class="card danger-zone"><div class="toolbar"><div><h2>Supprimer l'établissement</h2><p class="mute">Efface définitivement les classes, les comptes (direction comprise), les résultats, les devoirs et les cours créés. Les factures déjà émises sont conservées, comme l'exige la loi. ${bill.purge_at ? '' : `Sans abonnement, cette suppression a lieu automatiquement ${bill.retention_days} jours après la fin de l'accès.`}</p></div>
      <button type="button" class="btn danger sm" id="delschool">Supprimer…</button></div></section>`;
    pane.innerHTML = status.replace('</section>', purgeNote + '</section>') + cards + '<div id="bmsg"></div>' + ordersCard + exportCard + dangerCard;
    $('#delschool').onclick = () => deleteSchoolDialog(bill);
    const go = async (path, body) => { try { const r = await api(path, 'POST', body); location.href = r.url; } catch (x) { if (!x.handled) $('#bmsg').innerHTML = `<p class="notice warn" role="alert">${esc(x.message)}</p>`; } };
    if ($('#portal')) $('#portal').onclick = () => go('/api/billing/portal');
    pane.querySelectorAll('[data-quote]').forEach(b => b.onclick = () => openQuote({ org: me.school || '', name: me.name }));
    pane.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { b.disabled = true; go('/api/billing/checkout', { plan: b.dataset.plan }); });
    pane.querySelectorAll('[data-order]').forEach(b => b.onclick = () => orderDialog(P.plans.find(p => p.id === b.dataset.order), P.currency));
    pane.querySelectorAll('[data-ocancel]').forEach(b => b.onclick = async () => {
      if (!await confirmBox('Annuler ce devis ?', 'Le devis ne pourra plus être réglé. Vous pourrez en créer un nouveau.', 'Annuler le devis')) return;
      try { await api(`/api/billing/orders/${b.dataset.ocancel}/cancel`, 'POST'); adminView('billing'); } catch (x) { if (!x.handled) toast(x.message); }
    });
  }

  // Suppression définitive : mot de passe + nom recopié, après rappel de l'export.
  function deleteSchoolDialog(bill) {
    const d = document.createElement('dialog'); d.className = 'dlg';
    d.innerHTML = `<form id="dsf"><h2>Supprimer définitivement l'établissement ?</h2>
      <p>Toutes les données de <b>${esc(me.school || '')}</b> seront effacées <b>immédiatement et sans retour possible</b> : classes, comptes des étudiants, des enseignants et de la direction, résultats, devoirs, appréciations, cours créés.</p>
      <p class="mute">Pensez à <a href="/api/export" data-secure-dl="/api/export">exporter vos données</a> avant. ${bill.auto_renew ? 'Résiliez d\'abord votre abonnement par carte.' : ''}</p>
      ${field('ds1', `Recopiez le nom de l'établissement : <b>${esc(me.school || '')}</b>`, 'required autocomplete="off"')}
      ${field('ds2', 'Votre mot de passe', 'type="password" required autocomplete="current-password"')}
      <div class="err" id="dserr" role="alert"></div>
      <div class="dlg-act"><button type="button" class="btn secondary sm" id="dsx">Annuler</button><button class="btn danger sm">Supprimer définitivement</button></div></form>`;
    document.body.appendChild(d); d.showModal();
    const close = () => { d.close(); d.remove(); };
    d.querySelector('#dsx').onclick = close;
    d.querySelector('#dsf').onsubmit = async e => {
      e.preventDefault();
      try {
        await api('/api/school', 'DELETE', { confirm: d.querySelector('#ds1').value, password: d.querySelector('#ds2').value });
        close(); me = null;
        app.innerHTML = `<div class="container"><div class="card gate"><span class="gate-ic">${icon('check', 26, 2)}</span><h1>Établissement supprimé</h1>
          <p class="mute">Toutes les données ont été effacées. Les sauvegardes qui les contiennent encore disparaissent sous 7 jours. Merci d'avoir utilisé CyberSafe Écoles.</p>
          <p><a class="btn secondary" href="/">Retour à l'accueil</a></p></div></div>`;
        const nav = document.getElementById('nav'); if (nav) nav.innerHTML = '';
      } catch (x) { if (!x.handled) d.querySelector('#dserr').textContent = x.message; }
    };
  }

  // Commande par virement : coordonnées de facturation, puis devis PDF à transmettre au service financier.
  function orderDialog(plan, cur) {
    const d = document.createElement('dialog'); d.className = 'dlg';
    d.innerHTML = `<form id="odf"><h2>Commander la formule ${esc(plan.name)}</h2>
      <p class="mute">${money(plan.price_cents, cur)} HT pour un an. Vous recevez un devis (facture pro forma) avec nos coordonnées bancaires ; l'accès est activé dès réception du virement.</p>
      ${field('ob1', 'Établissement ou service à facturer', `required maxlength="150" autocomplete="organization" value="${esc(me.school || '')}"`)}
      <div class="field"><label for="ob2">Adresse de facturation</label><textarea id="ob2" rows="3" required maxlength="400" autocomplete="street-address"></textarea></div>
      ${field('ob3', 'SIRET (facultatif, 14 chiffres)', 'inputmode="numeric" pattern="[0-9 ]{14,17}" maxlength="17"')}
      ${field('ob4', 'N° de bon de commande ou d\'engagement (facultatif)', 'maxlength="80"')}
      ${field('ob5', 'Code service Chorus Pro (facultatif, établissements publics)', 'maxlength="40"')}
      <div class="err" id="oberr" role="alert"></div>
      <div class="dlg-act"><button type="button" class="btn secondary sm" id="obx">Annuler</button><button class="btn sm">Obtenir le devis</button></div></form>`;
    document.body.appendChild(d); d.showModal();
    const close = () => { d.close(); d.remove(); };
    d.querySelector('#obx').onclick = close;
    d.querySelector('#odf').onsubmit = async e => {
      e.preventDefault();
      const v = id => d.querySelector(id).value;
      try {
        const o = await api('/api/billing/order', 'POST', { plan: plan.id, billing_name: v('#ob1'), billing_address: v('#ob2'), siret: v('#ob3'), purchase_order: v('#ob4'), service_code: v('#ob5') });
        close(); await adminView('billing'); toast(`Devis ${o.number} créé : téléchargez-le ci-dessous.`);
      } catch (x) { if (!x.handled) d.querySelector('#oberr').textContent = x.message; }
    };
  }

  // Retour de Stripe : le webhook peut arriver quelques secondes après la redirection.
  async function stripeReturn() {
    const r = new URLSearchParams(location.search).get('billing'); if (!r) return false;
    history.replaceState(null, '', location.pathname);
    if (r === 'cancel') { await adminView('billing', 'Paiement annulé : aucun montant n\'a été débité.'); return true; }
    app.innerHTML = `<div class="container"><div class="card gate"><h1>Confirmation du paiement…</h1><p class="mute">Merci ! Nous finalisons votre abonnement.</p></div></div>`;
    for (let i = 0; i < 12; i++) {
      const b = await api('/api/billing'); if (b.state === 'active') break;
      await new Promise(ok => setTimeout(ok, 1500));
    }
    await adminView('billing'); toast('Merci ! Votre abonnement est pris en compte.');
    return true;
  }

  /* ── Espace enseignant ── */
  let ttab = 'follow';
  async function teacherView(want) {
    if (want) ttab = want === 'notes' ? 'rendus' : want;
    app.innerHTML = `<div class="container stack"><div class="page-title"><h1>Espace enseignant</h1><p class="mute">Vos classes, vos devoirs et vos corrections.</p></div>
      ${navHTML(TEACH_NAV, ttab)}<div id="pane" class="stack"></div></div>`;
    wireNav(teacherView); Chat.badge(); rendusBadge();
    const pane = $('#pane');
    return ({ follow: p => followPane(p, false), courses: p => Staff.coursesPane(p), homework: p => Staff.homeworkPane(p), labs: p => Labs.teacherPane(p, () => api('/api/classes')),
      rendus: p => Rendus.pane(p, 'inbox'), book: p => Rendus.pane(p, 'book'), messages: p => Chat.pane(p), reports: p => Staff.reportsPane(p, false) })[ttab](pane);
  }

  window.adminGo = t => adminView(t);
  document.addEventListener('click', e => { const a = e.target.closest('[data-admin-go]'); if (a) { e.preventDefault(); adminView(a.dataset.adminGo); } });
  window.Admin = { adminView, teacherView, gateScreen, passwordDialog, stripeReturn, ui: { modal, confirmBox, toast, field, sel, download } };
})();
