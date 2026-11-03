// Page d'accueil : sections courtes et franches (un titre, une phrase, un visuel), menu fixe,
// connexion et inscription dans une fenêtre dédiée, ouverte depuis le menu et chaque bouton d'action.
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const PROGS = [['bts', 'BTS'], ['licence', 'Licence'], ['but', 'BUT'], ['bachelor', 'Bachelor'], ['master', 'Master']];
  const SPECS = [['cyber', 'Cybersécurité', 'm1'], ['iadata', 'IA & Data', 'm2'], ['dev', 'Développement', 'm4']];
  const LEVELS = [{ key: 'lycee', name: 'Lycée' }, { key: 'superieur', name: 'Supérieur' }];
  const TONE = { lycee: ['Correct.', 'Pas tout à fait.'], superieur: ['Correct.', 'Réponse inexacte.'] };
  const FAQ = [
    ['Faut-il préparer les cours ?', 'Non. Chaque cours est complet : leçon, fiche PDF, TP, exercices corrigés et quiz.'],
    ['Combien ça coûte aux élèves ?', 'Rien. L\'établissement s\'abonne pour l\'année, les élèves utilisent leur compte.'],
    ['Comment commencer ?', 'Créez le compte de l\'établissement, importez la liste des élèves : c\'est prêt. Essai gratuit de 30 jours, sans carte bancaire.'],
    ['Que deviennent les données des élèves ?', 'Seul le nécessaire au suivi est conservé. Aucune publicité, aucune revente. Tout peut être supprimé à tout moment.']
  ];

  const inner = n => (window.ICONS && ICONS[n]) || '';
  const nsvg = (n, x, y, s) => `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${inner(n)}</svg>`;

  // Schéma animé du hero : la plateforme au centre, reliée aux établissements.
  function circuit() {
    const P = { A: 'M435,125 H330 V70 H182', B: 'M435,175 H280 V235 H122', C: 'M565,125 H670 V70 H818', D: 'M565,175 H720 V235 H878' };
    const nodes = [['A', 150, 70, 'users', 'Lycée'], ['B', 90, 235, 'school', 'BTS · BUT'], ['C', 850, 70, 'graduation-cap', 'Université'], ['D', 910, 235, 'briefcase', 'Écoles']];
    const pulses = reduce() ? '' : Object.entries(P).map(([k, d], i) =>
      [0, 1].map(j => `<g><animateMotion dur="${3.2 + i * .25}s" begin="${(j * 1.7 + i * .35).toFixed(2)}s" repeatCount="indefinite" path="${d}" ${(k === 'A' || k === 'D') ? 'keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ''}/><circle r="8" fill="rgba(255,255,255,.25)"/><circle r="3.2" fill="#fff"/></g>`).join('')).join('');
    return `<svg viewBox="0 0 1000 300" role="img" aria-label="CyberSafe relie lycées, BTS, universités et écoles">
      <defs><radialGradient id="cg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="rgba(255,255,255,.28)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></radialGradient></defs>
      <circle cx="500" cy="150" r="150" fill="url(#cg)"/>
      ${Object.values(P).map(d => `<path class="trace" d="${d}"/>`).join('')}
      <circle class="ring-core" cx="500" cy="150" r="66"/>
      <g class="chip-core"><rect x="435" y="85" width="130" height="130" rx="28"/><g style="color:#fff">${nsvg('shield-check', 468, 118, 64)}</g></g>
      ${nodes.map((n, i) => `<g class="node" style="--nc:${['#6f93ff', '#a983ff', '#ffb44f', '#3fd69a'][i]}"><rect x="${n[1] - 32}" y="${n[2] - 32}" width="64" height="64" rx="18"/><g style="color:var(--nc)">${nsvg(n[3], n[1] - 14, n[2] - 14, 28)}</g><text class="lbl" x="${n[1]}" y="${n[2] + 54}" text-anchor="middle">${n[4]}</text></g>`).join('')}
      ${pulses}</svg>`;
  }

  const field = (id, label, attrs = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" ${attrs}></div>`;

  // Fenêtre de connexion / inscription : deux onglets, ouverte depuis n'importe quel bouton [data-auth].
  function authDialog() {
    return `<dialog class="auth" id="auth" aria-labelledby="authT">
      <button type="button" class="auth-x" id="authX" aria-label="Fermer">${icon('x', 22, 2)}</button>
      <h2 id="authT" class="sr-only">Accéder à CyberSafe Écoles</h2>
      <div class="seg" role="tablist" aria-label="Choisir">
        <button role="tab" id="tabL" aria-controls="lf" data-mode="login">Connexion</button>
        <button role="tab" id="tabR" aria-controls="rf" data-mode="register">Inscription</button></div>
      <form id="lf" role="tabpanel" aria-labelledby="tabL" novalidate>
        <p class="auth-lead">Élève, enseignant ou direction : un seul accès.</p>
        ${field('le', 'Identifiant ou e-mail', 'type="text" name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required')}
        ${field('lp', 'Mot de passe', 'type="password" name="password" autocomplete="current-password" required')}
        <div class="err" id="lerr" role="alert"></div>
        <button class="abtn block">Se connecter</button>
        <button type="button" class="link-btn" id="forgot">Mot de passe oublié ?</button></form>
      <form id="rf" role="tabpanel" aria-labelledby="tabR" novalidate hidden>
        <p class="auth-lead">30 jours gratuits. Sans carte bancaire.</p>
        <fieldset class="lp-type"><legend>Votre établissement</legend>
          <label><input type="radio" name="type" value="lycee"><span>${icon('school', 20, 1.9)}<b>Lycée</b></span></label>
          <label><input type="radio" name="type" value="superieur"><span>${icon('graduation-cap', 20, 1.9)}<b>Supérieur</b><small>BTS, BUT, licence, master</small></span></label></fieldset>
        ${field('rs', 'Nom de l\'établissement', 'name="school" required')}
        ${field('rn', 'Votre nom', 'name="name" autocomplete="name" required')}
        ${field('re', 'E-mail', 'type="email" name="email" autocomplete="email" required')}
        ${field('rp', 'Mot de passe (8 caractères min.)', 'type="password" name="password" autocomplete="new-password" minlength="8" required')}
        <div class="err" id="rerr" role="alert"></div>
        <button class="abtn block">Commencer l'essai gratuit</button></form>
    </dialog>`;
  }

  function markup() {
    const mods = window.LEVEL_MODULES || {}, st = window.LEVEL_STATS || {};
    const nCours = Object.values(mods).reduce((a, l) => a + l.length, 0) || 102;
    const nPages = Object.values(st).reduce((a, s) => a + (s.pages || 0), 0);
    const T = window.TRACKS || {};
    return `<div class="site" id="site">
    <nav class="gnav" id="gnav" aria-label="Menu principal"><div class="gnav-in">
      <a class="gnav-brand" href="#top">${icon('shield-check', 20, 2)}<span>CyberSafe <i>Écoles</i></span></a>
      <div class="gnav-links"><a href="#parcours">Parcours</a><a href="#demo">Essayer</a><a href="#tarifs">Tarifs</a><a href="#faq">Questions</a></div>
      <div class="gnav-act"><button class="gnav-login" data-auth="login">Se connecter</button><button class="abtn sm" data-auth="register">Essai gratuit</button></div>
    </div></nav>

    <header class="hero band-dark" id="top">
      <div class="hero-glow" aria-hidden="true"></div>
      <h1 class="hero-t">Apprenez-leur<br><span class="grad">à se protéger.</span></h1>
      <p class="hero-s">La cybersécurité, prête à enseigner.<br>Du lycée au master.</p>
      <div class="cta-row"><button class="abtn lg" data-auth="register">Essai gratuit</button><a class="more" href="#demo">Voir un exemple ${icon('arrow-right', 18, 2)}</a></div>
      <div class="circuit">${circuit()}</div>
    </header>

    <section class="band-light sec" id="pret">
      <h2 class="big rv">Tout est prêt.<br><span class="soft">Il suffit d'ouvrir.</span></h2>
      <div class="nums" id="nums">
        <div class="rv"><b data-n="${nCours}">0</b><span>cours complets</span></div>
        <div class="rv"><b data-n="${nPages || 1450}">0</b><span>pages illustrées</span></div>
        <div class="rv"><b data-n="16">0</b><span>parcours</span></div>
      </div>
    </section>

    <section class="band-mist sec" id="parcours">
      <h2 class="big rv">Une formation.<br><span class="soft">Ses propres cours.</span></h2>
      <p class="sub rv">6 cours par filière et spécialité. Aucun en double.</p>
      <div class="matrix rv" role="grid" aria-label="Parcours du supérieur">
        <div class="mx-row mx-head" role="row"><span role="columnheader"></span>${SPECS.map(([, n, h]) => `<span role="columnheader" style="--mc:var(--${h})">${n}</span>`).join('')}</div>
        ${PROGS.map(([p, pn]) => `<div class="mx-row" role="row"><span class="mx-p" role="rowheader">${pn}</span>${SPECS.map(([s, sn, h]) => `<button role="gridcell" class="mx-c" data-p="${p}" data-s="${s}" style="--mc:var(--${h})" aria-label="${pn} ${sn} : voir les cours"><b>${((T[p] || {})[s] || []).length || 6}</b> cours</button>`).join('')}</div>`).join('')}
      </div>
      <div class="mx-detail" id="mxd" aria-live="polite"></div>
      <p class="mx-ly rv">${icon('school', 18, 2)} Lycée : <b>${(mods.lycee || []).length || 12} cours</b> de culture numérique et de bons réflexes.</p>
    </section>

    <section class="band-light sec" id="classe">
      <h2 class="big rv">Pensé pour la classe.</h2>
      <div class="tiles3">
        <article class="t3 rv"><div class="t3-vis"><div class="mq"><div class="mq-q">« Ton compte sera bloqué dans 1 h. »</div><div class="mq-o"><i>A</i>Message officiel</div><div class="mq-o pick"><i>B</i>Phishing</div></div></div>
          <h3>Corrigé à chaque réponse.</h3></article>
        <article class="t3 rv"><div class="t3-vis"><div class="mt"><div>BTS SIO 2<i style="--w:82%"></i><b>82%</b></div><div>Licence 3<i style="--w:64%"></i><b>64%</b></div><div>Terminale B<i style="--w:91%"></i><b>91%</b></div></div></div>
          <h3>Chaque classe, d'un coup d'œil.</h3></article>
        <article class="t3 rv"><div class="t3-vis"><div class="pdf">${icon('file-text', 34, 1.6)}<span>Fiche PDF</span><span>TP guidé</span><span>Quiz</span></div></div>
          <h3>Fiche PDF et TP dans chaque cours.</h3></article>
      </div>
    </section>

    <section class="band-dark sec globe-sec" id="menaces">
      <h2 class="big rv">Les menaces n'ont<br><span class="soft">pas de frontières.</span></h2>
      <p class="sub rv">Vos élèves sont déjà des cibles.</p>
      <div class="globe-box"><div id="globe" role="img" aria-label="Globe de cybermenaces simulées"></div></div>
      <div class="gfoot"><div class="feed" id="feed" aria-hidden="true"></div><div class="gstats"><b id="n1">12 480</b><span>menaces simulées · données fictives</span></div></div>
    </section>

    <section class="band-light sec" id="demo">
      <h2 class="big rv">Essayez.<br><span class="soft">Maintenant.</span></h2>
      <div class="tabs" role="tablist" aria-label="Niveau">${LEVELS.map((l, i) => `<button role="tab" data-lv="${l.key}" aria-selected="${i === 0}">${l.name}</button>`).join('')}</div>
      <div class="try-card" id="try" data-lv="lycee"></div>
    </section>

    <section class="band-mist sec" id="tarifs">
      <h2 class="big rv">Un prix.<br><span class="soft">Tout l'établissement.</span></h2>
      <p class="sub rv" id="pnote">30 jours gratuits. Sans carte bancaire.</p>
      <div class="pgrid" id="plans" aria-live="polite"></div>
    </section>

    <section class="band-light sec" id="faq">
      <h2 class="big rv">Questions.</h2>
      <div class="faq">${FAQ.map((f, i) => `<div class="fq"><button aria-expanded="false" aria-controls="fa${i}" id="fq${i}">${E(f[0])}<span class="chev">${icon('plus', 22, 2)}</span></button><div class="ans" id="fa${i}" role="region" aria-labelledby="fq${i}"><div><p>${E(f[1])}</p></div></div></div>`).join('')}</div>
    </section>

    <section class="band-dark sec final" id="start">
      <div class="hero-glow" aria-hidden="true"></div>
      <h2 class="big rv">Prêt à commencer ?</h2>
      <p class="sub rv">Votre établissement en ligne en cinq minutes.</p>
      <div class="cta-row"><button class="abtn lg" data-auth="register">Inscrire mon établissement</button><button class="more" data-auth="login">Se connecter ${icon('arrow-right', 18, 2)}</button></div>
      <footer class="sfoot"><span>${icon('shield-check', 16, 2)} CyberSafe Écoles</span><span class="sfoot-l"><a href="/legal.html#mentions">Mentions légales</a><a href="/legal.html#cgv">CGV</a><a href="/legal.html#confidentialite">Confidentialité</a></span><span id="fcopy">© 2026 CyberSafe Écoles</span></footer>
    </section>
    ${authDialog()}
  </div>`;
  }

  function mount(app, handlers) {
    document.body.classList.add('is-landing');
    app.innerHTML = markup();
    fetch('/api/legal').then(r => r.ok ? r.json() : null).then(L => { const el = document.getElementById('fcopy'); if (L && el) el.textContent = `© ${L.copyrightYears || 2026} ${L.copyright || 'CyberSafe Écoles'}`; }).catch(() => {});
    const $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
    const cleanups = []; const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); cleanups.push(() => t.removeEventListener(ev, fn, o)); };
    const R = reduce();

    /* ancres : défilement doux, menu fixe de 52 px pris en compte */
    $$('a[href^="#"]').forEach(a => a.onclick = e => {
      const id = a.getAttribute('href').slice(1), t = id === 'top' ? null : document.getElementById(id);
      e.preventDefault(); window.scrollTo({ top: t ? t.getBoundingClientRect().top + scrollY - 52 : 0, behavior: R ? 'auto' : 'smooth' });
    });

    /* menu : s'opacifie dès qu'on quitte le haut de page */
    const nav = $('#gnav'); const onScroll = () => nav.classList.toggle('solid', scrollY > 8);
    on(window, 'scroll', onScroll, { passive: true }); onScroll();

    /* apparition des titres (une seule fois) */
    let io = null;
    if ('IntersectionObserver' in window && !R) {
      io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
      $$('.rv').forEach(n => io.observe(n));
    } else $$('.rv').forEach(n => n.classList.add('in'));

    /* compteurs */
    let counted = false;
    const nio = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !counted) { counted = true; $$('#nums b').forEach(b => window.CyberLanding ? CyberLanding.counter(b, +b.dataset.n, 1200) : (b.textContent = b.dataset.n)); }
    }), { threshold: .4 }) : null;
    if (nio) nio.observe($('#nums')); else $$('#nums b').forEach(b => b.textContent = b.dataset.n);

    /* matrice des parcours : un clic affiche les 6 cours */
    const T = window.TRACKS || {}, mxd = $('#mxd');
    const showTrack = btn => {
      $$('.mx-c').forEach(b => b.setAttribute('aria-pressed', b === btn));
      const p = btn.dataset.p, s = btn.dataset.s, list = (T[p] || {})[s] || [];
      const pn = PROGS.find(x => x[0] === p)[1], sp = SPECS.find(x => x[0] === s);
      mxd.style.setProperty('--mc', `var(--${sp[2]})`);
      mxd.innerHTML = list.length ? `<h3>${pn} · ${sp[1]}</h3><ol>${list.map(t => `<li>${E(t.replace(/\s*\((BTS|Licence|BUT|Bachelor|Master|BTS SLAM)\)$/, ''))}</li>`).join('')}</ol>` : '';
    };
    $$('.mx-c').forEach(b => b.onclick = () => showTrack(b));
    const first = $('.mx-c'); if (first) showTrack(first);

    /* tarifs (source unique : plans.js côté serveur) */
    if (handlers.plans) handlers.plans().then(d => {
      const fmt = c => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: (d.currency || 'eur').toUpperCase(), maximumFractionDigits: 0 }).format(c / 100);
      $('#plans').innerHTML = d.plans.map(p => `<article class="pcard ${p.popular ? 'popular' : ''}">${p.popular ? '<span class="pop">Le plus choisi</span>' : ''}
        <h3>${E(p.name)}</h3><p class="pdesc">${E(p.description)}</p>
        <div class="pprice">${p.price_cents ? `<b>${fmt(p.price_cents)}</b><span>/ an</span>` : '<b>Sur devis</b>'}</div>
        <ul>${p.features.slice(0, 4).map(f => `<li>${icon('check', 16, 2.2)}<span>${E(f)}</span></li>`).join('')}</ul>
        ${p.contact ? `<button type="button" class="abtn ghost block" data-quote>Demander un devis</button>` : `<button type="button" class="abtn ${p.popular ? '' : 'ghost'} block" data-auth="register">Essai gratuit</button>`}</article>`).join('');
      $$('#plans [data-quote]').forEach(b => b.onclick = () => window.openQuote && openQuote());
      $$('#plans [data-auth]').forEach(b => b.onclick = () => openAuth(b.dataset.auth));
    }).catch(() => { $('#tarifs')?.remove(); $$('.gnav-links a[href="#tarifs"]').forEach(a => a.remove()); });

    /* globe : animé seulement quand il est visible */
    let globeCtl = null, n = 0;
    try {
      globeCtl = CyberLanding.startGlobe($('#globe'), ev => {
        const c = $('#n1'); if (!c) return; n++; c.textContent = (12480 + n).toLocaleString('fr-FR');
        const f = $('#feed'), dv = document.createElement('div');
        dv.innerHTML = `<i></i>${E(ev.from[0])} → ${E(ev.to[0])} · ${E(ev.kind)}`; f.prepend(dv); while (f.children.length > 4) f.lastChild.remove();
      });
    } catch (e) { console.warn('Globe indisponible', e); }
    const gio = globeCtl && 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => globeCtl.pause(!e.isIntersecting)), { rootMargin: '100px' }) : null;
    if (gio) gio.observe($('#menaces'));

    /* démo de quiz */
    let lv = 'lycee', qi = 0, done = false; const card = $('#try');
    function renderTry() {
      const S = window.SAMPLE && SAMPLE[lv]; if (!S) return; const q = S[qi]; done = false; card.dataset.lv = lv;
      card.innerHTML = `<span class="tk">Question ${qi + 1} / ${S.length}</span><h3>${E(q.q)}</h3><div class="opts" role="radiogroup">${q.o.map((o, i) => `<button class="opt" role="radio" aria-checked="false" data-i="${i}"><span class="k">${'ABCDE'[i]}</span><span>${E(o)}</span></button>`).join('')}</div><div class="try-fb" aria-live="polite"></div>
        <div class="try-foot"><button class="abtn sm" id="tnext" disabled>${qi + 1 < S.length ? 'Suivante' : 'Recommencer'}</button></div>`;
      card.querySelectorAll('.opt').forEach(b => b.onclick = () => {
        if (done) return; done = true; const i = +b.dataset.i, ok = i === q.a;
        card.querySelectorAll('.opt').forEach((o, j) => { o.disabled = true; o.setAttribute('aria-checked', j === i); if (j === q.a) o.classList.add('good'); else if (j === i) o.classList.add('bad'); });
        card.querySelector('.try-fb').innerHTML = `<div class="fb ${ok ? 'ok' : 'ko'}">${icon(ok ? 'check' : 'x', 22, 2.2)}<div><strong>${TONE[lv][ok ? 0 : 1]}</strong> ${E(q.e)}</div></div>`;
        card.querySelector('#tnext').disabled = false;
      });
      card.querySelector('#tnext').onclick = () => { qi = (qi + 1) % S.length; renderTry(); };
    }
    $$('.tabs button').forEach(b => b.onclick = () => { $$('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); lv = b.dataset.lv; qi = 0; renderTry(); });
    renderTry();

    /* FAQ */
    $$('.fq button').forEach(b => b.onclick = () => { const f = b.closest('.fq'), open = !f.classList.contains('open'); f.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open)); });

    /* connexion / inscription */
    const dlg = $('#auth');
    function setMode(m) {
      const login = m !== 'register';
      $('#tabL').setAttribute('aria-selected', login); $('#tabR').setAttribute('aria-selected', !login);
      $('#lf').hidden = !login; $('#rf').hidden = login; dlg.dataset.mode = login ? 'login' : 'register';
    }
    function openAuth(m) {
      setMode(m); if (!dlg.open) dlg.showModal();
      setTimeout(() => (m === 'register' ? $('#rf input[type=radio]') : $('#le')).focus(), 30);
    }
    $$('[data-auth]').forEach(b => b.onclick = () => openAuth(b.dataset.auth));
    $$('.seg button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    $('#authX').onclick = () => dlg.close();
    on(dlg, 'click', e => { if (e.target === dlg) dlg.close(); });   // clic sur le fond
    if (/^#(connexion|login)$/.test(location.hash)) openAuth('login');
    if (/^#(inscription|essai)$/.test(location.hash)) openAuth('register');

    $('#lf').onsubmit = async e => { e.preventDefault(); $('#lerr').textContent = ''; try { await handlers.login(Object.fromEntries(new FormData(e.target))); } catch (x) { $('#lerr').textContent = x.message; } };
    $('#forgot').onclick = () => { dlg.close(); window.Account && Account.forgot($('#le').value); };
    if (window.Account && Account.pendingReset()) setTimeout(() => Account.reset(Account.pendingReset()), 300);
    $('#rf').onsubmit = async e => {
      e.preventDefault(); $('#rerr').textContent = ''; const d = Object.fromEntries(new FormData(e.target));
      if (!d.type) { $('#rerr').textContent = 'Choisissez : lycée ou supérieur.'; return; }
      try { await handlers.register(d); } catch (x) { $('#rerr').textContent = x.message; }
    };

    return {
      destroy() {
        io && io.disconnect(); nio && nio.disconnect(); gio && gio.disconnect(); globeCtl && globeCtl.stop();
        if (dlg.open) dlg.close();
        cleanups.forEach(f => f()); document.body.classList.remove('is-landing');
      }
    };
  }
  window.Site = { mount };
})();
