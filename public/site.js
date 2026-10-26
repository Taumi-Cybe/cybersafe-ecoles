// Page d'accueil « défilement narratif » : hero épinglé + circuit animé, sections qui se recouvrent,
// texte révélé au scroll, cartes interactives, globe en points, démo de quiz, FAQ, appel final.
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const LEVELS = [
    { key: 'lycee', icon: 'users', name: 'Lycée', range: '2nde – Terminale, lycées pro', pitch: 'Culture informatique et bons réflexes : réseaux, Web, cloud, programmation.' },
    { key: 'superieur', icon: 'graduation-cap', name: 'Université / Supérieur', range: 'BTS, BUT, licence, écoles', pitch: 'De vrais cours de niveau licence, avec schémas et exercices corrigés.' }
  ];
  const TONE = { lycee: ['Correct.', 'Incorrect :'], superieur: ['Correct.', 'Réponse inexacte :'] };
  const FAQ = [
    ['Pourquoi choisir « Lycée » ou « Université » à l\'inscription ?', 'Parce que les besoins sont différents. Un lycée reçoit des cours de culture informatique et de sensibilisation ; un établissement du supérieur reçoit des cours de niveau licence (réseaux, infrastructure, cloud, cryptographie, sécurité web…). Ce choix fixe les cours, les devoirs, le quiz final et les défis de toutes vos classes.'],
    ['À qui s\'adresse CyberSafe Écoles ?', 'Aux lycées (généraux, technologiques et professionnels), aux universités, aux écoles supérieures et aux centres de formation. L\'établissement s\'abonne ; les enseignants et les élèves utilisent ensuite la plateforme avec leurs propres comptes.'],
    ['Comment fonctionne l\'abonnement ?', 'L\'inscription ouvre un essai gratuit, sans carte bancaire. Ensuite, l\'établissement choisit une formule annuelle et règle en ligne par carte, via Stripe. Les élèves n\'ont rien à payer, et l\'abonnement se gère (factures, arrêt) depuis l\'espace de l\'établissement.'],
    ['Quelles données sont conservées sur les élèves ?', 'Seulement ce qui sert au suivi : nom, classe, identifiant de connexion et résultats aux quiz. Aucune publicité, aucune revente. L\'établissement peut supprimer un compte et ses résultats à tout moment.'],
    ['Les cours sont-ils vraiment adaptés à chaque âge ?', 'Oui. Chaque niveau a ses propres modules, son vocabulaire, sa taille de texte et sa mise en page. Un lycéen et un étudiant en licence ne voient pas la même chose.'],
    ['Comment un enseignant suit-il la progression ?', 'Depuis un tableau de bord : avancement et score moyen par classe, puis par élève.'],
    ['Les cours peuvent-ils être écoutés ?', 'Oui. Un bouton lit la leçon à voix haute grâce à la synthèse vocale du navigateur, et la taille du texte se règle en un clic. La qualité de la voix dépend de l\'appareil.'],
    ['Les attaques du globe sont-elles réelles ?', 'Non. C\'est une simulation pédagogique : les adresses IP et les attaques affichées sont fictives.']
  ];

  const words = (t, start = 0, cls = 'w') => t.split(' ').map((w, i) => `<span class="${cls}" style="--i:${start + i}">${w}</span>`).join(' ');
  const inner = n => (window.ICONS && ICONS[n]) || '';
  const nsvg = (n, x, y, s, extra = '') => `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner(n)}</svg>`;

  function circuit() {
    const P = { A: 'M435,125 H330 V70 H182', B: 'M435,175 H280 V235 H122', C: 'M565,125 H670 V70 H818', D: 'M565,175 H720 V235 H878' };
    const rev = p => { const pts = p.replace(/[MHV]/g, ' $& ').trim().split(/\s+/); return p; };
    const nodes = [['A', 150, 70, 'users', 'Lycée général'], ['B', 90, 235, 'school', 'Lycée pro'], ['C', 850, 70, 'graduation-cap', 'Université'], ['D', 910, 235, 'puzzle', 'Écoles supérieures']];
    const pulses = reduce() ? '' : Object.entries(P).map(([k, d], i) =>
      [0, 1].map(j => `<g><animateMotion dur="${3.2 + i * .25}s" begin="${(j * 1.7 + i * .35).toFixed(2)}s" repeatCount="indefinite" path="${d}" ${(k === 'A' || k === 'D') ? 'keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ''}/><circle r="8" fill="rgba(255,255,255,.28)"/><circle r="3.2" fill="#f0f0f0"/></g>`).join('')).join('');
    return `<svg viewBox="0 0 1000 300" role="img" aria-label="Schéma : CyberSafe relie lycées et universités">
      <defs><filter id="gl" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <radialGradient id="cg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="rgba(255,255,255,.35)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></radialGradient></defs>
      <circle cx="500" cy="150" r="150" fill="url(#cg)"/>
      <path class="trace faint" d="M500,215 V290 H380"/><path class="trace faint" d="M500,85 V10 H640"/><path class="trace faint" d="M435,150 H230 V120 H40"/><path class="trace faint" d="M565,150 H770 V180 H965"/>
      ${Object.values(P).map(d => `<path class="trace" d="${d}"/>`).join('')}
      <circle class="ring-core" cx="500" cy="150" r="66"/>
      <g class="chip-core"><rect x="435" y="85" width="130" height="130" rx="28"/>
        <g style="color:#ffffff">${nsvg('shield-check', 468, 118, 64)}</g></g>
      ${nodes.map((n, i) => `<g class="node" style="--nc:${['#6f93ff', '#a983ff', '#ffb44f', '#3fd69a', '#ff6fb0'][i % 5]}"><rect x="${n[1] - 32}" y="${n[2] - 32}" width="64" height="64" rx="18"/><g style="color:var(--nc)">${nsvg(n[3], n[1] - 14, n[2] - 14, 28)}</g><text class="lbl" x="${n[1]}" y="${n[2] + 54}" text-anchor="middle">${n[4]}</text></g>`).join('')}
      ${pulses}</svg>`;
  }

  // Carte d'un parcours : nombre de cours en grand, chiffres clés, et la liste complète des cours (dépliable).
  const SHOWN = 6;
  function levelCard(l, i, titles, st) {
    const li = t => `<li>${icon('check', 16, 2.2)}<span>${E(t)}</span></li>`;
    const h = st ? Math.round(st.minutes / 60) : 0;
    return `<article class="lvcard rv" style="--d:${i * 80}ms" data-level="${l.key}"><div class="lv-head"><span class="ic-box">${icon(l.icon, 24)}</span>
        <p class="lv-count"><b>${titles.length}</b><span>cours</span></p></div>
      <h3>${l.name}</h3><small>${l.range}</small><p class="lv-pitch">${l.pitch}</p>
      ${st ? `<ul class="lv-stats" aria-label="Contenu du parcours ${E(l.name)}"><li><b>${st.pages}</b> pages de cours</li><li><b>${st.exercises}</b> exercices corrigés</li><li><b>${st.questions}</b> questions de quiz</li><li>environ <b>${h} h</b> de cours</li></ul>` : ''}
      <ul class="lv-list">${titles.slice(0, SHOWN).map(li).join('')}</ul>
      ${titles.length > SHOWN ? `<details class="lv-all"><summary>Voir les ${titles.length} cours</summary><ul class="lv-list">${titles.slice(SHOWN).map(li).join('')}</ul></details>` : ''}</article>`;
  }

  const field = (id, label, attrs = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" ${attrs}></div>`;

  function markup() {
    const mods = window.LEVEL_MODULES || {};
    const nMods = Object.values(mods).reduce((a, l) => a + l.length, 0);
    return `<div class="site" id="site">
    <nav class="snav" id="snav"><div class="snav-in">
      <a class="snav-brand" href="#top">${icon('shield-check', 22, 2)} CyberSafe <span>Écoles</span></a>
      <div class="snav-links"><a href="#features">Fonctionnalités</a><a href="#demo">Essayer</a><a href="#levels">Parcours</a><a href="#pricing">Tarifs</a><a href="#faq">FAQ</a></div>
      <a class="snav-login" href="#start">Connexion</a>
      <a class="sbtn2 white sm mag" href="#start"><span class="long">Inscrire mon établissement</span><span class="short">S'inscrire</span></a>
    </div></nav>

    <header class="s-hero" id="top"><div class="hero-bg"><div class="hero-grid"></div><div class="beam"></div><div class="beam core"></div><div class="hero-glow"></div></div>
      <div class="hero-inner" id="heroInner" style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;will-change:transform,opacity">
        <div class="hero-copy"><span class="chip-s"><i class="dot"></i> Sensibilisation à la cybersécurité · du lycée à l\'université</span>
          <h1>${words('La cybersécurité,', 0)} <em>${words('expliquée aux élèves.', 2)}</em></h1>
          <p class="lead">Des parcours adaptés à chaque âge, un suivi clair pour les enseignants, et un abonnement annuel pour tout l'établissement.</p>
          <div class="hero-cta"><a class="sbtn2 white mag" href="#start">Inscrire mon établissement ${icon('arrow-right', 18, 2)}</a><a class="sbtn2 ghost mag" href="#demo">Essayer un quiz</a></div></div>
        <div class="circuit" id="circuit">${circuit()}</div>
      </div>
      <div class="scroll-hint"><span>Défiler</span><i></i></div></header>

    <div class="stack">
      <section class="panel light s-statement" id="why"><div class="wrap">
        <span class="chip-s rv"><i class="dot"></i> Pourquoi CyberSafe</span>
        <h2 class="rw" id="rw1">Les élèves vivent en ligne bien avant de savoir s'y protéger. CyberSafe Écoles transforme les bons réflexes en habitudes, avec des cours qui parlent à chaque âge.</h2>
        <div class="nums" id="nums"><div class="rv"><b data-n="${Object.keys(mods).length || 2}">0</b><span>parcours : lycée et université / supérieur</span></div><div class="rv" style="--d:100ms"><b data-n="${nMods || 8}">0</b><span>modules de cours</span></div><div class="rv" style="--d:200ms"><b data-n="${(nMods || 8) * 4}">0</b><span>questions avec correction expliquée</span></div></div>
      </div></section>

      <section class="panel dark" id="features"><div class="wrap">
        <div class="s-title rv"><span class="chip-s"><i class="dot"></i> Fonctionnalités</span><h2>Tout pour enseigner les bons réflexes</h2><p>Une plateforme pensée pour les élèves comme pour ceux qui les accompagnent.</p></div>
        <div class="bento" id="bento">
          <article class="bcard wide rv"><div class="vis"><div class="mq"><div class="mq-q">« Ton compte sera bloqué dans 1 h, clique ici. » C'est probablement…</div><div class="mq-o"><i>A</i>Un message officiel</div><div class="mq-o pick"><i>B</i>Du phishing</div><div class="mq-o"><i>C</i>Un message de ton prof</div><div class="mq-fb">Exact : l'urgence est une technique classique du phishing.</div></div></div>
            <h3>Des quiz avec correction immédiate</h3><p>Chaque réponse est expliquée, pour que l'élève comprenne pourquoi, pas seulement s'il a juste.</p></article>
          <article class="bcard rv" style="--d:80ms"><div class="vis"><div class="lvbars">${LEVELS.map((l, i) => `<div>${l.name}<i style="--w:${[88, 76][i]}%"></i></div>`).join('')}</div></div>
            <h3>Un parcours par niveau</h3><p>Contenu, ton et présentation changent avec l'âge.</p></article>
          <article class="bcard rv"><div class="vis"><div class="eq" aria-hidden="true">${Array.from({ length: 16 }, (_, i) => `<i style="animation-delay:${(-i * .13).toFixed(2)}s;animation-duration:${(0.8 + (i % 5) * .13).toFixed(2)}s"></i>`).join('')}</div></div>
            <h3>Lecture à voix haute</h3><p>Chaque leçon peut être écoutée, pour apprendre autrement.</p></article>
          <article class="bcard rv" style="--d:80ms"><div class="vis"><div class="mt"><div>Seconde 3<i style="--w:82%"></i><b>82%</b></div><div>Terminale B<i style="--w:64%"></i><b>64%</b></div><div>Licence 1<i style="--w:91%"></i><b>91%</b></div></div></div>
            <h3>Suivi pour les enseignants</h3><p>Avancement et scores par classe, en un coup d'œil.</p></article>
          <article class="bcard rv" style="--d:160ms"><div class="vis"><div class="az"><button id="azm" aria-label="Réduire le texte">A−</button><button id="azp" aria-label="Agrandir le texte">A+</button></div><p id="azs">Un texte que chacun règle à sa taille.</p></div>
            <h3>Lisible par tous</h3><p>Essayez : la taille se règle en un clic.</p></article>
        </div></div></section>

      <section class="s-globe" id="globe-sec"><div class="globe-pin" id="globePin">
        <div class="globe-head"><div style="position:relative;min-height:12em"><div id="gh1"><span class="chip-s"><i class="dot"></i> Simulation pédagogique</span><h2>Les menaces n'ont pas de frontières</h2><p>Chaque seconde, des attaques traversent le monde. Les élèves en sont déjà la cible.</p></div>
          <div class="gh2" id="gh2"><span class="chip-s"><i class="dot"></i> Les bons réflexes</span><h2>Les bons réflexes commencent à l'école</h2><p>Reconnaître un faux message, protéger un mot de passe : cela s'apprend.</p></div></div></div>
        <div class="globe-stage" id="gstage"><div id="globe" role="img" aria-label="Globe 3D de cybermenaces simulées"></div></div>
        <div class="globe-foot"><div><div class="feed" id="feed" aria-hidden="true"></div></div><div class="gstats"><b id="n1">0</b><span>menaces simulées</span><div class="gnote">Données fictives, à but pédagogique</div></div></div>
      </div></section>

      <section class="panel light" id="demo"><div class="wrap">
        <div class="s-title rv"><span class="chip-s"><i class="dot"></i> Essayer</span><h2>Une vraie question de cours</h2><p>Choisissez un niveau : le contenu, le ton et la mise en page s'adaptent.</p></div>
        <div class="tabs rv" role="tablist" aria-label="Niveau">${LEVELS.map((l, i) => `<button role="tab" data-lv="${l.key}" aria-selected="${i === 0}">${l.name}</button>`).join('')}</div>
        <div class="try-card rv" id="try" data-lv="lycee"></div>
        <p class="try-note">Extrait de la plateforme : chaque cours complet comprend une introduction, des pages illustrées de schémas, des exercices corrigés et un quiz.</p>
        <div id="levels" class="lvgrid">${LEVELS.map((l, i) => levelCard(l, i, mods[l.key] || [], (window.LEVEL_STATS || {})[l.key])).join('')}</div>
      </div></section>

      <section class="panel dark" id="pricing"><div class="wrap">
        <div class="s-title rv"><span class="chip-s"><i class="dot"></i> Tarifs</span><h2>Un abonnement annuel, simple et clair</h2><p id="pnote">Essai gratuit à l'inscription, sans carte bancaire.</p></div>
        <div class="pgrid" id="plans" aria-live="polite"></div>
      </div></section>

      <section class="panel dark" id="faq"><div class="wrap">
        <div class="s-title rv"><span class="chip-s"><i class="dot"></i> FAQ</span><h2>Questions fréquentes</h2></div>
        <div class="faq">${FAQ.map((f, i) => `<div class="fq rv" style="--d:${i * 50}ms"><button aria-expanded="false" aria-controls="fa${i}" id="fq${i}">${E(f[0])}<span class="chev">${icon('chevron-down', 22, 2)}</span></button><div class="ans" id="fa${i}" role="region" aria-labelledby="fq${i}"><div><p>${E(f[1])}</p></div></div></div>`).join('')}</div>
      </div></section>

      <section class="s-cta" id="start"><div class="cta-glow"></div>
        <div class="cta-card rv"><h2>Prêt à protéger vos élèves ?</h2><p>Inscrivez votre établissement ou connectez-vous à votre espace.</p>
          <div class="grid2">
            <form id="lf" novalidate><h3>Connexion</h3>${field('le', 'Identifiant ou e-mail', 'type="text" name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required')}${field('lp', 'Mot de passe', 'type="password" name="password" autocomplete="current-password" required')}<div class="err" id="lerr" role="alert"></div><button class="btn block">Se connecter</button><button type="button" class="link-btn" id="forgot">Mot de passe oublié ?</button></form>
            <form id="rf" novalidate><h3>Inscrire un établissement</h3>
              <fieldset class="lp-type"><legend>Type d'établissement</legend>
                <label><input type="radio" name="type" value="lycee"><span>${icon('school', 20, 1.9)}<b>Lycée</b><small>Culture informatique et sensibilisation</small></span></label>
                <label><input type="radio" name="type" value="superieur"><span>${icon('graduation-cap', 20, 1.9)}<b>Université / Supérieur</b><small>Cours de niveau licence</small></span></label></fieldset>
              ${field('rs', 'Nom de l\'établissement', 'name="school" required')}${field('rn', 'Votre nom', 'name="name" autocomplete="name" required')}${field('re', 'Adresse e-mail', 'type="email" name="email" autocomplete="email" required')}${field('rp', 'Mot de passe (8 caractères minimum)', 'type="password" name="password" autocomplete="new-password" minlength="8" required')}<div class="err" id="rerr" role="alert"></div><button class="btn block">Créer le compte</button></form>
          </div></div>
        <div class="foot"><span class="brand" style="display:flex;gap:8px;align-items:center">${icon('shield-check', 20, 2)} CyberSafe Écoles</span><span class="foot-links"><a href="/legal.html#mentions">Mentions légales</a><a href="/legal.html#cgv">CGV</a><a href="/legal.html#confidentialite">Confidentialité</a><span>Adresses IP et attaques affichées : fictives.</span></span><p class="foot-copy" id="fcopy">© 2026 CyberSafe Écoles. Tous droits réservés.</p></div>
      </section>
    </div></div>`;
  }

  function mount(app, handlers) {
    document.body.classList.add('is-landing');
    app.innerHTML = markup();
    // Mention de droits d'auteur : titulaire et années configurés sur le serveur (COPYRIGHT_HOLDER ou COMPANY_NAME).
    fetch('/api/legal').then(r => r.ok ? r.json() : null).then(L => { const el = document.getElementById('fcopy'); if (L && el) el.textContent = `© ${L.copyrightYears || 2026} ${L.copyright || 'CyberSafe Écoles'}. Tous droits réservés.`; }).catch(() => {});
    const $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
    const cleanups = []; const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); cleanups.push(() => t.removeEventListener(ev, fn, o)); };
    const R = reduce();

    /* défilement fluide */
    let lenis = null, rafId = 0;
    if (window.Lenis && !R) {
      lenis = new Lenis({ duration: 0.95, smoothWheel: true, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
      lenis.on('scroll', () => update());
      const loop = t => { lenis.raf(t); rafId = requestAnimationFrame(loop); }; rafId = requestAnimationFrame(loop);
    } else { let tk = false; on(window, 'scroll', () => { if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; update(); }); } }, { passive: true }); }
    const scrollY_ = () => lenis ? lenis.scroll : window.scrollY;
    $$('a[href^="#"]').forEach(a => a.onclick = e => {
      const id = a.getAttribute('href').slice(1); const t = id === 'top' ? document.body : document.getElementById(id); if (!t) return;
      e.preventDefault(); const y = id === 'top' ? 0 : t.getBoundingClientRect().top + window.scrollY + (id === 'start' ? 0 : 20);
      lenis ? lenis.scrollTo(y, { duration: 1.5 }) : window.scrollTo({ top: y, behavior: R ? 'auto' : 'smooth' });
    });

    /* texte révélé mot à mot */
    $$('.rw').forEach(el => { el.innerHTML = el.textContent.split(' ').map(w => `<span class="word">${E(w)}</span>`).join(' '); });
    const rws = $$('.rw').map(el => ({ el, ws: [...el.querySelectorAll('.word')] }));

    /* éléments qui apparaissent */
    let io = null;
    if ('IntersectionObserver' in window && !R) {
      io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
      $$('.rv').forEach(n => io.observe(n));
    } else $$('.rv').forEach(n => n.classList.add('in'));
    /* tarifs (source unique : plans.js côté serveur) */
    if (handlers.plans) handlers.plans().then(d => {
      const fmt = c => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: (d.currency || 'eur').toUpperCase(), maximumFractionDigits: 0 }).format(c / 100);
      if (d.note) $('#pnote').textContent = d.note;
      $('#plans').innerHTML = d.plans.map((p, i) => `<article class="pcard rv ${p.popular ? 'popular' : ''}" style="--d:${i * 80}ms">${p.popular ? '<span class="pop">Le plus choisi</span>' : ''}
        <h3>${E(p.name)}</h3><p class="pdesc">${E(p.description)}</p>
        <div class="pprice">${p.price_cents ? `<b>${fmt(p.price_cents)}</b><span>par an</span>` : '<b>Sur devis</b>'}</div>
        <ul>${p.features.map(f => `<li>${icon('check', 16, 2.2)}<span>${E(f)}</span></li>`).join('')}</ul>
        ${p.contact ? `<button type="button" class="sbtn2 ghost block" data-quote>Demander un devis</button>` : `<a class="sbtn2 ${p.popular ? 'white' : 'ghost'} block" href="#start">Commencer l'essai gratuit</a>`}</article>`).join('');
      $$('#plans [data-quote]').forEach(b => b.onclick = () => window.openQuote && openQuote());
      $$('#plans a[href^="#"]').forEach(a => a.onclick = e => { e.preventDefault(); const t = document.getElementById('start'); lenis ? lenis.scrollTo(t.getBoundingClientRect().top + window.scrollY, { duration: 1.5 }) : t.scrollIntoView({ behavior: R ? 'auto' : 'smooth' }); });
      $$('#plans .rv').forEach(n => io ? io.observe(n) : n.classList.add('in'));
    }).catch(() => { $('#pricing')?.remove(); $$('.snav-links a[href="#pricing"]').forEach(a => a.remove()); });

    let counted = false;
    const nio = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !counted) { counted = true; $$('#nums b').forEach(b => CyberLanding.counter(b, +b.dataset.n, 1400)); }
    }), { threshold: .4 }) : null;
    if (nio) nio.observe($('#nums')); else $$('#nums b').forEach(b => b.textContent = b.dataset.n);

    /* globe */
    let globeCtl = null, n = 0;
    try {
      globeCtl = CyberLanding.startGlobe($('#globe'), ev => {
        const c = $('#n1'); if (!c) return; n++; c.textContent = (12480 + n).toLocaleString('fr-FR');
        const f = $('#feed'), d = document.createElement('div');
        d.innerHTML = `<i></i>${ev.ip} · ${E(ev.from[0])} → ${E(ev.to[0])} · ${ev.kind}`; f.prepend(d); while (f.children.length > 6) f.lastChild.remove();
      });
    } catch (e) { console.warn('Globe indisponible', e); }

    /* mise à jour au scroll */
    const nav = $('#snav'), heroInner = $('#heroInner'), hint = $('.scroll-hint'), gsec = $('#globe-sec'), gstage = $('#gstage'), gh1 = $('#gh1'), gh2 = $('#gh2');
    let globeOn = true;
    const hero0 = $('.s-hero');
    let heroOff = false;
    function update() {
      // 1) toutes les lectures de mise en page d'abord (évite les recalculs forcés), 2) puis les écritures
      const y = scrollY_(), vh = innerHeight;
      const g = gsec.getBoundingClientRect();
      const rects = rws.map(({ el }) => el.getBoundingClientRect());
      const hp = clamp(y / (vh * .85));
      nav.classList.toggle('compact', y > 70);
      if (!R) { heroInner.style.transform = `translateY(${-hp * 60}px) scale(${1 - hp * .07})`; heroInner.style.opacity = String(1 - hp * 1.15); hint.style.opacity = String(Math.max(0, 1 - hp * 6)); }
      // le hero reste épinglé sous les sections suivantes : une fois recouvert, on arrête de le peindre
      const covered = y > vh * 1.1; if (covered !== heroOff) { heroOff = covered; hero0.classList.toggle('off', covered); }
      rws.forEach(({ ws }, n) => { const r = rects[n]; if (r.top > vh * 1.1 || r.bottom < -vh * .2) { if (r.top > vh * 1.1 && !ws.some(w => w.classList.contains('lit'))) return; } const p = R ? 1 : clamp((vh * .86 - r.top) / (vh * .52)); const k = Math.round(p * ws.length * 1.1); ws.forEach((w, i) => { const lit = i < k; if (w.classList.contains('lit') !== lit) w.classList.toggle('lit', lit); }); });
      const gp = clamp(-g.top / (g.height - vh));
      gstage.style.setProperty('--p', gp.toFixed(4));
      gh1.style.opacity = String(1 - smooth(clamp((gp - .08) / .16))); gh1.style.transform = `translateY(${-smooth(clamp((gp - .06) / .22)) * 28}px)`;
      gh2.style.opacity = String(smooth(clamp((gp - .5) / .22))); gh2.style.transform = `translateY(${(1 - smooth(clamp((gp - .5) / .25))) * 24}px)`;
      const vis = g.bottom > -100 && g.top < vh + 100; if (vis !== globeOn && globeCtl) { globeOn = vis; globeCtl.pause(!vis); }
    }
    on(window, 'resize', update); update();

    /* parallaxe du hero, cartes lumineuses, boutons magnétiques */
    const hero = $('.s-hero');
    if (!R) {
      on(hero, 'pointermove', e => { const r = hero.getBoundingClientRect(); hero.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5) * 2); hero.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5) * 2); });
      $$('.mag').forEach(b => { on(b, 'pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px,${(e.clientY - r.top - r.height / 2) * .28}px)`; }); on(b, 'pointerleave', () => b.style.transform = ''); });
    }
    $$('.bcard').forEach(c => on(c, 'pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }));
    /* texte réglable */
    let az = 1.1; const azs = $('#azs'); const setAz = v => { az = clamp(v, .85, 1.7); azs.style.fontSize = az + 'rem'; };
    $('#azm').onclick = () => setAz(az - .15); $('#azp').onclick = () => setAz(az + .15);

    /* démo de quiz */
    let lv = 'lycee', qi = 0, done = false; const card = $('#try');
    function renderTry() {
      const S = window.SAMPLE && SAMPLE[lv]; if (!S) return; const q = S[qi]; done = false; card.dataset.lv = lv;
      card.innerHTML = `<span class="tk">Question ${qi + 1} sur ${S.length}</span><h3>${E(q.q)}</h3><div class="opts" role="radiogroup">${q.o.map((o, i) => `<button class="opt" role="radio" aria-checked="false" data-i="${i}"><span class="k">${'ABCDE'[i]}</span><span>${E(o)}</span></button>`).join('')}</div><div class="try-fb" aria-live="polite"></div>
        <div class="try-foot"><span>Niveau : ${LEVELS.find(l => l.key === lv).name}</span><button class="btn sm" id="tnext" disabled>${qi + 1 < S.length ? 'Question suivante' : 'Recommencer'}</button></div>`;
      card.querySelectorAll('.opt').forEach(b => b.onclick = () => {
        if (done) return; done = true; const i = +b.dataset.i, ok = i === q.a;
        card.querySelectorAll('.opt').forEach((o, j) => { o.disabled = true; if (j === q.a) o.classList.add('good'); else if (j === i) o.classList.add('bad'); });
        card.querySelector('.try-fb').innerHTML = `<div class="fb ${ok ? 'ok' : 'ko'}">${icon(ok ? 'check' : 'x', 22, 2.2)}<div><strong>${TONE[lv][ok ? 0 : 1]}</strong>${E(q.e)}</div></div>`;
        card.querySelector('#tnext').disabled = false;
      });
      card.querySelector('#tnext').onclick = () => { qi = (qi + 1) % S.length; renderTry(); };
    }
    $$('.tabs button').forEach(b => b.onclick = () => { $$('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); lv = b.dataset.lv; qi = 0; renderTry(); });
    renderTry();

    /* FAQ */
    $$('.fq button').forEach(b => b.onclick = () => { const f = b.closest('.fq'), open = !f.classList.contains('open'); $$('.fq').forEach(x => { x.classList.remove('open'); x.querySelector('button').setAttribute('aria-expanded', 'false'); }); if (open) { f.classList.add('open'); b.setAttribute('aria-expanded', 'true'); } });

    /* formulaires */
    const send = (sel, fn, err) => $(sel).onsubmit = async e => { e.preventDefault(); try { await fn(Object.fromEntries(new FormData(e.target))); } catch (x) { $(err).textContent = x.message; } };
    send('#lf', handlers.login, '#lerr');
    $('#forgot').onclick = () => window.Account && Account.forgot($('#le').value);
    if (window.Account && Account.pendingReset()) setTimeout(() => Account.reset(Account.pendingReset()), 300);
    $('#rf').onsubmit = async e => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
      if (!d.type) { $('#rerr').textContent = 'Choisissez le type d\'établissement : lycée ou université / supérieur.'; return; }
      try { await handlers.register(d); } catch (x) { $('#rerr').textContent = x.message; }
    };

    return {
      destroy() {
        cancelAnimationFrame(rafId); lenis && lenis.destroy(); io && io.disconnect(); nio && nio.disconnect(); globeCtl && globeCtl.stop();
        cleanups.forEach(f => f()); document.body.classList.remove('is-landing');
      }
    };
  }
  window.Site = { mount };
})();
