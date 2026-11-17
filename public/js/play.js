// Défis interactifs dans les cours, quiz final du niveau et mini-CTF (avec boîte à outils).
(function () {
  const U = () => Student.ui;
  const $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fbHTML = (ok, title, text) => `<div class="fb ${ok ? 'ok' : 'ko'}">${icon(ok ? 'check' : 'x', 22, 2.2)}<div><strong>${esc(title)}</strong>${text ? esc(text) : ''}</div></div>`;

  /* ═════════ Défis dans les cours ═════════ */
  function challenge(s, el) { ({ spot, swipe, order, lab, intro, exercises, pdf })[s.kind]?.(s, el); }

  /* ═════════ Document PDF déposé par l'enseignant ═════════
     Lecteur intégré du navigateur ; sur téléphone, où il est souvent absent, les boutons d'ouverture et de téléchargement prennent le relais. */
  function pdf(s, el) {
    const url = (window.fileUrl || (id => '/api/files/' + id))(Number(s.file_id));   // la démo hors ligne fournit sa propre adresse
    el.innerHTML = `<div class="pdf-box"><iframe src="${url}" title="${esc(s.name || s.title)}" loading="lazy"></iframe></div>
      <div class="pdf-act"><a class="sbtn sec" href="${url}" target="_blank" rel="noopener">${icon('eye', 18, 2)} Ouvrir en plein écran</a>
      <a class="sbtn sec" href="${url}?download=1" download>${icon('download', 18, 2)} Télécharger</a><span class="mute">${esc(s.name || '')}</span></div>`;
  }

  // Repérer les éléments suspects d'un message.
  function spot(s, el) {
    const sel = new Set(); let checked = false;
    const render = () => {
      el.innerHTML = `<div class="mail" role="group" aria-label="Message à analyser"><div class="mail-h"><div><span>De</span> ${esc(s.from)}</div><div><span>Objet</span> <b>${esc(s.subject)}</b></div></div>
        <div class="mail-b">${s.lines.map((l, i) => `<button class="mline ${sel.has(i) ? 'on' : ''} ${checked ? (l.trap ? (sel.has(i) ? 'found' : 'missed') : (sel.has(i) ? 'wrong' : 'fine')) : ''}" data-i="${i}" aria-pressed="${sel.has(i)}" ${checked ? 'disabled' : ''}>
          <span>${esc(l.t)}</span>${checked && (l.trap || sel.has(i)) ? `<small>${l.trap ? (sel.has(i) ? 'Bien vu : ' : 'Indice manqué : ') : 'Pas un piège : '}${esc(l.why)}</small>` : ''}</button>`).join('')}</div></div>
        <div class="ch-foot"><span class="mute">${checked ? '' : `${sel.size} élément${sel.size > 1 ? 's' : ''} sélectionné${sel.size > 1 ? 's' : ''}`}</span><button class="btn sm" id="chk">${checked ? 'Recommencer' : 'Vérifier'}</button></div><div id="chfb" aria-live="polite"></div>`;
      el.querySelectorAll('.mline').forEach(b => b.onclick = () => { const i = +b.dataset.i; sel.has(i) ? sel.delete(i) : sel.add(i); render(); });
      el.querySelector('#chk').onclick = () => {
        if (checked) { checked = false; sel.clear(); return render(); }
        checked = true; render();
        const traps = s.lines.filter(l => l.trap).length, found = s.lines.filter((l, i) => l.trap && sel.has(i)).length, wrong = s.lines.filter((l, i) => !l.trap && sel.has(i)).length;
        const ok = found === traps && !wrong;
        el.querySelector('#chfb').innerHTML = fbHTML(ok, ok ? 'Défi réussi : tous les pièges sont repérés !' : `${found} piège${found > 1 ? 's' : ''} repéré${found > 1 ? 's' : ''} sur ${traps}${wrong ? `, ${wrong} fausse${wrong > 1 ? 's' : ''} alerte${wrong > 1 ? 's' : ''}` : ''}.`, ok ? '' : ' Lis les explications puis recommence.');
        if (ok && !U().reduceMotion()) U().confetti();
      };
    };
    render();
  }

  // Classer des cartes une par une (deux choix).
  function swipe(s, el) {
    let i = 0, score = 0;
    const cards = shuffle(s.cards);
    const render = () => {
      if (i >= cards.length) {
        const ok = score === cards.length;
        el.innerHTML = `<div class="swipe-end">${fbHTML(ok || score >= cards.length - 1, `${score} / ${cards.length} bonnes réponses`, ok ? ' Parfait !' : ' Tu peux recommencer pour viser le sans-faute.')}
          <button class="btn sm secondary" id="again">Recommencer</button></div>`;
        el.querySelector('#again').onclick = () => { i = 0; score = 0; render(); };
        if (ok && !U().reduceMotion()) U().confetti();
        return;
      }
      const c = cards[i];
      el.innerHTML = `<div class="swipe"><div class="scount">Carte ${i + 1} / ${cards.length}<span class="sdots">${cards.map((_, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join('')}</span></div>
        <div class="scard" tabindex="-1"><p>${esc(c.t)}</p></div>
        <div class="sbtns">${s.labels.map((l, k) => `<button class="btn ${k ? 'secondary' : ''}" data-a="${k}">${esc(l)}</button>`).join('')}</div><div id="chfb" aria-live="polite"></div></div>`;
      el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const ok = +b.dataset.a === c.a; if (ok) score++;
        el.querySelectorAll('[data-a]').forEach(x => { x.disabled = true; if (+x.dataset.a === c.a) x.classList.add('good-btn'); });
        el.querySelector('.scard').classList.add(ok ? 'ok' : 'ko');
        el.querySelector('#chfb').innerHTML = fbHTML(ok, ok ? 'Exact.' : `Non : « ${s.labels[c.a]} ».`, ' ' + c.why) + `<div class="ch-foot"><span></span><button class="btn sm" id="nx">${i + 1 < cards.length ? 'Carte suivante' : 'Voir mon score'}</button></div>`;
        el.querySelector('#nx').onclick = () => { i++; render(); }; el.querySelector('#nx').focus();
      });
    };
    render();
  }

  // Remettre des étapes dans l'ordre en les touchant.
  function order(s, el) {
    let placed = [], errors = 0, pool;
    do { pool = shuffle(s.items.map((t, k) => ({ t, k }))); } while (pool.every((x, k) => x.k === k) && s.items.length > 1);
    const render = (shake) => {
      const done = placed.length === s.items.length;
      el.innerHTML = `<ol class="ord-done">${placed.map(x => `<li>${esc(x.t)}</li>`).join('')}${done ? '' : `<li class="ph">Étape ${placed.length + 1} : touche la bonne carte ci-dessous</li>`}</ol>
        ${done ? fbHTML(!errors, errors ? `Terminé avec ${errors} erreur${errors > 1 ? 's' : ''}.` : 'Sans faute : bravo !', '') + '<div class="ch-foot"><span></span><button class="btn sm secondary" id="again">Recommencer</button></div>'
        : `<div class="ord-pool">${pool.map(x => `<button class="ord-item ${shake === x.k ? 'shake' : ''}" data-k="${x.k}">${esc(x.t)}</button>`).join('')}</div>`}`;
      el.querySelectorAll('.ord-item').forEach(b => b.onclick = () => {
        const k = +b.dataset.k;
        if (k === placed.length) { placed.push(pool.find(x => x.k === k)); pool = pool.filter(x => x.k !== k); render(); }
        else { errors++; render(k); }
      });
      const ag = el.querySelector('#again'); if (ag) ag.onclick = () => order(s, el);
      if (done && !errors && !U().reduceMotion()) U().confetti();
    };
    render();
  }

  // Labo de mots de passe (100 % local).
  const COMMON = ['123456', '123456789', '12345678', 'password', 'motdepasse', 'azerty', 'qwerty', 'soleil', 'bonjour', 'football', 'iloveyou', 'admin', 'loulou', 'marseille', 'doudou', 'chouchou', '000000', '111111', 'abc123', 'jetaime', 'nicolas', 'camille', 'princesse', 'pokemon', 'minecraft'];
  function strength(p) {
    if (!p) return { bits: 0, label: '', cls: '', notes: [] };
    const lower = p.toLowerCase(), notes = [];
    let pool = 0; if (/[a-z]/.test(p)) pool += 26; if (/[A-Z]/.test(p)) pool += 26; if (/\d/.test(p)) pool += 10; if (/[^A-Za-z0-9]/.test(p)) pool += 33;
    let bits = p.length * Math.log2(Math.max(pool, 2));
    const words = p.split(/[\s\-_.]+/).filter(w => w.length >= 3);
    if (words.length >= 4) bits = Math.max(bits, words.length * 13);
    if (COMMON.some(w => lower.includes(w))) { bits = Math.min(bits, 18); notes.push('Contient un mot de passe très courant.'); }
    if (/(19|20)\d\d/.test(p)) { bits -= 6; notes.push('Une année se devine facilement.'); }
    if (/(.)\1\1/.test(p)) { bits -= 6; notes.push('Évite les caractères répétés.'); }
    if (/(abc|123|234|345|456|567|678|789|azer|qwer)/i.test(p)) { bits -= 6; notes.push('Évite les suites (123, abc, azer…).'); }
    if (p.length < 12) notes.push('Vise au moins 12 caractères, ou 4 mots.');
    bits = Math.max(0, bits);
    const lv = bits < 28 ? ['Très faible', 'l1'] : bits < 40 ? ['Faible', 'l2'] : bits < 60 ? ['Moyen', 'l3'] : bits < 80 ? ['Solide', 'l4'] : ['Très solide', 'l5'];
    // Estimation pour un attaquant testant 10 milliards de combinaisons par seconde (hors ligne).
    const sec = Math.pow(2, bits) / 1e10 / 2;
    const time = sec < 1 ? 'moins d\'une seconde' : sec < 3600 ? `${Math.round(sec / 60) || 1} minute(s)` : sec < 86400 * 2 ? `${Math.round(sec / 3600)} heure(s)` : sec < 31557600 * 2 ? `${Math.round(sec / 86400)} jours` : sec < 31557600 * 1e6 ? `${Math.round(sec / 31557600).toLocaleString('fr-FR')} ans` : 'des millions d\'années ou plus';
    return { bits: Math.round(bits), label: lv[0], cls: lv[1], time, notes };
  }
  function lab(s, el) {
    let won = false;
    el.innerHTML = `<div class="lab"><label for="labin" class="lab-l">Mot de passe à tester <small>(n'utilise pas ton vrai mot de passe)</small></label>
      <input id="labin" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Ex : cheval-pomme-nuage-guitare">
      <div class="lab-m"><i id="labbar"></i></div><div class="lab-r" aria-live="polite" id="labres"><span class="mute">Commence à taper…</span></div>
      <div class="lab-x">Exemples à essayer : <button class="chip-btn" data-v="azerty2009">azerty2009</button><button class="chip-btn" data-v="P@ssw0rd!">P@ssw0rd!</button><button class="chip-btn" data-v="cheval-pomme-nuage-guitare">cheval-pomme-nuage-guitare</button></div></div>`;
    const inp = el.querySelector('#labin');
    const upd = () => {
      const r = strength(inp.value), bar = el.querySelector('#labbar');
      bar.className = r.cls; bar.style.width = Math.min(100, r.bits / 90 * 100) + '%';
      el.querySelector('#labres').innerHTML = inp.value ? `<b class="lv ${r.cls}">${r.label}</b> · environ ${r.bits} bits · temps estimé pour le deviner : <b>${r.time}</b>${r.notes.length ? `<ul>${r.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}` : '<span class="mute">Commence à taper…</span>';
      if (r.cls === 'l5' && !won) { won = true; el.querySelector('#labres').insertAdjacentHTML('afterend', fbHTML(true, 'Défi réussi : « Très solide » !', ' Longueur et mots sans lien font toute la différence.')); if (!U().reduceMotion()) U().confetti(); }
    };
    inp.oninput = upd;
    el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { inp.value = b.dataset.v; upd(); });
  }


  /* ═════════ Schémas (HTML + CSS, lisibles sur mobile) ═════════ */
  const T = x => typeof x === 'string' ? { t: x } : x;
  const cap = c => c ? `<figcaption>${U().md(c).replace(/^<p>|<\/p>$/g, '')}</figcaption>` : '';
  function schema(sp) {
    if (!sp) return '';
    const inl = s => U().md(s || '').replace(/^<p>|<\/p>$/g, '');
    let body = '';
    if (sp.type === 'flow') {
      body = `<div class="sc-flow">${sp.nodes.map(T).map((n, i) => `${i ? `<span class="sc-arrow"><i></i>${sp.edges && sp.edges[i - 1] ? `<em>${inl(sp.edges[i - 1])}</em>` : ''}</span>` : ''}<div class="sc-node ${n.hl ? 'hl' : ''}"><b>${inl(n.t)}</b>${n.s ? `<small>${inl(n.s)}</small>` : ''}</div>`).join('')}</div>`;
    } else if (sp.type === 'stack') {
      body = `<div class="sc-stack">${sp.layers.map(T).map((l, i) => `<div class="sc-layer ${l.hl ? 'hl' : ''}"><span class="sc-n">${l.n ?? sp.layers.length - i}</span><b>${inl(l.t)}</b>${l.s ? `<small>${inl(l.s)}</small>` : ''}</div>`).join('')}</div>`;
    } else if (sp.type === 'seq') {
      const A = sp.actors, n = A.length;
      body = `<div class="sc-seq" style="--n:${n}"><div class="sc-actors">${A.map(a => `<b>${inl(a)}</b>`).join('')}</div>${sp.msgs.map(m => {
        const a = Math.min(m.from, m.to), b = Math.max(m.from, m.to), dir = m.to > m.from ? 'r' : 'l';
        return `<div class="sc-msg"><div class="sc-line ${dir}" style="--a:${a};--b:${b}"><span>${inl(m.t)}</span></div>${m.note ? `<small style="--a:${a};--b:${b}">${inl(m.note)}</small>` : ''}</div>`;
      }).join('')}</div>`;
    } else if (sp.type === 'zones') {
      body = `<div class="sc-zones">${sp.zones.map((z, i) => `${i && sp.walls ? `<div class="sc-wall"><span>${inl(sp.walls[i - 1] || '')}</span></div>` : ''}<div class="sc-zone ${z.tone || ''}"><b>${inl(z.t)}</b><ul>${(z.items || []).map(x => `<li>${inl(x)}</li>`).join('')}</ul></div>`).join('')}</div>`;
    } else if (sp.type === 'table') {
      body = `<div class="sc-table"><table><thead><tr>${sp.head.map(h => `<th>${inl(h)}</th>`).join('')}</tr></thead><tbody>${sp.rows.map(r => `<tr>${r.map((c, i) => `<${i ? 'td' : 'th'}>${inl(String(c))}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else if (sp.type === 'tree') {
      const node = n => `<li><span class="sc-tn ${n.hl ? 'hl' : ''}">${inl(n.t)}${n.s ? `<small>${inl(n.s)}</small>` : ''}</span>${n.children && n.children.length ? `<ul>${n.children.map(node).join('')}</ul>` : ''}</li>`;
      body = `<div class="sc-tree"><ul>${node(sp.root)}</ul></div>`;
    } else if (sp.type === 'cycle') {
      body = `<ol class="sc-cycle">${sp.nodes.map(T).map((n, i) => `<li class="${n.hl ? 'hl' : ''}"><span>${i + 1}</span><b>${inl(n.t)}</b>${n.s ? `<small>${inl(n.s)}</small>` : ''}</li>`).join('')}</ol>`;
    } else if (sp.type === 'img') {
      const src = /^(https?:|data:|\/)/.test(sp.src) ? sp.src : (window.FIG_BASE || '') + sp.src;
      body = `<div class="sc-img"><img src="${esc(src)}" alt="${esc(sp.alt || sp.title || '')}" loading="lazy" decoding="async"></div>`;
    }
    return `<figure class="schema">${sp.title ? `<div class="sc-title">${icon('layers', 15, 2)} ${inl(sp.title)}</div>` : ''}${body}${cap(sp.caption)}</figure>`;
  }

  /* ═════════ Introduction d'un cours ═════════ */
  function intro(s, el) {
    const fiche = s.fiche ? `<a class="fiche-dl" href="${s.fiche}" download>${icon('download', 18, 2)}<span><b>Fiche de cours (PDF)</b><small>Tout le cours détaillé, à lire ou imprimer</small></span></a>` : '';
    el.innerHTML = `${fiche}<div class="intro-grid">${s.objectives?.length ? `<div class="intro-box"><b>${icon('target', 16, 2)} Objectifs</b><ul>${s.objectives.map(o => `<li>${U().md(o).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul></div>` : ''}
      ${s.prerequisites?.length ? `<div class="intro-box"><b>${icon('layers', 16, 2)} Prérequis</b><ul>${s.prerequisites.map(o => `<li>${U().md(o).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul></div>` : ''}</div>
      ${s.plan?.length ? `<div class="intro-plan"><b>Au programme</b><ol>${s.plan.map(p => `<li>${esc(p)}</li>`).join('')}</ol></div>` : ''}`;
  }

  /* ═════════ Exercices sous le cours (entraînement, non notés) ═════════
     Types : num (nombre), text (réponse courte), choice (QCM), open (question ouverte), case (mini étude de cas).
     Pour un étudiant, la correction vient du serveur (les réponses ne sont pas envoyées à l'avance) et la réponse est enregistrée.
     En aperçu (personnel, démo), les réponses sont présentes et la vérification se fait sur place. */
  const normTxt = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').replace(/[.;]+$/, '').trim();
  const OPEN = k => k === 'open' || k === 'case';
  function exercises(s, el) {
    const items = s.items || [], mid = s.module_id;
    const state = items.map(x => {
      const v = x.saved;
      return v ? { v: v.answer, tried: true, ok: v.correct === true, open: v.correct === null, shown: v.correct !== false && !!v.solution, sol: v.solution || '' } : { tried: false, ok: false, shown: false };
    });
    const local = x => x.answer !== undefined || (OPEN(x.kind) && x.solution !== undefined && !mid);
    const md1 = t => U().md(t).replace(/^<p>|<\/p>$/g, '');
    const render = () => {
      const done = state.filter(x => x.ok || x.open).length;
      el.innerHTML = `<div class="ex-head"><span>${done} / ${items.length} fait${done > 1 ? 's' : ''}</span><div class="meter"><i style="width:${100 * done / Math.max(1, items.length)}%"></i></div></div>
        <ol class="ex-list">${items.map((x, i) => { const st = state[i], k = x.kind || 'text';
          return `<li class="ex ${st.ok || st.open ? 'ok' : st.tried ? 'ko' : ''}">
          ${k === 'case' ? `<span class="ex-k">${icon('briefcase', 14, 2)} Étude de cas</span>${x.context ? `<div class="ex-case">${U().md(x.context)}</div>` : ''}` : k === 'open' ? `<span class="ex-k">${icon('pen-line', 14, 2)} Question ouverte</span>` : ''}
          <div class="ex-q">${x.title ? `<b>${esc(x.title)}</b> ` : ''}${U().md(x.q || x.instruction || '')}</div>
          ${k === 'choice' ? `<div class="ex-ch" role="radiogroup">${x.options.map((o, j) => `<label><input type="radio" name="ex${i}" value="${j}" ${st.v == j ? 'checked' : ''}> <span>${md1(o)}</span></label>`).join('')}</div>`
            : OPEN(k) ? `<label class="sr-only" for="exa${i}">Ta réponse</label><textarea class="ex-ta" id="exa${i}" data-i="${i}" rows="${k === 'case' ? 5 : 3}" maxlength="4000" placeholder="Rédige ta réponse…">${esc(st.v ?? '')}</textarea>`
            : `<label class="sr-only" for="exa${i}">Ta réponse</label><input class="ex-in" id="exa${i}" data-i="${i}" ${k === 'num' ? 'inputmode="decimal"' : ''} autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${k === 'num' ? 'Ta réponse (nombre)' : 'Ta réponse'}" value="${esc(st.v ?? '')}">`}
          <div class="ex-act"><button class="btn sm" data-chk="${i}">${OPEN(k) ? (st.open ? 'Mettre à jour ma réponse' : 'Enregistrer ma réponse') : 'Vérifier'}</button>${x.hint ? `<button class="mini-btn" data-hint="${i}">${icon('lightbulb', 14)} Indice</button>` : ''}
            ${OPEN(k) ? '' : `<button class="mini-btn" data-sol="${i}">Voir la correction</button>`}
            ${st.tried && !OPEN(k) ? `<span class="ex-r ${st.ok ? 'ok' : 'ko'}">${icon(st.ok ? 'check' : 'x', 16, 2.4)} ${st.ok ? 'Juste' : 'Pas encore'}</span>` : ''}
            ${st.open ? `<span class="ex-r ok">${icon('check', 16, 2.4)} Réponse enregistrée</span>` : ''}<span class="err" id="exe${i}" role="alert"></span></div>
          ${st.hint ? `<div class="chint">${icon('lightbulb', 16, 2)}<span>${md1(x.hint)}</span></div>` : ''}
          ${st.shown ? `<div class="ex-sol"><b>${OPEN(k) ? 'Éléments de réponse' : 'Correction'}</b>${U().md(st.sol || x.solution || '')}</div>` : ''}</li>`; }).join('')}</ol>`;
      el.querySelectorAll('.ex-in,.ex-ta').forEach(inp => { inp.oninput = () => { state[+inp.dataset.i].v = inp.value; }; if (inp.tagName === 'INPUT') inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); el.querySelector(`[data-chk="${inp.dataset.i}"]`).click(); } }; });
      el.querySelectorAll('.ex-ch input').forEach(r => r.onchange = () => { state[+r.name.slice(2)].v = r.value; });
      el.querySelectorAll('[data-chk]').forEach(b => b.onclick = async () => {
        const i = +b.dataset.chk, x = items[i], k = x.kind || 'text', st = state[i], v = st.v;
        if (v == null || String(v).trim() === '') { el.querySelector('#exe' + i).textContent = 'Écris d\'abord ta réponse.'; return; }
        let ok, sol;
        if (local(x)) {
          if (OPEN(k)) ok = null;
          else if (k === 'num') { const n = parseFloat(String(v).replace(',', '.').replace(/\s/g, '')); ok = !isNaN(n) && Math.abs(n - Number(x.answer)) <= (x.tolerance || 0); }
          else if (k === 'choice') ok = Number(v) === x.answer;
          else ok = [x.answer, ...(x.accept || [])].map(normTxt).includes(normTxt(v));
          sol = x.solution;
        } else {
          b.disabled = true;
          try { const r = await api(`/api/modules/${mid}/exercises/${i}`, 'POST', { answer: String(v) }); ok = r.correct; sol = r.solution; }
          catch (e) { b.disabled = false; if (!e.handled) el.querySelector('#exe' + i).textContent = e.message; return; }
        }
        st.tried = true; st.ok = ok === true; st.open = ok === null; if (ok !== false) { st.shown = true; st.sol = sol; }
        render();
        if (state.every(z => z.ok || z.open) && !U().reduceMotion()) U().confetti();
      });
      el.querySelectorAll('[data-hint]').forEach(b => b.onclick = () => { state[+b.dataset.hint].hint = true; render(); });
      el.querySelectorAll('[data-sol]').forEach(b => b.onclick = async () => {
        const i = +b.dataset.sol, st = state[i];
        if (st.shown) { st.shown = false; return render(); }
        if (!st.sol && !local(items[i])) { try { st.sol = (await api(`/api/modules/${mid}/exercises/${i}`, 'POST', { reveal: true })).solution; } catch (e) { if (!e.handled) el.querySelector('#exe' + i).textContent = e.message; return; } }
        st.shown = true; render();
      });
    };
    render();
  }

  /* ═════════ Quiz final du niveau ═════════ */
  async function exam(back) {
    const ex = await api('/api/exam');
    let pos = 0; const answers = {}; const N = ex.questions.length;
    const frame = inner => { scrollTo(0, 0); app.innerHTML = U().page(`<h1 class="sr-only">Quiz final du niveau</h1><div class="bar-top"><button class="sbtn sec" id="bk" style="min-height:42px;padding:0 16px">${icon('arrow-left', 18, 2)} Retour</button><span class="tag">Quiz final · ${U().LVN[ex.level]}</span></div>${inner}`); $('#bk').onclick = back; };
    function intro() {
      frame(`<div class="lcard"><span class="kicker">Évaluation</span><div class="bigicon">${icon('graduation-cap', 34, 1.6)}</div><h2>Quiz final du niveau</h2>
        <div class="body"><p>${N} questions tirées au hasard dans tous les cours de ton niveau. Pas de correction pendant le quiz : tu découvres ton score et les explications à la fin.</p>
        ${ex.best ? `<p>Ton meilleur score : <b>${ex.best.best} / ${ex.best.total}</b> (${ex.best.attempts} tentative${ex.best.attempts > 1 ? 's' : ''}).</p>` : ''}</div></div>
        <div class="nav"><span></span><button class="sbtn" id="go">Commencer ${icon('arrow-right', 18, 2)}</button></div>`);
      $('#go').onclick = question;
    }
    function question() {
      const q = ex.questions[pos];
      frame(`<div class="prog" role="progressbar" aria-label="Avancement du quiz" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${pos}"><i style="width:${100 * pos / N}%"></i></div><div class="lcard"><span class="kicker">Question ${pos + 1} sur ${N}</span><h2>${esc(q.text)}</h2>
        <div class="opts" role="radiogroup">${q.options.map((o, i) => `<button class="opt ${answers[q.id] === i ? 'sel' : ''}" role="radio" aria-checked="${answers[q.id] === i}" data-i="${i}"><span class="k">${U().LETTERS[i]}</span><span>${esc(o)}</span></button>`).join('')}</div></div>
        <div class="nav"><button class="sbtn sec" id="pv" ${pos ? '' : 'disabled'}>${icon('arrow-left', 18, 2)} Précédente</button><button class="sbtn" id="nx" ${answers[q.id] == null ? 'disabled' : ''}>${pos + 1 < N ? 'Suivante' : 'Terminer'} ${icon('arrow-right', 18, 2)}</button></div>`);
      $$('.opt').forEach(b => b.onclick = () => { answers[q.id] = +b.dataset.i; $$('.opt').forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-checked', x === b); }); $('#nx').disabled = false; });
      $('#pv').onclick = () => { pos--; question(); };
      $('#nx').onclick = () => { if (pos + 1 < N) { pos++; question(); } else finish(); };
    }
    async function finish() {
      const r = await api('/api/exam', 'POST', { token: ex.token, answers });
      const note = Math.round(200 * r.score / r.total) / 10;
      frame(`<div class="lcard result"><span class="kicker">Résultat</span><div class="score">${r.score} / ${r.total}</div><h2>${String(note).replace('.', ',')} / 20</h2>
        <p class="mute">Meilleur score : ${r.best.best} / ${r.best.total} · ${r.best.attempts} tentative${r.best.attempts > 1 ? 's' : ''}</p>
        <div class="cta-row"><button class="sbtn sec" id="again">Nouveau tirage</button><button class="sbtn" id="done">Terminer</button></div></div>
        <h3 class="sec-t">Correction</h3><div class="corr">${ex.questions.map((q, k) => { const x = r.results.find(y => y.id === q.id); return `<div class="corr-i ${x.correct ? 'ok' : 'ko'}">${icon(x.correct ? 'check' : 'x', 18, 2.2)}<div><b>${k + 1}. ${esc(q.text)}</b><span>Réponse : ${esc(q.options[x.answer])}${x.correct ? '' : ` · ta réponse : ${answers[q.id] == null ? '–' : esc(q.options[answers[q.id]])}`}</span><small>${esc(x.explanation || '')}</small></div></div>`; }).join('')}</div>`);
      $('#again').onclick = () => exam(back); $('#done').onclick = back;
      if (r.score / r.total >= .75 && !U().reduceMotion()) U().confetti();
    }
    intro();
  }

  /* ═════════ Mini-CTF ═════════ */
  const CAT_ICON = { Crypto: 'key-round', Cryptographie: 'key-round', Encodage: 'layers', Web: 'globe', OSINT: 'search', Phishing: 'fishing-hook', Logs: 'scroll-text', 'Métadonnées': 'camera', 'Réseau': 'globe', Forensique: 'search',
    'Mots de passe': 'key-round', Conformité: 'scroll-text', IA: 'sparkles', Code: 'code', Gouvernance: 'scroll-text', Systèmes: 'terminal', 'Gestion des vulnérabilités': 'shield-check', 'Données personnelles': 'lock', Détection: 'search', 'Machine learning': 'sparkles', Données: 'layers' };
  const DIFF = ['Facile', 'Intermédiaire', 'Avancé'];
  const ctfFilter = { show: 'todo', cat: '' };
  function ctfHeader(d) {
    return `<div class="ctf-head"><div><span class="kicker">Mini-CTF · ${U().LVN[d.level] || ''}</span><h2>Capture the Flag</h2>
      <p class="mute">Analyse des traces, du code ou des données pour trouver le drapeau <code>CS{...}</code> ou la réponse demandée. Tout est fictif et se résout dans ton navigateur, avec la boîte à outils.</p></div>
      <div class="ctf-score"><b>${d.points}</b><span>/ ${d.goal || d.max} pts${d.goal && d.goal < d.max ? ' (objectif)' : ''}</span>${d.rank ? `<small>${d.rank}${d.rank === 1 ? 'er' : 'e'} sur ${d.size} dans ta classe</small>` : ''}</div></div>`;
  }
  async function ctfList(el) {
    const d = await api('/api/ctf');
    if (!d.level) { el.innerHTML = '<div class="empty">Ton compte n\'est rattaché à aucune classe.</div>'; return; }
    // Beaucoup de défis : filtre simple (à faire / résolus / tous + thème), regroupés par difficulté.
    const cats = [...new Set(d.challenges.map(c => c.category))].sort((a, b) => a.localeCompare(b, 'fr'));
    if (ctfFilter.cat && !cats.includes(ctfFilter.cat)) ctfFilter.cat = '';
    const solvedN = d.challenges.filter(c => c.solved).length;
    const shown = d.challenges.filter(c => (ctfFilter.show === 'all' || (ctfFilter.show === 'done') === !!c.solved) && (!ctfFilter.cat || c.category === ctfFilter.cat));
    const card = c => `<button class="ctf-card ${c.solved ? 'solved' : ''}" data-id="${c.id}">
        <span class="ctf-cat">${icon(CAT_ICON[c.category] || 'flag', 15, 2)} ${esc(c.category)}</span><h3>${esc(c.title)}</h3>
        <span class="ctf-pts">${c.solved ? `${icon('check', 15, 2.4)} ${c.earned} pts` : `${c.worth} pts`}</span></button>`;
    el.innerHTML = ctfHeader(d) + `<div class="ctf-filters"><div class="seg" role="tablist" aria-label="Afficher">
        ${[['todo', `À faire (${d.challenges.length - solvedN})`], ['done', `Résolus (${solvedN})`], ['all', 'Tous']].map(([k, l]) => `<button role="tab" data-show="${k}" aria-selected="${ctfFilter.show === k}">${l}</button>`).join('')}</div>
        <label class="ctf-catsel"><span class="sr">Thème</span><select id="ccat"><option value="">Tous les thèmes</option>${cats.map(c => `<option ${c === ctfFilter.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>
      ${shown.length ? DIFF.map(lv => { const l = shown.filter(c => c.difficulty === lv); return l.length ? `<h3 class="ctf-lv">${lv} <small>${l.length}</small></h3><div class="ctf-grid">${l.map(card).join('')}</div>` : ''; }).join('')
        : `<div class="empty">${ctfFilter.show === 'done' ? 'Aucun défi résolu pour l\'instant.' : 'Tous les défis de ce thème sont résolus. Bravo !'}</div>`}`;
    el.querySelectorAll('.ctf-card').forEach(b => b.onclick = () => ctfDetail(el, d.challenges.find(c => c.id === b.dataset.id)));
    el.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { ctfFilter.show = b.dataset.show; ctfList(el); });
    el.querySelector('#ccat').onchange = e => { ctfFilter.cat = e.target.value; ctfList(el); };
    el.insertAdjacentHTML('beforeend', platformsPanel(d.level));
  }
  // Plateformes de CTF gratuites, pour continuer à s'entraîner en dehors de la plateforme.
  const PLATFORMS = [
    { n: 'Hackropole', u: 'https://hackropole.fr', d: 'Les épreuves passées du France Cybersecurity Challenge (ANSSI), gratuites, corrigées, en français. Idéal après ces défis.', fr: true, lv: 'both' },
    { n: 'Root-Me', u: 'https://www.root-me.org', d: 'Des centaines de challenges classés par domaine et par difficulté. La référence francophone pour progresser pas à pas.', fr: true, lv: 'both' },
    { n: 'picoCTF', u: 'https://picoctf.org', d: 'Plateforme d\'entraînement pensée pour débuter (Carnegie Mellon). Parcours guidés, en anglais.', fr: false, lv: 'both' },
    { n: 'TryHackMe', u: 'https://tryhackme.com', d: 'Des parcours guidés avec machines virtuelles dans le navigateur. Niveau débutant à confirmé (offre gratuite).', fr: false, lv: 'superieur' },
    { n: 'OverTheWire', u: 'https://overthewire.org/wargames/', d: 'Les « wargames » Bandit : apprendre la ligne de commande Linux et la sécurité, niveau par niveau, par SSH.', fr: false, lv: 'superieur' },
    { n: 'CryptoHack', u: 'https://cryptohack.org', d: 'Pour aller plus loin en cryptographie, de façon ludique et progressive.', fr: false, lv: 'superieur' }
  ];
  function platformsPanel(level) {
    const list = PLATFORMS.filter(p => p.lv === 'both' || p.lv === level);
    return `<section class="ctf-plat"><div class="ctf-plat-h"><span class="c-ic">${icon('external-link', 22, 1.8)}</span>
        <div><h3>Aller plus loin : des CTF gratuits en ligne</h3><p class="mute">Quand tu as fini ces défis, continue sur ces plateformes réputées et gratuites. Entraîne-toi toujours sur des cibles prévues pour ça — jamais sur un site ou un système sans autorisation.</p></div></div>
      <div class="ctf-plat-grid">${list.map(p => `<a class="ctf-plat-card" href="${p.u}" target="_blank" rel="noopener noreferrer">
        <span class="cpl-top"><b>${esc(p.n)}</b>${p.fr ? '<span class="cpl-fr">FR</span>' : ''}${icon('external-link', 14, 2)}</span>
        <small>${esc(p.d)}</small></a>`).join('')}</div></section>`;
  }
  function dataView(c) {
    const pre = `<div class="ctf-data"><div class="ctf-data-h"><span>${c.kind === 'logs' ? 'Journal' : c.kind === 'code' ? 'Code' : c.kind === 'profile' ? 'Profil public' : 'Données'}</span><button class="mini-btn" id="cp">${icon('layers', 14)} Copier</button></div><pre id="raw">${esc(c.data)}</pre></div>`;
    if (c.kind === 'source') return `<div class="fake-page"><div class="fp-bar"><i></i><i></i><i></i><span>bde-campus.exemple/membres</span></div>
      <div class="fp-body"><h4>Espace membres</h4><input disabled placeholder="Identifiant"><input disabled placeholder="Mot de passe"><button disabled>Se connecter</button></div></div>
      <button class="btn sm secondary" id="src">${icon('scroll-text', 15)} Afficher le code source</button><div id="srcbox" hidden>${pre}</div>`;
    if (c.kind === 'profile') return `<div class="profile-card"><div class="pc-av">CM</div><div>${esc(c.data).replace(/\n/g, '<br>')}</div></div>`;
    if (c.kind === 'file') return `<div class="ctf-files"><p class="mute">${esc(c.data)}</p>${(c.files || []).map(f =>
      `<a class="ctf-file" href="${esc(f.src)}" download><span class="cf-ic">${icon('download', 18, 2)}</span><span><b>${esc(f.name)}</b>${f.desc ? `<small>${esc(f.desc)}</small>` : ''}</span></a>`).join('')}</div>`;
    return pre;
  }
  function ctfDetail(el, c) {
    scrollTo(0, 0);
    el.innerHTML = `<button class="sbtn sec" id="cbk" style="min-height:40px;padding:0 14px;margin-bottom:14px">${icon('arrow-left', 18, 2)} Tous les défis</button>
      <div class="lcard ctf-detail"><div class="ctf-top"><span class="ctf-cat">${icon(CAT_ICON[c.category] || 'flag', 15, 2)} ${esc(c.category)}</span><span class="ctf-pts" id="worth">${c.solved ? `Résolu · ${c.earned} pts` : `${c.worth} pts`}</span></div>
      <h2>${esc(c.title)}</h2><div class="body">${U().md(c.description)}</div>${dataView(c)}
      <div id="hints">${c.hints.map((h, i) => `<div class="chint">${icon('lightbulb', 16, 2)}<span><b>Indice ${i + 1}.</b> ${esc(h)}</span></div>`).join('')}</div>
      ${c.solved ? `<div class="fb ok">${icon('check', 22, 2.2)}<div><strong>Défi résolu !</strong>${esc(c.lesson || '')}</div></div>` : `
      <form id="ff" class="flag-form"><label for="flag" class="sr">Drapeau</label><input id="flag" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${c.answer === 'text' ? 'Ta réponse' : 'CS{...}'}"><button class="btn">Valider</button></form>
      <div id="ffb" aria-live="polite"></div>
      ${c.hints_used < c.hints_total ? `<button class="mini-btn" id="hint">${icon('lightbulb', 14)} Indice (−20 % des points)</button>` : ''}`}</div>
      ${toolbox()}`;
    el.querySelector('#cbk').onclick = () => ctfList(el);
    const cp = el.querySelector('#cp'); if (cp) cp.onclick = () => { navigator.clipboard?.writeText(c.data).then(() => { cp.innerHTML = icon('check', 14) + ' Copié'; }).catch(() => {}); el.querySelector('#tin').value = c.data; };
    const src = el.querySelector('#src'); if (src) src.onclick = () => { el.querySelector('#srcbox').hidden = false; src.remove(); const cp2 = el.querySelector('#cp'); if (cp2) cp2.onclick = () => { el.querySelector('#tin').value = c.data; }; };
    const hb = el.querySelector('#hint'); if (hb) hb.onclick = async () => {
      const r = await api(`/api/ctf/${c.id}/hint`, 'POST'); c.hints = r.hints; c.hints_used = r.hints_used; c.worth = r.worth; ctfDetail(el, c);
    };
    const ff = el.querySelector('#ff'); if (ff) ff.onsubmit = async e => {
      e.preventDefault(); const v = el.querySelector('#flag').value.trim(); if (!v) return;
      try {
        const r = await api(`/api/ctf/${c.id}/flag`, 'POST', { flag: v });
        if (r.correct) { c.solved = true; c.earned = r.points; c.lesson = r.lesson; ctfDetail(el, c); if (!U().reduceMotion()) U().confetti(); }
        else { el.querySelector('#ffb').innerHTML = fbHTML(false, 'Ce n\'est pas la bonne réponse.', ' Vérifie l\'orthographe et le format, ou prends un indice.'); el.querySelector('#flag').select(); }
      } catch (x) { if (!x.handled) el.querySelector('#ffb').innerHTML = fbHTML(false, x.message, ''); }
    };
    wireToolbox(el);
  }

  // Boîte à outils : Base64, hexadécimal, César, SHA-256.
  const utf8 = bytes => new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const fromB64 = s => { s = s.trim().replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, ''); while (s.length % 4) s += '='; return utf8(Uint8Array.from(atob(s), c => c.charCodeAt(0))); };
  const toB64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const fromHex = s => { const h = s.replace(/[^0-9a-f]/gi, ''); if (h.length % 2) throw new Error(); return utf8(Uint8Array.from(h.match(/../g), x => parseInt(x, 16))); };
  const fromB32 = s => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', c = s.toUpperCase().replace(/[^A-Z2-7]/g, ''); if (!c) throw new Error(); let bits = 0, v = 0; const out = []; for (const ch of c) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return utf8(Uint8Array.from(out)); };
  const shift = (s, k) => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 97 + k + 260) % 26 + 97)).replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + k + 260) % 26 + 65));
  async function sha256(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  function toolbox() {
    return `<details class="toolbox" open><summary>${icon('wrench', 18, 2)} Boîte à outils</summary>
      <label for="tin" class="sr">Entrée</label><textarea id="tin" rows="3" placeholder="Colle ici le texte à transformer"></textarea>
      <div class="tb-btns"><button class="mini-btn" data-t="b64d">Base64 → texte</button><button class="mini-btn" data-t="b64e">Texte → Base64</button><button class="mini-btn" data-t="hexd">Hex → texte</button>
        <button class="mini-btn" data-t="url">URL → texte</button><button class="mini-btn" data-t="b32">Base32 → texte</button><button class="mini-btn" data-t="bin">Binaire → texte</button>
        <button class="mini-btn" data-t="sha">SHA-256</button><button class="mini-btn" data-t="rev">Inverser</button>
        <span class="cesar">César <button class="mini-btn" data-k="-1" aria-label="Décalage moins un">−</button><b id="kv">0</b><button class="mini-btn" data-k="1" aria-label="Décalage plus un">+</button></span></div>
      <label for="tout" class="sr">Résultat</label><textarea id="tout" rows="3" readonly placeholder="Résultat"></textarea><div class="tb-err" id="terr" aria-live="polite"></div></details>`;
  }
  function wireToolbox(el) {
    const tin = el.querySelector('#tin'), tout = el.querySelector('#tout'), err = el.querySelector('#terr'); let k = 0;
    const run = async t => {
      err.textContent = ''; const v = tin.value;
      try {
        if (t === 'b64d') tout.value = fromB64(v);
        else if (t === 'b64e') tout.value = toB64(v);
        else if (t === 'hexd') tout.value = fromHex(v);
        else if (t === 'rev') tout.value = [...v].reverse().join('');
        else if (t === 'url') tout.value = decodeURIComponent(v.trim().replace(/\+/g, ' '));
        else if (t === 'b32') tout.value = fromB32(v);
        else if (t === 'bin') { const g = v.trim().split(/[^01]+/).filter(Boolean); if (!g.length || g.some(x => x.length !== 8)) throw new Error('Groupes de 8 bits attendus.'); tout.value = utf8(Uint8Array.from(g, x => parseInt(x, 2))); }
        else if (t === 'sha') { if (!crypto.subtle) throw new Error('SHA-256 indisponible dans ce navigateur.'); tout.value = await sha256(v); }
        else if (t === 'cesar') tout.value = shift(v, k);
      } catch (x) { err.textContent = x.message && x.message.length > 3 ? x.message : 'Entrée invalide pour cette transformation.'; }
    };
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => run(b.dataset.t));
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { k = ((k + +b.dataset.k) % 26 + 26) % 26; el.querySelector('#kv').textContent = k > 13 ? k - 26 : k; run('cesar'); });
  }

  window.Play = { challenge, exam, ctfList, strength, schema };
})();
