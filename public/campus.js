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
  const KIND = { module: ['Cours à terminer', 'graduation-cap'], exam: ['Quiz final', 'check'], ctf: ['Défi CTF', 'flag'], lab: ['Travaux pratiques', 'flask-conical'], text: ['Réponse écrite', 'scroll-text'] };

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
    $$('.ctabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; $$('.ctabs button').forEach(x => x.setAttribute('aria-selected', x === b)); show(); });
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
    pane.innerHTML = `<div class="tiles">
        <div class="tile"><span>Cours terminés</span><b>${g.progress.done}<small> / ${g.progress.total}</small></b><div class="meter"><i style="width:${100 * g.progress.done / Math.max(1, g.progress.total)}%"></i></div></div>
        <div class="tile"><span>Moyenne générale</span><b>${fmtNote(g.averages.general)}${g.averages.general == null ? '' : '<small> / 20</small>'}</b></div>
        <div class="tile"><span>Devoirs à rendre</span><b>${pending.length}</b>${pending.some(a => a.status === 'late') ? '<em class="late-t">dont en retard</em>' : ''}</div>
        <div class="tile"><span>Points CTF</span><b>${sum.ctf.points}<small> / ${sum.ctf.max}</small></b></div></div>
      <div class="cp-grid">
        <section class="card">${next ? `<span class="kicker">Reprendre</span><h2>${esc(next.title)}</h2><p class="mute">${esc(next.summary)}</p>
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
  let catFilter = 'Tous';
  async function coursesPane(pane) {
    const cats = ['Tous', ...new Set(mods.map(m => m.category))];
    if (!cats.includes(catFilter)) catFilter = 'Tous';
    const list = mods.filter(m => catFilter === 'Tous' || m.category === catFilter);
    const done = mods.filter(m => m.progress).length;
    pane.innerHTML = `<div class="toolbar"><h2>Mes cours <small class="mute">${done} / ${mods.length} terminés</small></h2></div>
      <div class="chips-f" role="group" aria-label="Filtrer par domaine">${cats.map(c => `<button class="chip-f ${c === catFilter ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="course-grid">${list.map(m => { const n = m.progress ? U().stars(m.progress.score, m.progress.total) : 0, note = m.progress ? Math.round(200 * m.progress.score / m.progress.total) / 10 : null;
        return `<button class="course ${m.progress ? 'done' : ''}" data-id="${m.id}"><span class="c-top"><span class="c-cat">${esc(m.category)}</span><span class="c-dur">${icon('clock', 14, 2)} ${m.duration} min</span></span>
        <span class="c-ic">${icon(EMOJI_ICON[m.icon] || 'shield-check', 24, 1.8)}</span><h3>${esc(m.title)}</h3><p>${esc(m.summary)}</p>
        <span class="c-foot">${m.progress ? `<span class="stars">${U().starsHTML(n, 16)}</span><b>${fmtNote(note)} / 20</b>` : `<span class="go">Commencer ${icon('arrow-right', 16, 2)}</span>`}</span></button>`; }).join('')}</div>`;
    $$('.chip-f').forEach(b => b.onclick = () => { catFilter = b.dataset.c; coursesPane(pane); });
    $$('.course').forEach(b => b.onclick = () => Student.lesson(+b.dataset.id));
  }

  /* ── Devoirs ── */
  async function homeworkPane(pane) {
    const hw = await api('/api/assignments');
    const todo = hw.filter(a => !a.done).sort((a, b) => a.due_at.localeCompare(b.due_at)), done = hw.filter(a => a.done).sort((a, b) => b.due_at.localeCompare(a.due_at));
    const item = a => `<article class="hw ${a.status}" id="hw${a.id}"><div class="hw-h"><span class="hw-k">${icon(KIND[a.kind][1], 16, 2)} ${KIND[a.kind][0]}</span><span class="badge ${STATUS[a.status][1]}">${STATUS[a.status][0]}</span></div>
      <h3>${esc(a.title)}</h3>${a.ref_title && a.ref_title !== a.title ? `<p class="hw-ref">${esc(a.ref_title)}</p>` : ''}${a.instructions ? `<div class="hw-i">${U().md(a.instructions)}</div>` : ''}
      <p class="hw-due">${icon('clock', 15, 2)} À rendre ${a.done ? '' : `<b>${rel(a.due_at)}</b> · `}${fullDate(a.due_at)}${a.done ? ` · rendu le ${shortDate(a.done_at)}` : ''} · noté sur ${fmtNote(a.max_score)}</p>
      ${a.grade ? `<div class="hw-grade"><div class="hw-score"><b>${fmtNote(a.grade.score)}</b><span>/ ${fmtNote(a.grade.max_score)}</span></div><div>${a.grade.feedback ? `<span class="kicker">Commentaire de l'enseignant</span><div>${U().md(a.grade.feedback)}</div>` : '<span class="mute">Noté, sans commentaire.</span>'}</div></div>` : ''}
      ${a.kind === 'text' && a.grade ? `<details class="hw-ans"><summary>Ma réponse</summary><div>${U().md(a.answer || '')}</div></details>`
      : a.kind === 'text' ? `<form class="hw-f" data-id="${a.id}"><label class="sr-only" for="ta${a.id}">Ta réponse</label><textarea id="ta${a.id}" rows="4" maxlength="8000" placeholder="Ta réponse…">${esc(a.answer || '')}</textarea>
        <div class="ch-foot"><span class="err" id="er${a.id}" role="alert"></span><button class="btn sm">${a.done ? 'Modifier ma réponse' : 'Rendre'}</button></div></form>`
      : a.done ? '' : `<button class="btn sm" data-act="${a.kind}" data-ref="${esc(a.ref || '')}">${a.kind === 'module' ? 'Ouvrir le cours' : a.kind === 'exam' ? 'Passer le quiz final' : 'Ouvrir le défi'} ${icon('arrow-right', 16, 2)}</button>`}</article>`;
    pane.innerHTML = `<div class="toolbar"><h2>Devoirs</h2></div>${hw.length ? '' : '<div class="empty">Aucun devoir pour le moment.</div>'}
      ${todo.length ? `<h3 class="sec-t">À faire (${todo.length})</h3><div class="hw-list">${todo.map(item).join('')}</div>` : ''}
      ${done.length ? `<h3 class="sec-t">Rendus (${done.length})</h3><div class="hw-list">${done.map(item).join('')}</div>` : ''}`;
    $$('[data-act]').forEach(b => b.onclick = () => {
      const k = b.dataset.act;
      if (k === 'module') Student.lesson(+b.dataset.ref);
      else if (k === 'exam') Play.exam(() => home('homework'));
      else { go('play'); setTimeout(() => openCtf(b.dataset.ref), 50); }
    });
    $$('.hw-f').forEach(f => f.onsubmit = async e => {
      e.preventDefault(); const id = f.dataset.id;
      try { await api(`/api/assignments/${id}/submit`, 'POST', { text: f.querySelector('textarea').value }); homeworkPane(pane); }
      catch (x) { if (!x.handled) $('#er' + id).textContent = x.message; }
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
