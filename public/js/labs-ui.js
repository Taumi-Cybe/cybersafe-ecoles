// Travaux pratiques (TP) : affichage côté étudiant (énoncé, données, questions) et côté enseignant (corrigé, copies).
// Les réponses attendues et le corrigé ne sont JAMAIS dans la réponse de l'API pour un étudiant (voir server/index.js et content/labs).
(function () {
  const U = () => (window.Student && Student.ui) || (window.Admin && Admin.ui);
  const md = s => (U() && U().md ? U().md(s) : esc(String(s || '')));
  const toast = m => U() && U().toast && U().toast(m);
  const fig = f => window.Play ? Play.schema({ type: 'img', src: f.src, caption: f.caption, alt: f.caption }) : '';
  const files = l => (l.files && l.files.length) ? `<div class="tp-files"><b>${icon('download', 15)} Données du TP</b>${l.files.map(f =>
    `<a class="tp-file" href="${esc(f.src)}" download><span>${icon('download', 16)} ${esc(f.name)}</span><small>${esc(f.desc || '')}</small></a>`).join('')}</div>` : '';
  const NIV = { 1: ['Découverte', 'Premiers pas guidés : observer, lire, comprendre.'], 2: ['Intermédiaire', 'Configurer, analyser et corriger sur de vrais outils.'], 3: ['Avancé', 'Architectures, détection et investigation.'] };
  const HUE = { 1: 'm3', 2: 'm4', 3: 'm5' }, hs = n => `--mc:var(--${HUE[n] || 'm3'});--mc-ink:var(--${HUE[n] || 'm3'}-ink);--mc-soft:var(--${HUE[n] || 'm3'}-soft)`;
  const lv = n => `<span class="tp-lv" style="${hs(n)}" title="Niveau ${n} · ${NIV[n] ? NIV[n][0] : ''}" aria-label="Niveau ${n} sur 3">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}<b>Niveau ${n}</b></span>`;
  const meta = l => `<div class="tp-meta">${lv(l.niveau || 1)}<span class="tp-tool">${icon('wrench', 14)} ${esc(l.tool)}</span><span>${icon('clock', 14)} ~${l.duration} min</span><span class="tag">${esc(l.category)}</span></div>`;

  function statement(l, o = {}) {
    return `${meta(l)}<p class="tp-sum">${esc(l.summary)}</p>
      <div class="tp-body">${md(l.intro)}</div>
      ${l.material && l.material.length ? `<div class="tp-box"><b>${icon('wrench', 15)} Matériel</b><ul>${l.material.map(m => `<li>${md(m).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul></div>` : ''}
      ${files(l)}
      ${(l.figures || []).map(fig).join('')}
      <div class="tp-steps"><b>${icon('scroll-text', 15)} Déroulé du TP</b><ol>${l.steps.map(s => `<li>${md(s.replace(/^\s*\d+\.\s+/, '')).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ol></div>
      ${l.deliverable && !o.noDeliv ? `<div class="tp-box tp-deliv"><b>${icon('flag', 15)} À rendre</b><div>${md(l.deliverable)}</div></div>` : ''}`;
  }

  /* ═══════════ Étudiant ═══════════ */
  let filt = 0;   // 0 = tous les niveaux
  let modf = '';  // '' = tous les modules
  const MG = l => (window.MODMAP ? window.MODMAP.groupOf(l.level, l.category) : 'Cybersécurité');
  const MODS = ['Cybersécurité', 'IA & Data', 'Développement'];
  async function studentPane(pane) {
    const { labs } = await api('/api/labs');
    if (!labs || !labs.length) { pane.innerHTML = '<div class="empty">Aucun TP pour ton niveau pour le moment.</div>'; return; }
    const levels = [1, 2, 3].filter(n => labs.some(l => (l.niveau || 1) === n)), done = labs.filter(l => l.done).length;
    const card = l => `<button class="tp-card ${l.done ? 'is-done' : ''}" data-tp="${l.id}">
        <span class="tp-ctop">${lv(l.niveau || 1)}<span class="mute">${icon('clock', 13)} ~${l.duration} min</span></span>
        ${l.due_at ? `<span class="tp-duec ${l.closed ? 'over' : ''}">${icon(l.closed ? 'lock' : 'clock', 13)} ${l.closed ? 'Fermé depuis le ' : 'À rendre avant le '}${shortWhen(l.due_at)}</span>` : ''}
        <span class="tp-tool">${icon('wrench', 14)} ${esc(l.tool)}</span>
        <h3>${esc((t => t.charAt(0).toUpperCase() + t.slice(1))(l.title.replace(/^TP : /, '')))}</h3><p>${esc(l.summary)}</p>
        <span class="tp-foot"><span class="tp-fl">${l.done ? `<span class="done-pill">${icon('check', 14)} Fait · ${l.score}/${l.questions.length}</span>` : `<span class="mute">${l.questions.length} questions</span>`}${l.has_report ? `<span class="cr-pill" title="Compte rendu déposé">${icon('file-text', 13)} CR</span>` : ''}</span>${icon('arrow-right', 16)}</span>
      </button>`;
    const draw = () => {
      const shown = levels.filter(n => !filt || n === filt);
      pane.querySelector('#tpz').innerHTML = shown.map(n => { const list = labs.filter(l => (l.niveau || 1) === n && (!modf || MG(l) === modf)), d = list.filter(l => l.done).length;
        if (!list.length) return '';
        return `<section class="tp-sec" style="${hs(n)}"><header class="tp-sh"><span class="tp-sn">${n}</span><div><h3>Niveau ${n} · ${NIV[n][0]}</h3><p>${NIV[n][1]}</p></div><span class="tp-sc">${d} / ${list.length} faits</span></header>
          <div class="tp-grid">${list.map(card).join('')}</div></section>`; }).join('');
      pane.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => openStudent(pane, b.dataset.tp));
      pane.querySelectorAll('[data-lvf]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.lvf === filt)));
    };
    pane.innerHTML = `<p class="pane-intro">Des travaux pratiques sur de vrais outils (Wireshark, Nmap, Debian, Git, SQLite, Python, pandas, Docker…), sur les trois modules et rangés en trois niveaux. Tu télécharges les données, tu réalises le TP, puis tu réponds aux questions. <b>Le corrigé n'est visible que par tes enseignants.</b></p>
      <div class="tp-filters" role="group" aria-label="Filtrer par module"><button class="chip-btn" data-mf="">Tous les modules <small>${labs.length}</small></button>${MODS.filter(m => labs.some(l => MG(l) === m)).map(m => `<button class="chip-btn" data-mf="${esc(m)}">${esc(m)} <small>${labs.filter(l => MG(l) === m).length}</small></button>`).join('')}</div>
      <div class="tp-filters" role="group" aria-label="Filtrer par niveau"><button class="chip-btn" data-lvf="0">Tous <small>${labs.length}</small></button>${levels.map(n => `<button class="chip-btn" data-lvf="${n}">Niveau ${n} · ${NIV[n][0]} <small>${labs.filter(l => (l.niveau || 1) === n).length}</small></button>`).join('')}<span class="tp-prog mute">${done} / ${labs.length} TP faits</span></div>
      <div id="tpz"></div>`;
    pane.querySelectorAll('[data-lvf]').forEach(b => b.onclick = () => { filt = +b.dataset.lvf; draw(); });
    pane.querySelectorAll('[data-mf]').forEach(b => b.onclick = () => { modf = b.dataset.mf; pane.querySelectorAll('[data-mf]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mf === modf))); draw(); });
    pane.querySelectorAll('[data-mf]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mf === modf)));
    draw();
  }
  async function openStudent(pane, id) {
    const l = await api('/api/labs/' + id);
    scrollTo(0, 0);
    const answered = l.answered || {};
    pane.innerHTML = `<button class="btn secondary sm" id="tpback">${icon('arrow-left', 16)} Tous les TP</button>
      <article class="tp-detail"><h2>${esc(l.title)}</h2>${statement(l, { noDeliv: true })}
      <section class="tp-rendu" id="tprendu"></section>
      <form id="tpf" class="tp-quiz ${l.done || l.closed ? 'locked' : ''}"><h3>${icon('scroll-text', 16)} Questions</h3>
        ${l.due_at && !l.done ? `<p class="tp-due ${l.closed ? 'over' : ''}">${icon(l.closed ? 'lock' : 'clock', 14)} ${l.closed ? '<b>Date limite dépassée</b> : tu ne peux plus répondre à ce TP.' : `À valider avant le <b>${fmtWhen(l.due_at)}</b>`}</p>` : ''}
        ${!l.done && !l.closed ? `<p class="note">${icon('lock', 13)} Une seule tentative : vérifie tes réponses avant de valider.</p>` : ''}
        ${l.questions.map((q, i) => questionField(q, i, answered[i])).join('')}
        <div class="err" id="tperr" role="alert"></div>
        <div id="tpresult">${l.done ? resultHTML(l) : ''}</div>
        ${l.done || l.closed ? '' : '<button class="btn" type="submit">Valider mes réponses</button>'}
      </form></article>`;
    pane.querySelector('#tpback').onclick = () => studentPane(pane);
    reportSection(pane.querySelector('#tprendu'), l);
    const f = pane.querySelector('#tpf');
    if (l.done || l.closed) { f.querySelectorAll('input,textarea').forEach(el => el.disabled = true); return; }
    f.onsubmit = async e => {
      e.preventDefault(); pane.querySelector('#tperr').textContent = '';
      const answers = {};
      l.questions.forEach((q, i) => { const el = f.querySelector(`[name="q${i}"]:checked`) || f.querySelector(`[name="q${i}"]`); if (el && el.value !== '') answers[i] = el.type === 'radio' ? Number(el.value) : el.value; });
      if (Object.keys(answers).length < l.questions.length) { pane.querySelector('#tperr').textContent = 'Réponds à toutes les questions avant de valider.'; return; }
      try {
        const r = await api('/api/labs/' + id + '/submit', 'POST', { answers });
        l.done = true; l.score = r.score; l.results = r.results;
        f.querySelectorAll('.tp-q').forEach((el, i) => { el.classList.remove('q-ok', 'q-ko'); el.classList.add(r.results[i].correct ? 'q-ok' : 'q-ko'); });
        pane.querySelector('#tpresult').innerHTML = resultHTML(l);
        if (r.score === r.total && U() && U().confetti && !U().reduceMotion()) U().confetti();
        toast('Réponses enregistrées.');
        pane.querySelector('#tpresult').scrollIntoView({ behavior: U() && U().reduceMotion() ? 'auto' : 'smooth', block: 'center' });
      } catch (x) { if (!x.handled) pane.querySelector('#tperr').textContent = x.message; }
    };
  }
  const shortWhen = d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const localInput = d => { const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 16); };
  const fmtSize = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' Ko' : (n / 1048576).toFixed(1).replace('.', ',') + ' Mo';
  const fmtWhen = d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  async function uploadReport(id, file) {
    const r = await fetch(`/api/labs/${id}/report`, { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(file.name) }, body: file });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Dépôt impossible.'); return d;
  }
  // « Mon compte rendu » : le PDF avec les captures d'écran demandées dans le TP. Une seule tentative.
  function reportSection(box, l) {
    const head = `<h3>${icon('file-text', 17)} Mon compte rendu</h3>
      ${l.deliverable ? `<div class="tp-deliv-txt"><b>À rendre :</b> ${md(l.deliverable).replace(/^<p>|<\/p>$/g, '')}</div>` : ''}
      <p class="tp-cr-how">${icon('scroll-text', 14)} Dans un seul PDF : une <b>capture d'écran pour chaque étape</b> du déroulé (avec une phrase d'explication), puis ce qui est demandé ci-dessus.</p>
      ${l.due_at ? `<p class="tp-due ${l.closed ? 'over' : ''}">${icon('clock', 14)} À déposer avant le <b>${fmtWhen(l.due_at)}</b></p>` : ''}`;
    if (l.report) {
      box.innerHTML = `${head}<div class="tp-cr ok"><span class="tp-cr-k">${icon('check', 15)} Compte rendu déposé · ${fmtWhen(l.report.submitted_at)}</span>
        <a class="rendu-file" href="/api/labs/${l.id}/report/${me.id}" download>${icon('file-text', 16)} <b>${esc(l.report.name)}</b> <small>${fmtSize(l.report.size)}</small></a>
        ${l.report.grade ? `<div class="tp-cr-grade"><span>Note de ton enseignant</span><b>${String(l.report.grade.score).replace('.', ',')}<small> / ${l.report.grade.max_score}</small></b>${l.report.grade.feedback ? `<p>${esc(l.report.grade.feedback)}</p>` : ''}</div>`
          : `<p class="note">${icon('lock', 13)} Une seule tentative : ton compte rendu est définitif. Il est arrivé chez ton enseignant, qui le corrigera.</p>`}</div>`;
      return;
    }
    if (l.closed) { box.innerHTML = `${head}<div class="tp-cr over">${icon('lock', 15)} <b>Date limite dépassée.</b> Tu ne peux plus déposer de compte rendu pour ce TP.</div>`; return; }
    box.innerHTML = `${head}
      <label class="hw-drop tp-drop"><input type="file" accept="application/pdf,.pdf" hidden>
        <span class="drop-ic">${icon('file-text', 22)}</span><span><b class="drop-t">Choisir mon PDF</b> <span class="drop-name mute">— compte rendu avec tes captures d'écran</span></span></label>
      <p class="note">${icon('lock', 13)} Une seule tentative : vérifie que toutes les captures demandées sont dans ton PDF avant de le déposer. Format PDF uniquement, 20 Mo maximum.</p>
      <div class="err" role="alert"></div>
      <button class="btn" type="button" disabled>${icon('check', 16)} Déposer mon compte rendu</button>`;
    const inp = box.querySelector('input'), btn = box.querySelector('button'), err = box.querySelector('.err');
    inp.onchange = () => { const f = inp.files[0]; err.textContent = '';
      if (f && !/\.pdf$/i.test(f.name)) { err.textContent = 'Choisis un fichier PDF.'; inp.value = ''; }
      box.querySelector('.drop-name').textContent = inp.files[0] ? `— ${inp.files[0].name} (${fmtSize(inp.files[0].size)})` : "— compte rendu avec tes captures d'écran";
      box.querySelector('.drop-t').textContent = inp.files[0] ? 'PDF sélectionné' : 'Choisir mon PDF'; btn.disabled = !inp.files[0]; };
    btn.onclick = async () => {
      const f = inp.files[0]; if (!f) return;
      if (!confirm('Déposer « ' + f.name + ' » ? Une seule tentative : tu ne pourras plus le remplacer.')) return;
      btn.disabled = true; err.textContent = '';
      try { l.report = await uploadReport(l.id, f); reportSection(box, l); toast('Compte rendu déposé.'); }
      catch (x) { err.textContent = x.message; btn.disabled = false; }
    };
  }
  function questionField(q, i, prev) {
    const body = q.kind === 'choice'
      ? `<div class="tp-opts">${q.options.map((o, k) => `<label><input type="radio" name="q${i}" value="${k}" ${Number(prev) === k ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`
      : q.kind === 'num'
        ? `<input class="tp-in" name="q${i}" type="number" step="any" value="${prev != null ? esc(String(prev)) : ''}" placeholder="Réponse (nombre)">`
        : `<input class="tp-in" name="q${i}" type="text" value="${prev != null ? esc(String(prev)) : ''}" placeholder="Réponse courte">`;
    return `<div class="tp-q" id="tpq${i}"><p class="tp-qq"><b>${i + 1}.</b> ${esc(q.q)}</p>${body}<span class="tp-verdict" id="tpv${i}"></span></div>`;
  }
  function resultHTML(l) {
    const note = Math.round(200 * l.score / (l.results ? l.results.length : l.questions.length)) / 10;
    const res = l.results || [];
    setTimeout(() => res.forEach((r, i) => { const v = document.getElementById('tpv' + i); if (v) v.innerHTML = r.correct ? `<span class="v-ok">${icon('check', 14)} Juste</span>` : `<span class="v-ko">${icon('x', 14)} À revoir</span>`; }), 0);
    return `<div class="tp-done"><div class="tp-score"><b>${String(note).replace('.', ',')}</b><span>/ 20</span></div>
      <div><b>${l.score} / ${res.length || l.questions.length} bonnes réponses.</b><p class="mute">${icon('lock', 13)} Une seule tentative : ton rendu est définitif. Le corrigé détaillé est réservé à tes enseignants.</p></div></div>`;
  }

  /* ═══════════ Enseignant / direction ═══════════ */
  async function teacherPane(pane, classesLoader) {
    const [{ labs }, classes] = await Promise.all([api('/api/labs'), (classesLoader ? classesLoader() : api('/api/classes'))]);
    if (!labs || !labs.length) { pane.innerHTML = '<div class="empty">Aucun TP pour ce niveau.</div>'; return; }
    pane.innerHTML = `<p class="pane-intro">Les travaux pratiques proposés aux étudiants, avec le <b>corrigé</b> et les <b>réponses attendues</b> (visibles ici uniquement). Vous pouvez donner un TP en devoir depuis l'onglet Devoirs, et suivre les copies de chaque classe.</p>
      ${[1, 2, 3].filter(n => labs.some(l => (l.niveau || 1) === n)).map(n => `<h3 class="tp-th">Niveau ${n} · ${NIV[n][0]} <small class="mute">${labs.filter(l => (l.niveau || 1) === n).length} TP — ${NIV[n][1]}</small></h3>
      <div class="tp-tlist">${labs.filter(l => (l.niveau || 1) === n).map(l => `<details class="tp-tcard"><summary>${lv(l.niveau || 1)}<span class="tp-tool">${icon('wrench', 14)} ${esc(l.tool)}</span><b>${esc(l.title)}</b><span class="tag">${esc(l.category)}</span></summary>
        <div class="tp-tbody">
          <div class="tp-dl" data-dl="${l.id}"></div>
          ${statement(l)}
          <div class="tp-corr"><h4>${icon('scroll-text', 15)} Réponses attendues</h4><ol>${l.questions.map(q => `<li><b>${esc(q.q)}</b><br>${answerLine(q)}${q.solution ? `<div class="tp-sol">${md(q.solution)}</div>` : ''}</li>`).join('')}</ol></div>
          ${l.correction ? `<div class="tp-corr tp-global"><h4>${icon('scroll-text', 15)} Corrigé</h4><div>${md(l.correction)}</div></div>` : ''}
          <div class="tp-subs"><h4>${icon('users', 15)} Copies des étudiants</h4>
            <div class="tp-subctrl">${classes && classes.length ? `<select data-cls="${l.id}">${classes.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>` : ''}<button class="btn secondary sm" data-subs="${l.id}">Afficher les copies</button></div>
            <div class="tp-subres" id="subs-${l.id}"></div></div>
        </div></details>`).join('')}</div>`).join('')}`;
    // Date limite de rendu (jour et heure) par classe : crée ou met à jour le devoir de type TP.
    let assigns = await api('/api/assignments').catch(() => []);
    const drawDeadline = box => {
      const l = labs.find(x => x.id === box.dataset.dl), cls = (classes || []).filter(c => !c.level || c.level === l.level);
      const mine = assigns.filter(a => a.kind === 'lab' && a.ref === l.id).sort((a, b) => a.class_name.localeCompare(b.class_name));
      const def = new Date(Date.now() + 7 * 864e5); def.setHours(18, 0, 0, 0);
      box.innerHTML = `<h4>${icon('clock', 15)} Date limite de rendu</h4>
        ${mine.length ? `<ul class="tp-dl-list">${mine.map(a => { const over = Date.parse(a.due_at) < Date.now();
          return `<li><b>${esc(a.class_name)}</b><span>jusqu'au ${fmtWhen(a.due_at)}</span><span class="badge ${over ? 'late' : 'ok'}">${over ? 'Fermé' : 'Ouvert'}</span><button type="button" class="mini-btn" data-edit="${a.id}">Modifier</button></li>`; }).join('')}</ul>` : '<p class="mute">Aucune date limite : les étudiants peuvent rendre ce TP quand ils veulent.</p>'}
        ${cls.length ? `<form class="tp-dl-form"><select name="class_id" aria-label="Classe">${cls.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
          <input name="due" type="datetime-local" required value="${localInput(def)}" aria-label="Jour et heure limites">
          <button class="btn sm">${icon('check', 15)} Fixer la date limite</button><span class="err" role="alert"></span></form>` : '<p class="mute">Aucune classe de ce niveau.</p>'}
        <p class="note">${icon('lock', 13)} Passé ce jour et cette heure, les étudiants ne peuvent plus répondre aux questions ni déposer leur compte rendu. Repousser la date rouvre le rendu.</p>`;
      const f = box.querySelector('form'); if (!f) return;
      box.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { const a = mine.find(x => x.id === +b.dataset.edit); f.class_id.value = a.class_id; f.due.value = localInput(new Date(a.due_at)); f.due.focus(); });
      f.onsubmit = async e => {
        e.preventDefault(); const err = f.querySelector('.err'); err.textContent = '';
        const cid = +f.class_id.value, due = new Date(f.due.value);
        if (isNaN(due)) { err.textContent = 'Choisis un jour et une heure.'; return; }
        const ex = mine.find(a => a.class_id === cid);
        try {
          if (ex) await api('/api/assignments/' + ex.id, 'PATCH', { due_at: due.toISOString() });
          else await api('/api/assignments', 'POST', { class_id: cid, kind: 'lab', ref: l.id, title: l.title, due_at: due.toISOString(), max_score: 20 });
          assigns = await api('/api/assignments'); drawDeadline(box); toast('Date limite enregistrée.');
        } catch (x) { if (!x.handled) err.textContent = x.message; }
      };
    };
    pane.querySelectorAll('[data-dl]').forEach(drawDeadline);
    pane.querySelectorAll('[data-subs]').forEach(b => b.onclick = async () => {
      const id = b.dataset.subs, sel = pane.querySelector(`[data-cls="${id}"]`), cid = sel ? sel.value : '';
      const box = pane.querySelector('#subs-' + id); box.innerHTML = '<div class="loading" aria-busy="true"></div>';
      try {
        const { submissions } = await api('/api/labs/' + id + '/submissions' + (cid ? '?class_id=' + cid : ''));
        box.innerHTML = submissions.length ? `<table class="tbl"><thead><tr><th>Étudiant</th><th>Questions</th><th>Score</th><th>Rendu le</th><th>Compte rendu (PDF)</th></tr></thead><tbody>${submissions.map(s =>
          `<tr><td>${esc(s.name)}</td><td>${s.done ? `<span class="done-pill sm">${icon('check', 13)} Fait</span>` : '<span class="mute">—</span>'}</td><td>${s.done ? `${s.score}/${s.total}` : '–'}</td><td class="mute">${s.submitted_at ? new Date(s.submitted_at).toLocaleDateString('fr-FR') : '–'}</td><td>${s.report ? `<a class="rendu-file sm" href="/api/labs/${id}/report/${s.id}" download>${icon('download', 14)} ${esc(s.report.name)}</a> <small class="mute">${new Date(s.report.submitted_at).toLocaleDateString('fr-FR')}</small>` : '<span class="mute">Non déposé</span>'}</td></tr>`).join('')}</tbody></table>`
          : '<div class="empty">Aucun étudiant dans cette classe.</div>';
      } catch (x) { if (!x.handled) box.innerHTML = `<div class="empty">${esc(x.message)}</div>`; }
    });
  }
  function answerLine(q) {
    if (q.kind === 'choice') return `<span class="ans-ok">Bonne réponse : ${esc(q.options[q.answer])}</span>`;
    const acc = (q.accept && q.accept.length) ? ` <span class="mute">(ou : ${q.accept.map(esc).join(', ')})</span>` : '';
    return `<span class="ans-ok">Réponse attendue : ${esc(String(q.answer))}</span>${acc}`;
  }

  window.Labs = { studentPane, teacherPane };
})();
