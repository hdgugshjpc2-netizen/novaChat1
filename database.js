'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const C = require('./config');

fs.mkdirSync(path.dirname(C.DB_PATH), { recursive: true });
fs.mkdirSync(C.UPLOAD_DIR, { recursive: true });
const db = new DatabaseSync(C.DB_PATH);
db.exec(`
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, username TEXT UNIQUE, phone TEXT UNIQUE, telegram_id TEXT,
  role TEXT NOT NULL, pass TEXT, pro_until INTEGER, verified INTEGER DEFAULT 0, banned INTEGER DEFAULT 0, background TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER, expires INTEGER);
CREATE TABLE IF NOT EXISTS codes(phone TEXT PRIMARY KEY, hash TEXT, telegram_id TEXT, expires INTEGER, tries INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS chats(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, title TEXT, creator INTEGER, invite TEXT UNIQUE, pair TEXT UNIQUE, verified INTEGER DEFAULT 0, test_members INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS members(chat_id INTEGER, user_id INTEGER, PRIMARY KEY(chat_id,user_id));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER, user_id INTEGER, kind TEXT, body TEXT, file TEXT, file_name TEXT,
  reply_to INTEGER, forwarded TEXT, color INTEGER DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS reactions(message_id INTEGER, user_id INTEGER, emoji TEXT, PRIMARY KEY(message_id,user_id));
CREATE TABLE IF NOT EXISTS blocks(user_id INTEGER, target_id INTEGER, PRIMARY KEY(user_id,target_id));
CREATE TABLE IF NOT EXISTS gifs(id INTEGER PRIMARY KEY AUTOINCREMENT, file TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS logs(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, action TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
`);

db.exec('CREATE TABLE IF NOT EXISTS reads(chat_id INTEGER, user_id INTEGER, last_id INTEGER, PRIMARY KEY(chat_id,user_id))');
db.exec('CREATE TABLE IF NOT EXISTS admins(chat_id INTEGER, user_id INTEGER, PRIMARY KEY(chat_id,user_id))');
try { db.exec('ALTER TABLE chats ADD COLUMN avatar TEXT'); } catch (e) { if (!/duplicate column/.test(e.message)) throw e; }
for (const col of ['avatar TEXT', 'bio TEXT', 'show_phone INTEGER DEFAULT 0', 'hide_seen INTEGER DEFAULT 0', 'last_seen INTEGER']) {
  try { db.exec('ALTER TABLE users ADD COLUMN ' + col); } catch (e) { if (!/duplicate column/.test(e.message)) throw e; }
}

const get = (sql, ...a) => db.prepare(sql).get(...a);
const all = (sql, ...a) => db.prepare(sql).all(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);
const hmac = v => crypto.createHmac('sha256', C.SECRET).update(String(v)).digest('hex');

function hashPassword(p) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(p, salt, 32).toString('hex');
}
function checkPassword(p, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!hash) return false;
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), crypto.scryptSync(p, salt, 32));
}
function role(u) {
  if (u.role === 'pro' && u.pro_until && u.pro_until < Date.now()) return u.phone ? 'normal' : 'expired';
  return u.role;
}
const isPro = u => ['pro', 'owner'].includes(role(u));

function createUser(f) {
  const r = run('INSERT INTO users(name,username,phone,telegram_id,role,pass,pro_until,verified,created) VALUES(?,?,?,?,?,?,?,?,?)',
    f.name, f.username || null, f.phone || null, f.telegram_id || null, f.role, f.pass || null, f.pro_until || null, f.role === 'owner' ? 1 : 0, Date.now());
  const id = Number(r.lastInsertRowid);
  const saved = run("INSERT INTO chats(type,title,creator,pair) VALUES('saved','Saved Messages',?,?)", id, 'saved:' + id);
  run('INSERT INTO members VALUES(?,?)', Number(saved.lastInsertRowid), id);
  return get('SELECT * FROM users WHERE id=?', id);
}
function createPro(username, password, months) {
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username) || String(password).length < 8 || ![0, 1, 2, 3, 12].includes(months)) return null;
  const until = months ? Date.now() + months * 30 * 86400000 : null;
  const old = get('SELECT * FROM users WHERE username=?', username.toLowerCase());
  if (old) {
    if (old.role === 'owner') return null;
    run("UPDATE users SET role='pro', pass=?, pro_until=? WHERE id=?", hashPassword(password), until, old.id);
    run('DELETE FROM sessions WHERE user_id=?', old.id);
    return old;
  }
  return createUser({ name: username, username: username.toLowerCase(), role: 'pro', pass: hashPassword(password), pro_until: until });
}

module.exports = { get, all, run, hmac, checkPassword, createUser, createPro, role, isPro };
