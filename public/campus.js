// Espace étudiant / étudiant : accueil, cours, devoirs, notes, défis et documentation.
(function () {
  const U = () => Student.ui;
  const $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
  // Espace étudiant volontairement court : apprendre (Cours, TP), rendre (Devoirs), suivre ses notes (Bulletin), s'entraîner (Défis).
  // Messages : fil de la classe et conversations privées (étudiant ↔ enseignants, direction ; entre étudiants dans le supérieur).
  const TABS = [['home', 'Accueil', 'house'], ['courses', 'Cours', 'graduation-cap'], ['labs', 'TP', 'flask-conical'], ['homework', 'Devoirs', 'clock'], ['grades', 'Bulletin', 'chart-column'], ['play', 'Défis', 'flag'], ['messages', 'Messages', 'message-circle']];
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
    U().setLevel(mods[0]?.level || 'superieur');
    const level = mods[0]?.level, first = (me.name || '').split(' ')[0];
    app.innerHTML = `<div class="campus"><div class="container"><div class="cp-head"><div><span class="tag">${U().LVN[level] || 'Sans classe'}</span>${me.parcours && me.parcours.label ? ` <span class="tag parcours-tag">${icon('compass', 13, 2)} Parcours ${esc(me.parcours.label)}</span>` : ''}<h1>Bonjour ${esc(first)}</h1></div></div>
      <nav class="ctabs" role="tablist" aria-label="Espace étudiant">${TABS.filter(([k]) => mods.length || k === 'home' || k === 'messages').map(([k, v, ic]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}"${k === 'messages' ? ' data-chat-tab' : ''}>${icon(ic, 17, 2)}<span>${v}</span></button>`).join('')}</nav>
      <div id="cpane" class="cpane"></div></div></div>`;
    $$('.ctabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; if (tab === 'courses') openGroup = null; $$('.ctabs button').forEach(x => x.setAttribute('aria-selected', x === b)); show(); });
    Chat.badge();
    show();
  }
  // Compte sans cours : pas encore de classe, ou classe du supérieur sans formation. On explique quoi faire,
  // et l'étudiant peut écrire directement à son établissement depuis Messages.
  function noCourses(pane) {
    const noSpec = me.school_type === 'superieur' && me.class_id && !(me.parcours && me.parcours.specialite);
    pane.innerHTML = `<div class="card gate nocls"><span class="gate-ic">${icon(noSpec ? 'compass' : 'users', 26, 2)}</span>
      <h2>${noSpec ? 'Ta formation n\'est pas encore choisie' : 'Tu n\'es pas encore dans une classe'}</h2>
      <p class="mute">${noSpec ? 'Ta classe existe, mais l\'établissement n\'a pas encore indiqué sa formation (Cybersécurité, IA & Data ou Développement & vibe coding). Dès que c\'est fait, tes cours, TP et devoirs apparaissent ici.'
        : 'Ton compte est bien créé, mais l\'établissement ne l\'a pas encore rattaché à une classe. Dès que c\'est fait, tes cours, TP et devoirs apparaissent ici.'}</p>
      <button class="btn" id="askschool">${icon('message-circle', 17, 2)} Écrire à mon établissement</button></div>`;
    pane.querySelector('#askschool').onclick = () => { tab = 'messages'; $$('.ctabs button').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === 'messages')); show(); };
  }
  async function show() {
    const pane = $('#cpane'); pane.innerHTML = '<div class="loading" aria-busy="true"></div>';
    if (!mods.length && tab !== 'messages') return noCourses(pane);
    try { await ({ home: homePane, courses: coursesPane, homework: homeworkPane, grades: gradesPane, play: playPane, labs: p => Labs.studentPane(p), messages: p => Chat.pane(p) })[tab](pane); }
    catch (x) { if (!x.handled) pane.innerHTML = `<div class="empty">${esc(x.message)}</div>`; }
  }

  /* ── Accueil ── */
  async function homePane(pane) {
    const [hw, sum, g] = await Promise.all([api('/api/assignments'), api('/api/summary'), api('/api/reports/me')]);
    const pending = hw.filter(a => !a.done).sort((a, b) => a.due_at.localeCompare(b.due_at));
    const next = mods.find(m => !m.progress);
    const lv = mods[0] ? mods[0].level : 'superieur';
    pane.innerHTML = `<div class="tiles">
        <div class="tile" style="${hueStyle('m1')}"><span><i class="t-ic">${icon('graduation-cap', 16, 2)}</i>Cours terminés</span><b>${g.progress.done}<small> / ${g.progress.total}</small></b><div class="meter"><i style="width:${100 * g.progress.done / Math.max(1, g.progress.total)}%"></i></div></div>
        <div class="tile" style="${hueStyle('m3')}"><span><i class="t-ic">${icon('trending-up', 16, 2)}</i>Moyenne générale</span><b>${fmtNote(g.averages.general)}${g.averages.general == null ? '' : '<small> / 20</small>'}</b></div>
        <div class="tile" style="${hueStyle('m4')}"><span><i class="t-ic">${icon('clock', 16, 2)}</i>Devoirs à rendre</span><b>${pending.length}</b>${pending.some(a => a.status === 'late') ? '<em class="late-t">dont en retard</em>' : ''}</div>
        <div class="tile" style="${hueStyle('m2')}"><span><i class="t-ic">${icon('flag', 16, 2)}</i>Points CTF</span><b>${sum.ctf.points}<small> / ${sum.ctf.goal || sum.ctf.max}</small></b></div></div>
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
  // Modules (regroupement des cours) : définis une seule fois dans modmap.js, partagé avec le serveur (bulletin par module).
  const { GROUPS, MODULES } = window.MODMAP, groupOf = window.MODMAP.groupOf;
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
    const level = mods[0] ? mods[0].level : 'superieur', by = new Map();
    mods.forEach(m => { const g = groupOf(level, m.category); if (!by.has(g)) by.set(g, []); by.get(g).push(m); });
    const meta = MODULES[level] || [], order = meta.map(x => x[0]);
    const names = [...by.keys()].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    return names.map((name, i) => {
      const th = window.MODMAP.themesOf(level, name), ti = c => { const k = th.indexOf(window.MODMAP.themeOf(level, c.category)); return k < 0 ? 99 : k; };
      const courses = by.get(name).map((c, k) => [c, k]).sort((a, b) => ti(a[0]) - ti(b[0]) || a[1] - b[1]).map(x => x[0]), info = meta.find(x => x[0] === name) || [name, 'graduation-cap', '', 'm' + (i % 5 + 1)];
      return { name, icon: info[1], desc: info[2], hue: info[3] || 'm' + (i % 5 + 1), courses, num: String(i + 1).padStart(2, '0'), done: courses.filter(c => c.progress).length, minutes: courses.reduce((s, c) => s + (c.duration || 0), 0) };
    });
  }
  const statusOf = M => M.done === M.courses.length ? ['Terminé', 'ok'] : M.done ? ['En cours', 'now'] : ['À découvrir', ''];
  let openGroup = null;   // module ouvert (on y revient après une leçon)

  // Onglet Cours : d'abord les modules, puis les cours du module choisi.
  async function coursesPane(pane) {
    const list = moduleList();
    // Parcours d'une seule spécialité : un seul module, on l'ouvre directement (pas de grille à une tuile).
    if (list.length === 1) return modulePage(pane, list[0], list, true);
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

  function modulePage(pane, M, list, single) {
    const pct = Math.round(100 * M.done / M.courses.length), next = M.courses.find(c => !c.progress);
    const idx = list.indexOf(M), after = list[idx + 1];
    const P = me.parcours && me.parcours.label;
    pane.innerHTML = `<div class="mpage" style="${hueStyle(M.hue)}">${single ? '' : `<button class="btn secondary sm mback">${icon('arrow-left', 16, 2)} Tous les modules</button>`}
      <section class="mhero"><div class="mh-txt"><span class="mh-k">${single && P ? `Ton parcours · ${M.courses.length} cours · ${fmtDur(M.minutes)}` : `Module ${M.num} · ${M.courses.length} cours · ${fmtDur(M.minutes)}`}</span><h2>${single && P ? esc(P) : esc(M.name)}</h2><p>${single && P ? `Les ${M.courses.length} cours de ta formation, dans l'ordre conseillé. Chaque cours commence par sa fiche PDF et se termine par des exercices et un quiz.` : esc(M.desc)}</p>
        ${next ? `<button class="mh-go" data-id="${next.id}">${M.done ? 'Continuer' : 'Commencer'} : ${esc(next.title)} ${icon('arrow-right', 18, 2)}</button>` : `<span class="mh-done">${icon('check', 16, 2.4)} Module terminé</span>`}</div>
        <div class="mh-ring">${ring(M.done, M.courses.length, 132, 'big')}<span><b>${pct}%</b><small>${M.done} / ${M.courses.length} terminés</small></span></div></section>
      <ol class="mpath">${M.courses.map((c, i) => { const n = noteOf(c), isNext = c === next;
        const th = window.MODMAP.themeOf(c.level, c.category), prev = i ? window.MODMAP.themeOf(c.level, M.courses[i - 1].category) : null;
        const head = th !== prev ? `<li class="mtheme"><span>${esc(th)}</span><small>${M.courses.filter(x => window.MODMAP.themeOf(x.level, x.category) === th).length} cours</small></li>` : '';
        return `${head}<li class="${c.progress ? 'done' : ''} ${isNext ? 'next' : ''}"><button data-id="${c.id}">
          <span class="mp-n">${c.progress ? icon('check', 18, 2.6) : i + 1}</span>
          <span class="mp-b"><b>${esc(c.title)}</b><small>${esc(c.summary)}</small></span>
          <span class="mp-m"><span>${icon('clock', 14, 2)} ${fmtDur(c.duration)}</span>${c.progress ? `<span class="stars">${U().starsHTML(U().stars(c.progress.score, c.progress.total), 15)}</span><b>${fmtNote(n)} / 20</b>` : `<span class="mp-go">${isNext ? 'Commencer' : 'Ouvrir'} ${icon('arrow-right', 15, 2)}</span>`}</span>
        </button>${c.fiche ? `<a class="mp-fiche" href="${esc(c.fiche)}" download>${icon('download', 13, 2)} Fiche PDF</a>` : ''}</li>`; }).join('')}</ol>
      ${after ? `<button class="mnext" data-mod="${esc(after.name)}" style="${hueStyle(after.hue)}"><span><small>Module suivant</small><b>${after.num} · ${esc(after.name)}</b></span>${icon('arrow-right', 20, 2)}</button>` : ''}</div>`;
    if ($('.mback')) $('.mback').onclick = () => { openGroup = null; scrollTo(0, 0); coursesPane(pane); };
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
  // Projet de soutenance : le cahier des charges et le calendrier des jalons, en tête des devoirs.
  function projectCard(p) {
    const due = w => { const d = new Date(Date.parse(p.start_at) + w * 7 * DAY); d.setHours(18, 0, 0, 0); return d; };
    const steps = [...p.milestones.map((m, i) => ({ t: `Jalon ${i + 1} · ${m.title}`, d: due(m.week), pts: m.points })), { t: 'Soutenance devant le jury', d: due(p.duration + 1), pts: 4 }];
    const next = steps.find(x => x.d > Date.now());
    return `<section class="pj-card"><div class="pj-h"><span class="tag">${icon('flag', 13, 2)} Projet de soutenance · ${p.duration} semaines · ${esc(p.team)}</span>
        <h3>${esc(p.title)}</h3><p class="mute">Client : ${esc(p.client)}</p></div>
      <p>${esc(p.context)}</p>
      ${p.figure ? `<details class="pj-more"><summary>Schéma de l'existant chez le client</summary><figure class="pj-fig"><img src="${p.figure}" alt="Schéma de l'existant chez le client" loading="lazy"><figcaption>Votre point de départ : la cible, c'est à votre équipe de la concevoir.</figcaption></figure></details>` : ''}
      <ol class="pj-steps">${steps.map(x => `<li class="${x === next ? 'now' : x.d < Date.now() ? 'past' : ''}"><b>${esc(x.t)}</b><span>${x.d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} · ${x.pts} pts</span></li>`).join('')}</ol>
      <div class="pj-act"><a class="btn sm" href="${p.pdf}" target="_blank" rel="noopener">${icon('file-text', 16, 2)} Cahier des charges (PDF)</a>
        <details class="pj-more"><summary>Ce que le client attend</summary><ul>${p.requirements.map(r => `<li>${esc(r)}</li>`).join('')}</ul></details></div></section>`;
  }
  async function homeworkPane(pane) {
    const [hw, projects] = await Promise.all([api('/api/assignments'), api('/api/projects/mine').catch(() => [])]);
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
      ${a.subject ? `<div class="hw-subject"><a class="rendu-file" href="/api/assignments/${a.id}/subject?inline=1" target="_blank" rel="noopener">${icon('file-text', 16, 2)} Sujet de l'enseignant : ${esc(a.subject.name)} <small>${fmtSize(a.subject.size)}</small></a><a class="mini-btn" href="/api/assignments/${a.id}/subject" download>${icon('download', 14, 2)} Télécharger</a></div>` : ''}
      <p class="hw-due ${a.closed && !(a.submitted || a.done) ? 'over' : ''}">${icon('clock', 15, 2)} À rendre avant le <b>${fullDate(a.due_at)}</b>${a.done || a.submitted ? '' : ` · ${rel(a.due_at)}`} · noté sur ${fmtNote(a.max_score)}</p>
      ${a.grade ? `<div class="hw-grade"><div class="hw-score"><b>${fmtNote(a.grade.score)}</b><span>/ ${fmtNote(a.grade.max_score)}</span></div><div>${a.grade.feedback ? `<span class="kicker">Commentaire de l'enseignant</span><div>${U().md(a.grade.feedback)}</div>` : '<span class="mute">Noté, sans commentaire.</span>'}</div></div>` : ''}
      ${ACTIVITY[a.kind] && !a.done ? `<button class="btn sm act-btn" data-act="${a.kind}" data-ref="${esc(a.ref || '')}">${ACTIVITY[a.kind]} ${icon('arrow-right', 16, 2)}</button>` : ''}
      ${ACTIVITY[a.kind] && a.done ? `<p class="hw-act-done">${icon('check', 15, 2)} Activité terminée.</p>` : ''}
      ${rendu(a)}</article>`;
    pane.innerHTML = `${projects.map(projectCard).join('')}<div class="toolbar"><h2>Devoirs</h2></div>${hw.length ? '' : '<div class="empty">Aucun devoir pour le moment.</div>'}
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
    const withC = g.comments.map(c => c.period);
    const pill = n => `<b class="gnote ${n == null ? '' : n >= 14 ? 'hi' : n >= 10 ? 'mid' : 'lo'}">${fmtNote(n)}</b>`;
    const modRow = m => `<details class="gmod" style="${hueStyle(m.hue)}"><summary><span class="gm-dot"></span><span class="gm-t"><b>${esc(m.name)}</b><small>${m.done} / ${m.total} cours faits</small></span>
        <span class="gm-bar"><i style="width:${100 * m.done / Math.max(1, m.total)}%"></i></span>${pill(m.note)}</summary>
      <ul class="gm-list">${m.courses.map(c => `<li><span>${esc(c.title)}</span><span class="mute">${c.total ? `${c.score} / ${c.total}` : 'Non fait'}</span><b>${fmtNote(c.note)}</b></li>`).join('')}</ul></details>`;
    const line = (t, sub, n, extra = '') => `<div class="gline"><span class="gm-t"><b>${t}</b><small>${sub}</small></span>${extra}${pill(n)}</div>`;
    pane.innerHTML = `<div class="toolbar"><h2>Mon bulletin</h2><div class="pdf-pick">
        ${withC.length > 1 ? `<label class="sr-only" for="per">Période du bulletin</label><select id="per" class="mini-sel">${withC.map(p => `<option ${p === g.appreciation_period ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : ''}
        <a class="btn sm" href="/api/report/me.pdf" download id="pdf">${icon('download', 16, 2)} Télécharger (PDF)</a></div></div>
      <section class="gsum"><div class="gsum-main"><span>Moyenne générale</span><b>${fmtNote(g.averages.general)}${g.averages.general == null ? '' : '<small> / 20</small>'}</b></div>
        <div class="gsum-parts">${[['Cours', g.averages.courses], ['TP', g.averages.labs], ['Devoirs', g.averages.homework], ['Quiz final', g.averages.exam], ['Défis', g.averages.ctf]].map(([k, v]) => `<span><small>${k}</small>${fmtNote(v)}</span>`).join('')}</div></section>
      <section class="card"><h2>Cours par module</h2><p class="mute">La note d'un module est la moyenne de ses cours faits. Touche un module pour voir le détail.</p>
        <div class="gmods">${(g.modules || []).map(modRow).join('')}</div></section>
      <section class="card"><h2>Évaluations</h2><div class="gmods">
        ${line('Travaux pratiques', g.labs.done ? `${g.labs.done} TP noté${g.labs.done > 1 ? 's' : ''}` : 'Aucun TP noté', g.averages.labs)}
        ${g.labs.list && g.labs.list.length ? `<ul class="gm-list flat">${g.labs.list.map(l => `<li><span>${esc(l.title)}${l.feedback ? `<small class="mute"> · ${esc(l.feedback)}</small>` : ''}</span><span class="mute">${l.by === 'enseignant' ? 'note de l\'enseignant' : 'questions auto.'}</span><b>${fmtNote(l.note)}</b></li>`).join('')}</ul>` : ''}
        ${line('Devoirs', g.homework.length ? `${g.homework.length} devoir${g.homework.length > 1 ? 's' : ''} noté${g.homework.length > 1 ? 's' : ''}` : 'Aucun devoir noté', g.averages.homework)}
        ${g.homework.length ? `<ul class="gm-list flat">${g.homework.map(h => `<li><span>${esc(h.title)}${h.feedback ? `<small class="mute"> · ${esc(h.feedback)}</small>` : ''}</span><span class="mute">${fmtNote(h.score)} / ${fmtNote(h.max_score)}</span><b>${fmtNote(h.on20)}</b></li>`).join('')}</ul>` : ''}
        ${line('Quiz final', g.exam ? `${g.exam.best} / ${g.exam.total}` : 'Pas encore passé', g.averages.exam)}
        ${line('Défis CTF', `${g.ctf.points} points · objectif ${g.ctf.max}`, g.averages.ctf)}</div></section>
      <section class="card"><h2>Appréciations</h2>${g.comments.length ? `<div class="appr-list">${g.comments.map(c => `<div class="appr"><span class="kicker">${esc(c.period)}</span><p>${esc(c.text)}</p></div>`).join('')}</div>` : '<p class="mute">Aucune appréciation pour le moment.</p>'}</section>
      <section class="card"><h2>${icon('trending-up', 20, 2)} Mon évolution</h2>${evolutionSVG(g.history)}</section>`;
    const per = $('#per'), pdf = $('#pdf');
    const sync = () => { if (per) pdf.href = '/api/report/me.pdf?period=' + encodeURIComponent(per.value); };
    if (per) { per.onchange = sync; sync(); }
  }

  /* ── Défis ── */
  async function playPane(pane) {
    const sum = await api('/api/summary');
    pane.innerHTML = `<div class="play-cards"><button class="pcard2" id="pexam"><span class="c-ic">${icon('graduation-cap', 26, 1.8)}</span><div><h2 class="h3">Quiz final du niveau</h2>
        <p>10 questions tirées au hasard dans tous tes cours.</p><b>${sum.exam ? `Meilleur score : ${sum.exam.best} / ${sum.exam.total}` : 'Pas encore passé'}</b></div></button>
      <div class="pcard2 static"><span class="c-ic">${icon('flag', 26, 1.8)}</span><div><h2 class="h3">Mini-CTF</h2><p>${sum.ctf.count} défis de ta formation à résoudre.</p><b>${sum.ctf.solved} / ${sum.ctf.count} résolus · ${sum.ctf.points} pts</b></div></div></div>
      <div id="ctfzone"></div>`;
    $('#pexam').onclick = () => Play.exam(() => home('play'));
    await Play.ctfList($('#ctfzone'));
  }
  async function openCtf(id) {
    const z = $('#ctfzone'); if (!z) return;
    for (let i = 0; i < 40 && !z.querySelector(`[data-id="${id}"]`); i++) await new Promise(r => setTimeout(r, 50));
    z.querySelector(`[data-id="${id}"]`)?.click();
  }

  window.Campus = { home };
})();
