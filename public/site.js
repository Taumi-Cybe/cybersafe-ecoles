// Page d'accueil épurée (palette et rythme inspirés d'apple.com) : quatre sections, un titre et une phrase chacune.
// Connexion et inscription : boutons en haut de page (menu + hero), ouverts dans une fenêtre au centre de l'écran.
(function () {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const PROGS = [['bts', 'BTS', 'Bac+2'], ['licence', 'Licence', 'Bac+3'], ['but', 'BUT', 'Bac+3'], ['bachelor', 'Bachelor', 'Bac+3'], ['master', 'Master', 'Bac+5']];
  const SPECS = [['cyber', 'Cybersécurité', 'Cyber'], ['iadata', 'IA & Data', 'Data'], ['dev', 'Développement & vibe coding', 'Dev']];
  const LEVELS = [{ key: 'lycee', name: 'Lycée' }, { key: 'superieur', name: 'Supérieur' }];

  const field = (id, label, attrs = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" ${attrs}></div>`;

  function authDialog() {
    return `<dialog class="auth" id="auth" aria-labelledby="authT">
      <button type="button" class="auth-x" id="authX" aria-label="Fermer">${icon('x', 20, 2)}</button>
      <div class="seg" role="tablist" aria-label="Choisir">
        <button role="tab" id="tabL" aria-controls="lf" data-mode="login">Connexion</button>
        <button role="tab" id="tabR" aria-controls="rf" data-mode="register">Inscription</button></div>
      <form id="lf" role="tabpanel" aria-labelledby="tabL" novalidate>
        <h2 class="auth-t" id="authT">Se connecter</h2>
        ${field('le', 'Identifiant ou e-mail', 'type="text" name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required')}
        ${field('lp', 'Mot de passe', 'type="password" name="password" autocomplete="current-password" required')}
        <div class="err" id="lerr" role="alert"></div>
        <button class="abtn block">Se connecter</button>
        <button type="button" class="link-btn" id="forgot">Mot de passe oublié ?</button></form>
      <form id="rf" role="tabpanel" aria-labelledby="tabR" novalidate hidden>
        <h2 class="auth-t">Inscrire l'établissement</h2>
        <p class="auth-s">30 jours gratuits, sans carte bancaire.</p>
        <fieldset class="lp-type"><legend>Type</legend>
          <label><input type="radio" name="type" value="lycee"><span><b>Lycée</b></span></label>
          <label><input type="radio" name="type" value="superieur"><span><b>Supérieur</b></span></label></fieldset>
        ${field('rs', 'Établissement', 'name="school" required')}
        ${field('rn', 'Votre nom', 'name="name" autocomplete="name" required')}
        ${field('re', 'E-mail', 'type="email" name="email" autocomplete="email" required')}
        ${field('rp', 'Mot de passe (8 caractères min.)', 'type="password" name="password" autocomplete="new-password" minlength="8" required')}
        <div class="err" id="rerr" role="alert"></div>
        <button class="abtn block">Créer le compte</button></form>
    </dialog>`;
  }

  function markup() {
    const T = window.TRACKS || {};
    return `<div class="site" id="site">
    <nav class="gnav" aria-label="Menu principal"><div class="gnav-in">
      <a class="gnav-brand" href="#top">${icon('shield-check', 18, 2)}<span>CyberSafe</span></a>
      <div class="gnav-links"><a href="#parcours">Parcours</a><a href="#demo">Essayer</a><a href="#tarifs">Tarifs</a></div>
      <div class="gnav-act"><button class="gnav-login" data-auth="login">Connexion</button><button class="abtn sm" data-auth="register">Inscription</button></div>
    </div></nav>

    <header class="a-hero" id="top">
      <h1 class="hero-t">Apprenez-leur<br>à se protéger.</h1>
      <p class="hero-s">La cybersécurité, prête à enseigner.</p>
      <div class="hero-act">
        <button class="abtn lg" data-auth="register">Inscrire mon établissement</button>
        <button class="abtn lg ghost" data-auth="login">Se connecter</button>
      </div>
      <p class="hero-note">30 jours gratuits · sans carte bancaire</p>
    </header>

    <section class="sec mist" id="parcours">
      <h2 class="big rv">Une formation.<br><span class="soft">Ses propres cours.</span></h2>
      <p class="sub rv">Cyber, IA & Data ou Dev : chacun ne voit que sa formation.</p>
      <div class="matrix rv" role="grid" aria-label="Parcours du supérieur">
        <div class="mx-row mx-head" role="row"><span></span>${SPECS.map(([, n, s]) => `<span role="columnheader"><span class="l">${n}</span><span class="s">${s}</span></span>`).join('')}</div>
        ${PROGS.map(([p, pn, lv]) => `<div class="mx-row" role="row"><span class="mx-p" role="rowheader">${pn}<small>${lv}</small></span>${SPECS.map(([s, sn]) => `<button role="gridcell" class="mx-c" data-p="${p}" data-s="${s}" aria-label="${pn} ${sn}">${((T[p] || {})[s] || []).length || 6} cours</button>`).join('')}</div>`).join('')}
      </div>
      <div class="mx-detail" id="mxd" aria-live="polite"></div>
    </section>

    <section class="sec" id="demo">
      <h2 class="big rv">Essayez.</h2>
      <div class="tabs" role="tablist" aria-label="Niveau">${LEVELS.map((l, i) => `<button role="tab" data-lv="${l.key}" aria-selected="${i === 0}">${l.name}</button>`).join('')}</div>
      <div class="try-card" id="try" data-lv="lycee"></div>
    </section>

    <section class="sec mist" id="tarifs">
      <h2 class="big rv">Un prix.<br><span class="soft">Tout l'établissement.</span></h2>
      <div class="pgrid" id="plans" aria-live="polite"></div>
    </section>

    <section class="sec final" id="start">
      <h2 class="big rv">Prêt ?</h2>
      <div class="hero-act"><button class="abtn lg" data-auth="register">Inscrire mon établissement</button><button class="abtn lg ghost" data-auth="login">Se connecter</button></div>
      <footer class="sfoot"><span>© 2026 CyberSafe Écoles</span><span class="sfoot-l"><a href="/legal.html#mentions">Mentions légales</a><a href="/legal.html#cgv">CGV</a><a href="/legal.html#confidentialite">Confidentialité</a></span></footer>
    </section>
    ${authDialog()}
  </div>`;
  }

  function mount(app, handlers) {
    document.body.classList.add('is-landing');
    app.innerHTML = markup();
    const $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
    fetch('/api/legal').then(r => r.ok ? r.json() : null).then(L => { const el = $('.sfoot span'); if (L && el) el.textContent = `© ${L.copyrightYears || 2026} ${L.copyright || 'CyberSafe Écoles'}`; }).catch(() => {});
    const R = reduce();

    $$('a[href^="#"]').forEach(a => a.onclick = e => {
      const id = a.getAttribute('href').slice(1), t = id === 'top' ? null : document.getElementById(id);
      e.preventDefault(); window.scrollTo({ top: t ? t.getBoundingClientRect().top + scrollY - 48 : 0, behavior: R ? 'auto' : 'smooth' });
    });

    let io = null;
    if ('IntersectionObserver' in window && !R) {
      io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
      $$('.rv').forEach(n => io.observe(n));
    } else $$('.rv').forEach(n => n.classList.add('in'));

    /* parcours : un clic affiche les 6 cours */
    const T = window.TRACKS || {}, mxd = $('#mxd');
    const showTrack = btn => {
      $$('.mx-c').forEach(b => b.setAttribute('aria-pressed', b === btn));
      const p = btn.dataset.p, s = btn.dataset.s, list = (T[p] || {})[s] || [];
      mxd.innerHTML = list.length ? `<h3>${PROGS.find(x => x[0] === p)[1]} · ${SPECS.find(x => x[0] === s)[1]}</h3><ol>${list.map(t => `<li>${E(t.replace(/\s*\((BTS|Licence|BUT|Bachelor|Master|BTS SLAM)\)$/, ''))}</li>`).join('')}</ol>` : '';
    };
    $$('.mx-c').forEach(b => b.onclick = () => showTrack(b));
    if ($('.mx-c')) showTrack($('.mx-c'));

    /* tarifs */
    if (handlers.plans) handlers.plans().then(d => {
      const fmt = c => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: (d.currency || 'eur').toUpperCase(), maximumFractionDigits: 0 }).format(c / 100);
      $('#plans').innerHTML = d.plans.map(p => `<article class="pcard ${p.popular ? 'popular' : ''}">
        <h3>${E(p.name)}</h3>
        <div class="pprice">${p.price_cents ? `<b>${fmt(p.price_cents)}</b><span>/ an</span>` : '<b>Sur devis</b>'}</div>
        <ul>${p.features.slice(0, 2).map(f => `<li>${E(f)}</li>`).join('')}</ul>
        ${p.contact ? `<button type="button" class="abtn ghost block" data-quote>Demander un devis</button>` : `<button type="button" class="abtn ${p.popular ? '' : 'ghost'} block" data-auth="register">Essai gratuit</button>`}</article>`).join('');
      $$('#plans [data-quote]').forEach(b => b.onclick = () => window.openQuote && openQuote());
      $$('#plans [data-auth]').forEach(b => b.onclick = () => openAuth(b.dataset.auth));
    }).catch(() => { $('#tarifs')?.remove(); $$('.gnav-links a[href="#tarifs"]').forEach(a => a.remove()); });

    /* démo de quiz */
    let lv = 'lycee', qi = 0, done = false; const card = $('#try');
    function renderTry() {
      const S = window.SAMPLE && SAMPLE[lv]; if (!S) return; const q = S[qi]; done = false; card.dataset.lv = lv;
      card.innerHTML = `<h3>${E(q.q)}</h3><div class="opts" role="radiogroup">${q.o.map((o, i) => `<button class="opt" role="radio" aria-checked="false" data-i="${i}"><span class="k">${'ABCDE'[i]}</span><span>${E(o)}</span></button>`).join('')}</div><div class="try-fb" aria-live="polite"></div>
        <div class="try-foot"><span>${qi + 1} / ${S.length}</span><button class="abtn sm" id="tnext" disabled>${qi + 1 < S.length ? 'Suivante' : 'Recommencer'}</button></div>`;
      card.querySelectorAll('.opt').forEach(b => b.onclick = () => {
        if (done) return; done = true; const i = +b.dataset.i, ok = i === q.a;
        card.querySelectorAll('.opt').forEach((o, j) => { o.disabled = true; o.setAttribute('aria-checked', j === i); if (j === q.a) o.classList.add('good'); else if (j === i) o.classList.add('bad'); });
        card.querySelector('.try-fb').innerHTML = `<div class="fb ${ok ? 'ok' : 'ko'}">${icon(ok ? 'check' : 'x', 22, 2.2)}<div>${E(q.e)}</div></div>`;
        card.querySelector('#tnext').disabled = false;
      });
      card.querySelector('#tnext').onclick = () => { qi = (qi + 1) % S.length; renderTry(); };
    }
    $$('.tabs button').forEach(b => b.onclick = () => { $$('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); lv = b.dataset.lv; qi = 0; renderTry(); });
    renderTry();

    /* connexion / inscription */
    const dlg = $('#auth');
    function setMode(m) {
      const login = m !== 'register';
      $('#tabL').setAttribute('aria-selected', login); $('#tabR').setAttribute('aria-selected', !login);
      $('#lf').hidden = !login; $('#rf').hidden = login;
    }
    function openAuth(m) {
      setMode(m); if (!dlg.open) dlg.showModal();
      setTimeout(() => (m === 'register' ? $('#rf input[type=radio]') : $('#le')).focus(), 30);
    }
    $$('[data-auth]').forEach(b => b.onclick = () => openAuth(b.dataset.auth));
    $$('.seg button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    $('#authX').onclick = () => dlg.close();
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    if (/^#(connexion|login)$/.test(location.hash) || /^\/connexion\/?$/.test(location.pathname)) openAuth('login');
    if (/^#(inscription|essai)$/.test(location.hash) || /^\/inscription\/?$/.test(location.pathname)) openAuth('register');

    $('#lf').onsubmit = async e => { e.preventDefault(); $('#lerr').textContent = ''; try { await handlers.login(Object.fromEntries(new FormData(e.target))); } catch (x) { $('#lerr').textContent = x.message; } };
    $('#forgot').onclick = () => { dlg.close(); window.Account && Account.forgot($('#le').value); };
    if (window.Account && Account.pendingReset()) setTimeout(() => Account.reset(Account.pendingReset()), 300);
    $('#rf').onsubmit = async e => {
      e.preventDefault(); $('#rerr').textContent = ''; const d = Object.fromEntries(new FormData(e.target));
      if (!d.type) { $('#rerr').textContent = 'Choisissez : lycée ou supérieur.'; return; }
      try { await handlers.register(d); } catch (x) { $('#rerr').textContent = x.message; }
    };

    return { destroy() { io && io.disconnect(); if (dlg.open) dlg.close(); document.body.classList.remove('is-landing'); } };
  }
  window.Site = { mount };
})();
