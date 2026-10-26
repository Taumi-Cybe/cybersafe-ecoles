// Lecture d'une liste de classe exportée d'un tableur (Excel .xlsx ou CSV), entièrement dans le navigateur.
// Reconnaît les colonnes Nom / Prénom / Nom complet / Classe / Formation (filière) / Niveau / Identifiant (matricule, e-mail),
// même si la liste commence par quelques lignes de titre, et lit tous les onglets d'un classeur.
// window.Roster.read(file) → [{ name, rows: [[...]] }] ; window.Roster.extract(sheets, fallbackClass) → { rows, cols, notes }.
(function () {
  const plain = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  /* ── XLSX : archive zip de fichiers XML ── */
  async function inflate(bytes) {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function unzip(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf), out = {};
    let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip');
    let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), dec = new TextDecoder();
    for (let i = 0; i < n; i++) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), fl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + fl));
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
      out[name] = { method, data: u8.subarray(start, start + size) };
      p += 46 + fl + xl + cl;
    }
    return async name => { const f = out[name]; if (!f) return null; const b = f.method === 8 ? await inflate(f.data) : f.data; return new TextDecoder().decode(b); };
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const kids = (el, tag) => [...el.getElementsByTagName(tag)];
  const colIndex = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  async function readXlsx(buf) {
    const get = await unzip(buf);
    const shared = await get('xl/sharedStrings.xml');
    const strings = shared ? kids(xml(shared), 'si').map(si => kids(si, 't').map(t => t.textContent).join('')) : [];
    const wb = xml(await get('xl/workbook.xml')), rels = xml((await get('xl/_rels/workbook.xml.rels')) || '<r/>');
    const target = {}; kids(rels, 'Relationship').forEach(r => target[r.getAttribute('Id')] = r.getAttribute('Target'));
    const sheets = [];
    for (const s of kids(wb, 'sheet')) {
      if (s.getAttribute('state') === 'hidden') continue;
      const rid = s.getAttribute('r:id') || [...s.attributes].find(a => a.name.endsWith(':id'))?.value;
      let path = (target[rid] || '').replace(/^\//, ''); if (!path.startsWith('xl/')) path = 'xl/' + path;
      const doc = await get(path); if (!doc) continue;
      const rows = [];
      for (const r of kids(xml(doc), 'row')) {
        const line = []; let auto = 0;
        for (const c of kids(r, 'c')) {
          const i = c.getAttribute('r') ? colIndex(c.getAttribute('r')) : auto; auto = i + 1;
          const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent ?? '';
          line[i] = t === 's' ? strings[+v] ?? '' : t === 'inlineStr' ? kids(c, 't').map(x => x.textContent).join('') : v;
        }
        rows[(+r.getAttribute('r') || rows.length + 1) - 1] = Array.from(line, x => String(x ?? '').trim());
      }
      sheets.push({ name: s.getAttribute('name') || '', rows: Array.from(rows, x => x || []) });
    }
    return sheets;
  }

  /* ── CSV / texte collé : séparateur deviné (; , tabulation), guillemets gérés, UTF-8 ou Windows-1252 ── */
  function parseDelimited(txt) {
    txt = txt.replace(/^﻿/, '');
    const first = txt.split(/\r?\n/).slice(0, 5).join('\n');
    const sep = ['\t', ';', ','].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && cur === '') q = true;
      else if (ch === sep) { row.push(cur.trim()); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cur.trim()); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur.trim()); rows.push(row); }
    return rows;
  }
  function decode(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); }
  }

  async function read(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase(), buf = await file.arrayBuffer();
    const head = new Uint8Array(buf.slice(0, 4));
    if (head[0] === 0x50 && head[1] === 0x4b) {
      if (ext === 'ods') throw new Error('Les fichiers .ods ne sont pas lus : enregistrez la liste au format Excel (.xlsx) ou CSV.');
      try { return await readXlsx(buf); } catch { throw new Error('Ce classeur n\'a pas pu être lu. Enregistrez-le au format Excel (.xlsx) ou CSV, puis réessayez.'); }
    }
    if (head[0] === 0xd0 && head[1] === 0xcf) throw new Error('Ancien format Excel (.xls) : ouvrez le fichier et enregistrez-le en .xlsx ou en CSV.');
    if (ext === 'pdf' || (head[0] === 0x25 && head[1] === 0x50)) throw new Error('Un PDF ne contient pas de tableau lisible : exportez la liste depuis le tableur ou le logiciel de scolarité (Excel ou CSV).');
    return [{ name: '', rows: parseDelimited(decode(buf)) }];
  }

  /* ── Reconnaissance des colonnes ── */
  const ROLES = {
    full: /^(nom (et|&)? ?prenoms?|nom complet|prenoms? (et|&)? ?nom|eleves?|etudiants?|apprenants?|stagiaires?|identite|name|full name|student)$/,
    last: /^(nom|noms|nom de famille|nom usuel|last name|surname)$/,
    first: /^(prenom|prenoms|first name|given name)$/,
    classe: /^(classe|classes|groupe|section|division|class|promo|promotion)$/,
    formation: /^(formation|filiere|specialite|parcours|serie|option|programme|cursus|departement|mention|diplome)$/,
    niveau: /^(niveau|niveau d etudes|annee|annee d etudes|annee d etude|cycle|level|year|semestre)$/,
    login: /^(identifiant|login|matricule|n matricule|numero matricule|numero etudiant|n etudiant|id|email|e mail|mail|courriel|adresse e mail|adresse mail)$/,
  };
  const ROLE_LABEL = { full: 'Nom complet', last: 'Nom', first: 'Prénom', classe: 'Classe', formation: 'Formation', niveau: 'Niveau', login: 'Identifiant' };
  function headerOf(rows) {
    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const map = {};
      (rows[r] || []).forEach((h, i) => { const p = plain(h).replace(/^n /, 'n '); for (const k in ROLES) if (map[k] == null && ROLES[k].test(p)) { map[k] = i; break; } });
      if (map.full != null || map.last != null) return { row: r, map };
    }
    return null;
  }
  // « Classe : Terminale D », « Filière : Informatique », « Niveau : Licence 1 » dans les lignes de titre.
  function titleInfo(rows, upto) {
    const info = {};
    for (let r = 0; r < upto; r++) for (const c of rows[r] || []) {
      const m = String(c).match(/^\s*(classe|groupe|fili[eè]re|formation|sp[eé]cialit[eé]|niveau|ann[eé]e)\s*[:\-–]\s*(.+)$/i);
      if (m) { const k = plain(m[1]); info[/classe|groupe/.test(k) ? 'classe' : /niveau|annee/.test(k) ? 'niveau' : 'formation'] = m[2].trim(); }
    }
    return info;
  }
  // Même règle que classorder.js côté serveur : L1 → Licence 1, M2 → Master 2, Tle → Terminale, 2nde → Seconde.
  function prettyLevel(v) {
    const t = String(v ?? '').trim(), p = plain(t); let m;
    if ((m = p.match(/^l ?([1-3])$/))) return 'Licence ' + m[1];
    if ((m = p.match(/^m ?([12])$/))) return 'Master ' + m[1];
    if ((m = p.match(/^([1-5])(?:ere|re|e|eme|nde|de)? (?:annee|an)$/))) return m[1] === '1' ? '1re année' : m[1] + 'e année';
    if (/^(2nde|2de)$/.test(p)) return 'Seconde';
    if (/^(1ere|1re)$/.test(p)) return 'Première';
    if (/^(tle|term)$/.test(p)) return 'Terminale';
    return t;
  }
  const GENERIC_SHEET = /^(feuil|feuille|sheet|tabelle|hoja|liste|list|export|eleves|etudiants)\s*\d*$/;

  function extract(sheets, fallbackClass = '') {
    const out = [], notes = [], cols = new Set();
    for (const sh of sheets) {
      const rows = sh.rows.filter(Boolean); if (!rows.some(r => r.some(Boolean))) continue;
      const h = headerOf(rows), info = titleInfo(rows, h ? h.row : 0);
      const sheetClass = sh.name && !GENERIC_SHEET.test(plain(sh.name)) && sheets.length > 1 ? sh.name.trim() : '';
      if (!h) {
        // Pas d'en-tête : première colonne = nom, deuxième (facultative) = identifiant (ancien format « Nom ; identifiant »).
        rows.forEach((r, i) => { if (r[0]) out.push({ line: i + 1, sheet: sh.name, name: r[0], login: r[1] || '', classe: info.classe || [info.formation, prettyLevel(info.niveau)].filter(Boolean).join(' ') || sheetClass || fallbackClass }); });
        notes.push(`${sh.name ? '« ' + sh.name + ' » : ' : ''}aucun en-tête reconnu, la première colonne est lue comme le nom.`);
        continue;
      }
      Object.keys(h.map).forEach(k => cols.add(ROLE_LABEL[k] + ' ← « ' + rows[h.row][h.map[k]] + ' »'));
      const at = (r, k) => h.map[k] == null ? '' : String(r[h.map[k]] ?? '').trim();
      for (let i = h.row + 1; i < rows.length; i++) {
        const r = rows[i]; if (!r || !r.some(Boolean)) continue;
        const name = (at(r, 'full') || [at(r, 'last'), at(r, 'first')].filter(Boolean).join(' ')).replace(/\s+/g, ' ');
        if (!name || /^(total|effectif)/i.test(name)) continue;
        const formation = at(r, 'formation') || info.formation || '', niveau = prettyLevel(at(r, 'niveau') || info.niveau || '');
        let classe = at(r, 'classe') || info.classe || '';
        if (!classe) classe = [formation, niveau].filter(Boolean).join(' ');
        else if (formation && !plain(classe).includes(plain(formation)) && /^[a-z]?\d+[a-z]?$|^[a-z]$/i.test(classe.trim())) classe = `${formation} ${classe}`; // « Groupe 2 » d'une filière
        out.push({ line: i + 1, sheet: sh.name, name, login: at(r, 'login').replace(/\s+/g, ''), classe: classe || sheetClass || fallbackClass });
      }
    }
    return { rows: out, cols: [...cols], notes };
  }

  window.Roster = { read, extract, parseDelimited };
})();
