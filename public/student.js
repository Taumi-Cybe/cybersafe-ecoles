// Espace élève : parcours, leçons en étapes, quiz avec retour immédiat, lecture à voix haute.
(function () {
  const TONE = {
    lycee:     { hello: n => `Bonjour ${n}`, sub: 'Voici où tu en es de ton parcours.', ok: ['Correct.', 'Exact.', 'Bien raisonné.', 'Juste.'], ko: 'Incorrect :', done: ['Relis les points clés puis recommence.', 'Des bases solides, à consolider.', 'Très bon résultat.', 'Maîtrise complète.'] },
    superieur: { hello: n => `Bonjour ${n}`, sub: 'Reprenez là où vous en étiez.', ok: ['Correct.', 'Exact.', 'Bonne analyse.', 'Juste.'], ko: 'Réponse inexacte :', done: ['À revoir : consultez les étapes puis réessayez.', 'Bases acquises.', 'Très bon niveau.', 'Parfait.'] }
  };
  const LETTERS = ['A', 'B', 'C', 'D', 'E'];
  const LVN = { lycee: 'Lycée', superieur: 'Université / Supérieur' };
  // Mise en forme légère des cours : **gras**, `code`, listes « - » / « 1. », blocs ``` ```, paragraphes.
  function md(src) {
    const blocks = [];
    const s = String(src ?? '').replace(/```\n?([\s\S]*?)```/g, (_, c) => { blocks.push(`<pre class="code"><code>${esc(c.replace(/\n$/, ''))}</code></pre>`); return `\n\n\u0000${blocks.length - 1}\u0000\n\n`; });
    const inline = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    return s.split(/\n{2,}/).map(par => {
      const lines = par.split('\n').filter(l => l.trim()); if (!lines.length) return '';
      let out = '', list = null, items = [], text = [];
      const flushText = () => { if (text.length) { out += `<p>${inline(text.join(' '))}</p>`; text = []; } };
      const flushList = () => { if (list) { out += `<${list}>${items.map(i => `<li>${inline(i)}</li>`).join('')}</${list}>`; list = null; items = []; } };
      for (const l of lines) {
        const ph = l.match(/^\u0000(\d+)\u0000$/), ul = l.match(/^\s*- (.*)/), ol = l.match(/^\s*\d+\. (.*)/);
        if (ph) { flushText(); flushList(); out += blocks[+ph[1]]; }
        else if (ul || ol) { flushText(); const t = ul ? 'ul' : 'ol'; if (list !== t) flushList(); list = t; items.push((ul || ol)[1]); }
        else { flushList(); text.push(l.trim()); }
      }
      flushText(); flushList(); return out;
    }).join('');
  }
  const fmt = md;
  // Terminer un module rapporte au moins 1 étoile ; 3 quarts de bonnes réponses : 2 ; sans faute : 3.
  const stars = (s, t) => { const r = s / t; return r >= 1 ? 3 : r >= .75 ? 2 : 1; };
  const starsHTML = (n, size = 22) => [0, 1, 2].map(i => `<span class="star ${i < n ? 'on' : ''}">${icon('star', size, 1.8)}</span>`).join('');
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  const page = inner => `<div class="container"><div class="st">${inner}</div></div>`;

  let level = null, mods = [];

  function applyScale() { document.body.style.setProperty('--scale', store.get('cs_scale', '1')); }
  function setLevel(l) { level = l; if (l) document.body.dataset.level = l; else document.body.removeAttribute('data-level'); applyScale(); }

  /* ── Lecture à voix haute ── */
  const canSpeak = 'speechSynthesis' in window;
  function stopSpeak() { if (canSpeak) speechSynthesis.cancel(); document.querySelectorAll('[data-speak]').forEach(b => b.setAttribute('aria-pressed', 'false')); }
  function speak(text, btn) {
    if (!canSpeak) return;
    const wasOn = btn.getAttribute('aria-pressed') === 'true';
    stopSpeak(); if (wasOn) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR'; u.rate = 1;
    const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.startsWith('fr')); if (v) u.voice = v;
    u.onend = u.onerror = () => btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-pressed', 'true'); speechSynthesis.speak(u);
  }
  const toolsHTML = () => `<div class="tools">
    ${canSpeak ? `<button class="tbtn" data-speak aria-pressed="false" aria-label="Écouter cette page">${icon('volume-2', 18)} Écouter</button>` : ''}
    <button class="tbtn" data-scale="-1" aria-label="Réduire la taille du texte">A−</button>
    <button class="tbtn" data-scale="1" aria-label="Agrandir la taille du texte">A+</button></div>`;
  function wireTools(getText) {
    const sp = app.querySelector('[data-speak]'); if (sp) sp.onclick = () => speak(getText(), sp);
    app.querySelectorAll('[data-scale]').forEach(b => b.onclick = () => {
      const cur = parseFloat(store.get('cs_scale', '1')); const n = Math.min(1.4, Math.max(.9, +(cur + b.dataset.scale * .1).toFixed(2)));
      store.set('cs_scale', String(n)); applyScale();
    });
  }
  const plain = s => String(s || '').replace(/```[\s\S]*?```/g, ' ').replace(/[*`]/g, '');
  const iconSize = () => 28;

  /* ── Accueil ── */
  async function home() {
    stopSpeak(); scrollTo(0, 0); document.getElementById('confetti')?.remove();
    mods = await api('/api/modules');
    setLevel(mods[0]?.level || 'lycee');
    const T = TONE[level], first = (me.name || '').split(' ')[0];
    const total = mods.length, done = mods.filter(m => m.progress).length;
    const earned = mods.reduce((a, m) => a + (m.progress ? stars(m.progress.score, m.progress.total) : 0), 0);
    app.innerHTML = page(`<div class="bar-top"><span class="tag">${LVN[level]}</span>${toolsHTML()}</div>
      <div class="hello"><h1>${esc(T.hello(first))}</h1><p class="mute">${T.sub}</p></div>
      <div class="chips"><span class="chip">${icon('star', 16, 1.8)} <b>${earned}</b> / ${total * 3} étoiles</span><span class="chip">Parcours : <b>${done}</b> / ${total} terminés</span></div>
      ${total ? '' : '<div class="empty">Ton compte n\'est pas encore rattaché à une classe. Demande à ton établissement de t\'y ajouter.</div>'}
      <div class="path">${mods.map((m, i) => {
        const n = m.progress ? stars(m.progress.score, m.progress.total) : 0;
        return `<button class="mcard ${m.progress ? 'done' : ''}" data-id="${m.id}"><span class="mico">${icon(m.progress ? 'check' : (EMOJI_ICON[m.icon] || 'shield-check'), iconSize(), 1.75)}</span>
          <span><h3>${esc(m.title)}</h3><span class="sub">${esc(m.summary)}</span></span>
          ${m.progress ? `<span class="stars" role="img" aria-label="${n} étoile${n > 1 ? 's' : ''} sur 3">${starsHTML(n, 20)}</span>` : `<span class="go">Commencer ${icon('arrow-right', 18, 2)}</span>`}</button>`;
      }).join('')}</div>`);
    wireTools(() => `${T.hello(first)}. ${T.sub} ${mods.map((m, i) => `Module ${i + 1} : ${m.title}.`).join(' ')}`);
    app.querySelectorAll('.mcard').forEach(b => b.onclick = () => lesson(+b.dataset.id));
  }

  /* ── Leçon + quiz ── */
  async function lesson(id) {
    stopSpeak();
    const m = await api('/api/modules/' + id);
    const T = TONE[m.level]; setLevel(m.level);
    const S = m.steps.length, Q = m.questions.length, N = S + Q;
    let pos = 0, choice = null, checked = false; const answers = {};

    const barHTML = () => `<h1 class="sr-only">${esc(m.title)}</h1><div class="bar-top"><button class="sbtn sec" id="back" style="min-height:42px;padding:0 16px">${icon('arrow-left', 18, 2)} Mes cours</button>${toolsHTML()}</div>
      <div class="prog" role="progressbar" aria-label="Avancement dans le cours" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${pos}"><i style="width:${Math.round(100 * pos / N)}%"></i></div>`;
    const frame = inner => { scrollTo(0, 0); app.innerHTML = page(`${barHTML()}${inner}`); $('#back').onclick = () => { document.removeEventListener('keydown', keys); Campus.home('courses'); }; };
    const focusTitle = () => { const h = app.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };

    function showStep() {
      stopSpeak();
      const s = m.steps[pos];
      const K = s.kind === 'intro' ? 'Introduction' : s.kind === 'exercises' ? 'Exercices' : s.kind === 'pdf' ? 'Document' : s.kind ? 'Défi interactif' : 'Cours';
      const chal = s.kind && !['intro', 'exercises', 'pdf'].includes(s.kind);
      frame(`<div class="lcard ${chal ? 'is-chal' : ''} ${s.kind === 'exercises' ? 'is-ex' : ''}"><span class="kicker">${K} · page ${pos + 1} sur ${S}</span>
        <div class="bigicon" aria-hidden="true">${icon(EMOJI_ICON[s.icon] || 'lightbulb', iconSize() + 6, 1.6)}</div>
        <h2>${esc(s.title)}</h2><div class="body">${fmt(s.text || '')}</div>${s.schema && window.Play ? Play.schema(s.schema) : ''}${s.kind ? '<div id="chal"></div>' : ''}
        ${s.tip ? `<div class="tipbox">${icon('lightbulb', 20, 1.9)}<div><strong>À retenir</strong>${fmt(s.tip)}</div></div>` : ''}</div>
        <div class="nav"><button class="sbtn sec" id="prev" ${pos === 0 ? 'disabled' : ''}>${icon('arrow-left', 18, 2)} Précédent</button>
        <button class="sbtn" id="next">${pos === S - 1 ? (Q ? 'Passer au quiz' : 'Terminer le cours') : 'Suivant'} ${icon('arrow-right', 18, 2)}</button></div>`);
      wireTools(() => `${s.title}. ${plain(s.text)} ${s.tip ? plain(s.tip) : ''}`);
      if (s.kind && window.Play) Play.challenge({ ...s, module_id: m.id, fiche: m.fiche }, $('#chal'));
      $('#prev').onclick = () => { pos--; showStep(); };
      $('#next').onclick = () => { pos++; pos < S ? showStep() : Q ? showQuestion() : finish(); };
      focusTitle();
    }

    function showQuestion() {
      stopSpeak(); choice = null; checked = false;
      const q = m.questions[pos - S];
      frame(`<div class="lcard"><span class="kicker">Quiz · Question ${pos - S + 1} sur ${Q}</span>
        <h2>${esc(q.text)}</h2>
        <div class="opts" role="radiogroup" aria-label="Réponses">${q.options.map((o, i) => `<button class="opt" role="radio" aria-checked="false" data-i="${i}"><span class="k">${LETTERS[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>
        <div id="fb" aria-live="polite"></div></div>
        <div class="nav"><span></span><button class="sbtn" id="check" disabled>Vérifier</button></div>`);
      wireTools(() => `${q.text}. ${q.options.map((o, i) => `Réponse ${LETTERS[i]} : ${o}.`).join(' ')}`);
      const opts = [...app.querySelectorAll('.opt')];
      const pick = i => { if (checked) return; choice = i; opts.forEach((o, j) => { o.classList.toggle('sel', j === i); o.setAttribute('aria-checked', j === i); }); $('#check').disabled = false; };
      opts.forEach((o, i) => o.onclick = () => pick(i));
      app._pick = pick;
      $('#check').onclick = async () => {
        if (checked) { pos++; return pos < N ? showQuestion() : finish(); }
        checked = true; $('#check').disabled = true;
        const r = await api(`/api/modules/${id}/check`, 'POST', { question_id: q.id, choice });
        answers[q.id] = choice;
        opts.forEach((o, j) => { o.disabled = true; o.classList.remove('sel'); if (j === r.answer) o.classList.add('good'); else if (j === choice) o.classList.add('bad'); });
        const word = r.correct ? T.ok[Math.floor(Math.random() * T.ok.length)] : T.ko;
        $('#fb').innerHTML = `<div class="fb ${r.correct ? 'ok' : 'ko'}">${icon(r.correct ? 'check' : 'x', 22, 2.2)}<div><strong>${esc(word)}</strong>${esc(r.explanation || '')}</div></div>`;
        const btn = $('#check'); btn.disabled = false; btn.innerHTML = (pos + 1 < N ? 'Question suivante' : 'Voir mon résultat') + ' ' + icon('arrow-right', 18, 2); btn.focus();
      };
      focusTitle();
    }

    async function finish() {
      document.removeEventListener('keydown', keys); stopSpeak();
      const r = await api(`/api/modules/${id}/submit`, 'POST', { answers });
      const n = stars(r.score, r.total), msg = T.done[n];
      if (!mods.length) mods = await api('/api/modules');
      const idx = mods.findIndex(x => x.id === id), next = mods[idx + 1];
      pos = N;
      frame(`<div class="lcard result"><span class="kicker">${r.total ? 'Résultat' : 'Cours terminé'}</span>${r.total ? `<div class="bigstars" role="img" aria-label="${n} étoile${n > 1 ? 's' : ''} sur 3">${starsHTML(n, 48)}</div>
        <div class="score">${r.score} / ${r.total}</div><h2>${esc(msg)}</h2>` : `<div class="bigicon" aria-hidden="true">${icon('check', 34, 2)}</div><h2>Bravo, tu as terminé ce cours.</h2>`}
        <div class="cta-row"><button class="sbtn sec" id="again">Refaire le module</button>
        ${next ? `<button class="sbtn" id="nextmod">Cours suivant ${icon('arrow-right', 18, 2)}</button>` : '<button class="sbtn" id="tohome">Retour aux cours</button>'}</div></div>`);
      wireTools(() => r.total ? `Résultat : ${r.score} sur ${r.total}. ${msg}` : 'Cours terminé.');
      const upd = mods.find(x => x.id === id); if (upd) upd.progress = { score: r.score, total: r.total };
      $('#again').onclick = () => lesson(id);
      ($('#nextmod') || $('#tohome')).onclick = () => next ? lesson(next.id) : Campus.home('courses');
      if (r.total && n >= 2 && !reduceMotion()) confetti();
      focusTitle();
    }

    function keys(e) {
      if (!document.body.contains(app.querySelector('.lcard'))) return document.removeEventListener('keydown', keys);
      if (pos < S) { if (e.key === 'ArrowRight') $('#next')?.click(); if (e.key === 'ArrowLeft') $('#prev')?.click(); }
      else if (pos < N && !checked && /^[1-9]$/.test(e.key)) { const i = +e.key - 1; if (i < m.questions[pos - S].options.length) app._pick(i); }
    }
    document.addEventListener('keydown', keys);
    showStep();
  }

  /* ── Confettis sobres : nuances de la couleur d'accent uniquement ── */
  function confetti() {
    const c = document.createElement('canvas'); c.id = 'confetti'; document.body.appendChild(c);
    const x = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
    const palette = ['#0a0a0a', '#4a4a4a', '#8a8a8a', '#c4c4c4', '#0d8a60'];
    const ps = Array.from({ length: 90 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .35, vx: (Math.random() - .5) * 12, vy: -Math.random() * 12 - 3, s: 5 + Math.random() * 6, r: Math.random() * 6, c: palette[Math.floor(Math.random() * palette.length)] }));
    let t = 0;
    (function tick() {
      x.clearRect(0, 0, c.width, c.height);
      ps.forEach(p => { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); x.restore(); });
      if (++t < 130) requestAnimationFrame(tick); else c.remove();
    })();
  }

  window.Student = {
    home: () => Campus.home(), lesson, oldHome: home,
    clear: () => { stopSpeak(); document.getElementById('confetti')?.remove(); setLevel(null); },
    ui: { page, setLevel, toolsHTML, wireTools, confetti, md, plain, stopSpeak, LVN, TONE, LETTERS, starsHTML, stars, reduceMotion, setMods: m => { mods = m; } }
  };
})();
