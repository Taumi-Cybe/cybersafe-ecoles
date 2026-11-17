'use strict';
const { seq } = require('./db');
// Messagerie de l'établissement (simple, façon Teams) :
// - un fil par classe : les étudiants de la classe, ses enseignants et la direction ;
// - des conversations privées à deux, entre personnes autorisées à se contacter ;
// - texte et pièces jointes (PDF, images, archives, documents bureautiques).
// Lycée (mineurs) : pas de messages privés entre étudiants ; ils échangent dans le fil de classe, visible des enseignants.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS chat_conversations (
  id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('class','direct')),
  class_id INTEGER, user_a INTEGER, user_b INTEGER, created_at TEXT NOT NULL, last_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_class ON chat_conversations(class_id) WHERE kind='class';
CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_direct ON chat_conversations(user_a, user_b) WHERE kind='direct';
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY, conversation_id INTEGER NOT NULL REFERENCES chat_conversations(id), user_id INTEGER NOT NULL,
  body TEXT, file_id INTEGER, created_at TEXT NOT NULL, deleted_at TEXT, deleted_by INTEGER
);
CREATE INDEX IF NOT EXISTS idx_chat_msg_conv ON chat_messages(conversation_id, id);
CREATE TABLE IF NOT EXISTS chat_reads (
  conversation_id INTEGER NOT NULL, user_id INTEGER NOT NULL, last_read INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(conversation_id, user_id)
);`;

const ALLOWED = { pdf: '%PDF', zip: 'PK', docx: 'PK', xlsx: 'PK', pptx: 'PK', odt: 'PK', ods: 'PK', odp: 'PK', rar: 'Rar!', '7z': '7z\xbc\xaf',
  png: '\x89PNG', jpg: '\xff\xd8\xff', jpeg: '\xff\xd8\xff', gif: 'GIF8', webp: 'RIFF', txt: null, csv: null, md: null, py: null, sql: null, pcap: null, pcapng: null, log: null };
const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

function mount({ app, db, auth, gate, text, uploadDir, quotaOf, UPLOAD_MAX, express, rate, vault }) {
  // (schéma créé par db.js à l'ouverture de la base)
  const now = () => new Date().toISOString();
  const me = async req => await db.prepare('SELECT u.id,u.name,u.role,u.school_id,u.class_id,s.type FROM users u JOIN schools s ON s.id=u.school_id WHERE u.id=?').get(req.user.id);

  // Classes dont l'utilisateur fait partie (étudiant : sa classe ; enseignant : ses classes ; direction : toutes).
  async function classesOf(u) {
    if (u.role === 'student') return u.class_id ? await db.prepare('SELECT id,name FROM classes WHERE id=? AND school_id=?').all(u.class_id, u.school_id) : [];
    if (u.role === 'teacher') return await db.prepare('SELECT c.id,c.name FROM classes c JOIN class_teachers t ON t.class_id=c.id WHERE t.user_id=? AND c.school_id=?').all(u.id, u.school_id);
    return await db.prepare('SELECT id,name FROM classes WHERE school_id=?').all(u.school_id);
  }
  // Personnes que l'utilisateur peut contacter en privé.
  async function contactsOf(u) {
    const all = await db.prepare("SELECT u.id,u.name,u.role,u.class_id,c.name class_name FROM users u LEFT JOIN classes c ON c.id=u.class_id WHERE u.school_id=? AND u.id<>?").all(u.school_id, u.id);
    if (u.role === 'admin') return all;
    const mine = new Set((await classesOf(u)).map(c => c.id));
    if (u.role === 'teacher') return all.filter(x => x.role !== 'student' || mine.has(x.class_id));
    const myTeachers = new Set((await db.prepare('SELECT user_id FROM class_teachers WHERE class_id=?').all(u.class_id || 0)).map(r => r.user_id));
    return all.filter(x => x.role === 'admin' || myTeachers.has(x.id) || (u.type === 'superieur' && x.role === 'student' && x.class_id && x.class_id === u.class_id));
  }
  const canContact = async (u, otherId) => (await contactsOf(u)).some(x => x.id === otherId);

  async function ensureClassConv(u, cls) {
    let c = await db.prepare("SELECT * FROM chat_conversations WHERE kind='class' AND class_id=?").get(cls.id);
    if (!c) { await db.prepare("INSERT OR IGNORE INTO chat_conversations (school_id,kind,class_id,created_at) VALUES (?,?,?,?)").run(u.school_id, 'class', cls.id, now()); c = await db.prepare("SELECT * FROM chat_conversations WHERE kind='class' AND class_id=?").get(cls.id); }
    return c;
  }
  // Droit de lecture/écriture sur une conversation.
  async function access(u, id) {
    const c = await db.prepare('SELECT * FROM chat_conversations WHERE id=? AND school_id=?').get(Number(id), u.school_id);
    if (!c) return null;
    if (c.kind === 'direct') return (c.user_a === u.id || c.user_b === u.id) ? c : null;
    return (await classesOf(u)).some(x => x.id === c.class_id) ? c : null;
  }
  const canModerate = (u, c) => c.kind === 'class' && u.role !== 'student';

  async function summary(u, c) {
    let title, sub, other = null;
    if (c.kind === 'class') { const cl = await db.prepare('SELECT name FROM classes WHERE id=?').get(c.class_id); title = cl ? cl.name : 'Classe'; sub = 'Fil de la classe'; }
    else { other = await db.prepare('SELECT id,name,role FROM users WHERE id=?').get(c.user_a === u.id ? c.user_b : c.user_a); title = other ? other.name : 'Utilisateur supprimé'; sub = other ? { admin: 'Direction', teacher: 'Enseignant', student: 'Étudiant' }[other.role] : ''; }
    const last = await db.prepare('SELECT m.body,m.file_id,m.created_at,m.deleted_at,u.name FROM chat_messages m JOIN users u ON u.id=m.user_id WHERE m.conversation_id=? ORDER BY m.id DESC LIMIT 1').get(c.id);
    const read = (await db.prepare('SELECT last_read FROM chat_reads WHERE conversation_id=? AND user_id=?').get(c.id, u.id))?.last_read || 0;
    const unread = (await db.prepare('SELECT COUNT(*) n FROM chat_messages WHERE conversation_id=? AND id>? AND user_id<>? AND deleted_at IS NULL').get(c.id, read, u.id)).n;
    return { id: c.id, kind: c.kind, title, subtitle: sub, other_id: other?.id || null, unread,
      last: last ? { text: last.deleted_at ? 'Message supprimé' : (last.body || (last.file_id ? '📎 Pièce jointe' : '')), author: last.name, at: last.created_at } : null,
      at: c.last_at || c.created_at };
  }
  async function listFor(u) {
    for (const cl of await classesOf(u)) await ensureClassConv(u, cl);
    const ids = new Set((await classesOf(u)).map(c => c.id));
    const convs = (await db.prepare('SELECT * FROM chat_conversations WHERE school_id=?').all(u.school_id))
      .filter(c => c.kind === 'class' ? ids.has(c.class_id) : (c.user_a === u.id || c.user_b === u.id) && (c.last_at || false));
    return (await seq(convs, async c => await summary(u, c))).sort((a, b) => (b.last?.at || b.at).localeCompare(a.last?.at || a.at));
  }

  app.get('/api/chat', auth(), gate, async (req, res) => {
    const u = await me(req), conversations = await listFor(u);
    res.json({ conversations, unread: conversations.reduce((n, c) => n + c.unread, 0), dm_students: u.role !== 'student' || u.type === 'superieur' });
  });
  app.get('/api/chat/unread', auth(), gate, async (req, res) => { const u = await me(req); res.json({ unread: (await listFor(u)).reduce((n, c) => n + c.unread, 0) }); });
  app.get('/api/chat/contacts', auth(), gate, async (req, res) => {
    const u = await me(req), R = { admin: 'Direction', teacher: 'Enseignant', student: 'Étudiant' };
    res.json((await contactsOf(u)).map(x => ({ id: x.id, name: x.name, role: x.role, role_label: R[x.role], class_name: x.class_name || null }))
      .sort((a, b) => ({ admin: 0, teacher: 1, student: 2 }[a.role] - { admin: 0, teacher: 1, student: 2 }[b.role]) || a.name.localeCompare(b.name, 'fr')));
  });
  app.post('/api/chat/direct', auth(), gate, async (req, res) => {
    const u = await me(req), other = Number(req.body?.user_id);
    if (!other || !(await canContact(u, other))) return res.status(403).json({ error: 'Vous ne pouvez pas écrire à cette personne.' });
    const [a, b] = u.id < other ? [u.id, other] : [other, u.id];
    await db.prepare("INSERT OR IGNORE INTO chat_conversations (school_id,kind,user_a,user_b,created_at) VALUES (?,?,?,?,?)").run(u.school_id, 'direct', a, b, now());
    const c = await db.prepare("SELECT * FROM chat_conversations WHERE kind='direct' AND user_a=? AND user_b=?").get(a, b);
    res.json(await summary(u, c));
  });

  const fileInfo = async id => id ? await db.prepare('SELECT id,name,size FROM files WHERE id=?').get(id) : null;
  const shape = async (u, c, m) => ({
    id: m.id,
    author: m.name,
    author_id: m.user_id,
    role: m.role,
    mine: m.user_id === u.id,
    at: m.created_at,
    deleted: !!m.deleted_at,
    body: m.deleted_at ? null : m.body,
    file: m.deleted_at ? null : await fileInfo(m.file_id),
    can_delete: !m.deleted_at && (m.user_id === u.id || canModerate(u, c))
  });

  app.get('/api/chat/:id/messages', auth(), gate, async (req, res) => {
    const u = await me(req), c = await access(u, req.params.id); if (!c) return res.status(404).json({ error: 'Conversation introuvable.' });
    const after = Number(req.query.after) || 0, before = Number(req.query.before) || 0;
    const sql = `SELECT m.*,u.name,u.role FROM chat_messages m JOIN users u ON u.id=m.user_id WHERE m.conversation_id=? ${after ? 'AND m.id>?' : before ? 'AND m.id<?' : ''} ORDER BY m.id ${after ? 'ASC' : 'DESC'} LIMIT 60`;
    let rows = await db.prepare(sql).all(...[c.id, ...(after ? [after] : before ? [before] : [])]);
    if (!after) rows = rows.reverse();
    const maxId = rows.length ? rows[rows.length - 1].id : 0;
    if (maxId) await db.prepare('INSERT INTO chat_reads (conversation_id,user_id,last_read) VALUES (?,?,?) ON CONFLICT(conversation_id,user_id) DO UPDATE SET last_read=MAX(chat_reads.last_read, excluded.last_read)').run(c.id, u.id, maxId);
    res.json({ conversation: await summary(u, c), messages: await seq(rows, async m => await shape(u, c, m)) });
  });

  app.post('/api/chat/:id/messages', auth(), gate, async (req, res) => {
    const u = await me(req), c = await access(u, req.params.id); if (!c) return res.status(404).json({ error: 'Conversation introuvable.' });
    if (rate && rate('chat:' + u.id, 40, 60000)) return res.status(429).json({ error: 'Trop de messages en peu de temps. Patientez une minute.' });
    const body = text(req.body?.body, 4000);
    let fileId = null;
    if (req.body?.file_id) {
      const f = await db.prepare("SELECT id FROM files WHERE id=? AND author_id=? AND kind='chat' AND id NOT IN (SELECT file_id FROM chat_messages WHERE file_id IS NOT NULL)").get(Number(req.body.file_id), u.id);
      if (!f) return res.status(400).json({ error: 'Pièce jointe introuvable : déposez-la à nouveau.' });
      fileId = f.id;
    }
    if (!body && !fileId) return res.status(400).json({ error: 'Message vide.' });
    if (c.kind === 'direct') { const other = c.user_a === u.id ? c.user_b : c.user_a; if (!(await canContact(u, other))) return res.status(403).json({ error: 'Cette conversation est fermée.' }); }
    const at = now();
    const id = Number((await db.prepare('INSERT INTO chat_messages (conversation_id,user_id,body,file_id,created_at) VALUES (?,?,?,?,?)').run(c.id, u.id, body || null, fileId, at)).lastInsertRowid);
    await db.prepare('UPDATE chat_conversations SET last_at=? WHERE id=?').run(at, c.id);
    await db.prepare('INSERT INTO chat_reads (conversation_id,user_id,last_read) VALUES (?,?,?) ON CONFLICT(conversation_id,user_id) DO UPDATE SET last_read=excluded.last_read').run(c.id, u.id, id);
    const m = await db.prepare('SELECT m.*,u.name,u.role FROM chat_messages m JOIN users u ON u.id=m.user_id WHERE m.id=?').get(id);
    res.json(await shape(u, c, m));
  });

  app.delete('/api/chat/messages/:id', auth(), gate, async (req, res) => {
    const u = await me(req), m = await db.prepare('SELECT * FROM chat_messages WHERE id=?').get(Number(req.params.id));
    const c = m && (await access(u, m.conversation_id));
    if (!c) return res.status(404).json({ error: 'Message introuvable.' });
    if (m.user_id !== u.id && !canModerate(u, c)) return res.status(403).json({ error: 'Vous ne pouvez supprimer que vos messages.' });
    await db.prepare('UPDATE chat_messages SET deleted_at=?, deleted_by=? WHERE id=?').run(now(), u.id, m.id);
    res.json({ ok: true });
  });

  // Pièce jointe : dépôt brut, nom dans X-File-Name ; vérification du format réel du fichier.
  app.post('/api/chat/:id/upload', auth(), gate, express.raw({ type: () => true, limit: UPLOAD_MAX }), async (req, res) => {
    const u = await me(req), c = await access(u, req.params.id); if (!c) return res.status(404).json({ error: 'Conversation introuvable.' });
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || !buf.length) return res.status(400).json({ error: 'Choisissez un fichier.' });
    let name = 'document'; try { name = decodeURIComponent(String(req.get('x-file-name') || name)); } catch {}
    name = name.replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ').trim().slice(0, 150) || 'document';
    const ext = (name.match(/\.([a-z0-9]{1,8})$/i)?.[1] || '').toLowerCase();
    if (!(ext in ALLOWED)) return res.status(415).json({ error: 'Format non accepté : PDF, image, document Office/LibreOffice, archive ou texte.' });
    const magic = ALLOWED[ext];
    if (magic && buf.subarray(0, magic.length).toString('latin1') !== magic) return res.status(400).json({ error: `Ce fichier ne semble pas être un ${ext.toUpperCase()} valide.` });
    { const bad = app.locals.activeContent && (await app.locals.activeContent(req, buf, ext)); if (bad) return res.status(422).json({ error: bad }); }
    const used = (await db.prepare('SELECT COALESCE(SUM(size),0) n FROM files WHERE school_id=?').get(u.school_id)).n;
    if (used + buf.length > (await quotaOf(u.school_id))) return res.status(413).json({ error: 'Espace de stockage de l\'établissement plein.' });
    const stored = `${u.school_id}/chat/` + crypto.randomBytes(16).toString('hex') + '.' + ext;
    fs.mkdirSync(path.join(uploadDir, String(u.school_id), 'chat'), { recursive: true });
    fs.writeFileSync(path.join(uploadDir, stored), vault.seal(buf), { mode: 0o600 });
    const id = Number((await db.prepare("INSERT INTO files (school_id,author_id,name,size,sha256,storage,kind,created_at) VALUES (?,?,?,?,?,?,'chat',?)")
      .run(u.school_id, u.id, name, buf.length, crypto.createHash('sha256').update(buf).digest('hex'), stored, now())).lastInsertRowid);
    res.json({ file_id: id, name, size: buf.length });
  });

  // Téléchargement : réservé aux participants de la conversation où le fichier a été envoyé (ou à son auteur).
  app.get('/api/chat/files/:id', auth(), gate, async (req, res) => {
    const u = await me(req), f = await db.prepare("SELECT * FROM files WHERE id=? AND school_id=? AND kind='chat'").get(Number(req.params.id), u.school_id);
    if (!f) return res.status(404).json({ error: 'Fichier introuvable.' });
    const m = await db.prepare('SELECT conversation_id FROM chat_messages WHERE file_id=? AND deleted_at IS NULL').get(f.id);
    if (!(m ? await access(u, m.conversation_id) : f.author_id === u.id)) return res.status(403).json({ error: 'Accès refusé.' });
    const abs = path.join(uploadDir, f.storage);
    if (!abs.startsWith(path.resolve(uploadDir) + path.sep) || !fs.existsSync(abs)) return res.status(404).json({ error: 'Fichier introuvable.' });
    const ext = (f.name.match(/\.([a-z0-9]{1,8})$/i)?.[1] || '').toLowerCase();
    const inline = !req.query.download && MIME[ext];
    res.set({ 'Content-Type': inline ? MIME[ext] : 'application/octet-stream', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${f.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      'Cache-Control': 'private, max-age=300', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" });
    res.end(vault.open(fs.readFileSync(abs)));   // déchiffré à la volée (AES-256-GCM)
  });
}

// Effacement : messages, fichiers et conversations privées d'un utilisateur (droit à l'effacement).
async function purgeUser(db, uploadDir, uid) {
  const files = await db.prepare("SELECT id,storage FROM files WHERE author_id=? AND kind='chat'").all(uid);
  const direct = (await db.prepare("SELECT id FROM chat_conversations WHERE kind='direct' AND (user_a=? OR user_b=?)").all(uid, uid)).map(r => r.id);
  for (const cid of direct) {
    for (const f of await db.prepare("SELECT f.id,f.storage FROM chat_messages m JOIN files f ON f.id=m.file_id WHERE m.conversation_id=?").all(cid)) files.push(f);
    await db.prepare('DELETE FROM chat_messages WHERE conversation_id=?').run(cid);
    await db.prepare('DELETE FROM chat_reads WHERE conversation_id=?').run(cid);
    await db.prepare('DELETE FROM chat_conversations WHERE id=?').run(cid);
  }
  await db.prepare('DELETE FROM chat_messages WHERE user_id=?').run(uid);
  await db.prepare('DELETE FROM chat_reads WHERE user_id=?').run(uid);
  await rmFiles(db, uploadDir, files);
}
async function purgeClass(db, uploadDir, classId) {
  const c = await db.prepare("SELECT id FROM chat_conversations WHERE kind='class' AND class_id=?").get(classId); if (!c) return;
  const files = await db.prepare('SELECT f.id,f.storage FROM chat_messages m JOIN files f ON f.id=m.file_id WHERE m.conversation_id=?').all(c.id);
  await db.prepare('DELETE FROM chat_messages WHERE conversation_id=?').run(c.id);
  await db.prepare('DELETE FROM chat_reads WHERE conversation_id=?').run(c.id);
  await db.prepare('DELETE FROM chat_conversations WHERE id=?').run(c.id);
  await rmFiles(db, uploadDir, files);
}
async function purgeSchool(db, schoolId) {
  await db.prepare('DELETE FROM chat_reads WHERE conversation_id IN (SELECT id FROM chat_conversations WHERE school_id=?)').run(schoolId);
  await db.prepare('DELETE FROM chat_messages WHERE conversation_id IN (SELECT id FROM chat_conversations WHERE school_id=?)').run(schoolId);
  await db.prepare('DELETE FROM chat_conversations WHERE school_id=?').run(schoolId);
}
async function rmFiles(db, uploadDir, files) {
  const seen = new Set();
  for (const f of files) { if (seen.has(f.id)) continue; seen.add(f.id); try { if (uploadDir) fs.unlinkSync(path.join(uploadDir, f.storage)); } catch {} await db.prepare('DELETE FROM files WHERE id=?').run(f.id); }
}

module.exports = { mount, SCHEMA, purgeUser, purgeClass, purgeSchool };
