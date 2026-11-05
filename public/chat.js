// Messagerie de l'établissement : liste des conversations à gauche, fil à droite (une seule colonne sur téléphone).
// Fil de classe + conversations privées, texte et pièces jointes. Utilise les globales de index.html : esc, api, icon, me.
(function () {
  const ROLE = { admin: 'Direction', teacher: 'Enseignant', student: 'Étudiant' };
  const initials = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 'm' + (h % 5 + 1); };
  const size = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' Ko' : (b / 1048576).toFixed(1).replace('.', ',') + ' Mo';
  const IMG = /\.(png|jpe?g|gif|webp)$/i;
  const hhmm = d => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  function when(d) {
    const t = new Date(d), a = new Date(); a.setHours(0, 0, 0, 0);
    if (t >= a) return hhmm(d);
    if (t >= a - 864e5) return 'Hier';
    if (t >= a - 6 * 864e5) return t.toLocaleDateString('fr-FR', { weekday: 'short' });
    return t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }
  function dayLabel(d) {
    const t = new Date(d), a = new Date(); a.setHours(0, 0, 0, 0);
    if (t >= a) return 'Aujourd\'hui';
    if (t >= a - 864e5) return 'Hier';
    const s = t.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // Liens cliquables dans le texte (http/https uniquement), le reste échappé.
  const linkify = s => esc(s).replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  const avatar = (name, cls = '') => `<span class="ch-av ${cls}" style="--h:var(--${hue(name)});--h-soft:var(--${hue(name)}-soft);--h-ink:var(--${hue(name)}-ink)" aria-hidden="true">${esc(initials(name))}</span>`;

  let root = null, data = null, cur = null, msgs = [], timer = null, listTimer = null, pending = null;

  async function pane(el) {
    stop();
    root = el;
    el.innerHTML = `<div class="ch" data-view="list"><aside class="ch-side"><div class="ch-side-h"><h2>Messages</h2>
        <button class="btn sm" id="chnew">${icon('pen-square', 16, 2)}<span>Nouveau</span></button></div>
        <label class="ch-search">${icon('search', 16, 2)}<input id="chq" type="search" placeholder="Rechercher" aria-label="Rechercher une conversation"></label>
        <ul class="ch-list" id="chlist" aria-label="Conversations"><li class="loading"></li></ul></aside>
      <section class="ch-main" id="chmain" aria-live="polite"><div class="ch-blank">${icon('message-circle', 34, 1.5)}<p>Choisissez une conversation ou écrivez un nouveau message.</p></div></section></div>`;
    el.querySelector('#chnew').onclick = newMessage;
    el.querySelector('#chq').oninput = drawList;
    await loadList();
    const first = data.conversations[0];
    if (first && matchMedia('(min-width: 821px)').matches) open(first.id);
    listTimer = setInterval(() => { if (!alive()) return stop(); loadList(true).catch(() => {}); }, 15000);
  }
  const alive = () => root && document.body.contains(root);
  function stop() { clearInterval(timer); clearInterval(listTimer); timer = listTimer = null; }

  async function loadList(bg) {
    data = await api('/api/chat', 'GET', undefined, false, bg);
    drawList(); setBadges(data.unread);
  }
  function drawList() {
    if (!alive()) return;
    const q = (root.querySelector('#chq').value || '').toLowerCase().trim();
    const list = data.conversations.filter(c => !q || c.title.toLowerCase().includes(q));
    const ul = root.querySelector('#chlist');
    ul.innerHTML = !data.conversations.length
      ? `<li class="ch-none">Pas encore de conversation. ${me.role === 'student' && !me.class_id ? 'Ton compte n\'est rattaché à aucune classe.' : 'Appuyez sur « Nouveau » pour écrire.'}</li>`
      : !list.length ? '<li class="ch-none">Aucun résultat.</li>'
      : list.map(c => `<li><button class="ch-item${cur && cur.id === c.id ? ' on' : ''}${c.unread ? ' unread' : ''}" data-id="${c.id}" aria-current="${cur && cur.id === c.id}">
          ${c.kind === 'class' ? `<span class="ch-av grp" aria-hidden="true">${icon('users', 18, 2)}</span>` : avatar(c.title)}
          <span class="ch-it"><span class="ch-it1"><b>${esc(c.title)}</b><small>${c.last ? when(c.last.at) : ''}</small></span>
          <span class="ch-it2"><span>${c.last ? esc((c.kind === 'class' ? c.last.author.split(' ')[0] + ' : ' : '') + c.last.text) : esc(c.subtitle)}</span>${c.unread ? `<i class="ch-n">${c.unread}</i>` : ''}</span></span></button></li>`).join('');
    ul.querySelectorAll('[data-id]').forEach(b => b.onclick = () => open(Number(b.dataset.id)));
  }

  async function open(id) {
    clearInterval(timer);
    const main = root.querySelector('#chmain');
    main.innerHTML = '<div class="loading"></div>';
    root.querySelector('.ch').dataset.view = 'thread';
    const r = await api(`/api/chat/${id}/messages`);
    cur = r.conversation; msgs = r.messages; pending = null;
    const c = data.conversations.find(x => x.id === id); if (c) c.unread = 0; else data.conversations.unshift(cur);
    drawList(); setBadges(data.conversations.reduce((n, x) => n + x.unread, 0));
    const sub = cur.kind === 'class' ? 'Étudiants de la classe, leurs enseignants et la direction' : cur.subtitle;
    main.innerHTML = `<header class="ch-head"><button class="icon-btn ch-back" id="chback" aria-label="Retour aux conversations">${icon('arrow-left', 20, 2)}</button>
        ${cur.kind === 'class' ? `<span class="ch-av grp" aria-hidden="true">${icon('users', 18, 2)}</span>` : avatar(cur.title)}
        <div><h3>${esc(cur.title)}</h3><small>${esc(sub)}</small></div></header>
      <div class="ch-thread" id="chthread" tabindex="0" aria-label="Messages"></div>
      <form class="ch-compose" id="chform">
        <div class="ch-att" id="chatt" hidden></div>
        <div class="ch-row"><label class="icon-btn" title="Joindre un fichier" aria-label="Joindre un fichier">${icon('paperclip', 20, 2)}
          <input type="file" id="chfile" hidden accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.zip,.rar,.7z,.docx,.xlsx,.pptx,.odt,.ods,.odp,.txt,.csv,.md,.py,.sql,.pcap,.pcapng,.log"></label>
          <textarea id="chtxt" rows="1" maxlength="4000" placeholder="Écrire à ${esc(cur.kind === 'class' ? 'la classe' : cur.title.split(' ')[0])}" aria-label="Votre message"></textarea>
          <button class="ch-send" id="chsend" aria-label="Envoyer">${icon('send', 18, 2)}</button></div>
        <div class="err" id="cherr" role="alert"></div></form>`;
    main.querySelector('#chback').onclick = () => { root.querySelector('.ch').dataset.view = 'list'; clearInterval(timer); cur = null; drawList(); };
    const ta = main.querySelector('#chtxt');
    ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; };
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } };
    main.querySelector('#chform').onsubmit = e => { e.preventDefault(); send(); };
    main.querySelector('#chfile').onchange = e => attach(e.target.files[0]);
    drawThread(true);
    if (matchMedia('(min-width: 821px)').matches) ta.focus(); else root.querySelector('.ch').scrollIntoView({ block: 'end' });
    timer = setInterval(poll, 4000);
  }

  function drawThread(toBottom) {
    const th = root.querySelector('#chthread'); if (!th) return;
    const near = th.scrollHeight - th.scrollTop - th.clientHeight < 80;
    let html = '', day = '', prev = null;
    for (const m of msgs) {
      const d = dayLabel(m.at);
      if (d !== day) { html += `<div class="ch-day"><span>${d}</span></div>`; day = d; prev = null; }
      const grouped = prev && prev.author_id === m.author_id && new Date(m.at) - new Date(prev.at) < 5 * 60000;
      html += bubble(m, grouped); prev = m;
    }
    th.innerHTML = html || `<div class="ch-blank sm"><p>${cur.kind === 'class' ? 'Aucun message dans la classe. Lancez la discussion : une question sur un cours, un document à partager…' : 'Aucun message. Dites bonjour !'}</p></div>`;
    th.querySelectorAll('[data-del]').forEach(b => b.onclick = () => del(Number(b.dataset.del)));
    if (toBottom || near) { th.scrollTop = th.scrollHeight; th.querySelectorAll('img').forEach(i => { if (!i.complete) i.onload = () => { th.scrollTop = th.scrollHeight; }; }); }
  }
  function bubble(m, grouped) {
    const who = !m.mine && !grouped ? `<span class="ch-who">${esc(m.author)}${m.role !== 'student' ? ` <em>${ROLE[m.role]}</em>` : ''}</span>` : '';
    if (m.deleted) return `<div class="ch-msg${m.mine ? ' me' : ''}${grouped ? ' g' : ''}">${!m.mine ? (grouped ? '<span class="ch-av sp"></span>' : avatar(m.author, 'sm')) : ''}<div class="ch-b del">${who}<p>Message supprimé</p></div></div>`;
    const f = m.file, url = f ? `/api/chat/files/${f.id}` : '';
    const file = !f ? '' : IMG.test(f.name)
      ? `<a class="ch-img" href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="${esc(f.name)}"></a>`
      : `<a class="ch-file" href="${url}?download=1">${icon('file-text', 22, 1.75)}<span><b>${esc(f.name)}</b><small>${size(f.size)} · Télécharger</small></span></a>`;
    return `<div class="ch-msg${m.mine ? ' me' : ''}${grouped ? ' g' : ''}">${!m.mine ? (grouped ? '<span class="ch-av sp"></span>' : avatar(m.author, 'sm')) : ''}
      <div class="ch-b">${who}${file}${m.body ? `<p>${linkify(m.body)}</p>` : ''}<span class="ch-t">${hhmm(m.at)}</span></div>
      ${m.can_delete ? `<button class="ch-x" data-del="${m.id}" title="Supprimer" aria-label="Supprimer ce message">${icon('trash-2', 15, 2)}</button>` : ''}</div>`;
  }

  async function poll() {
    if (!alive() || !cur) return clearInterval(timer);
    if (document.hidden) return;
    const after = msgs.length ? msgs[msgs.length - 1].id : 0;
    try {
      const r = await api(`/api/chat/${cur.id}/messages${after ? '?after=' + after : ''}`, 'GET', undefined, false, true);
      const fresh = after ? r.messages : r.messages.filter(m => !msgs.some(x => x.id === m.id));
      if (fresh.length) { msgs.push(...fresh); drawThread(false); }
    } catch { }
  }

  async function attach(file) {
    const box = root.querySelector('#chatt'), err = root.querySelector('#cherr'); err.textContent = '';
    if (!file) return;
    if (file.size > 20 * 1048576) { err.textContent = 'Fichier trop lourd (20 Mo maximum).'; return; }
    box.hidden = false; box.innerHTML = `<span class="ch-chip">${icon('paperclip', 15, 2)} ${esc(file.name)} <small>envoi…</small></span>`;
    try {
      const r = await fetch(`/api/chat/${cur.id}/upload`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) }, body: file });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Envoi impossible.');
      pending = d;
      box.innerHTML = `<span class="ch-chip">${icon(IMG.test(d.name) ? 'image' : 'file-text', 15, 2)} ${esc(d.name)} <small>${size(d.size)}</small><button type="button" aria-label="Retirer la pièce jointe">${icon('x', 14, 2)}</button></span>`;
      box.querySelector('button').onclick = () => { pending = null; box.hidden = true; box.innerHTML = ''; };
      root.querySelector('#chtxt').focus();
    } catch (x) { box.hidden = true; box.innerHTML = ''; err.textContent = x.message; }
    root.querySelector('#chfile').value = '';
  }

  let sending = false;
  async function send() {
    if (sending) return;
    const ta = root.querySelector('#chtxt'), err = root.querySelector('#cherr'), body = ta.value.trim();
    if (!body && !pending) return;
    sending = true; err.textContent = '';
    try {
      const m = await api(`/api/chat/${cur.id}/messages`, 'POST', { body, file_id: pending ? pending.file_id : undefined });
      if (!msgs.some(x => x.id === m.id)) msgs.push(m);
      ta.value = ''; ta.style.height = 'auto'; pending = null;
      const box = root.querySelector('#chatt'); box.hidden = true; box.innerHTML = '';
      drawThread(true);
      const c = data.conversations.find(x => x.id === cur.id);
      if (c) { c.last = { text: body || '📎 Pièce jointe', author: me.name, at: m.at }; data.conversations.sort((a, b) => ((b.last?.at || b.at) > (a.last?.at || a.at) ? 1 : -1)); drawList(); }
    } catch (x) { if (!x.handled) err.textContent = x.message; }
    sending = false;
  }

  async function del(id) {
    if (!await Admin.ui.confirmBox('Supprimer ce message ?', 'Le message sera remplacé par « Message supprimé » pour tous les participants.', 'Supprimer')) return;
    try { await api(`/api/chat/messages/${id}`, 'DELETE'); const m = msgs.find(x => x.id === id); if (m) { m.deleted = true; m.body = null; m.file = null; m.can_delete = false; } drawThread(false); }
    catch (x) { if (!x.handled) Admin.ui.toast(x.message); }
  }

  async function newMessage() {
    const people = await api('/api/chat/contacts');
    const d = document.createElement('dialog'); d.className = 'dlg ch-dlg';
    const note = data.dm_students ? '' : '<p class="mute sm">Entre étudiants, on échange dans le fil de la classe, visible par les enseignants.</p>';
    d.innerHTML = `<div class="dlg-in"><h2>Nouveau message</h2>${note}
      <label class="ch-search">${icon('search', 16, 2)}<input id="cpq" type="search" placeholder="Nom, rôle ou classe" aria-label="Rechercher une personne"></label>
      <ul class="ch-people" id="cpl"></ul><div class="dlg-act"><button type="button" class="btn secondary sm" id="cpx">Fermer</button></div></div>`;
    document.body.appendChild(d); d.showModal();
    const close = () => { d.close(); d.remove(); };
    d.querySelector('#cpx').onclick = close;
    d.addEventListener('cancel', () => setTimeout(() => d.remove()));
    const draw = () => {
      const q = d.querySelector('#cpq').value.toLowerCase().trim();
      const list = people.filter(p => !q || (p.name + ' ' + p.role_label + ' ' + (p.class_name || '')).toLowerCase().includes(q));
      d.querySelector('#cpl').innerHTML = list.length ? list.slice(0, 200).map(p => `<li><button data-u="${p.id}">${avatar(p.name, 'sm')}<span><b>${esc(p.name)}</b><small>${esc(p.role_label)}${p.class_name ? ' · ' + esc(p.class_name) : ''}</small></span></button></li>`).join('')
        : '<li class="ch-none">Personne ne correspond.</li>';
      d.querySelectorAll('[data-u]').forEach(b => b.onclick = async () => {
        try { const c = await api('/api/chat/direct', 'POST', { user_id: Number(b.dataset.u) }); close(); if (!data.conversations.some(x => x.id === c.id)) data.conversations.unshift(c); open(c.id); }
        catch (x) { if (!x.handled) Admin.ui.toast(x.message); }
      });
    };
    d.querySelector('#cpq').oninput = draw; draw(); d.querySelector('#cpq').focus();
  }

  // Pastille « non lus » sur l'onglet Messages (étudiant, enseignant ou direction).
  function setBadges(n) {
    document.querySelectorAll('[data-chat-tab]').forEach(b => { b.querySelector('.tab-n')?.remove(); if (n) b.insertAdjacentHTML('beforeend', ` <span class="tab-n">${n > 99 ? '99+' : n}</span>`); });
  }
  const badge = () => api('/api/chat/unread', 'GET', undefined, false, true).then(r => setBadges(r.unread)).catch(() => {});

  window.Chat = { pane, badge, stop };
})();
