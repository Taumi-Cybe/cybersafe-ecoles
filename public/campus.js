// Espace élève / étudiant : accueil, cours, devoirs, notes, défis et documentation.
(function () {
  const U = () => Student.ui;
  const $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
  const TABS = [['home', 'Accueil', 'house'], ['courses', 'Cours', 'graduation-cap'], ['homework', 'Devoirs', 'clock'], ['grades', 'Bulletin', 'chart-column'], ['play', 'Défis', 'flag'], ['labs', 'TP', 'flask-conical'], ['docs', 'Documentation', 'scroll-text']];
  const DAY = 864e5;
  const fmtNote = n => n == null ? '–' : String(n).replace('.', ',');
  const fullDate = d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const shortDate = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' à ' + new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  function rel(d) {
    const t = new Date(d), a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(t); b.setHours(0, 0, 0, 0);
    const n = Math.round((b - a) / DAY);
    return n === 0 ? 'aujourd\'hui' : n === 1 ? 'demain' : n === -1 ? 'hier' : n > 1 ? `dans ${n} jours` : `il y a ${-n} jours`;
  }
  const STATUS = { todo: ['À faire', ''], late: ['En retard', 'late'], done: ['Rendu', 'done'], late_done: ['Rendu en retard', 'done'] };
  const KIND = { module: ['Cours à terminer', 'graduation-cap'], exam: ['Quiz final', 'check'], ctf: ['Défi CTF', 'flag'], lab: ['Travaux pratiques', 'flask-conical'], text: ['Réponse écrite', 'scroll-text'], file: ['Travail à rendre', 'file-text'] };

  let tab = 'home', mods = null;

  async function home(want) {
    if (want) tab = want;
    U().stopSpeak(); document.getElementById('confetti')?.remove(); scrollTo(0, 0);
    mods = await api('/api/modules'); U().setMods(mods);
    U().setLevel(mods[0]?.level || 'lycee');
    const level = mods[0]?.level, first = (me.name || '').split(' ')[0];
    app.innerHTML = `<div class="campus"><div class="container"><div class="cp-head"><div><span class="tag">${U().LVN[level] || 'Sans classe'}</span><h1>Bonjour ${esc(first)}</h1></div></div>
      <nav class="ctabs" role="tablist" aria-label="Espace élève">${TABS.map(([k, v, ic]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${icon(ic, 17, 2)}<span>${v}</span></button>`).join('')}</nav>
      <div id="cpane" class="cpane"></div></div></div>`;
    $$('.ctabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; if (tab === 'courses') openGroup = null; $$('.ctabs button').forEach(x => x.setAttribute('aria-selected', x === b)); show(); });
    if (!mods.length) { $('#cpane').innerHTML = '<div class="empty">Ton compte n\'est pas encore rattaché à une classe. Demande à ton établissement de t\'y ajouter.</div>'; return; }
    show();
  }
  async function show() {
    const pane = $('#cpane'); pane.innerHTML = '<div class="loading" aria-busy="true"></div>';
    try { await ({ home: homePane, courses: coursesPane, homework: homeworkPane, grades: gradesPane, play: playPane, labs: p => Labs.studentPane(p), docs: docsPane })[tab](pane); }
    catch (x) { if (!x.handled) pane.innerHTML = `<div class="empty">${esc(x.message)}</div>`; }
  }

  /* ── Accueil ── */
  async function homePane(pane) {
    const [hw, sum, g] = await Promise.all([api('/api/assignments'), api('/api/summary'), api('/api/reports/me')]);
    const pending = hw.filter(a => !a.done).sort((a, b) => a.due_at.localeCompare(b.due_at));
    const next = mods.find(m => !m.progress);
    const lv = mods[0] ? mods[0].level : 'lycee';
    pane.innerHTML = `<div class="tiles">
        <div class="tile" style="${hueStyle('m1')}"><span><i class="t-ic">${icon('graduation-cap', 16, 2)}</i>Cours terminés</span><b>${g.progress.done}<small> / ${g.progress.total}</small></b><div class="meter"><i style="width:${100 * g.progress.done / Math.max(1, g.progress.total)}%"></i></div></div>
        <div class="tile" style="${hueStyle('m3')}"><span><i class="t-ic">${icon('trending-up', 16, 2)}</i>Moyenne générale</span><b>${fmtNote(g.averages.general)}${g.averages.general == null ? '' : '<small> / 20</small>'}</b></div>
        <div class="tile" style="${hueStyle('m4')}"><span><i class="t-ic">${icon('clock', 16, 2)}</i>Devoirs à rendre</span><b>${pending.length}</b>${pending.some(a => a.status === 'late') ? '<em class="late-t">dont en retard</em>' : ''}</div>
        <div class="tile" style="${hueStyle('m2')}"><span><i class="t-ic">${icon('flag', 16, 2)}</i>Points CTF</span><b>${sum.ctf.points}<small> / ${sum.ctf.max}</small></b></div></div>
      <div class="cp-grid">
        <section class="card ${next ? 'resume-card' : ''}" style="${next ? hueStyle(hueOf(lv, next.category)) : ''}">${next ? `<span class="kicker">Reprendre</span><h2>${esc(next.title)}</h2><p class="mute">${esc(next.summary)}</p>
          <p class="meta">${esc(next.category)} · ${next.duration} min</p><button class="btn" id="resume">Continuer ${icon('arrow-right', 18, 2)}</button>`
          : `<span class="kicker">Bravo</span><h2>Tous les cours sont terminés</h2><p class="mute">Passe le quiz final ou attaque les défis CTF.</p><button class="btn" id="toplay">Aller aux défis</button>`}</section>
        <section class="card"><div class="toolbar"><h2>Prochains devoirs</h2><button class="mini-btn" data-go="homework">Tout voir</button></div>
          ${pending.length ? `<ul class="dl">${pending.slice(0, 4).map(a => `<li class="${a.status}"><span class="dl-d"><b>${new Date(a.due_at).getDate()}</b>${new Date(a.due_at).toLocaleDateString('fr-FR', { month: 'short' })}</span><div><b>${esc(a.title)}</b><small>${KIND[a.kind][0]} · à rendre ${rel(a.due_at)}</small></div>${a.status === 'late' ? '<span class="badge late">En retard</span>' : ''}</li>`).join('')}</ul>` : '<p class="mute">Aucun devoir à rendre. 🎉</p>'}</section></div>`;
    const r = $('#resume'); if (r) r.onclick = () => Student.lesson(next.id);
    const p = $('#toplay'); if (p) p.onclick = () => go('play');
    $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  }
  function go(t) { tab = t; $$('.ctabs button').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === t)); show(); }

  /* ── Cours ── */
  // Les cours sont rangés dans quelques « grands modules » (dossiers), pour ne pas avoir une longue liste en vrac.
  const GROUPS = {
    lycee: { 'Réseaux': 'Culture numérique', 'Web': 'Culture numérique', 'Données': 'Culture numérique', 'Réseaux sociaux': 'Culture numérique', 'Localisation': 'Culture numérique', 'Photo numérique': 'Culture numérique', 'Objets connectés': 'Culture numérique', 'Programmation': 'Programmation', 'Sensibilisation': 'Cybersécurité au quotidien' },
    superieur: { 'Réseaux': 'Réseaux et systèmes', 'Infrastructure': 'Réseaux et systèmes', 'Systèmes': 'Réseaux et systèmes', 'Cloud': 'Réseaux et systèmes', 'Programmation': 'Développement et données', 'Données': 'Développement et données', 'Développement web': 'Développement et données', 'Cryptographie': 'Sécurité', 'Sécurité web': 'Sécurité', 'Opérations': 'Sécurité', 'Gouvernance': 'Gouvernance et méthodes', 'Méthodes et outils': 'Gouvernance et méthodes', 'Sensibilisation': 'Cybersécurité et hygiène' }
  };
  const groupOf = (level, cat) => (GROUPS[level] || {})[cat] || cat;
  // Présentation des modules : ordre du parcours, icône et description courte.
  const MODULES = {
    lycee: [
      ['Culture numérique', 'globe', 'Internet, le Web, les données, les réseaux sociaux, la photo et les objets connectés : comprendre le numérique de tous les jours.', 'm1'],
      ['Cybersécurité au quotidien', 'shield-check', 'Protéger ses comptes, ses appareils et sa vie privée : les bons réflexes en ligne.', 'm3'],
      ['Programmation', 'code', 'Des langages aux premiers programmes en Python, pas à pas.', 'm4']],
    superieur: [
      ['Réseaux et systèmes', 'network', 'Modèles en couches, TCP/IP, Linux, Windows Server et cloud : les fondations de toute infrastructure.', 'm1'],
      ['Sécurité', 'lock', 'Cryptographie, sécurité des applications web, détection et réponse aux incidents.', 'm2'],
      ['Cybersécurité et hygiène', 'shield-check', 'Mots de passe, phishing, ingénierie sociale, vie privée : les réflexes d\'un professionnel.', 'm3'],
      ['Développement et données', 'code', 'Python, bases de données et SQL, développement web, intelligence artificielle.', 'm4'],
      ['Gouvernance et méthodes', 'graduation-cap', 'Gouvernance, risques et conformité, DevOps, gestion de projet et de services.', 'm5']]
  };
  // Chaque module a sa couleur (jetons --m1 … --m5 de app.css) : on la retrouve sur sa tuile, sa page et ses cours.
  const hueStyle = h => h ? `--mc:var(--${h});--mc-ink:var(--${h}-ink);--mc-soft:var(--${h}-soft)` : '';
  const hueOf = (level, cat) => ((MODULES[level] || []).find(x => x[0] === groupOf(level, cat)) || [])[3] || 'm1';
  const fmtDur = min => min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}`;
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const noteOf = m => m.progress ? Math.round(200 * m.progress.score / m.progress.total) / 10 : null;
  function ring(done, total, size, cls = '') {   // anneau de progression (SVG)
    const r = size / 2 - 4, c = 2 * Math.PI * r, p = total ? done / total : 0;
    return `<svg class="ring ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - p)).toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
  }
  function moduleList() {   // [{ name, icon, desc, courses, done, minutes, num }]
    const level = mods[0] ? mods[0].level : 'lycee', by = new Map();
    mods.forEach(m => { const g = groupOf(level, m.category); if (!by.has(g)) by.set(g, []); by.get(g).push(m); });
    const meta = MODULES[level] || [], order = meta.map(x => x[0]);
    const names = [...by.keys()].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    return names.map((name, i) => {
      const courses = by.get(name), info = meta.find(x => x[0] === name) || [name, 'graduation-cap', '', 'm' + (i % 5 + 1)];
      return { name, icon: info[1], desc: info[2], hue: info[3] || 'm' + (i % 5 + 1), courses, num: String(i + 1).padStart(2, '0'), done: courses.filter(c => c.progress).length, minutes: courses.reduce((s, c) => s + (c.duration || 0), 0) };
    });
  }
  const statusOf = M => M.done === M.courses.length ? ['Terminé', 'ok'] : M.done ? ['En cours', 'now'] : ['À découvrir', ''];
  let openGroup = null;   // module ouvert (on y revient après une leçon)

  // Onglet Cours : d'abord les modules, puis les cours du module choisi.
  async function coursesPane(pane) {
    const list = moduleList();
    const M = openGroup && list.find(x => x.name === openGroup);
    if (M) return modulePage(pane, M, list);
    openGroup = null;
    const doneTotal = mods.filter(m => m.progress).length;
    const current = list.find(x => x.done && x.done < x.courses.length) || list.find(x => x.done < x.courses.length);
    const next = current && current.courses.find(c => !c.progress);
    pane.innerHTML = `<div class="mhead"><div><h2>Mes modules</h2><p class="mute">${list.length} modules · ${doneTotal} / ${mods.length} cours terminés</p></div>
        <label class="msearch">${icon('search', 18, 2)}<input id="csearch" type="search" placeholder="Rechercher un cours…" autocomplete="off" aria-label="Rechercher un cours"></label></div>
      ${next ? `<button class="mresume" data-id="${next.id}" style="${hueStyle(current.hue)}"><span class="mr-k">Reprendre · ${esc(current.name)}</span><b>${esc(next.title)}</b><span class="mr-go">${icon('arrow-right', 18, 2)}</span></button>` : ''}
      <div id="mzone"><div class="mgrid">${list.map(x => { const [st, sc] = statusOf(x); return `<div class="mstack ${x === current ? 'current' : ''}" style="${hueStyle(x.hue)}"><button class="mtile ${x === current ? 'current' : ''}" data-mod="${esc(x.name)}">
        <span class="mt-top"><span class="mt-num">${x.num}</span><span class="mt-ring">${ring(x.done, x.courses.length, 58)}<small>${x.done}/${x.courses.length}</small></span></span>
        <span class="mt-ic">${icon(x.icon, 22, 1.9)}</span><h3>${esc(x.name)}</h3><p>${esc(x.desc)}</p>
        <span class="mt-foot"><span>${x.courses.length} cours</span><span>${icon('clock', 14, 2)} ${fmtDur(x.minutes)}</span><span class="mt-st ${sc}">${sc === 'ok' ? icon('check', 13, 2.4) : ''}${st}</span></span></button></div>`; }).join('')}</div></div>`;
    $$('.mtile').forEach(b => b.onclick = () => { openGroup = b.dataset.mod; scrollTo(0, 0); coursesPane(pane); });
    const r = $('.mresume'); if (r) r.onclick = () => { openGroup = current.name; Student.lesson(+r.dataset.id); };
    // Recherche instantanée dans tous les cours (sans accents, sans majuscules)
    const zone = $('#mzone'), grid = zone.innerHTML, inp = $('#csearch');
    inp.oninput = () => {
      const q = norm(inp.value.trim());
      if (q.length < 2) { zone.innerHTML = grid; $$('.mtile').forEach(b => b.onclick = () => { openGroup = b.dataset.mod; scrollTo(0, 0); coursesPane(pane); }); return; }
      const words = q.split(/\s+/).filter(Boolean);   // chaque mot doit apparaître (« mot de passe » trouve « Mots de passe »)
      const hits = list.flatMap(x => x.courses.filter(c => { const h = norm(c.title + ' ' + c.summary + ' ' + c.category + ' ' + x.name); return words.every(w => h.includes(w)); }).map(c => [x, c]));
      zone.innerHTML = hits.length ? `<ul class="sresults">${hits.map(([x, c]) => `<li><button data-id="${c.id}" data-mod="${esc(x.name)}" style="${hueStyle(x.hue)}"><span class="sr-dot"></span><span class="sr-t"><b>${esc(c.title)}</b><small>${esc(x.name)} · ${fmtDur(c.duration)}</small></span>${c.progress ? `<span class="mt-st ok">${icon('check', 13, 2.4)}Fait</span>` : icon('arrow-right', 16, 2)}</button></li>`).join('')}</ul>`
        : `<div class="empty">Aucun cours ne correspond à « ${esc(inp.value.trim())} ».</div>`;
      $$('.sresults button').forEach(b => b.onclick = () => { openGroup = b.dataset.mod; Student.lesson(+b.dataset.id); });
    };
  }

  function modulePage(pane, M, list) {
    const pct = Math.round(100 * M.done / M.courses.length), next = M.courses.find(c => !c.progress);
    const idx = list.indexOf(M), after = list[idx + 1];
    pane.innerHTML = `<div class="mpage" style="${hueStyle(M.hue)}"><button class="btn secondary sm mback">${icon('arrow-left', 16, 2)} Tous les modules</button>
      <section class="mhero"><div class="mh-txt"><span class="mh-k">Module ${M.num} · ${M.courses.length} cours · ${fmtDur(M.minutes)}</span><h2>${esc(M.name)}</h2><p>${esc(M.desc)}</p>
        ${next ? `<button class="mh-go" data-id="${next.id}">${M.done ? 'Continuer' : 'Commencer'} : ${esc(next.title)} ${icon('arrow-right', 18, 2)}</button>` : `<span class="mh-done">${icon('check', 16, 2.4)} Module terminé</span>`}</div>
        <div class="mh-ring">${ring(M.done, M.courses.length, 132, 'big')}<span><b>${pct}%</b><small>${M.done} / ${M.courses.length} terminés</small></span></div></section>
      <ol class="mpath">${M.courses.map((c, i) => { const n = noteOf(c), isNext = c === next;
        return `<li class="${c.progress ? 'done' : ''} ${isNext ? 'next' : ''}"><button data-id="${c.id}">
          <span class="mp-n">${c.progress ? icon('check', 18, 2.6) : i + 1}</span>
          <span class="mp-b"><b>${esc(c.title)}</b><small>${esc(c.summary)}</small></span>
          <span class="mp-m"><span>${icon('clock', 14, 2)} ${fmtDur(c.duration)}</span>${c.progress ? `<span class="stars">${U().starsHTML(U().stars(c.progress.score, c.progress.total), 15)}</span><b>${fmtNote(n)} / 20</b>` : `<span class="mp-go">${isNext ? 'Commencer' : 'Ouvrir'} ${icon('arrow-right', 15, 2)}</span>`}</span>
        </button></li>`; }).join('')}</ol>
      ${after ? `<button class="mnext" data-mod="${esc(after.name)}" style="${hueStyle(after.hue)}"><span><small>Module suivant</small><b>${after.num} · ${esc(after.name)}</b></span>${icon('arrow-right', 20, 2)}</button>` : ''}</div>`;
    $('.mback').onclick = () => { openGroup = null; scrollTo(0, 0); coursesPane(pane); };
    $$('.mpath button, .mh-go').forEach(b => b.onclick = () => Student.lesson(+b.dataset.id));
    const nx = $('.mnext'); if (nx) nx.onclick = () => { openGroup = nx.dataset.mod; scrollTo(0, 0); coursesPane(pane); };
  }

  /* ── Devoirs ── */
  const fmtSize = n => n < 1024 ? n + ' o' : n < 1048576 ? Math.round(n / 1024) + ' Ko' : (n / 1048576).toFixed(1).replace('.', ',') + ' Mo';
  const ACTIVITY = { module: 'Ouvrir le cours', exam: 'Passer le quiz final', ctf: 'Ouvrir le défi', lab: 'Faire le TP' };
  // Dépôt d'un fichier rendu (PDF, archive, image…) : upload puis renvoi du file_id.
  async function uploadRendu(id, file) {
    const r = await fetch(`/api/assignments/${id}/upload`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) }, body: file });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Dépôt impossible.'); return d;
  }
  async function homeworkPane(pane) {
    const hw = await api('/api/assignments');
    const todo = hw.filter(a => !a.done && !a.submitted).sort((a, b) => a.due_at.localeCompare(b.due_at));
    const done = hw.filter(a => a.done || a.submitted).sort((a, b) => b.due_at.localeCompare(a.due_at));
    const fileLink = (a, f) => `<a class="rendu-file" href="/api/assignments/${a.id}/file/${me.id}" download>${icon('file-text', 16, 2)} ${esc(f.name)} <small>${fmtSize(f.size)}</small></a>`;
    const rendu = a => {
      // Ce qui a déjà été rendu : définitif (tentative unique).
      if (a.submitted || (a.kind === 'text' && a.answer && a.done)) {
        return `<div class="hw-rendu ok"><span class="kicker">${icon('check', 14, 2)} Ton travail est rendu ${a.done_at ? '· ' + shortDate(a.done_at) : ''}</span>
          ${a.file ? fileLink(a, a.file) : ''}${a.answer ? `<details class="hw-ans"><summary>Ma réponse écrite</summary><div>${U().md(a.answer)}</div></details>` : ''}
          <p class="note">${icon('lock', 13, 2)} Une seule tentative : ton rendu est définitif.</p></div>`;
      }
      if (a.closed) return `<div class="hw-rendu closed">${icon('lock', 16, 2)} <b>Date limite dépassée.</b> Tu ne peux plus rendre ce devoir.</div>`;
      // Formulaire de rendu : réponse écrite (devoir texte) et/ou dépôt de fichier.
      const needFile = a.kind !== 'text';
      return `<form class="hw-f" data-id="${a.id}" data-kind="${a.kind}">
        ${a.kind === 'text' ? `<label class="sr-only" for="ta${a.id}">Ta réponse</label><textarea id="ta${a.id}" rows="4" maxlength="8000" placeholder="Ta réponse…">${esc(a.answer || '')}</textarea>` : ''}
        <label class="hw-drop"><input type="file" accept=".pdf,.zip,.rar,.7z,.docx,.odt,.png,.jpg,.jpeg,.txt,.csv,.pcap,.pcapng" hidden>
          <span class="drop-ic">${icon('file-text', 22, 1.8)}</span><span class="drop-t"><b>Déposer un fichier</b> — ${needFile ? 'ton travail (PDF, ZIP, RAR, image…)' : 'pièce jointe facultative'}</span><span class="drop-name mute"></span></label>
        <p class="note">${icon('lock', 13, 2)} Une seule tentative : vérifie bien avant de rendre. Formats : PDF, ZIP, RAR, 7z, DOCX, image, texte — 20 Mo max.</p>
        <div class="ch-foot"><span class="err" role="alert"></span><button class="btn sm">${icon('check', 16, 2)} Rendre mon travail</button></div></form>`;
    };
    const item = a => `<article class="hw ${a.closed && !a.submitted && !a.done ? 'closed' : a.status}" id="hw${a.id}"><div class="hw-h"><span class="hw-k">${icon(KIND[a.kind][1], 16, 2)} ${KIND[a.kind][0]}</span>
        ${a.closed && !(a.submitted || a.done) ? `<span class="badge late">${icon('lock', 13, 2)} Fermé</span>` : `<span class="badge ${STATUS[a.status][1]}">${STATUS[a.status][0]}</span>`}</div>
      <h3>${esc(a.title)}</h3>${a.ref_title && a.ref_title !== a.title ? `<p class="hw-ref">${esc(a.ref_title)}</p>` : ''}${a.instructions ? `<div class="hw-i">${U().md(a.instructions)}</div>` : ''}
      <p class="hw-due ${a.closed && !(a.submitted || a.done) ? 'over' : ''}">${icon('clock', 15, 2)} À rendre avant le <b>${fullDate(a.due_at)}</b>${a.done || a.submitted ? '' : ` · ${rel(a.due_at)}`} · noté sur ${fmtNote(a.max_score)}</p>
      ${a.grade ? `<div class="hw-grade"><div class="hw-score"><b>${fmtNote(a.grade.score)}</b><span>/ ${fmtNote(a.grade.max_score)}</span></div><div>${a.grade.feedback ? `<span class="kicker">Commentaire de l'enseignant</span><div>${U().md(a.grade.feedback)}</div>` : '<span class="mute">Noté, sans commentaire.</span>'}</div></div>` : ''}
      ${ACTIVITY[a.kind] && !a.done ? `<button class="btn sm act-btn" data-act="${a.kind}" data-ref="${esc(a.ref || '')}">${ACTIVITY[a.kind]} ${icon('arrow-right', 16, 2)}</button>` : ''}
      ${ACTIVITY[a.kind] && a.done ? `<p class="hw-act-done">${icon('check', 15, 2)} Activité terminée.</p>` : ''}
      ${rendu(a)}</article>`;
    pane.innerHTML = `<div class="toolbar"><h2>Devoirs</h2></div>${hw.length ? '' : '<div class="empty">Aucun devoir pour le moment.</div>'}
      ${todo.length ? `<h3 class="sec-t">À faire (${todo.length})</h3><div class="hw-list">${todo.map(item).join('')}</div>` : ''}
      ${done.length ? `<h3 class="sec-t">Rendus (${done.length})</h3><div class="hw-list">${done.map(item).join('')}</div>` : ''}`;
    $$('.act-btn').forEach(b => b.onclick = () => {
      const k = b.dataset.act;
      if (k === 'module') Student.lesson(+b.dataset.ref);
      else if (k === 'exam') Play.exam(() => home('homework'));
      else if (k === 'lab') go('labs');
      else { go('play'); setTimeout(() => openCtf(b.dataset.ref), 50); }
    });
    $$('.hw-drop input').forEach(inp => inp.onchange = () => { const n = inp.closest('.hw-drop').querySelector('.drop-name'); n.textContent = inp.files[0] ? inp.files[0].name : ''; });
    $$('.hw-f').forEach(f => f.onsubmit = async e => {
      e.preventDefault(); const id = f.dataset.id, kind = f.dataset.kind, err = f.querySelector('.err'), btn = f.querySelector('button');
      const file = f.querySelector('input[type=file]').files[0], ta = f.querySelector('textarea');
      err.textContent = '';
      if (kind !== 'text' && !file) { err.textContent = 'Choisis le fichier de ton travail.'; return; }
      if (kind === 'text' && !file && !(ta && ta.value.trim())) { err.textContent = 'Écris ta réponse ou dépose un fichier.'; return; }
      if (!confirm('Tu ne peux rendre ce devoir qu\'une seule fois. Après validation, tu ne pourras plus le modifier.\n\nRendre définitivement ?')) return;
      btn.disabled = true; btn.textContent = 'Envoi…';
      try {
        let fileId;
        if (file) fileId = (await uploadRendu(id, file)).file_id;
        await api(`/api/assignments/${id}/submit`, 'POST', { text: ta ? ta.value : undefined, file_id: fileId });
        homeworkPane(pane);
      } catch (x) { if (!x.handled) err.textContent = x.message; btn.disabled = false; btn.textContent = 'Rendre mon travail'; }
    });
  }

  /* ── Bulletin : moyennes, évolution, devoirs notés, appréciations par période ── */
  // Courbe de l'évolution de la moyenne générale (SVG, sans bibliothèque).
  function evolutionSVG(h) {
    const pts = h.filter(p => p.general != null);
    if (pts.length < 2) return `<p class="mute">La courbe apparaîtra dès que tu auras des notes sur au moins deux jours différents.</p>`;
    const W = 640, H = 180, P = 28, x = i => P + i * (W - 2 * P) / (pts.length - 1), y = v => H - P - v * (H - 2 * P) / 20;
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.general).toFixed(1)}`).join(' ');
    const first = pts[0], last = pts[pts.length - 1], day = s => new Date(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const label = `Moyenne générale : ${fmtNote(first.general)} le ${day(first.day)}, ${fmtNote(last.general)} le ${day(last.day)}.`;
    return `<svg class="evo" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
      ${[0, 10, 20].map(v => `<line x1="${P}" x2="${W - P}" y1="${y(v)}" y2="${y(v)}" class="evo-g"/><text x="4" y="${y(v) + 4}" class="evo-t">${v}</text>`).join('')}
      <path d="${d}" class="evo-l"/>${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.general)}" r="3.5" class="evo-p"><title>${day(p.day)} : ${fmtNote(p.general)} / 20</title></circle>`).join('')}
      <text x="${P}" y="${H - 6}" class="evo-t">${day(first.day)}</text><text x="${W - P}" y="${H - 6}" class="evo-t" text-anchor="end">${day(last.day)}</text></svg>
      <p class="note">${esc(label)}</p>`;
  }
  async function gradesPane(pane) {
    const g = await api('/api/reports/me');
    const row = (t, cat, res, n, cls = '') => `<tr class="${cls}"><td>${esc(t)}</td><td class="mute">${esc(cat)}</td><td>${res}</td><td class="num"><b>${fmtNote(n)}</b></td></tr>`;
    const withC = g.comments.map(c => c.period);
    pane.innerHTML = `<div class="toolbar"><h2>Mon bulletin</h2><div class="pdf-pick">
        ${withC.length > 1 ? `<label class="sr-only" for="per">Période du bulletin</label><select id="per" class="mini-sel">${withC.map(p => `<option ${p === g.appreciation_period ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : ''}
        <a class="btn sm" href="/api/report/me.pdf" download id="pdf">${icon('download', 16, 2)} Télécharger (PDF)</a></div></div>
      <div class="avg-row"><div class="avg"><span>Cours</span><b>${fmtNote(g.averages.courses)}</b></div><div class="avg"><span>Devoirs</span><b>${fmtNote(g.averages.homework)}</b></div>
        <div class="avg"><span>Quiz final</span><b>${fmtNote(g.averages.exam)}</b></div><div class="avg"><span>Défis CTF</span><b>${fmtNote(g.averages.ctf)}</b></div>
        ${g.labs && g.labs.count ? `<div class="avg"><span>Travaux pratiques</span><b>${fmtNote(g.averages.labs)}</b></div>` : ''}
        <div class="avg main"><span>Moyenne générale</span><b>${fmtNote(g.averages.general)}${g.averages.general == null ? '' : '<small> / 20</small>'}</b></div></div>
      <section class="card"><h2>${icon('trending-up', 20, 2)} Mon évolution</h2>${evolutionSVG(g.history)}</section>
      <section class="card"><h2>Appréciations</h2>${g.comments.length ? `<div class="appr-list">${g.comments.map(c => `<div class="appr"><span class="kicker">${esc(c.period)}</span><p>${esc(c.text)}</p></div>`).join('')}</div>` : '<p class="mute">Aucune appréciation pour le moment.</p>'}</section>
      ${g.homework.length ? `<section class="card"><h2>Devoirs notés</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Devoir</th><th>Note</th><th>Commentaire</th><th class="num">Sur 20</th></tr></thead><tbody>
        ${g.homework.map(h => `<tr><td>${esc(h.title)}</td><td>${fmtNote(h.score)} / ${fmtNote(h.max_score)}</td><td class="mute">${esc(h.feedback || '–')}</td><td class="num"><b>${fmtNote(h.on20)}</b></td></tr>`).join('')}</tbody></table></div></section>` : ''}
      <section class="card"><h2>Cours et évaluations</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Cours</th><th>Domaine</th><th>Résultat</th><th class="num">Note / 20</th></tr></thead><tbody>
        ${g.courses.map(c => row(c.title, c.category, c.total ? `${c.score} / ${c.total}` : '<span class="mute">Non fait</span>', c.note)).join('')}
        ${row('Quiz final du niveau', 'Évaluation', g.exam ? `${g.exam.best} / ${g.exam.total}` : '<span class="mute">Non passé</span>', g.averages.exam, 'strong')}
        ${row('Défis CTF', 'Pratique', `${g.ctf.points} / ${g.ctf.max} pts`, g.averages.ctf, 'strong')}
        ${g.labs && g.labs.count ? row('Travaux pratiques', 'Pratique', `${g.labs.done} / ${g.labs.count} TP`, g.averages.labs, 'strong') : ''}</tbody></table></div>
        <p class="note">Devoirs rendus : ${g.assignments.done} / ${g.assignments.total}${g.assignments.late ? ` (dont ${g.assignments.late} en retard)` : ''}. Moyenne générale = moyenne des cours, des devoirs notés, du quiz final, des défis CTF et des travaux pratiques disponibles.</p></section>`;
    const per = $('#per'), pdf = $('#pdf');
    const sync = () => { if (per) pdf.href = '/api/report/me.pdf?period=' + encodeURIComponent(per.value); };
    if (per) { per.onchange = sync; sync(); }
  }

  /* ── Défis ── */
  async function playPane(pane) {
    const sum = await api('/api/summary');
    pane.innerHTML = `<div class="play-cards"><button class="pcard2" id="pexam"><span class="c-ic">${icon('graduation-cap', 26, 1.8)}</span><div><h2 class="h3">Quiz final du niveau</h2>
        <p>10 questions tirées au hasard dans tous tes cours.</p><b>${sum.exam ? `Meilleur score : ${sum.exam.best} / ${sum.exam.total}` : 'Pas encore passé'}</b></div></button>
      <div class="pcard2 static"><span class="c-ic">${icon('flag', 26, 1.8)}</span><div><h2 class="h3">Mini-CTF</h2><p>${sum.ctf.count} énigmes de cybersécurité à résoudre.</p><b>${sum.ctf.solved} / ${sum.ctf.count} résolus · ${sum.ctf.points} pts</b></div></div></div>
      <div id="ctfzone"></div>`;
    $('#pexam').onclick = () => Play.exam(() => home('play'));
    await Play.ctfList($('#ctfzone'));
  }
  async function openCtf(id) {
    const z = $('#ctfzone'); if (!z) return;
    for (let i = 0; i < 40 && !z.querySelector(`[data-id="${id}"]`); i++) await new Promise(r => setTimeout(r, 50));
    z.querySelector(`[data-id="${id}"]`)?.click();
  }

  /* ── Documentation ── */
  const GLOSSARY = [
    ['2FA / MFA', 'Authentification à plusieurs facteurs : mot de passe + code, application ou clé physique.'], ['Adresse IP', 'Numéro qui identifie un appareil sur un réseau (IPv4 : 4 nombres, IPv6 : 128 bits).'],
    ['AES', 'Algorithme de chiffrement symétrique de référence.'], ['ANSSI', 'Agence nationale de la sécurité des systèmes d\'information.'],
    ['Base64', 'Encodage qui transforme des octets en texte. Ce n\'est pas un chiffrement.'], ['Botnet', 'Réseau de machines infectées pilotées à distance par un attaquant.'],
    ['Certificat', 'Document signé qui relie une clé publique à un nom de domaine ou une personne.'], ['Chiffrement', 'Transformation qui rend des données illisibles sans la clé.'],
    ['CNIL', 'Autorité française de protection des données personnelles.'], ['Cookie', 'Petit fichier déposé par un site dans le navigateur.'],
    ['CTF', 'Capture The Flag : compétition où l\'on résout des énigmes de sécurité pour trouver des « drapeaux ».'], ['Deepfake', 'Image, vidéo ou voix truquée par intelligence artificielle.'],
    ['DMZ', 'Zone réseau isolée qui accueille les services exposés à Internet.'], ['DNS', 'Système qui traduit les noms de domaine en adresses IP.'],
    ['EDR', 'Logiciel qui surveille les postes et serveurs pour détecter et bloquer les attaques.'], ['Force brute', 'Attaque qui teste toutes les combinaisons possibles.'],
    ['Hachage', 'Calcul d\'une empreinte de taille fixe, à sens unique (ex. SHA-256).'], ['HTTPS', 'HTTP protégé par TLS : la connexion est chiffrée.'],
    ['IDOR', 'Faille de contrôle d\'accès : accéder à l\'objet d\'un autre en changeant un identifiant.'], ['Injection SQL', 'Faille où une saisie modifie une requête à la base de données.'],
    ['Ingénierie sociale', 'Manipulation psychologique pour obtenir des informations ou des actions.'], ['Logs (journaux)', 'Traces des événements enregistrées par les systèmes.'],
    ['Malware', 'Logiciel malveillant : virus, cheval de Troie, rançongiciel, logiciel espion…'], ['Métadonnées', 'Données qui décrivent d\'autres données (date, auteur, position GPS…).'],
    ['Moindre privilège', 'Donner à chacun uniquement les droits nécessaires à sa tâche.'], ['OSINT', 'Renseignement à partir de sources ouvertes (publiques).'],
    ['Pare-feu', 'Équipement ou logiciel qui filtre les flux réseau selon des règles.'], ['Passkey', 'Identifiant sans mot de passe, résistant au phishing, basé sur une paire de clés.'],
    ['Phishing (hameçonnage)', 'Message frauduleux qui imite un service pour voler des informations.'], ['Rançongiciel', 'Malware qui chiffre les données et exige une rançon.'],
    ['RGPD', 'Règlement européen sur la protection des données personnelles.'], ['Routeur', 'Équipement qui relie des réseaux et aiguille les paquets.'],
    ['Sel (salt)', 'Valeur aléatoire ajoutée à un mot de passe avant hachage.'], ['SIEM', 'Outil qui centralise et corrèle les journaux de sécurité.'],
    ['SSH', 'Protocole d\'administration à distance chiffré (port 22).'], ['TLS', 'Protocole qui chiffre et authentifie les connexions (HTTPS).'],
    ['VPN', 'Tunnel chiffré au-dessus d\'un réseau non sûr.'], ['XSS', 'Injection de JavaScript dans une page vue par d\'autres utilisateurs.'], ['Zero Trust', 'Modèle où chaque accès est vérifié, même depuis le réseau interne.']
  ];
  async function docsPane(pane) {
    const docs = await api('/api/docs');
    pane.innerHTML = `<div class="toolbar"><h2>Documentation</h2><input type="search" id="dq" class="search" placeholder="Rechercher un terme ou une notion…" aria-label="Rechercher dans la documentation"></div>
      <div class="docs"><section><h3 class="sec-t">Fiches mémo</h3><div id="fiches">${docs.map(d => `<details class="fiche" data-s="${esc((d.title + ' ' + d.category + ' ' + d.sections.join(' ') + ' ' + d.tips.join(' ')).toLowerCase())}">
          <summary><span class="c-cat">${esc(d.category)}</span> ${esc(d.title)}</summary><div class="fiche-b"><p class="mute">${esc(d.summary)}</p>
          <b>Au programme</b><ul>${d.sections.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${d.tips.length ? `<b>À retenir</b><ul class="tips">${d.tips.map(t => `<li>${U().md(t).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul>` : ''}
          <button class="mini-btn" data-open="${d.id}">Ouvrir le cours ${icon('arrow-right', 14, 2)}</button></div></details>`).join('')}</div></section>
        <section><h3 class="sec-t">Glossaire</h3><dl class="glossary" id="glo">${GLOSSARY.map(([t, d]) => `<div data-s="${esc((t + ' ' + d).toLowerCase())}"><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></section></div>`;
    $('#dq').oninput = e => { const v = e.target.value.trim().toLowerCase(); $$('[data-s]').forEach(x => { x.hidden = !!v && !x.dataset.s.includes(v); if (v && !x.hidden && x.tagName === 'DETAILS') x.open = true; }); };
    $$('[data-open]').forEach(b => b.onclick = () => Student.lesson(+b.dataset.open));
  }

  window.Campus = { home };
})();
