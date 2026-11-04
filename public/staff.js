// Personnel (direction et enseignants) : devoirs, appréciations, relevés de notes et signature de la direction.
(function () {
  const UI = () => Admin.ui;
  const DAY = 864e5;
  const KIND = { module: 'Cours à terminer', exam: 'Quiz final', ctf: 'Défi CTF', lab: 'Travaux pratiques', text: 'Réponse écrite', file: 'Travail à rendre (fichier)' };
  const STATUS = { todo: ['À faire', ''], late: ['En retard', 'late'], done: ['Rendu', 'done'], late_done: ['Rendu en retard', 'done'] };
  const dt = d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const localInput = d => { const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 16); };
  const f20 = n => n == null ? '–' : String(n).replace('.', ',');
  // Enseignant sans classe : il ne peut rien faire tant que la direction ne l'a pas associé à une classe.
  const NO_CLASS = () => me.role === 'admin'
    ? `<div class="empty">Aucune classe pour l'instant. Créez vos classes dans l'onglet <b>Classes</b>.</div>`
    : `<div class="card gate"><span class="gate-ic">${icon('users', 26, 2)}</span><h2>Vous n'êtes associé à aucune classe</h2>
      <p class="mute">Pour donner des devoirs, suivre des étudiants et rédiger des appréciations, la direction de l'établissement doit vous ajouter comme enseignant d'une ou plusieurs classes (onglet <b>Classes</b>, bouton <b>Enseignants</b>).</p>
      <p class="note">Vous pouvez dès maintenant préparer vos propres cours, y compris à partir d'un PDF, dans l'onglet <b>Mes cours</b>.</p></div>`;

  /* ═════════ Devoirs ═════════ */
  // Projets de soutenance : choisir la classe, lire le cahier des charges, lancer (jalons + soutenance créés en devoirs).
  async function projectsBox(box, classes, done) {
    const sup = classes.filter(c => c.level === 'superieur');
    if (!sup.length) { box.remove(); return; }
    let cid = String(sup[0].id);
    const draw = async () => {
      const list = await api('/api/projects?class_id=' + cid).catch(() => []);
      const next = new Date(Date.now() + 7 * DAY); next.setDate(next.getDate() + ((8 - next.getDay()) % 7)); // lundi suivant
      box.innerHTML = `<div class="pj-top"><div><h2>Projet de soutenance</h2><p class="mute">Un vrai projet d'équipe sur plusieurs semaines : cahier des charges client, jalons notés, soutenance devant un jury.</p></div>
          ${UI().sel('pjc', 'class_id', sup.map(c => `<option value="${c.id}" ${String(c.id) === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join(''), 'Classe')}</div>
        ${!list.length ? '<div class="empty">Aucun projet pour cette classe : choisissez d\'abord sa formation (Cybersécurité, IA & Data ou Développement) dans Classes et comptes.</div>'
          : list.map(p => `<article class="pj-row"><div class="pj-row-t"><h3>${esc(p.title)}</h3><p class="mute">${esc(p.client)} · ${p.duration} semaines · ${esc(p.team)} · ${p.milestones.length} jalons + soutenance</p>
              <p class="pj-ctx">${esc(p.context)}</p></div>
            <div class="pj-row-a"><a class="btn secondary sm" href="${p.pdf}" target="_blank" rel="noopener">${icon('file-text', 16, 2)} Cahier des charges</a>
              ${p.run ? `<span class="badge done">${icon('check', 13, 2)} Lancé le ${new Date(p.run.created_at).toLocaleDateString('fr-FR')}</span>`
                : `<label class="mini">Début <input type="date" data-start="${p.id}" value="${next.toISOString().slice(0, 10)}"></label><button class="btn sm" data-launch="${p.id}">${icon('flag', 16, 2)} Lancer le projet</button>`}</div></article>`).join('')}`;
      box.querySelector('#pjc').onchange = e => { cid = e.target.value; draw(); };
      box.querySelectorAll('[data-launch]').forEach(b => b.onclick = async () => {
        const p = list.find(x => x.id === b.dataset.launch), start = box.querySelector(`[data-start="${p.id}"]`).value;
        if (!await UI().confirmBox('Lancer le projet', `${p.milestones.length + 1} devoirs vont être créés pour la classe : un par jalon, puis la soutenance, avec leurs dates limites à partir du ${new Date(start).toLocaleDateString('fr-FR')}. Les étudiants verront le cahier des charges dans leurs devoirs.`, 'Lancer')) return;
        try { await api('/api/projects/launch', 'POST', { class_id: cid, project_id: p.id, start_at: new Date(start + 'T08:00').toISOString() }); UI().toast('Projet lancé : jalons et soutenance ajoutés aux devoirs.'); done(); }
        catch (x) { if (!x.handled) UI().toast(x.message); }
      });
    };
    await draw();
  }
  // Sujet PDF préparé par l'enseignant, joint à un devoir (remplace le précédent).
  async function uploadSubject(id, file) {
    const r = await fetch(`/api/assignments/${id}/subject`, { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(file.name) }, body: file });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Envoi du PDF impossible.'); return d;
  }
  async function homeworkPane(pane) {
    const [classes, list] = await Promise.all([api('/api/classes'), api('/api/assignments')]);
    if (!classes.length) { pane.innerHTML = NO_CLASS(); return; }
    const due = new Date(Date.now() + 7 * DAY); due.setHours(18, 0, 0, 0);
    pane.innerHTML = `<section class="card pj-staff" id="pjs"></section><form class="card" id="hf"><h2>Nouveau devoir</h2><div class="grid2 tight">
        ${UI().sel('hc', 'class_id', classes.map(c => `<option value="${c.id}" data-level="${c.level}">${esc(c.name)}</option>`).join(''), 'Classe')}
        ${UI().sel('hk', 'kind', `<option value="mission">Mission professionnelle (cas réel, fichier à rendre)</option>` + Object.entries(KIND).map(([k, v]) => `<option value="${k}">${v}</option>`).join(''), 'Type de devoir')}</div>
        <div class="field" id="hrefw"><label for="hr" id="hrl">Activité</label><select id="hr" name="ref"></select></div><div id="hmis" class="mis-card" hidden></div>
        ${UI().field('ht', 'Titre', 'name="title" required maxlength="120"')}
        <div class="field"><label for="hi">Consignes <span class="mute">(facultatif)</span></label><textarea id="hi" name="instructions" rows="3" maxlength="4000" placeholder="Ex : Terminez le cours et notez deux réflexes à adopter."></textarea></div>
        <div class="field"><label for="hpdf">Sujet en PDF <span class="mute">(facultatif : votre énoncé, un document à analyser…)</span></label><input id="hpdf" type="file" accept="application/pdf,.pdf"></div>
        <div class="grid2 tight"><div class="field"><label for="hd">Date limite</label><input id="hd" name="due_at" type="datetime-local" required value="${localInput(due)}"></div>
        <div class="field"><label for="hm">Noté sur</label><input id="hm" name="max_score" type="number" min="1" max="100" step="1" value="20"></div></div>
        <div class="err" id="herr" role="alert"></div><button class="btn">Donner le devoir</button></form>
      <section class="card"><h2>Devoirs donnés</h2>${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Devoir</th><th>Classe</th><th>Date limite</th><th>Rendus</th><th>Notés</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
        ${list.map(a => `<tr><td><b>${esc(a.title)}</b><br><small class="mute">${KIND[a.kind]}${a.ref_title ? ' · ' + esc(a.ref_title) : ''}</small>
          ${a.subject ? `<br><a class="subj-link" href="/api/assignments/${a.id}/subject?inline=1" target="_blank" rel="noopener">${icon('paperclip', 13, 2)} ${esc(a.subject.name)}</a>` : ''}</td><td>${esc(a.class_name)}</td>
          <td class="nowrap">${dt(a.due_at)}${Date.parse(a.due_at) < Date.now() ? ' <span class="badge">Échu</span>' : ''}</td>
          <td><div class="prog-cell"><div class="meter"><i style="width:${a.students ? 100 * a.done / a.students : 0}%"></i></div><span>${a.done}/${a.students}</span></div>${a.late ? `<small class="late-t">${a.late} en retard</small>` : ''}</td>
          <td>${a.graded}/${a.students}<br><small class="mute">sur ${f20(a.max_score)}</small></td>
          <td class="right nowrap"><button class="btn secondary sm" data-see="${a.id}">Corriger</button> <label class="btn secondary sm" title="${a.subject ? 'Remplacer le sujet PDF' : 'Joindre un sujet PDF'}">${icon('paperclip', 15)}<span class="sr-only">${a.subject ? 'Remplacer le sujet PDF' : 'Joindre un sujet PDF'} de ${esc(a.title)}</span><input type="file" accept="application/pdf,.pdf" data-subj="${a.id}" hidden></label> <button class="btn secondary sm" data-del="${a.id}" aria-label="Supprimer ${esc(a.title)}">${icon('trash-2', 15)}</button></td></tr>`).join('')}</tbody></table></div>`
        : '<div class="empty">Aucun devoir pour le moment.</div>'}</section>`;
    projectsBox(pane.querySelector('#pjs'), classes, () => homeworkPane(pane));
    const f = pane.querySelector('#hf'), hc = f.querySelector('#hc'), hk = f.querySelector('#hk'), hr = f.querySelector('#hr'), ht = f.querySelector('#ht');
    const cache = {};
    let autoTitle = true; ht.oninput = () => { autoTitle = !ht.value; };
    const refresh = async () => {
      const level = hc.selectedOptions[0].dataset.level, k = hk.value, cid = hc.value;
      pane.querySelector('#hrefw').hidden = !(k === 'module' || k === 'ctf' || k === 'lab' || k === 'mission');
      pane.querySelector('#hrl').textContent = k === 'mission' ? 'Mission' : 'Activité';
      const mis = pane.querySelector('#hmis'), hi = f.querySelector('#hi'); mis.hidden = k !== 'mission';
      if (k === 'mission') {
        cache.p = cache.p || {}; cache.p[cid] = cache.p[cid] || await api('/api/missions?class_id=' + cid);
        const list = cache.p[cid], prev = hr.value;
        hr.innerHTML = list.length ? list.map(m => `<option value="${m.id}">${esc(m.title)} · ${esc(m.duration)}</option>`).join('') : '<option value="">Aucune mission pour cette classe (formation à choisir ?)</option>';
        if (list.some(m => m.id === prev)) hr.value = prev;
        const m = list.find(x => x.id === hr.value);
        if (m) {
          mis.innerHTML = `<p class="mis-client">${esc(m.client)}</p><div class="mis-cols"><div><b>Livrables</b><ul>${m.deliverables.map(d => `<li>${esc(d)}</li>`).join('')}</ul></div>
            <div><b>Grille sur 20</b><ul>${m.rubric.map(r => `<li>${esc(r[0])} <span>${r[1]} pts</span></li>`).join('')}</ul></div></div><p class="mute sm">Outils : ${esc(m.tools.join(', '))}. Les consignes complètes sont copiées ci-dessous : vous pouvez les adapter.</p>`;
          ht.value = m.title; autoTitle = true; hi.value = m.instructions; hi.rows = 12; f.querySelector('#hm').value = 20;
          const due2 = new Date(Date.now() + (parseInt(m.duration) || 2) * 7 * DAY); due2.setHours(18, 0, 0, 0); f.querySelector('#hd').value = localInput(due2);
        } else mis.innerHTML = '';
        return;
      }
      if (hi.rows > 3 && cache.p && Object.values(cache.p).flat().some(m => m.instructions === hi.value)) { hi.value = ''; hi.rows = 3; }
      if (k === 'module') { cache.m = cache.m || {}; cache.m[cid] = cache.m[cid] || (await api('/api/modules?class_id=' + cid)).filter(m => m.visible !== false); hr.innerHTML = cache.m[cid].map(m => `<option value="${m.id}">${esc(m.category)} · ${esc(m.title)}</option>`).join(''); }
      if (k === 'ctf') { cache.c = cache.c || {}; cache.c[cid] = cache.c[cid] || (await api('/api/ctf?class_id=' + cid)).challenges; hr.innerHTML = ['Facile', 'Intermédiaire', 'Avancé'].map(lv => `<optgroup label="${lv}">${cache.c[cid].filter(c => c.difficulty === lv).map(c => `<option value="${c.id}">${esc(c.category)} · ${esc(c.title)} (${c.points} pts)</option>`).join('')}</optgroup>`).join(''); }
      if (k === 'lab') { cache.l = cache.l || {}; cache.l[level] = cache.l[level] || (await api('/api/labs?level=' + level)).labs; hr.innerHTML = cache.l[level].map(l => `<option value="${l.id}">${esc(l.category)} · ${esc(l.title)}</option>`).join(''); }
      if (autoTitle) ht.value = k === 'module' || k === 'ctf' || k === 'lab' ? (hr.selectedOptions[0]?.textContent.split(' · ').slice(1).join(' · ').replace(/ \(\d+ pts\)$/, '') || '') : k === 'exam' ? 'Quiz final du niveau' : '';
    };
    hc.onchange = refresh; hk.onchange = refresh; hr.onchange = () => { if (hk.value === 'mission' || autoTitle || !ht.value) { autoTitle = true; refresh(); } };
    await refresh();
    f.onsubmit = async e => {
      e.preventDefault(); pane.querySelector('#herr').textContent = '';
      const d = Object.fromEntries(new FormData(f)); d.due_at = new Date(d.due_at).toISOString();
      if (hk.value === 'mission') { if (!hr.value) { pane.querySelector('#herr').textContent = 'Aucune mission disponible pour cette classe.'; return; } d.kind = 'file'; }
      if (!(hk.value === 'module' || hk.value === 'ctf' || hk.value === 'lab')) delete d.ref;
      const pdf = f.querySelector('#hpdf').files[0];
      if (pdf && !/\.pdf$/i.test(pdf.name)) { pane.querySelector('#herr').textContent = 'Le sujet doit être un fichier PDF.'; return; }
      try {
        const r = await api('/api/assignments', 'POST', d);
        if (pdf) { try { await uploadSubject(r.id, pdf); } catch (x) { UI().toast('Devoir créé, mais le PDF n\'a pas pu être joint : ' + x.message); homeworkPane(pane); return; } }
        UI().toast(pdf ? 'Devoir et sujet PDF envoyés à la classe.' : 'Devoir donné à la classe.'); homeworkPane(pane);
      }
      catch (x) { if (!x.handled) pane.querySelector('#herr').textContent = x.message; }
    };
    pane.querySelectorAll('[data-see]').forEach(b => b.onclick = () => detail(+b.dataset.see, () => homeworkPane(pane)));
    pane.querySelectorAll('[data-subj]').forEach(inp => inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return;
      try { await uploadSubject(+inp.dataset.subj, file); UI().toast('Sujet PDF joint : la classe peut le consulter.'); homeworkPane(pane); }
      catch (x) { UI().toast(x.message); }
    });
    pane.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!await UI().confirmBox('Supprimer le devoir', 'Le devoir et les réponses écrites des étudiants seront supprimés.', 'Supprimer')) return;
      await api('/api/assignments/' + b.dataset.del, 'DELETE'); homeworkPane(pane);
    });
  }
  // Correction d'un devoir : statut de chaque étudiant, réponse écrite, note sur le barème et commentaire.
  async function detail(id, onDone) {
    const a = await api('/api/assignments/' + id);
    const d = document.createElement('dialog'); d.className = 'dlg dlg-wide';
    const render = () => {
      d.innerHTML = `<div class="dlg-in"><h2>${esc(a.title)}</h2>
        <p class="mute">${KIND[a.kind]}${a.ref_title ? ' · ' + esc(a.ref_title) : ''} · ${esc(a.class_name)} · à rendre le ${dt(a.due_at)} · noté sur ${f20(a.max_score)}</p>
        ${a.subject ? `<p><a class="rendu-file" href="/api/assignments/${a.id}/subject?inline=1" target="_blank" rel="noopener">${icon('paperclip', 16, 2)} Sujet : ${esc(a.subject.name)}</a> <button type="button" class="mini-btn" id="subjdel">Retirer le sujet</button></p>` : ''}
        <div class="grade-list">${a.students.map(s => `<form class="grade-row" data-sid="${s.id}"><div class="gr-h"><b>${esc(s.name)}</b><span class="badge ${STATUS[s.status][1]}">${STATUS[s.status][0]}</span>${s.done_at ? `<small class="mute">${dt(s.done_at)}</small>` : ''}
            ${s.grade ? `<span class="pill good">${f20(s.grade.score)} / ${f20(s.grade.max_score)}</span>` : ''}</div>
          ${s.answer ? `<div class="answer">${esc(s.answer)}</div>` : ''}
          ${s.file ? `<a class="rendu-file" href="/api/assignments/${a.id}/file/${s.id}" download>${icon('file-text', 16, 2)} ${esc(s.file.name)} <small>à télécharger</small></a>` : (a.kind === 'text' && !s.answer ? '<p class="mute">Pas de réponse rendue.</p>' : a.kind === 'file' && !s.file ? '<p class="mute">Aucun fichier rendu.</p>' : '')}
          <div class="gr-f"><div class="field"><label for="gs${s.id}">Note / ${f20(a.max_score)}</label><input id="gs${s.id}" name="score" inputmode="decimal" value="${s.grade ? f20(s.grade.score) : ''}" required></div>
            <div class="field grow"><label for="gf${s.id}">Commentaire <span class="mute">(visible par l'étudiant)</span></label><textarea id="gf${s.id}" name="feedback" rows="2" maxlength="4000">${esc(s.grade?.feedback || '')}</textarea></div></div>
          <div class="gr-a"><span class="err" role="alert"></span>${s.grade ? `<button type="button" class="mini-btn" data-reopen="${s.id}">Rouvrir (retirer la note)</button>` : ''}<button class="btn sm">${s.grade ? 'Mettre à jour' : 'Noter'}</button></div></form>`).join('') || '<p class="mute">Aucun étudiant dans cette classe.</p>'}</div>
        <p class="note">Une seule tentative : un travail rendu est définitif pour l'étudiant. « Rouvrir » retire seulement la note, pour la corriger à nouveau.</p>
        <div class="dlg-act"><button type="button" class="btn sm" id="gclose">Fermer</button></div></div>`;
      d.querySelector('#gclose').onclick = () => { d.close(); d.remove(); onDone?.(); };
      d.querySelector('#subjdel')?.addEventListener('click', async () => { await api(`/api/assignments/${a.id}/subject`, 'DELETE'); a.subject = null; render(); UI().toast('Sujet retiré.'); });
      d.querySelectorAll('.grade-row').forEach(f => f.onsubmit = async e => {
        e.preventDefault(); const sid = +f.dataset.sid, err = f.querySelector('.err'); err.textContent = '';
        try {
          const r = await api(`/api/assignments/${a.id}/grade`, 'POST', { student_id: sid, score: f.score.value, feedback: f.feedback.value });
          a.students.find(x => x.id === sid).grade = r.grade; render(); UI().toast('Note enregistrée.');
        } catch (x) { if (!x.handled) err.textContent = x.message; }
      });
      d.querySelectorAll('[data-reopen]').forEach(b => b.onclick = async () => {
        await api(`/api/assignments/${a.id}/grade/${b.dataset.reopen}`, 'DELETE'); a.students.find(x => x.id === +b.dataset.reopen).grade = null; render();
      });
    };
    document.body.appendChild(d); render(); d.showModal();
    d.addEventListener('cancel', () => { setTimeout(() => { d.remove(); onDone?.(); }, 0); });
  }

  /* ═════════ Bulletins : signature, appréciations, relevés PDF ═════════ */
  async function reportsPane(pane, isAdmin) {
    const [dash, school, P] = await Promise.all([api('/api/dashboard'), isAdmin ? api('/api/school') : Promise.resolve(null), api('/api/reports/periods')]);
    const periods = P.periods; if (!periods.includes(curPeriod)) curPeriod = periods[0];
    const q = () => '?period=' + encodeURIComponent(curPeriod);
    if (!isAdmin && !dash.length) { pane.innerHTML = NO_CLASS(); return; }
    pane.innerHTML = `${isAdmin ? `<form class="card" id="sf"><h2>Établissement et signature</h2>
        <p class="mute">Ces informations et la signature apparaissent en bas de chaque relevé de notes.</p>
        <div class="grid2 tight">${UI().field('sn', 'Nom de l\'établissement', `name="name" required maxlength="150" value="${esc(school.name || '')}"`)}${UI().field('sc', 'Ville', `name="city" maxlength="80" value="${esc(school.city || '')}"`)}
          ${UI().field('sd', 'Nom du directeur / de la directrice', `name="director_name" maxlength="100" value="${esc(school.director_name || '')}" placeholder="Ex : Claire Martin"`)}
          ${UI().field('st', 'Fonction', `name="director_title" maxlength="80" value="${esc(school.director_title || '')}" placeholder="Ex : La proviseure, Le directeur des études"`)}
          ${UI().field('sy', 'Année scolaire', `name="school_year" maxlength="20" value="${esc(school.school_year || '')}"`)}
          ${UI().sel('sp', 'period_scheme', [['trimestres', 'Trimestres'], ['semestres', 'Semestres']].map(([v, l]) => `<option value="${v}" ${school.period_scheme === v ? 'selected' : ''}>${l}</option>`).join(''), 'Périodes des bulletins')}</div>
        <div class="sig-zone"><div><b>Signature</b><p class="note">Signez dans le cadre à la souris ou au doigt, ou importez une image (PNG ou JPEG, fond blanc ou transparent).</p></div>
          <div class="sig-pad"><canvas id="sigc" width="560" height="180" aria-label="Zone de signature"></canvas><span class="sig-hint" id="sigh">Signez ici</span></div>
          <div class="sig-actions"><button type="button" class="mini-btn" id="sigclr">Effacer</button><label class="mini-btn" for="sigf">Importer une image</label><input type="file" id="sigf" accept="image/png,image/jpeg" hidden>
            ${school.signature ? '<button type="button" class="mini-btn" id="sigdel">Retirer la signature enregistrée</button>' : ''}</div>
          ${school.signature ? `<div class="sig-cur"><span class="note">Signature actuelle :</span><img src="${school.signature}" alt="Signature enregistrée"></div>` : ''}</div>
        <div class="err" id="serr" role="alert"></div><button class="btn">Enregistrer</button></form>` : ''}
      <section class="card"><div class="toolbar"><div><h2>Bulletins</h2><p class="mute">Rédigez les appréciations de chaque période, puis téléchargez le bulletin d'un étudiant ou de toute la classe (un étudiant par page).</p></div>
          <div class="field" style="margin:0;min-width:180px">${UI().sel('rp', 'period', periods.map(p => `<option ${p === curPeriod ? 'selected' : ''}>${esc(p)}</option>`).join(''), 'Période')}</div></div>
        ${dash.length ? dash.map(c => `<div class="rep-class"><div class="toolbar"><h3>${esc(c.name)}</h3>
          <a class="btn sm" data-pdf href="/api/report/class/${c.id}.pdf${q()}" download>${icon('download', 15)} Toute la classe (PDF)</a></div>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Étudiant</th><th>Cours</th><th>Devoirs /20</th><th>Quiz final</th><th>Moyenne /20</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
          ${c.students.map(s => `<tr><td>${esc(s.name)}</td><td>${s.avgScore == null ? '–' : s.avgScore + '%'}</td><td>${f20(s.homework)}</td><td>${s.exam == null ? '–' : s.exam + '%'}</td><td><b>${f20(s.average)}</b></td>
            <td class="right nowrap"><button class="btn secondary sm" data-appr="${s.id}" data-name="${esc(s.name)}">Appréciation</button> <a class="btn secondary sm" data-pdf href="/api/report/student/${s.id}.pdf${q()}" download aria-label="Bulletin PDF de ${esc(s.name)}">${icon('download', 15)} PDF</a></td></tr>`).join('') || '<tr><td colspan="6" class="mute">Aucun étudiant</td></tr>'}</tbody></table></div></div>`).join('') : '<div class="empty">Aucune classe.</div>'}</section>`;
    pane.querySelector('#rp').onchange = e => { curPeriod = e.target.value; pane.querySelectorAll('[data-pdf]').forEach(a => a.href = a.href.replace(/\?period=.*$/, '') + q()); };
    pane.querySelectorAll('[data-appr]').forEach(b => b.onclick = () => appreciation(+b.dataset.appr, b.dataset.name));
    if (isAdmin) wireSignature(pane, school);
  }

  // Appréciation d'un étudiant pour une période ; les autres périodes restent visibles pour mémoire.
  let curPeriod = '';
  async function appreciation(id, name) {
    const [g, P] = await Promise.all([api('/api/reports/student/' + id), api('/api/reports/periods')]);
    const byP = Object.fromEntries(g.comments.map(c => [c.period, c.text]));
    let period = P.periods.includes(curPeriod) ? curPeriod : P.periods[0];
    const d = document.createElement('dialog'); d.className = 'dlg';
    d.innerHTML = `<form id="apf"><h2>Appréciation · ${esc(name)}</h2>
      <p class="mute">Cours ${f20(g.averages.courses)} · Devoirs ${f20(g.averages.homework)} · Quiz final ${f20(g.averages.exam)} · CTF ${f20(g.averages.ctf)}${g.labs && g.labs.count ? ` · TP ${f20(g.averages.labs)}` : ""} · <b>Moyenne générale ${f20(g.averages.general)}</b></p>
      ${UI().sel('app', 'period', P.periods.map(p => `<option ${p === period ? 'selected' : ''}>${esc(p)}${byP[p] ? ' ✓' : ''}</option>`).join(''), 'Période')}
      <div class="field"><label for="apt">Appréciation (apparaît sur le bulletin de cette période)</label><textarea id="apt" rows="5" maxlength="1500">${esc(byP[period] || '')}</textarea></div>
      ${g.comments.length ? `<details class="hw-ans"><summary>Autres périodes</summary><div>${g.comments.map(c => `<p><b>${esc(c.period)}</b> : ${esc(c.text)}</p>`).join('')}</div></details>` : ''}
      <div class="err" id="aperr" role="alert"></div>
      <div class="dlg-act"><button type="button" class="btn secondary sm" id="apx">Annuler</button><button class="btn sm">Enregistrer</button></div></form>`;
    document.body.appendChild(d); d.showModal();
    const close = () => { d.close(); d.remove(); };
    d.querySelector('#apx').onclick = close;
    d.querySelector('#app').onchange = e => { period = e.target.value.replace(/ ✓$/, ''); d.querySelector('#apt').value = byP[period] || ''; };
    d.querySelector('#apf').onsubmit = async e => {
      e.preventDefault();
      try { await api('/api/reports', 'POST', { student_id: id, period, comment: d.querySelector('#apt').value }); close(); UI().toast(`Appréciation enregistrée (${period}).`); }
      catch (x) { if (!x.handled) d.querySelector('#aperr').textContent = x.message; }
    };
  }

  // Pad de signature : dessin à la souris / au doigt, ou import d'image, exporté en PNG transparent.
  function wireSignature(pane, school) {
    const c = pane.querySelector('#sigc'), ctx = c.getContext('2d'), hint = pane.querySelector('#sigh');
    let drawing = false, dirty = false, imported = null, remove = false, last = null;
    ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#14235c';
    const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    c.onpointerdown = e => { drawing = true; last = pos(e); c.setPointerCapture(e.pointerId); hint.hidden = true; imported = null; remove = false; };
    c.onpointermove = e => { if (!drawing) return; const p = pos(e); ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke(); last = p; dirty = true; };
    c.onpointerup = c.onpointercancel = () => { drawing = false; };
    pane.querySelector('#sigclr').onclick = () => { ctx.clearRect(0, 0, c.width, c.height); dirty = false; imported = null; hint.hidden = false; };
    const del = pane.querySelector('#sigdel'); if (del) del.onclick = () => { remove = true; dirty = false; imported = null; pane.querySelector('.sig-cur')?.remove(); del.remove(); UI().toast('La signature sera retirée à l\'enregistrement.'); };
    pane.querySelector('#sigf').onchange = e => {
      const file = e.target.files[0]; if (!file) return;
      const rd = new FileReader();
      rd.onload = () => {
        const img = new Image();
        img.onload = () => {
          // Redimensionne dans le cadre et l'affiche ; l'export final se fait depuis le canevas.
          ctx.clearRect(0, 0, c.width, c.height);
          const k = Math.min(c.width / img.width, c.height / img.height, 1), w = img.width * k, h = img.height * k;
          ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
          imported = true; dirty = true; remove = false; hint.hidden = true;
        };
        img.src = rd.result;
      };
      rd.readAsDataURL(file);
    };
    pane.querySelector('#sf').onsubmit = async e => {
      e.preventDefault(); pane.querySelector('#serr').textContent = '';
      const d = Object.fromEntries(new FormData(e.target));
      if (dirty) d.signature = trimmed(c); else if (remove) d.signature = null;
      try { await api('/api/school', 'PUT', d); me.school = d.name; UI().toast('Informations enregistrées.'); reportsPane(pane, true); }
      catch (x) { if (!x.handled) pane.querySelector('#serr').textContent = x.message; }
    };
  }
  // Recadre la signature sur son contenu (moins de blanc, fichier plus léger).
  function trimmed(c) {
    const ctx = c.getContext('2d'), { width: W, height: H } = c, px = ctx.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) return c.toDataURL('image/png');
    const m = 6, o = document.createElement('canvas'); o.width = x1 - x0 + 2 * m; o.height = y1 - y0 + 2 * m;
    o.getContext('2d').drawImage(c, x0 - m, y0 - m, o.width, o.height, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }


  /* ═════════ Éditeur de cours de l'établissement ═════════ */
  // Dépôt d'un PDF (envoyé tel quel, nom dans l'en-tête X-File-Name). Renvoie { id, name, size }.
  const MAX_MB = 20;
  async function uploadPdf(file) {
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') throw new Error('Choisissez un fichier PDF.');
    if (file.size > MAX_MB * 1048576) throw new Error(`Fichier trop volumineux (${MAX_MB} Mo maximum).`);
    const r = await fetch('/api/files', { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(file.name) }, body: file });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Envoi impossible.');
    return d;
  }
  const pickPdf = () => new Promise(resolve => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,.pdf';
    i.onchange = () => resolve(i.files[0] || null); i.click();
  });
  const titleFrom = name => name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 120) || 'Document';

  // Visibilité des cours par classe (comme dans Moodle) : un cours masqué disparaît pour les étudiants de la classe.
  let visClass = null;
  async function visibilityCard(box) {
    const classes = await api('/api/classes');
    if (!classes.length) { box.innerHTML = me.role === 'teacher' ? `<p class="notice" role="status">Vous n'êtes associé à aucune classe : la visibilité des cours se règle par classe, une fois que la direction vous en a attribué.</p>` : ''; return; }
    if (!classes.some(c => c.id === visClass)) visClass = classes[0].id;
    const mods = await api('/api/modules?class_id=' + visClass);
    const hidden = mods.filter(m => !m.visible).length;
    const cats = [...new Set(mods.map(m => m.category))];
    box.innerHTML = `<section class="card"><div class="toolbar"><div><h2>Visibilité des cours</h2><p class="mute">Masquez un cours pour qu'il disparaisse chez les étudiants de la classe (liste, quiz final, devoirs). Les résultats déjà obtenus sont conservés.</p></div>
        <div class="field" style="margin:0;min-width:200px">${UI().sel('vc', 'class', classes.map(c => `<option value="${c.id}" ${c.id === visClass ? 'selected' : ''}>${esc(c.name)}</option>`).join(''), 'Classe')}</div></div>
      <p class="note">${mods.length - hidden} cours visible${mods.length - hidden > 1 ? 's' : ''} · ${hidden} masqué${hidden > 1 ? 's' : ''}</p>
      ${cats.map(cat => `<h3 class="sec-t">${esc(cat)}</h3><ul class="vis-list">${mods.filter(m => m.category === cat).map(m => `<li class="${m.visible ? '' : 'off'}">
        <span>${esc(m.title)}${m.custom ? ' <span class="tag">Établissement</span>' : ''}</span>
        <button type="button" class="vis-btn" data-vis="${m.id}" aria-pressed="${m.visible}" aria-label="${m.visible ? 'Masquer' : 'Afficher'} « ${esc(m.title)} »">${icon(m.visible ? 'eye' : 'eye-off', 16, 2)} ${m.visible ? 'Visible' : 'Masqué'}</button></li>`).join('')}</ul>`).join('')}</section>`;
    box.querySelector('#vc').onchange = e => { visClass = +e.target.value; visibilityCard(box); };
    box.querySelectorAll('[data-vis]').forEach(b => b.onclick = async () => {
      const visible = b.getAttribute('aria-pressed') !== 'true';
      try { await api(`/api/modules/${b.dataset.vis}/visibility`, 'PATCH', { visible, class_id: visClass }); UI().toast(visible ? 'Cours affiché pour la classe.' : 'Cours masqué pour la classe.'); visibilityCard(box); }
      catch (x) { if (!x.handled) UI().toast(x.message); }
    });
  }

  // Parcours de l'établissement : combien de cours la plateforme fournit, et lesquels.
  function catalogCard(all) {
    const platform = all.filter(m => !m.custom), own = all.length - platform.length;
    if (!platform.length) return '';
    const lv = platform[0].level;
    const h = Math.round(platform.reduce((a, m) => a + (m.duration || 0), 0) / 60);
    return `<section class="card catalog"><div class="cat-head"><p class="lv-count"><b>${platform.length}</b><span>cours</span></p>
        <div><h2>Catalogue de la plateforme</h2><p class="mute">${platform.length} cours fournis par la plateforme, environ ${h} h de contenu${own ? `, + ${own} cours créé${own > 1 ? 's' : ''} par l'établissement` : ''}. Chaque classe ne voit que les cours de sa formation.</p></div></div>
      <details class="lv-all"><summary>Voir les ${platform.length} cours du parcours</summary>
        <ol class="cat-list">${platform.map(m => `<li><span class="cat-t">${esc(m.title)}</span><span class="cat-m"><span class="tag">${esc(m.category)}</span> <small class="mute">${m.duration} min</small></span></li>`).join('')}</ol></details></section>`;
  }

  async function coursesPane(pane) {
    const [list, all] = await Promise.all([api('/api/courses'), api('/api/modules').catch(() => [])]);
    pane.innerHTML = `${catalogCard(all)}<div id="visbox"></div><div class="toolbar"><div><h2>Cours de l'établissement</h2><p class="mute">Créez vos propres cours : ils s'ajoutent au parcours de vos étudiants, avec suivi, notes et devoirs.</p></div>
        <div class="row-act"><button class="btn secondary" id="newpdf">${icon('file-text', 16, 2)} Cours à partir d'un PDF</button><button class="btn" id="newc">${icon('plus', 16, 2.2)} Nouveau cours</button></div></div>
      <div class="err" id="pdferr" role="alert"></div>
      ${list.length ? `<section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Cours</th><th>Auteur</th><th>Questions</th><th>Terminé par</th><th>État</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
        ${list.map(c => `<tr><td><b>${esc(c.title)}</b><br><small class="mute">${esc(c.category)} · ${c.duration} min</small></td><td>${esc(c.author || '–')}</td><td>${c.questions}</td><td>${c.done} étudiant${c.done > 1 ? 's' : ''}</td>
          <td><span class="badge ${c.published ? 'done' : ''}">${c.published ? 'Publié' : 'Brouillon'}</span></td>
          <td class="right nowrap">${c.editable ? `<button class="btn secondary sm" data-edit="${c.id}">Modifier</button> <button class="btn secondary sm" data-delc="${c.id}" aria-label="Supprimer ${esc(c.title)}">${icon('trash-2', 15)}</button>` : '<span class="mute">Lecture seule</span>'}</td></tr>`).join('')}</tbody></table></div></section>`
        : '<div class="empty">Aucun cours pour le moment. Les cours que vous créez apparaissent ici, puis chez vos étudiants une fois publiés.</div>'}`;
    visibilityCard(pane.querySelector('#visbox')).catch(() => {});
    pane.querySelector('#newc').onclick = () => editor(pane, null);
    pane.querySelector('#newpdf').onclick = async () => {
      const file = await pickPdf(); if (!file) return;
      const b = pane.querySelector('#newpdf'), err = pane.querySelector('#pdferr'); err.textContent = ''; b.disabled = true; b.textContent = 'Envoi du PDF…';
      try {
        const f = await uploadPdf(file);
        editor(pane, null, { title: titleFrom(f.name), pages: [{ kind: 'pdf', title: titleFrom(f.name), text: '', file_id: f.id, name: f.name }] });
      } catch (x) { err.textContent = x.message; b.disabled = false; b.innerHTML = `${icon('file-text', 16, 2)} Cours à partir d'un PDF`; }
    };
    pane.querySelectorAll('[data-edit]').forEach(b => b.onclick = async () => editor(pane, await api('/api/courses/' + b.dataset.edit)));
    pane.querySelectorAll('[data-delc]').forEach(b => b.onclick = async () => {
      if (!await UI().confirmBox('Supprimer le cours', 'Le cours, ses questions, les résultats des étudiants et les devoirs associés seront supprimés.', 'Supprimer')) return;
      await api('/api/courses/' + b.dataset.delc, 'DELETE'); UI().toast('Cours supprimé.'); coursesPane(pane);
    });
  }

  function editor(pane, course, prefill) {
    const c = course || { title: '', summary: '', category: '', duration: 20, published: false, pages: [{ title: 'Introduction', text: '', tip: '' }], questions: [], ...(prefill || {}) };
    let pages = c.pages.map(x => ({ ...x })), questions = c.questions.map(q => ({ ...q, options: [...q.options] }));
    const pageHTML = (pg, i) => pg.kind === 'pdf' ? `<div class="ed-block ed-pdf" data-p="${i}"><div class="ed-bh"><b>${icon('file-text', 16, 2)} Page ${i + 1} · Document PDF</b><span>
        <button type="button" class="mini-btn" data-pu="${i}" ${i ? '' : 'disabled'} aria-label="Monter">↑</button><button type="button" class="mini-btn" data-pd="${i}" ${i < pages.length - 1 ? '' : 'disabled'} aria-label="Descendre">↓</button>
        <a class="mini-btn" href="/api/files/${pg.file_id}" target="_blank" rel="noopener">Voir le PDF</a><button type="button" class="mini-btn" data-px="${i}" ${pages.length > 1 ? '' : 'disabled'}>Retirer</button></span></div>
      <p class="note">${esc(pg.name || 'document.pdf')} · les étudiants le lisent directement dans le cours, et peuvent le télécharger.</p>
      <div class="field"><label>Titre de la page</label><input data-k="title" aria-label="Titre de la page ${i + 1}" value="${esc(pg.title)}" maxlength="120"></div>
      <div class="field"><label>Consigne de lecture <span class="mute">(facultatif)</span></label><textarea data-k="text" aria-label="Consigne de lecture, page ${i + 1}" rows="2" maxlength="2000" placeholder="Ex : Lisez les pages 1 à 6, puis répondez au quiz.">${esc(pg.text || '')}</textarea></div></div>`
    : `<div class="ed-block" data-p="${i}"><div class="ed-bh"><b>Page ${i + 1}</b><span>
        <button type="button" class="mini-btn" data-pu="${i}" ${i ? '' : 'disabled'} aria-label="Monter">↑</button><button type="button" class="mini-btn" data-pd="${i}" ${i < pages.length - 1 ? '' : 'disabled'} aria-label="Descendre">↓</button>
        <button type="button" class="mini-btn" data-pp="${i}">Aperçu</button><button type="button" class="mini-btn" data-px="${i}" ${pages.length > 1 ? '' : 'disabled'}>Retirer</button></span></div>
      <div class="field"><label>Titre de la page</label><input data-k="title" aria-label="Titre de la page ${i + 1}" value="${esc(pg.title)}" maxlength="120"></div>
      <div class="field"><label>Contenu</label><textarea data-k="text" aria-label="Contenu de la page ${i + 1}" rows="7" maxlength="12000" placeholder="Paragraphes séparés par une ligne vide. **gras**, \`code\`, listes avec « - » ou « 1. », blocs de code entre \`\`\`.">${esc(pg.text)}</textarea></div>
      <div class="field"><label>À retenir <span class="mute">(facultatif)</span></label><input data-k="tip" aria-label="À retenir, page ${i + 1}" value="${esc(pg.tip || '')}" maxlength="400"></div><div class="ed-prev" hidden></div></div>`;
    const qHTML = (q, i) => `<div class="ed-block" data-q="${i}"><div class="ed-bh"><b>Question ${i + 1}</b><button type="button" class="mini-btn" data-qx="${i}">Retirer</button></div>
      <div class="field"><label>Énoncé</label><input data-k="text" value="${esc(q.text)}" maxlength="400"></div>
      <div class="ed-opts">${q.options.map((o, k) => `<label class="ed-opt"><input type="radio" name="ans${i}" value="${k}" ${q.answer === k ? 'checked' : ''} aria-label="Bonne réponse"><input data-o="${k}" value="${esc(o)}" maxlength="200" placeholder="Réponse ${'ABCDEF'[k]}">
        ${q.options.length > 2 ? `<button type="button" class="mini-btn" data-ox="${i}:${k}" aria-label="Retirer la réponse">×</button>` : ''}</label>`).join('')}
        ${q.options.length < 6 ? `<button type="button" class="mini-btn" data-oa="${i}">+ Réponse</button>` : ''}</div>
      <p class="note">Cochez la bonne réponse.</p>
      <div class="field"><label>Explication affichée après la réponse</label><input data-k="explanation" value="${esc(q.explanation || '')}" maxlength="600"></div></div>`;
    const sync = () => {
      const v = id => pane.querySelector(id);
      if (v('#ct')) Object.assign(c, { title: v('#ct').value, category: v('#cc').value, summary: v('#cs').value, duration: v('#cd').value, published: v('#cpub').checked });
      pane.querySelectorAll('[data-p]').forEach(b => { const pg = pages[+b.dataset.p]; b.querySelectorAll('[data-k]').forEach(x => pg[x.dataset.k] = x.value); });
      pane.querySelectorAll('[data-q]').forEach(b => { const i = +b.dataset.q, q = questions[i];
        b.querySelectorAll(':scope > .field [data-k]').forEach(x => q[x.dataset.k] = x.value);
        b.querySelectorAll('[data-o]').forEach(x => q.options[+x.dataset.o] = x.value);
        const r = b.querySelector(`input[name=ans${i}]:checked`); q.answer = r ? +r.value : -1; });
    };
    const render = () => {
      pane.innerHTML = `<form class="stack" id="cedit"><div class="toolbar"><h2>${course ? 'Modifier le cours' : 'Nouveau cours'}</h2><button type="button" class="btn secondary sm" id="cback">${icon('arrow-left', 16, 2)} Retour à la liste</button></div>
        <section class="card"><h3>Présentation</h3><div class="grid2 tight">
          ${UI().field('ct', 'Titre', `value="${esc(c.title)}" maxlength="120" required`)}${UI().field('cc', 'Domaine', `value="${esc(c.category)}" maxlength="60" placeholder="Ex : Bureautique, Réseaux, Projet"`)}</div>
          ${UI().field('cs', 'Résumé (une phrase)', `value="${esc(c.summary)}" maxlength="300"`)}${UI().field('cd', 'Durée estimée (minutes)', `type="number" min="5" max="600" value="${c.duration}"`)}</section>
        <section class="card"><h3>Pages du cours <span class="mute">(${pages.length})</span></h3><div class="ed-list">${pages.map(pageHTML).join('')}</div>
          <div class="row-act" style="justify-content:flex-start"><button type="button" class="btn secondary sm" id="addp">${icon('plus', 15, 2.2)} Ajouter une page</button><button type="button" class="btn secondary sm" id="addpdf">${icon('file-text', 15, 2)} Ajouter un PDF</button><span class="err" id="pderr" role="alert"></span></div></section>
        <section class="card"><h3>Quiz <span class="mute">(${questions.length} question${questions.length > 1 ? 's' : ''})</span></h3><p class="mute">Facultatif. Le quiz est noté : le résultat apparaît dans le suivi et sur le bulletin. Sans quiz, l'étudiant marque simplement le cours comme terminé.</p>
          <div class="ed-list">${questions.map(qHTML).join('')}</div><button type="button" class="btn secondary sm" id="addq">${icon('plus', 15, 2.2)} Ajouter une question</button></section>
        <section class="card ed-save"><label class="ed-pub"><input type="checkbox" id="cpub" ${c.published ? 'checked' : ''}> <span><b>Publier</b> : visible par les étudiants de l'établissement</span></label>
          <div class="err" id="cerr" role="alert"></div><button class="btn">Enregistrer le cours</button></section></form>`;
      const $ = s => pane.querySelector(s);
      $('#cback').onclick = () => coursesPane(pane);
      $('#addp').onclick = () => { sync(); pages.push({ title: '', text: '', tip: '' }); render(); pane.querySelector(`[data-p="${pages.length - 1}"] input`).focus(); };
      $('#addpdf').onclick = async () => {
        const file = await pickPdf(); if (!file) return;
        const b = $('#addpdf'); b.disabled = true; $('#pderr').textContent = 'Envoi du PDF…';
        try { const f = await uploadPdf(file); sync(); pages.push({ kind: 'pdf', title: titleFrom(f.name), text: '', file_id: f.id, name: f.name }); render(); }
        catch (x) { $('#pderr').textContent = x.message; b.disabled = false; }
      };
      $('#addq').onclick = () => { sync(); questions.push({ text: '', options: ['', ''], answer: 0, explanation: '' }); render(); pane.querySelector(`[data-q="${questions.length - 1}"] input`).focus(); };
      pane.querySelectorAll('[data-px]').forEach(b => b.onclick = () => { sync(); pages.splice(+b.dataset.px, 1); render(); });
      pane.querySelectorAll('[data-pu]').forEach(b => b.onclick = () => { sync(); const i = +b.dataset.pu; [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]]; render(); });
      pane.querySelectorAll('[data-pd]').forEach(b => b.onclick = () => { sync(); const i = +b.dataset.pd; [pages[i + 1], pages[i]] = [pages[i], pages[i + 1]]; render(); });
      pane.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => { sync(); const box = b.closest('.ed-block'), pv = box.querySelector('.ed-prev'), pg = pages[+b.dataset.pp];
        pv.hidden = !pv.hidden; pv.innerHTML = `<h3>${esc(pg.title)}</h3>${Student.ui.md(pg.text)}${pg.tip ? `<div class="tipbox"><div><strong>À retenir</strong>${Student.ui.md(pg.tip)}</div></div>` : ''}`; });
      pane.querySelectorAll('[data-qx]').forEach(b => b.onclick = () => { sync(); questions.splice(+b.dataset.qx, 1); render(); });
      pane.querySelectorAll('[data-oa]').forEach(b => b.onclick = () => { sync(); questions[+b.dataset.oa].options.push(''); render(); });
      pane.querySelectorAll('[data-ox]').forEach(b => b.onclick = () => { sync(); const [i, k] = b.dataset.ox.split(':').map(Number); const q = questions[i]; q.options.splice(k, 1); if (q.answer >= q.options.length) q.answer = 0; render(); });
      $('#cedit').onsubmit = async e => {
        e.preventDefault(); sync(); $('#cerr').textContent = '';
        const body = { title: $('#ct').value, category: $('#cc').value, summary: $('#cs').value, duration: $('#cd').value, published: $('#cpub').checked,
          pages, questions: questions.map(q => ({ ...q, options: q.options.map(o => o.trim()) })) };
        Object.assign(c, { title: body.title, category: body.category, summary: body.summary, duration: body.duration, published: body.published });
        try {
          if (course) await api('/api/courses/' + course.id, 'PUT', body); else await api('/api/courses', 'POST', body);
          UI().toast(body.published ? 'Cours enregistré et publié.' : 'Brouillon enregistré.'); coursesPane(pane);
        } catch (x) { if (!x.handled) $('#cerr').textContent = x.message; }
      };
    };
    render(); scrollTo(0, 0);
  }

  window.Staff = { homeworkPane, reportsPane, coursesPane, NO_CLASS };
})();
