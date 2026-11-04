// Espace « Rendus » de l'enseignant et de la direction : tous les comptes rendus PDF de TP et devoirs rendus de leurs classes,
// rangés par jour de dépôt, avec l'identité complète de l'étudiant (nom, identifiant, classe) et l'heure exacte d'envoi,
// pour corriger sans confondre deux copies. Utilise les globales de index.html : $, esc, api, icon.
(function () {
  const UI = () => Admin.ui;
  const DAY = 864e5;
  const fmtNote = n => n == null ? '–' : String(n).replace('.', ',');
  const size = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' Ko' : (b / 1048576).toFixed(1).replace('.', ',') + ' Mo';
  const fullStamp = d => new Date(d).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const hhmm = d => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const dayKey = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const dayLabel = t => { const today = dayKey(Date.now()); const s = new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
    return t === today ? 'Aujourd\'hui · ' + s : t === today - DAY ? 'Hier · ' + s : s.charAt(0).toUpperCase() + s.slice(1); };
  const dur = ms => { const m = Math.round(ms / 60000); if (m < 60) return `${Math.max(1, m)} min`; const h = Math.floor(m / 60); if (h < 48) return `${h} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`; return `${Math.round(h / 24)} jours`; };
  const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const hue = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 'm' + (h % 5 + 1); };
  const hs = h => `--mc:var(--${h});--mc-ink:var(--${h}-ink);--mc-soft:var(--${h}-soft)`;
  const timing = it => !it.due_at ? { cls: '', txt: 'Sans date limite' } : it.late_ms ? { cls: 'late', txt: `En retard de ${dur(it.late_ms)}` } : { cls: 'ok', txt: `À l'heure` };

  let state = { type: 'all', st: 'todo', cls: '', q: '' }, data = null;

  // Deux vues : les rendus reçus (à corriger) et le carnet de notes (saisie manuelle pour toute la classe).
  let mode = 'inbox';
  // fixed : « inbox » ou « book » imposé par la navigation (rubrique Notes) ; sinon, bascule interne.
  async function pane(el, fixed) {
    if (fixed) { mode = fixed; el.innerHTML = '<div id="rdsub" class="stack"></div>'; }
    else el.innerHTML = `<div class="seg" role="tablist" aria-label="Rendus et notes">
        <button role="tab" data-m="inbox" aria-selected="${mode === 'inbox'}">${icon('inbox', 16, 2)} Rendus reçus</button>
        <button role="tab" data-m="book" aria-selected="${mode === 'book'}">${icon('pen-line', 16, 2)} Carnet de notes</button></div><div id="rdsub" class="stack"></div>`;
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; pane(el); });
    const sub = el.querySelector('#rdsub'); sub.innerHTML = '<div class="loading"></div>';
    if (mode === 'book') return Gradebook.pane(sub);
    data = await api('/api/rendus');
    draw(sub);
  }

  function filtered() {
    const q = state.q.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    return data.items.filter(it => (state.type === 'all' || it.type === state.type) && (!state.cls || String(it.class.id) === state.cls)
      && (state.st === 'all' || (state.st === 'todo' ? !it.grade : !!it.grade))
      && (!q || (it.student.name + ' ' + it.student.login + ' ' + it.title).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().includes(q)));
  }

  function draw(el) {
    const all = data.items, todo = all.filter(i => !i.grade).length, late = all.filter(i => i.late_ms && !i.grade).length;
    const list = filtered();
    const badge = document.querySelector('[data-rendus-tab]');   // compteur de la rubrique Notes
    if (badge) { badge.querySelector('.tab-n')?.remove(); if (todo) badge.insertAdjacentHTML('beforeend', ` <span class="tab-n">${todo}</span>`); }
    const chip = (k, v, label, n) => `<button class="chip-btn" data-f="${k}" data-v="${v}" aria-pressed="${state[k] === v}">${label}${n != null ? ` <small>${n}</small>` : ''}</button>`;
    const groups = []; list.forEach(it => { const k = dayKey(it.submitted_at), g = groups.at(-1); if (g && g.k === k) g.items.push(it); else groups.push({ k, items: [it] }); });
    el.innerHTML = `<section class="rd-head"><div><h2>Rendus à corriger</h2><p class="mute">Comptes rendus de TP et devoirs déposés par les étudiants de vos classes, du plus récent au plus ancien.</p></div>
        <div class="rd-kpis"><span style="${hs('m4')}"><b>${todo}</b>à corriger</span><span style="${hs('m5')}"><b>${late}</b>en retard</span><span style="${hs('m3')}"><b>${all.length - todo}</b>corrigés</span></div></section>
      <div class="rd-filters">
        <div class="rd-chips">${chip('st', 'todo', 'À corriger', todo)}${chip('st', 'done', 'Corrigés', all.length - todo)}${chip('st', 'all', 'Tous', all.length)}</div>
        <div class="rd-chips">${chip('type', 'all', 'TP et devoirs')}${chip('type', 'lab', 'Comptes rendus de TP')}${chip('type', 'hw', 'Devoirs')}</div>
        <select id="rdc" class="mini" aria-label="Classe"><option value="">Toutes mes classes</option>${data.classes.map(c => `<option value="${c.id}" ${String(c.id) === state.cls ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <label class="rd-search">${icon('search', 16, 2)}<input id="rdq" type="search" placeholder="Nom, identifiant ou titre" value="${esc(state.q)}" aria-label="Rechercher un étudiant"></label></div>
      ${!all.length ? `<div class="empty">${icon('inbox', 28, 1.6)}<p>Aucun rendu pour l'instant. Les comptes rendus PDF déposés dans les TP et les devoirs rendus apparaîtront ici, avec le nom de l'étudiant, le jour et l'heure d'envoi.</p></div>`
        : !list.length ? `<div class="empty">Aucun rendu ne correspond à ces filtres.</div>`
        : groups.map(g => `<section class="rd-day"><h3>${dayLabel(g.k)} <small>${g.items.length} rendu${g.items.length > 1 ? 's' : ''}</small></h3><ul class="rd-list">${g.items.map(row).join('')}</ul></section>`).join('')}`;
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { state[b.dataset.f] = b.dataset.v; draw(el); });
    $('#rdc').onchange = e => { state.cls = e.target.value; draw(el); };
    const q = $('#rdq'); q.oninput = () => { state.q = q.value; const pos = q.selectionStart; draw(el); const n = $('#rdq'); n.focus(); n.setSelectionRange(pos, pos); };
    el.querySelectorAll('[data-key]').forEach(b => b.onclick = () => open(el, b.dataset.key));
  }

  function row(it) {
    const t = timing(it), h = hue(it.student.name);
    return `<li><button class="rd-row ${it.grade ? 'graded' : ''}" data-key="${esc(it.key)}">
      <span class="rd-av" style="${hs(h)}">${esc(initials(it.student.name))}</span>
      <span class="rd-who"><b>${esc(it.student.name)}</b><small><code>${esc(it.student.login)}</code> · ${esc(it.class.name)}</small></span>
      <span class="rd-what"><span class="rd-type rt-${it.type}">${it.type === 'lab' ? icon('flask-conical', 13, 2) + ' TP' : icon('file-text', 13, 2) + ' Devoir'}</span><span class="rd-title">${esc(it.title)}</span>
        ${it.clash ? `<span class="rd-warn" title="Le nom du fichier évoque ${esc(it.clash)}">${icon('triangle-alert', 14, 2)} Nom de fichier à vérifier</span>` : ''}</span>
      <span class="rd-when"><b>${hhmm(it.submitted_at)}</b><span class="rd-t ${t.cls}">${t.txt}</span></span>
      <span class="rd-grade">${it.grade ? `<span class="pill good">${fmtNote(it.grade.score)} / ${fmtNote(it.grade.max_score)}</span>` : '<span class="pill">À corriger</span>'}</span>
    </button></li>`;
  }

  // Vue de correction : le PDF à gauche, l'identité de l'étudiant et la note à droite.
  async function open(el, key) {
    const list = filtered(); let idx = list.findIndex(i => i.key === key); if (idx < 0) return;
    const d = document.createElement('dialog'); d.className = 'rd-dlg'; document.body.appendChild(d);
    let url = null;
    const close = () => { if (url) URL.revokeObjectURL(url); d.close(); d.remove(); draw(el); };
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    async function show() {
      const it = list[idx], t = timing(it), h = hue(it.student.name);
      if (url) { URL.revokeObjectURL(url); url = null; }
      d.innerHTML = `<div class="rd-view">
        <header class="rd-bar"><button class="btn secondary sm" data-x>${icon('arrow-left', 16, 2)} Retour à la liste</button>
          <span class="rd-pos">${idx + 1} / ${list.length}</span>
          <span class="rd-nav"><button class="btn secondary sm" data-prev ${idx ? '' : 'disabled'} aria-label="Rendu précédent">${icon('chevron-left', 18, 2)}</button><button class="btn secondary sm" data-next ${idx < list.length - 1 ? '' : 'disabled'} aria-label="Rendu suivant">${icon('chevron-right', 18, 2)}</button></span></header>
        <div class="rd-split">
          <div class="rd-doc" id="rddoc">${it.file ? '<div class="loading"></div>' : `<div class="rd-text"><h3>Réponse écrite</h3><div class="rd-answer">${esc(it.text || '(vide)').replace(/\n/g, '<br>')}</div></div>`}</div>
          <aside class="rd-side">
            <section class="rd-id" style="${hs(h)}"><span class="rd-av big">${esc(initials(it.student.name))}</span>
              <div><span class="rd-k">Rendu de</span><h2>${esc(it.student.name)}</h2><p>Identifiant <code>${esc(it.student.login)}</code></p><p>${esc(it.class.name)}</p></div></section>
            <dl class="rd-facts">
              <div><dt>${it.type === 'lab' ? 'TP' : 'Devoir'}</dt><dd>${esc(it.title)}${it.tool ? ` <small class="mute">· ${esc(it.tool)}</small>` : ''}</dd></div>
              <div><dt>Envoyé le</dt><dd><b>${fullStamp(it.submitted_at)}</b></dd></div>
              <div><dt>Date limite</dt><dd>${it.due_at ? `${fullStamp(it.due_at)}<br><span class="rd-t ${t.cls}">${it.late_ms ? t.txt : `À l'heure, ${dur(Date.parse(it.due_at) - Date.parse(it.submitted_at))} avant la limite`}</span>` : '<span class="mute">Aucune (TP non donné en devoir)</span>'}</dd></div>
              ${it.file ? `<div><dt>Fichier</dt><dd>${esc(it.file.name)} <small class="mute">· ${size(it.file.size)}<span id="rdpages"></span></small><br><small class="mute" title="Empreinte du fichier : deux fichiers identiques ont la même empreinte">${icon('fingerprint', 13, 2)} <span id="rdfp">${esc(it.file.fingerprint)}</span></small></dd></div>` : ''}
              <div id="rdauthor" hidden><dt>Auteur du PDF</dt><dd></dd></div>
              ${it.auto ? `<div><dt>Questions du TP</dt><dd>${it.auto.score} / ${it.auto.total} justes <small class="mute">(correction automatique)</small></dd></div>` : ''}
            </dl>
            ${it.clash ? `<p class="notice warn">${icon('triangle-alert', 15, 2)} Le nom du fichier évoque <b>${esc(it.clash)}</b>, pas ${esc(it.student.name)}. Vérifiez la copie avant de noter.</p>` : ''}
            <form class="rd-grade-f" id="rdg"><h3>Correction</h3>
              <div class="rd-score"><label for="rds">Note</label><input id="rds" name="score" inputmode="decimal" required value="${it.grade ? fmtNote(it.grade.score) : ''}" autocomplete="off"><span>/ ${fmtNote(it.max_score)}</span></div>
              <div class="field"><label for="rdf">Commentaire pour ${esc(it.student.name)}</label><textarea id="rdf" name="feedback" rows="4" maxlength="4000">${esc(it.grade ? it.grade.feedback : '')}</textarea></div>
              <p class="note">La note et le commentaire sont visibles par l'étudiant et la note compte dans son bulletin. Vous pourrez la modifier ici ou dans le carnet de notes.</p>
              <div class="err" id="rderr" role="alert"></div>
              <div class="rd-act"><button class="btn" name="go" value="next">${idx < list.length - 1 ? 'Enregistrer et suivant' : 'Enregistrer'}</button>${idx < list.length - 1 ? '<button class="btn secondary" name="go" value="stay">Enregistrer</button>' : ''}
                ${it.grade ? '<button type="button" class="btn ghost sm" id="rdun">Retirer la note</button>' : ''}</div>
              ${it.grade ? `<p class="note">Corrigé le ${fullStamp(it.grade.graded_at)}.</p>` : ''}
            </form>
            ${it.file ? `<a class="btn secondary sm" href="/api/rendus/file?key=${encodeURIComponent(it.key)}" download>${icon('download', 15)} Télécharger le fichier</a>` : ''}
          </aside></div></div>`;
      if (!d.open) d.showModal();
      d.querySelector('[data-x]').onclick = close;
      d.querySelector('[data-prev]').onclick = () => { idx--; show(); };
      d.querySelector('[data-next]').onclick = () => { idx++; show(); };
      const f = d.querySelector('#rdg');
      f.onsubmit = async e => {
        e.preventDefault(); const go = e.submitter && e.submitter.value;
        try {
          const r = await api('/api/rendus/grade', 'POST', { key: it.key, score: f.score.value, feedback: f.feedback.value });
          replace(r.item); UI().toast(`Note enregistrée pour ${it.student.name}.`);
          if (go === 'next' && idx < list.length - 1) idx++; show();
        } catch (x) { if (!x.handled) d.querySelector('#rderr').textContent = x.message; }
      };
      const un = d.querySelector('#rdun');
      if (un) un.onclick = async () => { try { const r = await api('/api/rendus/grade?key=' + encodeURIComponent(it.key), 'DELETE'); replace(r.item); show(); } catch (x) { if (!x.handled) d.querySelector('#rderr').textContent = x.message; } };
      if (it.file) loadDoc(it);
    }
    function replace(item) { if (!item) return; const i = data.items.findIndex(x => x.key === item.key); if (i >= 0) data.items[i] = item; const j = list.findIndex(x => x.key === item.key); if (j >= 0) list[j] = item; }
    async function loadDoc(it) {
      const box = d.querySelector('#rddoc');
      api('/api/rendus/info?key=' + encodeURIComponent(it.key)).then(i => {
        if (i.pages) { const p = d.querySelector('#rdpages'); if (p) p.textContent = ` · ${i.pages} page${i.pages > 1 ? 's' : ''}`; }
        if (i.author) {
          const a = d.querySelector('#rdauthor'); a.hidden = false;
          const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
          const match = norm(it.student.name).split(/\s+/).some(w => w.length > 2 && norm(i.author).includes(w));
          a.querySelector('dd').innerHTML = `${esc(i.author)}${match ? '' : ` <span class="rd-t late">ne correspond pas au nom de l'étudiant</span>`}`;
        }
      }).catch(() => {});
      if (!it.file.pdf) { box.innerHTML = `<div class="rd-text"><p>Ce fichier (${esc(it.file.name)}) ne s'affiche pas dans le navigateur.</p><a class="btn" href="/api/rendus/file?key=${encodeURIComponent(it.key)}" download>${icon('download', 16)} Télécharger</a></div>`; return; }
      try {
        const r = await fetch('/api/rendus/file?inline=1&key=' + encodeURIComponent(it.key)); if (!r.ok) throw new Error();
        url = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'application/pdf' }));
        if (list[idx] !== it) return;
        // Navigateurs sans lecteur PDF intégré (Chrome sur Android, par exemple) : ouverture dans l'application de lecture.
        box.innerHTML = navigator.pdfViewerEnabled === false
          ? `<div class="rd-text"><p>Ce navigateur n'affiche pas les PDF dans la page.</p><a class="btn" href="${url}" target="_blank" rel="noopener">${icon('file-text', 16)} Ouvrir le PDF de ${esc(it.student.name)}</a></div>`
          : `<iframe src="${url}#view=FitH" title="Rendu de ${esc(it.student.name)} : ${esc(it.title)}"></iframe>`;
      } catch { box.innerHTML = `<div class="rd-text"><p>Le fichier n'a pas pu être affiché.</p></div>`; }
    }
    show();
  }

  window.Rendus = { pane, count: async () => (await api('/api/rendus')).items.filter(i => !i.grade).length };
})();
