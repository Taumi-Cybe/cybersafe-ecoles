// Sécurité côté interface : double authentification (activation, désactivation, écran obligatoire),
// confirmation d'identité avant une action sensible, téléchargements protégés, page « Sécurité » de la direction.
// Utilise les fonctions globales de index.html : $, app, esc, api, me, render, icon.
(function () {
  const when = d => d ? new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
  function dialog(html) {
    const d = document.createElement('dialog'); d.className = 'dlg'; d.innerHTML = `<div class="dlg-in">${html}</div>`;
    document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
    return d;
  }
  const toast = m => (window.Admin ? Admin.ui.toast(m) : null);
  const codesHTML = codes => `<ol class="rc-list">${codes.map(c => `<li><code>${esc(c)}</code></li>`).join('')}</ol>`;
  function saveCodes(codes) {
    const blob = new Blob([`CyberSafe Écoles : codes de secours (${me?.login || ''})\r\nChaque code ne sert qu'une fois. Gardez ce fichier hors ligne.\r\n\r\n${codes.join('\r\n')}\r\n`], { type: 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'codes-de-secours-cybersafe.txt'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ── Confirmation d'identité (mot de passe, et code si la double authentification est active) ── */
  function reauth() {
    return new Promise(resolve => {
      const d = dialog(`<form id="ra"><h2>Confirmez votre identité</h2>
        <p class="mute">Cette action est sensible : saisissez à nouveau votre mot de passe.</p>
        <div class="field"><label for="ra0">Mot de passe</label><input id="ra0" type="password" autocomplete="current-password" required></div>
        ${me?.totp_enabled ? `<div class="field"><label for="ra1">Code de l'application (6 chiffres)</label><input id="ra1" inputmode="numeric" autocomplete="one-time-code" maxlength="11" required></div>` : ''}
        <div class="err" id="raerr" role="alert"></div>
        <div class="dlg-act"><button type="button" class="btn secondary sm" data-x>Annuler</button><button class="btn sm">Confirmer</button></div></form>`);
      let ok = false;
      d.addEventListener('close', () => resolve(ok));
      d.querySelector('[data-x]').onclick = () => d.close();
      d.querySelector('#ra').onsubmit = async e => {
        e.preventDefault();
        try { await api('/api/reauth', 'POST', { password: d.querySelector('#ra0').value, code: d.querySelector('#ra1')?.value }); ok = true; d.close(); }
        catch (x) { if (!x.handled) d.querySelector('#raerr').textContent = x.message; }
      };
      d.querySelector('#ra0').focus();
    });
  }

  // Téléchargement d'un fichier protégé (export…) : demande la confirmation d'identité si nécessaire.
  async function download(url) {
    for (let i = 0; i < 2; i++) {
      const r = await fetch(url);
      if (r.ok) {
        const name = (/filename="?([^";]+)"?/.exec(r.headers.get('content-disposition') || '') || [])[1] || 'export.json';
        const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); return;
      }
      const d = await r.json().catch(() => ({}));
      if (r.status === 403 && d.code === 'reauth_required' && i === 0) { if (!(await reauth())) return; continue; }
      throw new Error(d.error || 'Téléchargement impossible.');
    }
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-secure-dl]'); if (!a) return;
    e.preventDefault(); download(a.dataset.secureDl).catch(x => toast(x.message));
  });

  /* ── Activation : mot de passe → QR code → premier code → codes de secours ── */
  function enableFlow(onDone) {
    const d = dialog(`<div id="tf"><h2>Activer la double authentification</h2>
      <p class="mute">À chaque connexion, en plus du mot de passe, vous saisirez un code à 6 chiffres affiché par une application gratuite sur votre téléphone (Google Authenticator, Microsoft Authenticator, FreeOTP, Aegis…). Un mot de passe volé ne suffit plus.</p>
      <form id="tf1"><div class="field"><label for="tf0">Votre mot de passe</label><input id="tf0" type="password" autocomplete="current-password" required></div>
      <div class="err" id="tferr" role="alert"></div>
      <div class="dlg-act"><button type="button" class="btn secondary sm" data-x>Annuler</button><button class="btn sm">Continuer</button></div></form></div>`);
    const box = d.querySelector('#tf'), err = () => d.querySelector('#tferr');
    d.querySelector('[data-x]').onclick = () => d.close();
    d.querySelector('#tf1').onsubmit = async e => {
      e.preventDefault();
      let s; try { s = await api('/api/2fa/setup', 'POST', { password: d.querySelector('#tf0').value }); } catch (x) { if (!x.handled) err().textContent = x.message; return; }
      box.innerHTML = `<h2>Scannez ce QR code</h2>
        <div class="qr-wrap"><div class="qr" role="img" aria-label="QR code de configuration">${s.qr_svg}</div>
        <div><p class="mute">Dans l'application, choisissez « Ajouter un compte » puis scannez. Impossible de scanner ? Saisissez cette clé :</p><p><code class="key">${esc(s.secret)}</code></p></div></div>
        <form id="tf2"><div class="field"><label for="tfc">Code affiché par l'application</label><input id="tfc" inputmode="numeric" autocomplete="one-time-code" maxlength="7" pattern="[0-9 ]*" required></div>
        <div class="err" id="tferr" role="alert"></div>
        <div class="dlg-act"><button type="button" class="btn secondary sm" data-x>Annuler</button><button class="btn sm">Activer</button></div></form>`;
      box.querySelector('[data-x]').onclick = () => d.close();
      box.querySelector('#tfc').focus();
      box.querySelector('#tf2').onsubmit = async e2 => {
        e2.preventDefault();
        let r; try { r = await api('/api/2fa/enable', 'POST', { code: box.querySelector('#tfc').value }); } catch (x) { if (!x.handled) err().textContent = x.message; return; }
        if (me) { me.totp_enabled = true; me.totp_setup_required = false; }
        box.innerHTML = `<h2>Double authentification activée</h2>
          <p>Voici vos <b>codes de secours</b>. Chacun permet une connexion si vous perdez votre téléphone. Ils ne seront plus affichés : enregistrez-les ou imprimez-les, et rangez-les hors ligne.</p>
          ${codesHTML(r.recovery_codes)}
          <div class="dlg-act"><button type="button" class="btn secondary sm" id="tfs">${icon('download', 16)} Enregistrer les codes</button><button type="button" class="btn sm" data-x>J'ai mis mes codes à l'abri</button></div>`;
        box.querySelector('#tfs').onclick = () => saveCodes(r.recovery_codes);
        box.querySelector('[data-x]').onclick = () => { d.close(); onDone && onDone(); };
      };
    };
    d.querySelector('#tf0').focus();
  }

  function disableFlow(onDone) {
    const d = dialog(`<form id="td"><h2>Désactiver la double authentification</h2>
      <p class="mute">Votre compte ne sera plus protégé que par son mot de passe.</p>
      <div class="field"><label for="td0">Mot de passe</label><input id="td0" type="password" autocomplete="current-password" required></div>
      <div class="field"><label for="td1">Code de l'application ou code de secours</label><input id="td1" autocomplete="one-time-code" maxlength="11" required></div>
      <div class="err" id="tderr" role="alert"></div>
      <div class="dlg-act"><button type="button" class="btn secondary sm" data-x>Annuler</button><button class="btn danger sm">Désactiver</button></div></form>`);
    d.querySelector('[data-x]').onclick = () => d.close();
    d.querySelector('#td').onsubmit = async e => {
      e.preventDefault();
      try { await api('/api/2fa/disable', 'POST', { password: d.querySelector('#td0').value, code: d.querySelector('#td1').value }); if (me) me.totp_enabled = false; d.close(); toast('Double authentification désactivée.'); onDone && onDone(); }
      catch (x) { if (!x.handled) d.querySelector('#tderr').textContent = x.message; }
    };
  }

  // Section « Double authentification » de la fenêtre « Mon compte ».
  async function accountSection(el) {
    let s; try { s = await api('/api/2fa'); } catch { el.innerHTML = ''; return; }
    el.innerHTML = `<h3>Double authentification</h3>
      ${s.enabled ? `<p class="mute sm"><span class="pill good">Active</span> Un code de votre téléphone est demandé à chaque connexion. Codes de secours restants : <b>${s.recovery_left}</b>.</p>
        <div class="right"><button type="button" class="btn secondary sm" id="t2r">Nouveaux codes de secours</button>${s.required ? '' : '<button type="button" class="btn ghost sm" id="t2d">Désactiver</button>'}</div>`
      : `<p class="mute sm">Protégez votre compte avec un code à 6 chiffres sur votre téléphone, en plus du mot de passe.${s.required ? ' <b>Obligatoire dans votre établissement.</b>' : ''}</p>
        <div class="right"><button type="button" class="btn sm" id="t2e">Activer</button></div>`}`;
    const again = () => accountSection(el);
    el.querySelector('#t2e')?.addEventListener('click', () => enableFlow(again));
    el.querySelector('#t2d')?.addEventListener('click', () => disableFlow(again));
    el.querySelector('#t2r')?.addEventListener('click', async () => {
      try {
        const r = await withReauth(() => api('/api/2fa/recovery-codes', 'POST'));
        if (!r) return;
        const d = dialog(`<h2>Nouveaux codes de secours</h2><p>Les anciens codes ne fonctionnent plus.</p>${codesHTML(r.recovery_codes)}
          <div class="dlg-act"><button type="button" class="btn secondary sm" id="rcs">Enregistrer</button><button type="button" class="btn sm" data-x>Fermer</button></div>`);
        d.querySelector('#rcs').onclick = () => saveCodes(r.recovery_codes); d.querySelector('[data-x]').onclick = () => d.close(); again();
      } catch (x) { if (!x.handled) toast(x.message); }
    });
  }

  // Exécute un appel ; s'il exige une confirmation d'identité, la demande puis réessaie une fois.
  async function withReauth(fn) {
    try { return await fn(); }
    catch (x) { if (x.code === 'reauth_required') { if (!(await reauth())) return null; return fn(); } throw x; }
  }

  // Écran obligatoire quand l'établissement impose la double authentification au personnel.
  function forcedSetup(appEl, onDone) {
    appEl.innerHTML = `<div class="container"><div class="card gate">
      <span class="gate-ic">${icon('shield-check', 26, 2)}</span><h1>Protégez votre compte</h1>
      <p class="mute">Votre établissement impose la double authentification au personnel : vous accédez à des données personnelles d'étudiants. L'activation prend une minute avec une application gratuite sur votre téléphone.</p>
      <div class="dlg-act"><button type="button" class="btn secondary" id="fsout">Se déconnecter</button><button type="button" class="btn" id="fsgo">Activer maintenant</button></div></div></div>`;
    appEl.querySelector('#fsgo').onclick = () => enableFlow(onDone);
    appEl.querySelector('#fsout').onclick = async () => { await api('/api/logout', 'POST').catch(() => {}); me = null; render(); };
  }

  /* ── Page « Sécurité » de la direction ── */
  const ROLE_FR = { admin: 'Direction', teacher: 'Enseignant', student: 'Étudiant' };
  async function pane(p) {
    const s = await api('/api/security');
    const missing = s.staff.filter(u => !u.totp_enabled).length;
    p.innerHTML = `<section class="card"><div class="toolbar"><div><h2>Double authentification du personnel</h2>
        <p class="mute">Direction et enseignants accèdent aux données des étudiants : imposer un code sur téléphone en plus du mot de passe bloque l'essentiel des piratages de comptes.</p></div>
        <label class="switch"><input type="checkbox" id="req2fa" ${s.require_2fa ? 'checked' : ''}><span>Obligatoire</span></label></div>
        <div class="err" id="sec-err" role="alert"></div>
        ${missing ? `<p class="notice warn">${missing} membre${missing > 1 ? 's' : ''} du personnel sans double authentification${s.require_2fa ? ' : elle leur sera demandée à la prochaine connexion' : ''}.</p>` : '<p class="notice">Tout le personnel est protégé par la double authentification.</p>'}
        <div class="tbl-wrap short"><table class="tbl"><thead><tr><th scope="col">Nom</th><th scope="col">Rôle</th><th scope="col">Double authentification</th><th scope="col">Dernière connexion</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
        ${s.staff.map(u => `<tr><td>${esc(u.name)}<br><small class="mute">${esc(u.login)}</small></td><td>${ROLE_FR[u.role]}</td>
          <td>${u.totp_enabled ? '<span class="pill good">Active</span>' : '<span class="pill low">Non activée</span>'}</td><td>${when(u.last_login_at)}</td>
          <td class="row-act">${u.totp_enabled && u.id !== me.id ? `<button class="btn ghost sm" data-r2="${u.id}" data-name="${esc(u.name)}">Téléphone perdu</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="card"><div class="toolbar"><div><h2>Journal de sécurité</h2><p class="mute">Connexions, échecs, mots de passe, exports, suppressions et notes : conservé un an. ${s.failed_logins_24h ? `<b>${s.failed_logins_24h} connexion${s.failed_logins_24h > 1 ? 's' : ''} refusée${s.failed_logins_24h > 1 ? 's' : ''} en 24 h.</b>` : ''}</p></div>
        <div class="seg" role="tablist" aria-label="Filtrer le journal"><button role="tab" data-k="" aria-selected="true">Tout</button><button role="tab" data-k="alerts" aria-selected="false">Alertes</button><button role="tab" data-k="logins" aria-selected="false">Connexions</button></div></div>
        <div id="audit"></div></section>
      <p class="note">${s.journal.ok ? `Journal de sécurité intègre : ${s.journal.entries} entrée${s.journal.entries > 1 ? 's' : ''} scellée${s.journal.entries > 1 ? 's' : ''}, aucune modification détectée.` : `<b>Alerte : le journal de sécurité a été modifié en dehors de l'application</b> (première entrée altérée le ${when(s.journal.first_broken.at)}). Prévenez immédiatement l'hébergeur de la plateforme.`}</p>
      ${s.encryption === 'derived' ? '<p class="note">Hébergement : définissez une clé FILES_KEY dédiée pour le chiffrement des fichiers et des sauvegardes (voir la documentation de déploiement).</p>' : ''}`;
    p.querySelector('#req2fa').onchange = async e => {
      const want = e.target.checked; p.querySelector('#sec-err').textContent = '';
      try { await withReauth(() => api('/api/security', 'PUT', { require_2fa: want })); toast(want ? 'Double authentification obligatoire pour le personnel.' : 'Double authentification facultative.'); pane(p); }
      catch (x) { e.target.checked = !want; if (!x.handled) p.querySelector('#sec-err').textContent = x.message; }
    };
    p.querySelectorAll('[data-r2]').forEach(b => b.onclick = async () => {
      if (!(await Admin.ui.confirmBox('Retirer la double authentification', `Vérifiez d'abord l'identité de <b>${esc(b.dataset.name)}</b> (en personne ou par téléphone). Ses sessions seront fermées et elle devra réactiver la double authentification.`, 'Retirer'))) return;
      try { await withReauth(() => api(`/api/users/${b.dataset.r2}/reset-2fa`, 'POST')); toast('Double authentification retirée.'); pane(p); } catch (x) { if (!x.handled) toast(x.message); }
    });
    const tabs = p.querySelectorAll('[data-k]');
    const load = async k => {
      tabs.forEach(t => t.setAttribute('aria-selected', t.dataset.k === k));
      const { items } = await api('/api/audit' + (k ? '?kind=' + k : ''));
      p.querySelector('#audit').innerHTML = items.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col">Date</th><th scope="col">Événement</th><th scope="col">Par</th><th scope="col">Détail</th><th scope="col">Adresse IP</th></tr></thead><tbody>
        ${items.map(r => `<tr${r.ok ? '' : ' class="row-warn"'}><td class="nowrap">${when(r.at)}</td><td>${r.ok ? '' : icon('triangle-alert', 14, 2) + ' '}${esc(r.label)}</td>
          <td>${esc(r.actor || '—')}${r.role ? `<br><small class="mute">${ROLE_FR[r.role] || ''}</small>` : ''}</td><td>${esc([r.target, r.detail].filter(Boolean).join(' · '))}</td><td><small>${esc(r.ip || '')}</small></td></tr>`).join('')}</tbody></table></div>`
        : '<p class="empty">Aucun événement.</p>';
    };
    tabs.forEach(t => t.onclick = () => load(t.dataset.k));
    load('');
  }

  window.Security = { reauth, download, withReauth, accountSection, forcedSetup, pane };
})();
