// Demande de devis (formule sur devis) : fenêtre de dialogue réutilisable, depuis la page d'accueil ou l'espace établissement.
(function () {
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function openQuote(pre = {}) {
    const d = document.createElement('dialog'); d.className = 'dlg quote-dlg';
    const f = (id, label, attrs) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" ${attrs}></div>`;
    d.innerHTML = `<form id="qf" novalidate><h2>Demander un devis</h2>
      <p class="mute">Pour un réseau d'établissements, une collectivité ou plus de 1 000 élèves. Réponse sous 2 jours ouvrés.</p>
      <div class="q-grid">${f('qo', 'Organisation', `name="org" required maxlength="150" value="${E(pre.org || '')}" placeholder="Ex : Région, rectorat, groupe scolaire"`)}
        ${f('qn', 'Votre nom', `name="name" required maxlength="100" autocomplete="name" value="${E(pre.name || '')}"`)}
        ${f('qe', 'Adresse e-mail', `type="email" name="email" required autocomplete="email" value="${E(pre.email || '')}"`)}
        ${f('qp', 'Téléphone (facultatif)', 'type="tel" name="phone" maxlength="40" autocomplete="tel"')}
        <div class="field"><label for="qt">Établissements concernés</label><select id="qt" name="type"><option value="lycee">Lycées</option><option value="superieur">Enseignement supérieur</option><option value="mixte">Les deux</option></select></div>
        ${f('qs', 'Nombre d\'élèves ou d\'étudiants (environ)', 'type="number" name="students" min="0" step="50" inputmode="numeric"')}</div>
      <div class="field"><label for="qm">Votre besoin</label><textarea id="qm" name="message" rows="4" maxlength="3000" placeholder="Nombre d'établissements, calendrier, besoins particuliers…"></textarea></div>
      <div class="err" id="qerr" role="alert"></div>
      <div class="dlg-act"><button type="button" class="btn secondary sm" id="qx">Annuler</button><button class="btn sm">Envoyer la demande</button></div></form>`;
    document.body.appendChild(d); d.showModal();
    const close = () => { d.close(); d.remove(); };
    d.querySelector('#qx').onclick = close;
    d.addEventListener('cancel', () => setTimeout(() => d.remove(), 0));
    d.querySelector('#qf').onsubmit = async e => {
      e.preventDefault(); const err = d.querySelector('#qerr'); err.textContent = '';
      const data = Object.fromEntries(new FormData(e.target));
      if (!data.org || !data.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || '')) { err.textContent = 'Organisation, nom et adresse e-mail valides requis.'; return; }
      const btn = e.target.querySelector('button:not(.secondary)'); btn.disabled = true;
      try {
        await api('/api/quote', 'POST', data);
        d.querySelector('form').innerHTML = `<h2>Demande envoyée</h2><p>Merci ! Nous revenons vers vous à l'adresse <b>${E(data.email)}</b> sous 2 jours ouvrés.</p><div class="dlg-act"><button type="button" class="btn sm" id="qok">Fermer</button></div>`;
        d.querySelector('#qok').onclick = close;
      } catch (x) { err.textContent = x.message; btn.disabled = false; }
    };
  }
  window.openQuote = openQuote;
})();
