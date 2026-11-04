// Mot de passe oublié (demande par e-mail) et choix d'un nouveau mot de passe via le lien reçu (?reset=…).
(function () {
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function dialog(html) {
    const d = document.createElement('dialog'); d.className = 'dlg'; d.innerHTML = html;
    document.body.appendChild(d); d.showModal();
    d.addEventListener('close', () => d.remove());
    return d;
  }
  function forgot(prefill = '') {
    const d = dialog(`<form id="fg"><h2>Mot de passe oublié</h2>
      <p class="mute">Indiquez l'adresse e-mail de votre compte (ou votre e-mail de récupération) : vous recevrez un lien pour choisir un nouveau mot de passe.</p>
      <div class="field"><label for="fge">Adresse e-mail</label><input id="fge" type="email" autocomplete="email" required value="${E(/@/.test(prefill) ? prefill : '')}"></div>
      <p class="note">Étudiant sans e-mail de récupération : connectez-vous puis ajoutez-en un dans « Mot de passe », ou demandez à un enseignant de réinitialiser votre mot de passe.</p>
      <div class="err" id="fgerr" role="alert"></div>
      <div class="dlg-act"><button type="button" class="btn secondary sm" data-close>Annuler</button><button class="btn sm">Envoyer le lien</button></div></form>`);
    d.querySelector('[data-close]').onclick = () => d.close();
    d.querySelector('#fg').onsubmit = async e => {
      e.preventDefault(); const email = d.querySelector('#fge').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { d.querySelector('#fgerr').textContent = 'Adresse e-mail invalide.'; return; }
      try {
        await api('/api/password/forgot', 'POST', { email });
        d.querySelector('form').innerHTML = `<h2>Vérifiez votre messagerie</h2><p>Si un compte existe pour <b>${E(email)}</b>, un e-mail vient d'être envoyé. Le lien est valable 1 heure.</p>
          <p class="note">Pensez à regarder dans les courriers indésirables.</p><div class="dlg-act"><button type="button" class="btn sm" data-close>Fermer</button></div>`;
        d.querySelector('[data-close]').onclick = () => d.close();
      } catch (x) { d.querySelector('#fgerr').textContent = x.message; }
    };
  }
  function reset(token) {
    const d = dialog(`<form id="rs"><h2>Nouveau mot de passe</h2>
      <div class="field"><label for="rs1">Nouveau mot de passe (10 caractères minimum)</label><input id="rs1" type="password" autocomplete="new-password" minlength="10" required></div>
      <div class="field"><label for="rs2">Confirmez le mot de passe</label><input id="rs2" type="password" autocomplete="new-password" minlength="10" required></div>
      <div class="err" id="rserr" role="alert"></div>
      <div class="dlg-act"><button type="button" class="btn secondary sm" data-close>Annuler</button><button class="btn sm">Enregistrer</button></div></form>`);
    const clean = () => history.replaceState(null, '', location.pathname);
    d.querySelector('[data-close]').onclick = () => { clean(); d.close(); };
    d.querySelector('#rs').onsubmit = async e => {
      e.preventDefault(); const a = d.querySelector('#rs1').value, b = d.querySelector('#rs2').value, err = d.querySelector('#rserr');
      if (a.length < 10) { err.textContent = 'Mot de passe : 10 caractères minimum.'; return; }
      if (a !== b) { err.textContent = 'Les deux mots de passe ne correspondent pas.'; return; }
      try {
        await api('/api/password/reset', 'POST', { token, password: a }); clean();
        d.querySelector('form').innerHTML = `<h2>Mot de passe modifié</h2><p>Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.</p><div class="dlg-act"><button type="button" class="btn sm" data-close>Se connecter</button></div>`;
        d.querySelector('[data-close]').onclick = () => { d.close(); const f = document.getElementById('le'); if (f) { f.scrollIntoView({ block: 'center' }); f.focus({ preventScroll: true }); } };
      } catch (x) { err.textContent = x.message; }
    };
  }
  // Première connexion avec un mot de passe fourni par l'établissement : choix obligatoire d'un mot de passe personnel.
  function firstPassword(appEl, onDone) {
    const name = (me?.name || '').split(' ')[0];
    appEl.innerHTML = `<div class="container"><form class="card gate first-pw" id="fp">
      <span class="gate-ic">${icon('key-round', 26, 2)}</span><h1>Bienvenue${name ? ', ' + E(name) : ''} !</h1>
      <p class="mute">Pour protéger ton compte, choisis ton propre mot de passe. Celui qui t'a été remis ne fonctionnera plus ensuite.</p>
      <div class="field"><label for="fp0">Mot de passe reçu</label><input id="fp0" type="password" autocomplete="current-password" required></div>
      <div class="field"><label for="fp1">Nouveau mot de passe <span class="mute">(10 caractères minimum)</span></label><input id="fp1" type="password" autocomplete="new-password" minlength="10" required></div>
      <div class="field"><label for="fp2">Confirme le nouveau mot de passe</label><input id="fp2" type="password" autocomplete="new-password" minlength="10" required></div>
      <p class="note">Un bon mot de passe : une phrase de plusieurs mots, que tu n'utilises nulle part ailleurs.</p>
      <div class="err" id="fperr" role="alert"></div>
      <div class="dlg-act"><button type="button" class="btn secondary" id="fpout">Se déconnecter</button><button class="btn">Enregistrer et continuer</button></div></form></div>`;
    const v = id => appEl.querySelector(id).value;
    appEl.querySelector('#fpout').onclick = async () => { await api('/api/logout', 'POST').catch(() => {}); me = null; render(); };
    appEl.querySelector('#fp').onsubmit = async e => {
      e.preventDefault(); const err = appEl.querySelector('#fperr'); err.textContent = '';
      if (v('#fp1') !== v('#fp2')) { err.textContent = 'Les deux nouveaux mots de passe ne correspondent pas.'; return; }
      try { await api('/api/change-password', 'POST', { currentPassword: v('#fp0'), newPassword: v('#fp1'), confirmPassword: v('#fp2') }); me.must_change_password = false; onDone(); }
      catch (x) { if (!x.handled) err.textContent = x.message; }
    };
    appEl.querySelector('#fp0').focus();
  }
  window.Account = { forgot, reset, firstPassword, pendingReset: () => new URLSearchParams(location.search).get('reset') };
})();
