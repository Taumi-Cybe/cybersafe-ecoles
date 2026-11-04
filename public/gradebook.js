// Carnet de notes de l'enseignant : pour une classe et une évaluation (devoir ou TP), une ligne par étudiant
// où l'on saisit ou corrige la note et le commentaire. Enregistrement automatique ; la note part au bulletin.
(function () {
  const fmt = n => n == null ? '' : String(n).replace('.', ',');
  const when = d => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  let sel = { cls: '', ev: '' };

  async function pane(el) {
    const classes = await api('/api/classes');
    if (!classes.length) { el.innerHTML = '<div class="empty">Aucune classe ne vous est encore attribuée.</div>'; return; }
    if (!classes.some(c => String(c.id) === sel.cls)) { sel.cls = String(classes[0].id); sel.ev = ''; }
    const book = await api('/api/gradebook?class_id=' + sel.cls);
    const hw = book.evaluations.filter(e => e.type === 'hw'), tpA = book.evaluations.filter(e => e.type === 'lab' && e.assigned), tpF = book.evaluations.filter(e => e.type === 'lab' && !e.assigned);
    if (!book.evaluations.some(e => e.key === sel.ev)) sel.ev = (hw[0] || tpA[0] || tpF[0] || {}).key || '';
    const opt = e => `<option value="${esc(e.key)}" ${e.key === sel.ev ? 'selected' : ''}>${esc(e.title)}${e.due_at ? ' · ' + new Date(e.due_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''}</option>`;
    el.innerHTML = `<div class="gb-head"><div><h2>Carnet de notes</h2><p class="mute">Saisissez ou modifiez la note de chaque étudiant, même pour un travail rendu sur papier ou à l'oral. Chaque note est enregistrée dès que vous quittez la case et compte aussitôt dans le bulletin.</p></div></div>
      <div class="gb-pick">
        <div class="field"><label for="gbc">Classe</label><select id="gbc">${classes.map(c => `<option value="${c.id}" ${String(c.id) === sel.cls ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="gbe">Évaluation</label><select id="gbe">
          ${hw.length ? `<optgroup label="Devoirs">${hw.map(opt).join('')}</optgroup>` : ''}
          ${tpA.length ? `<optgroup label="TP donnés en devoir">${tpA.map(opt).join('')}</optgroup>` : ''}
          ${tpF.length ? `<optgroup label="Autres TP">${tpF.map(opt).join('')}</optgroup>` : ''}</select></div></div>
      <div id="gbsheet"><div class="loading"></div></div>`;
    el.querySelector('#gbc').onchange = e => { sel.cls = e.target.value; sel.ev = ''; pane(el); };
    el.querySelector('#gbe').onchange = e => { sel.ev = e.target.value; sheet(el.querySelector('#gbsheet')); };
    sheet(el.querySelector('#gbsheet'));
  }

  async function sheet(box) {
    if (!sel.ev) { box.innerHTML = '<div class="empty">Aucune évaluation pour cette classe : créez un devoir dans l\'onglet Devoirs.</div>'; return; }
    box.innerHTML = '<div class="loading"></div>';
    const s = await api(`/api/gradebook/sheet?class_id=${sel.cls}&eval=${encodeURIComponent(sel.ev)}`);
    if (!s.students.length) { box.innerHTML = '<div class="empty">Aucun étudiant dans cette classe.</div>'; return; }
    const avg = () => { const v = s.students.map(x => x.grade && x.grade.score).filter(x => x != null); return v.length ? Math.round(10 * v.reduce((a, b) => a + b, 0) / v.length) / 10 : null; };
    const foot = () => { const n = s.students.filter(x => x.grade).length, a = avg(); return `${n} / ${s.students.length} étudiants notés${a != null ? ` · moyenne de la classe : <b>${fmt(a)} / ${fmt(s.max_score)}</b>` : ''}`; };
    box.innerHTML = `<div class="tbl-wrap"><table class="tbl gb-tbl"><thead><tr><th>Étudiant</th><th>Rendu en ligne</th>${s.type === 'lab' ? '<th>Questions</th>' : ''}<th>Note / ${fmt(s.max_score)}</th><th>Commentaire</th><th><span class="sr-only">État</span></th></tr></thead><tbody>
      ${s.students.map((u, i) => `<tr data-i="${i}"><td><b>${esc(u.name)}</b><br><code class="mute">${esc(u.login)}</code></td>
        <td>${u.submitted ? `<span class="gb-sub">${when(u.submitted.at)}</span>${u.submitted.file && u.key ? ` <a class="mini-btn" href="/api/rendus/file?inline=1&key=${encodeURIComponent(u.key)}" target="_blank" rel="noopener">${icon('file-text', 13, 2)} Voir</a>` : ''}` : '<span class="mute">Rien en ligne</span>'}</td>
        ${s.type === 'lab' ? `<td>${u.auto ? `${u.auto.score} / ${u.auto.total}` : '<span class="mute">–</span>'}</td>` : ''}
        <td><input class="gb-note" inputmode="decimal" aria-label="Note de ${esc(u.name)} sur ${fmt(s.max_score)}" value="${u.grade ? fmt(u.grade.score) : ''}" placeholder="–"></td>
        <td><input class="gb-fb" aria-label="Commentaire pour ${esc(u.name)}" value="${esc(u.grade ? u.grade.feedback || '' : '')}" maxlength="4000" placeholder="Facultatif"></td>
        <td class="gb-st" aria-live="polite"></td></tr>`).join('')}</tbody></table></div>
      <p class="note" id="gbfoot">${foot()}</p>
      ${s.type === 'lab' ? '<p class="note">Une note saisie ici remplace, pour ce TP, le score automatique des questions.</p>' : ''}`;
    box.querySelectorAll('tbody tr').forEach(tr => {
      const u = s.students[+tr.dataset.i], note = tr.querySelector('.gb-note'), fb = tr.querySelector('.gb-fb'), st = tr.querySelector('.gb-st');
      let last = note.value + '\u0000' + fb.value;
      const save = async () => {
        const cur = note.value.trim() + '\u0000' + fb.value.trim(); if (cur === last) return;
        if (!note.value.trim() && fb.value.trim()) { st.innerHTML = `<span class="gb-err">Note requise</span>`; return; }
        st.innerHTML = '<span class="mute">…</span>';
        try {
          const r = await api('/api/gradebook/grade', 'POST', { class_id: Number(sel.cls), eval: sel.ev, student_id: u.id, score: note.value.trim(), feedback: fb.value.trim() });
          u.grade = r.grade; last = cur; note.classList.remove('bad');
          st.innerHTML = `<span class="gb-ok">${icon('check', 14, 2.4)} ${r.grade ? 'Enregistré' : 'Effacée'}</span>`;
          box.querySelector('#gbfoot').innerHTML = foot();
        } catch (x) { if (!x.handled) { note.classList.add('bad'); st.innerHTML = `<span class="gb-err">${esc(x.message)}</span>`; } }
      };
      note.addEventListener('change', save); fb.addEventListener('change', save);
      // Entrée : enregistre et passe à l'étudiant suivant (saisie rapide au clavier)
      note.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); const nx = tr.nextElementSibling; if (nx) nx.querySelector('.gb-note').focus(); } });
    });
  }

  window.Gradebook = { pane };
})();
