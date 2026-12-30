'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const C = require('./config');
const D = require('./database');
const bot = require('./bot');

const streams = new Map();
const hits = new Map();
const rooms = new Map();
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (s, m) => { throw new HttpError(s, m); };

function limit(key, max, ms) {
  const now = Date.now();
  let h = hits.get(key);
  if (!h || h.until < now) hits.set(key, h = { n: 0, until: now + ms });
  if (++h.n > max) fail(429, 'تلاش زیاد؛ کمی بعد امتحان کنید');
}
const cookie = req => (/(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || '') || [])[1];

function userOf(req) {
  const t = cookie(req);
  if (!t) return null;
  const s = D.get('SELECT * FROM sessions WHERE hash=?', D.hmac(t));
  if (!s || s.expires <= Date.now()) return null;
  const u = D.get('SELECT * FROM users WHERE id=?', s.user_id);
  if (!u || u.banned || D.role(u) === 'expired') return null;
  return { ...u, expires: s.expires };
}
function login(req, res, u) {
  if (u.banned) fail(403, 'حساب مسدود است');
  const token = crypto.randomBytes(32).toString('hex');
  const ms = u.role === 'guest' ? C.GUEST_MS : C.SESSION_MS;
  D.run('INSERT INTO sessions VALUES(?,?,?)', D.hmac(token), u.id, Date.now() + ms);
  D.run('INSERT INTO logs(user_id,action,at) VALUES(?,?,?)', u.id, 'login', Date.now());
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader('set-cookie', `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.ceil(ms / 1000)}${secure}`);
  return { ok: true };
}
const publicUser = u => ({ id: u.id, name: u.name, role: D.role(u), verified: !!u.verified, online: !u.hide_seen && streams.has(u.id), avatar: u.avatar });
const meView = u => ({ ...publicUser(u), background: u.background, expires: u.expires, phone: u.phone, username: u.username, bio: u.bio, showPhone: !!u.show_phone, hideSeen: !!u.hide_seen, blockedCount: D.get('SELECT COUNT(*) n FROM blocks WHERE user_id=?', u.id).n });

function push(userIds, data) {
  for (const id of userIds) for (const res of streams.get(id) || []) res.write(`data: ${JSON.stringify(data)}\n\n`);
}
const memberIds = chatId => D.all('SELECT user_id FROM members WHERE chat_id=?', chatId).map(r => r.user_id);
const notify = chatId => push(memberIds(chatId), { chat: chatId });

function chatFor(u, id) {
  const c = D.get('SELECT c.* FROM chats c JOIN members m ON m.chat_id=c.id WHERE c.id=? AND m.user_id=?', Number(id), u.id);
  return c || fail(404, 'چت پیدا نشد');
}
const peerOf = (u, c) => D.get('SELECT u.* FROM users u JOIN members m ON m.user_id=u.id WHERE m.chat_id=? AND u.id<>?', c.id, u.id);

const cannotWrite = (u, p) => !!D.get('SELECT 1 FROM blocks WHERE user_id=? AND target_id=?', p.id, u.id)
  || (u.role !== 'owner' && !!D.get('SELECT 1 FROM blocks WHERE user_id=? AND target_id=?', u.id, p.id));

function profileView(u, id) {
  const o = D.get('SELECT * FROM users WHERE id=? AND banned=0', Number(id)) || fail(404, 'کاربر نیست');
  const shared = o.id === u.id || D.get('SELECT 1 FROM members a JOIN members b ON a.chat_id=b.chat_id WHERE a.user_id=? AND b.user_id=?', u.id, o.id);
  const listed = o.role !== 'guest' && (o.role !== 'owner' || D.isPro(u));
  if (!shared && !listed && u.role !== 'owner') fail(404, 'کاربر نیست');
  const theyBlocked = !!D.get('SELECT 1 FROM blocks WHERE user_id=? AND target_id=?', o.id, u.id);
  const seePhone = o.id === u.id || u.role === 'owner' || (o.show_phone && u.role !== 'guest' && !theyBlocked);
  const hidden = o.hide_seen || theyBlocked;
  return { ...publicUser(o), online: !hidden && streams.has(o.id), lastSeen: hidden ? null : o.last_seen, username: o.username, bio: o.bio, phone: seePhone ? o.phone : null };
}
const isGroup = c => c.type === 'group' || c.type === 'channel';
const isChatAdmin = (userId, chatId) => !!D.get('SELECT 1 FROM admins WHERE chat_id=? AND user_id=?', chatId, userId);
const canManage = (u, c) => isGroup(c) && (c.creator === u.id || u.role === 'owner' || isChatAdmin(u.id, c.id));

function leaveVoice(userId, chatId) {
  for (const [id, room] of rooms) {
    if (chatId && id !== chatId) continue;
    for (const [peer, uid] of room) {
      if (uid !== userId) continue;
      room.delete(peer);
      push(memberIds(id), { voice: id, left: peer });
      notify(id);
    }
    if (!room.size) rooms.delete(id);
  }
}
function ownerGate(u, other, chatId) {
  if (other.role !== 'owner' || D.isPro(u)) return;
  if (!chatId || !D.get('SELECT 1 FROM messages WHERE chat_id=? AND user_id=?', chatId, other.id)) fail(403, 'شروع چت با مالک ممکن نیست');
}
function assertCanPost(u, c) {
  if (c.type === 'channel' && !canManage(u, c)) fail(403, 'فقط مدیر کانال پیام می‌فرستد');
  if (c.type !== 'private') return;
  const p = peerOf(u, c);
  if (!p) fail(404, 'طرف گفتگو نیست');
  if (cannotWrite(u, p)) fail(403, 'این گفتگو مسدود است');
  ownerGate(u, p, c.id);
}
function canDelete(u, c, m) {
  if (m.user_id === u.id || u.role === 'owner') return true;
  const author = D.get('SELECT * FROM users WHERE id=?', m.user_id);
  return isGroup(c) && (c.creator === u.id || isChatAdmin(u.id, c.id)) && m.user_id !== c.creator && !D.isPro(author);
}

function chatView(u, c) {
  const last = D.get('SELECT kind,body,created FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 1', c.id);
  const peer = c.type === 'private' ? peerOf(u, c) : null;
  const unread = D.get('SELECT COUNT(*) n FROM messages WHERE chat_id=? AND user_id<>? AND id>COALESCE((SELECT last_id FROM reads WHERE chat_id=? AND user_id=?),0)', c.id, u.id, c.id, u.id).n;
  return {
    unread, id: c.id, type: c.type, title: peer ? peer.name : c.title, verified: peer ? !!peer.verified : !!c.verified,
    members: memberIds(c.id).length, testMembers: c.test_members, invite: c.type === 'group' || c.type === 'channel' ? c.invite : null,
    peer: peer ? publicUser(peer) : null, mine: c.creator === u.id,
    avatar: peer ? peer.avatar : c.avatar, manage: canManage(u, c), voice: rooms.get(c.id)?.size || 0,
    canPost: c.type !== 'channel' || canManage(u, c),
    last: last ? { kind: last.kind, text: (last.body || '').replace(/\][^\]\[]+\[/g, '•••').slice(0, 60), at: last.created } : null
  };
}
function messagesView(u, c) {
  const seen = D.get('SELECT MAX(last_id) n FROM reads WHERE chat_id=? AND user_id<>?', c.id, u.id).n || 0;
  return D.all('SELECT * FROM (SELECT * FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 200) ORDER BY id', c.id).map(m => {
    const author = D.get('SELECT * FROM users WHERE id=?', m.user_id);
    const reply = m.reply_to && D.get('SELECT kind,body FROM messages WHERE id=?', m.reply_to);
    return {
      id: m.id, user: publicUser(author), kind: m.kind, body: m.body, file: m.file, fileName: m.file_name, forwarded: m.forwarded, color: !!m.color, at: m.created,
      reply: reply ? (reply.body || reply.kind).replace(/\][^\]\[]+\[/g, '•••').slice(0, 60) : null,
      reactions: D.all('SELECT emoji, COUNT(*) n FROM reactions WHERE message_id=? GROUP BY emoji', m.id),
      canDelete: canDelete(u, c, m), seen: m.id <= seen
    };
  });
}

const MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm',
  'audio/webm': 'weba', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3' };
const TYPES = Object.fromEntries(Object.entries(MIME).map(([k, v]) => [v, k]));

function saveJpeg(data) {
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(data || ''));
  const bytes = match && Buffer.from(match[1], 'base64');
  if (!bytes || bytes.length > 500000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) fail(400, 'عکس نامعتبر');
  const name = crypto.randomBytes(16).toString('hex') + '.jpg';
  fs.writeFileSync(path.join(C.UPLOAD_DIR, name), bytes);
  return '/uploads/' + name;
}

function saveMessage(u, c, b) {
  const kind = String(b.kind || 'text');
  let body = String(b.body || '').trim().slice(0, 4000), file = null, fileName = null;
  if (kind === 'text') { if (!body) fail(400, 'پیام خالی است'); }
  else if (kind === 'sticker') {
    if (!D.isPro(u)) fail(403, 'استیکر مخصوص پرو است');
    if (!/^[ta]([0-9]|[12][0-9])$/.test(body)) fail(400, 'استیکر نامعتبر');
  } else if (['image', 'video', 'voice', 'file'].includes(kind)) {
    const match = /^data:([^,]*?);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
    if (!match) fail(400, 'فایل نامعتبر');
    const bytes = Buffer.from(match[2], 'base64');
    if (bytes.length > C.MAX_UPLOAD) fail(413, 'حداکثر ۱۰ مگابایت');
    const ext = MIME[match[1].split(';')[0]];
    const wanted = { image: 'image/', video: 'video/', voice: 'audio/' }[kind];
    if (wanted && !(ext && TYPES[ext].startsWith(wanted))) fail(400, 'فرمت پشتیبانی نمی‌شود');
    const name = crypto.randomBytes(16).toString('hex') + '.' + (wanted ? ext : 'bin');
    fs.writeFileSync(path.join(C.UPLOAD_DIR, name), bytes);
    file = '/uploads/' + name;
    fileName = String(b.fileName || 'file').slice(0, 120);
  } else fail(400, 'نوع پیام نامعتبر');
  const reply = b.replyTo && D.get('SELECT id FROM messages WHERE id=? AND chat_id=?', Number(b.replyTo), c.id);
  D.run('INSERT INTO messages(chat_id,user_id,kind,body,file,file_name,reply_to,color,created) VALUES(?,?,?,?,?,?,?,?,?)',
    c.id, u.id, kind, body, file, fileName, reply ? reply.id : null, b.color && D.isPro(u) ? 1 : 0, Date.now());
}

function verifyCode(key, code) {
  const row = D.get('SELECT * FROM codes WHERE phone=?', key);
  if (!row || row.expires < Date.now() || row.tries >= 5) fail(401, 'کد نامعتبر یا منقضی است');
  if (row.hash !== D.hmac(String(code || '').trim())) {
    D.run('UPDATE codes SET tries=tries+1 WHERE phone=?', key);
    fail(401, 'کد اشتباه است');
  }
  D.run('DELETE FROM codes WHERE phone=?', key);
  return row;
}

const auth = {
  owner(req, res, b) {
    if (D.get("SELECT 1 FROM users WHERE role='owner'")) fail(403, 'قفل شده است');
    if (String(b.phone).replace(/\s/g, '') !== C.OWNER_PHONE) fail(401, 'اطلاعات نادرست');
    const row = verifyCode('owner', b.code);
    const password = String(b.password || '');
    if (password.length < 8) { D.run('INSERT OR REPLACE INTO codes VALUES(?,?,?,?,0)', 'owner', row.hash, row.telegram_id, row.expires); fail(400, 'رمز حداقل ۸ حرف'); }
    const made = D.createPro('owner', password, 0);
    D.run("UPDATE users SET role='owner', verified=1, name='Owner', phone=?, telegram_id=? WHERE id=?", C.OWNER_PHONE, row.telegram_id, made.id);
    return login(req, res, D.get('SELECT * FROM users WHERE id=?', made.id));
  },
  normal(req, res, b) {
    const phone = bot.normalizePhone(b.phone);
    if (phone.length !== 11) fail(400, 'شماره باید ۱۱ رقم باشد');
    const row = verifyCode(phone, b.code);
    let u = D.get('SELECT * FROM users WHERE phone=?', phone);
    if (u && u.telegram_id !== row.telegram_id) D.run('UPDATE users SET telegram_id=? WHERE id=?', row.telegram_id, u.id);
    if (!u) u = D.createUser({ name: 'کاربر ' + phone.slice(-4), phone, telegram_id: row.telegram_id, role: 'normal' });
    return login(req, res, u);
  },
  guest(req, res) {
    limit('guest:' + ip(req), 10, 3600000);
    return login(req, res, D.createUser({ name: 'مهمان ' + crypto.randomInt(1000, 9999), role: 'guest' }));
  },
  pro(req, res, b) {
    const u = D.get('SELECT * FROM users WHERE username=?', String(b.username || '').toLowerCase());
    if (!u || !D.checkPassword(String(b.password || ''), u.pass) || !D.isPro(u)) fail(401, 'نام کاربری یا رمز نادرست است');
    return login(req, res, u);
  }
};
const ip = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();

function api(req, res, url, b) {
  const route = req.method + ' ' + url.pathname.slice(4);
  if (req.method === 'POST' && route.startsWith('POST /auth/')) {
    const kind = route.slice(11);
    if (!Object.hasOwn(auth, kind)) fail(404, 'not found');
    if (kind !== 'guest') limit('auth:' + ip(req), 20, 600000);
    return auth[kind](req, res, b);
  }
  if (route === 'GET /status') return { ownerSetup: !D.get("SELECT 1 FROM users WHERE role='owner'") };
  const u = userOf(req) || fail(401, 'وارد شوید');
  if (req.method === 'POST') limit('post:' + u.id, 240, 60000);

  if (route === 'GET /me') return meView(u);
  if (route === 'POST /logout') {
    D.run('DELETE FROM sessions WHERE hash=?', D.hmac(cookie(req)));
    D.run('INSERT INTO logs(user_id,action,at) VALUES(?,?,?)', u.id, 'logout', Date.now());
    return { ok: true };
  }
  if (route === 'POST /name') {
    const name = String(b.name || '').trim().slice(0, 30);
    if (!name) fail(400, 'نام خالی است');
    D.run('UPDATE users SET name=? WHERE id=?', name, u.id);
    return { ok: true };
  }
  if (route === 'GET /profile') return profileView(u, url.searchParams.get('id'));
  if (route === 'POST /privacy') {
    D.run('UPDATE users SET show_phone=?, hide_seen=? WHERE id=?', b.showPhone === true ? 1 : 0, b.hideSeen === true ? 1 : 0, u.id);
    return { ok: true };
  }
  if (route === 'GET /chats') {
    return D.all('SELECT c.* FROM chats c JOIN members m ON m.chat_id=c.id WHERE m.user_id=?', u.id)
      .map(c => chatView(u, c)).sort((x, y) => (y.last?.at || 0) - (x.last?.at || 0));
  }
  if (route === 'GET /contacts') {
    return D.all("SELECT * FROM users WHERE id<>? AND banned=0 AND role<>'guest' ORDER BY name LIMIT 500", u.id)
      .filter(o => o.role !== 'owner' || D.isPro(u))
      .map(o => ({ ...publicUser(o), blocked: !!D.get('SELECT 1 FROM blocks WHERE user_id=? AND target_id=?', u.id, o.id) }));
  }
  if (route === 'GET /messages') return messagesView(u, chatFor(u, url.searchParams.get('chat')));
  if (route === 'POST /private') {
    const other = D.get('SELECT * FROM users WHERE id=? AND banned=0', Number(b.userId)) || fail(404, 'کاربر نیست');
    if (other.id === u.id) fail(400, 'نامعتبر');
    const pair = [u.id, other.id].sort((x, y) => x - y).join(':');
    let c = D.get('SELECT * FROM chats WHERE pair=?', pair);
    ownerGate(u, other, c?.id);
    if (cannotWrite(u, other)) fail(403, 'این گفتگو مسدود است');
    if (!c) {
      const id = Number(D.run("INSERT INTO chats(type,creator,pair) VALUES('private',?,?)", u.id, pair).lastInsertRowid);
      D.run('INSERT INTO members VALUES(?,?)', id, u.id);
      D.run('INSERT INTO members VALUES(?,?)', id, other.id);
      c = { id };
    }
    return { id: c.id };
  }
  if (route === 'POST /chats') {
    if (u.role === 'guest') fail(403, 'مهمان نمی‌تواند گروه بسازد');
    const title = String(b.title || '').trim().slice(0, 50);
    if (!title || !['group', 'channel'].includes(b.type)) fail(400, 'نام یا نوع نامعتبر');
    const id = Number(D.run('INSERT INTO chats(type,title,creator,invite) VALUES(?,?,?,?)', b.type, title, u.id, crypto.randomBytes(9).toString('base64url')).lastInsertRowid);
    D.run('INSERT INTO members VALUES(?,?)', id, u.id);
    return { id };
  }
  if (route === 'POST /join') {
    const c = D.get('SELECT * FROM chats WHERE invite=?', String(b.invite || '').trim()) || fail(404, 'لینک نامعتبر است');
    D.run('INSERT OR IGNORE INTO members VALUES(?,?)', c.id, u.id);
    notify(c.id);
    return { id: c.id };
  }
  if (route === 'GET /members') {
    const c = chatFor(u, url.searchParams.get('chat'));
    if (!isGroup(c) || (c.type === 'channel' && !canManage(u, c))) fail(403, 'فهرست اعضا در دسترس نیست');
    return {
      canPromote: c.creator === u.id || u.role === 'owner',
      members: D.all('SELECT u.* FROM users u JOIN members m ON m.user_id=u.id WHERE m.chat_id=? ORDER BY u.name LIMIT 1000', c.id)
        .map(o => ({ ...publicUser(o), creator: o.id === c.creator, admin: isChatAdmin(o.id, c.id) }))
    };
  }
  if (route === 'POST /admins') {
    const c = chatFor(u, b.chatId);
    if (!isGroup(c) || (c.creator !== u.id && u.role !== 'owner')) fail(403, 'فقط سازنده می‌تواند ادمین تعیین کند');
    const other = D.get('SELECT u.* FROM users u JOIN members m ON m.user_id=u.id WHERE m.chat_id=? AND u.id=?', c.id, Number(b.userId));
    if (!other || other.id === c.creator || other.role === 'guest') fail(400, 'کاربر نامعتبر');
    if (b.on === true) D.run('INSERT OR IGNORE INTO admins VALUES(?,?)', c.id, other.id);
    else D.run('DELETE FROM admins WHERE chat_id=? AND user_id=?', c.id, other.id);
    notify(c.id);
    return { ok: true };
  }
  if (route === 'POST /chat-photo') {
    const c = chatFor(u, b.chatId);
    if (!canManage(u, c)) fail(403, 'فقط مدیر');
    const file = saveJpeg(b.data);
    D.run('UPDATE chats SET avatar=? WHERE id=?', file, c.id);
    if (c.avatar) fs.rmSync(path.join(C.UPLOAD_DIR, path.basename(c.avatar)), { force: true });
    notify(c.id);
    return { ok: true };
  }
  if (route.startsWith('POST /voice/')) {
    const c = chatFor(u, b.chatId);
    if (c.type !== 'group') fail(400, 'گفتگوی صوتی فقط برای گروه است');
    if (route === 'POST /voice/leave') {
      if (rooms.get(c.id)?.get(String(b.peer)) === u.id) leaveVoice(u.id, c.id);
      return { ok: true };
    }
    if (route === 'POST /voice/join') {
      if (!streams.has(u.id)) fail(409, 'اتصال برقرار نیست؛ دوباره امتحان کنید');
      leaveVoice(u.id);
      if ((rooms.get(c.id)?.size || 0) >= C.VOICE_MAX) fail(409, 'گفتگو پر است');
      const room = rooms.get(c.id) || new Map();
      const peers = [...room.keys()];
      const peer = crypto.randomBytes(8).toString('hex');
      room.set(peer, u.id);
      rooms.set(c.id, room);
      notify(c.id);
      return { peer, peers, ice: C.ICE };
    }
    if (route === 'POST /voice/signal') {
      const room = rooms.get(c.id);
      if (room?.get(String(b.from)) !== u.id || !room.has(String(b.to))) fail(404, 'طرف گفتگو نیست');
      if (!b.data || JSON.stringify(b.data).length > 20000) fail(400, 'نامعتبر');
      push([room.get(String(b.to))], { voice: c.id, from: String(b.from), to: String(b.to), data: b.data });
      return { ok: true };
    }
    fail(404, 'not found');
  }
  if (route === 'POST /send') {
    const c = chatFor(u, b.chatId);
    assertCanPost(u, c);
    saveMessage(u, c, b);
    notify(c.id);
    return { ok: true };
  }
  if (['POST /delete', 'POST /react', 'POST /forward'].includes(route)) {
    const m = D.get('SELECT * FROM messages WHERE id=?', Number(b.messageId)) || fail(404, 'پیام نیست');
    const c = chatFor(u, m.chat_id);
    if (route === 'POST /delete') {
      if (!canDelete(u, c, m)) fail(403, 'اجازه حذف ندارید');
      D.run('DELETE FROM reactions WHERE message_id=?', m.id);
      D.run('DELETE FROM messages WHERE id=?', m.id);
      if (m.file && !D.get('SELECT 1 FROM messages WHERE file=? UNION SELECT 1 FROM gifs WHERE file=?', m.file, m.file)) fs.rmSync(path.join(C.UPLOAD_DIR, path.basename(m.file)), { force: true });
      notify(c.id);
    } else if (route === 'POST /react') {
      if (!['👍', '❤️', '🔥', '😂', '😮', '😢'].includes(b.emoji)) fail(400, 'نامعتبر');
      const old = D.get('SELECT emoji FROM reactions WHERE message_id=? AND user_id=?', m.id, u.id);
      if (old?.emoji === b.emoji) D.run('DELETE FROM reactions WHERE message_id=? AND user_id=?', m.id, u.id);
      else D.run('INSERT OR REPLACE INTO reactions VALUES(?,?,?)', m.id, u.id, b.emoji);
      notify(c.id);
    } else {
      const target = chatFor(u, b.chatId);
      assertCanPost(u, target);
      if (m.kind === 'sticker' && !D.isPro(u)) fail(403, 'استیکر مخصوص پرو است');
      const author = D.get('SELECT name FROM users WHERE id=?', m.user_id);
      D.run('INSERT INTO messages(chat_id,user_id,kind,body,file,file_name,forwarded,created) VALUES(?,?,?,?,?,?,?,?)',
        target.id, u.id, m.kind, m.body, m.file, m.file_name, author.name, Date.now());
      notify(target.id);
    }
    return { ok: true };
  }
  if (route === 'POST /read') {
    const c = chatFor(u, b.chatId);
    const last = D.get('SELECT MAX(id) n FROM messages WHERE chat_id=?', c.id).n || 0;
    const old = D.get('SELECT last_id FROM reads WHERE chat_id=? AND user_id=?', c.id, u.id);
    if (last > (old?.last_id || 0)) {
      D.run('INSERT OR REPLACE INTO reads VALUES(?,?,?)', c.id, u.id, last);
      notify(c.id);
    }
    return { ok: true };
  }
  if (route === 'POST /typing') {
    const c = chatFor(u, b.chatId);
    assertCanPost(u, c);
    push(memberIds(c.id).filter(id => id !== u.id), { typing: c.id, name: u.name });
    return { ok: true };
  }
  if (route === 'POST /bio') {
    D.run('UPDATE users SET bio=? WHERE id=?', String(b.bio || '').trim().slice(0, 100), u.id);
    return { ok: true };
  }
  if (route === 'POST /avatar') {
    const file = saveJpeg(b.data);
    const old = D.get('SELECT avatar FROM users WHERE id=?', u.id).avatar;
    D.run('UPDATE users SET avatar=? WHERE id=?', file, u.id);
    if (old) fs.rmSync(path.join(C.UPLOAD_DIR, path.basename(old)), { force: true });
    return { ok: true };
  }
  if (route === 'GET /gifs') return D.all('SELECT * FROM gifs ORDER BY id DESC');
  if (route === 'POST /gif-send') {
    const c = chatFor(u, b.chatId);
    assertCanPost(u, c);
    const g = D.get('SELECT * FROM gifs WHERE id=?', Number(b.gifId)) || fail(404, 'گیف پیدا نشد');
    const reply = b.replyTo && D.get('SELECT id FROM messages WHERE id=? AND chat_id=?', Number(b.replyTo), c.id);
    D.run("INSERT INTO messages(chat_id,user_id,kind,body,file,file_name,reply_to,created) VALUES(?,?,'image','',?,'gif',?,?)", c.id, u.id, g.file, reply ? reply.id : null, Date.now());
    notify(c.id);
    return { ok: true };
  }
  if (u.role === 'owner' && route === 'POST /gif-add') {
    const match = /^data:image\/gif;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
    const bytes = match && Buffer.from(match[1], 'base64');
    if (!bytes || bytes.length > C.MAX_UPLOAD || !bytes.subarray(0, 4).equals(Buffer.from('GIF8'))) fail(400, 'فقط GIF تا ۱۰ مگابایت');
    const name = crypto.randomBytes(16).toString('hex') + '.gif';
    fs.writeFileSync(path.join(C.UPLOAD_DIR, name), bytes);
    D.run('INSERT INTO gifs(file) VALUES(?)', '/uploads/' + name);
    return { ok: true };
  }
  if (u.role === 'owner' && route === 'POST /gif-remove') {
    const g = D.get('SELECT * FROM gifs WHERE id=?', Number(b.gifId)) || fail(404, 'گیف پیدا نشد');
    D.run('DELETE FROM gifs WHERE id=?', g.id);
    if (!D.get('SELECT 1 FROM messages WHERE file=?', g.file)) fs.rmSync(path.join(C.UPLOAD_DIR, path.basename(g.file)), { force: true });
    return { ok: true };
  }
  if (route === 'POST /block') {
    if (!D.isPro(u)) fail(403, 'مخصوص پرو');
    const other = D.get('SELECT * FROM users WHERE id=?', Number(b.userId));
    if (!other || other.role === 'owner' || other.id === u.id) fail(403, 'ممکن نیست');
    if (b.on) D.run('INSERT OR IGNORE INTO blocks VALUES(?,?)', u.id, other.id);
    else D.run('DELETE FROM blocks WHERE user_id=? AND target_id=?', u.id, other.id);
    return { ok: true };
  }
  if (u.role === 'owner' && route === 'GET /admin') {
    return D.all('SELECT * FROM users ORDER BY id DESC LIMIT 500').map(o => ({ ...publicUser(o), phone: o.phone, telegram: o.telegram_id, banned: !!o.banned }));
  }
  if (u.role === 'owner' && route === 'POST /admin') {
    const o = D.get('SELECT * FROM users WHERE id=?', Number(b.userId));
    if (!o || o.role === 'owner') fail(400, 'کاربر نامعتبر');
    if (b.action === 'verify') D.run('UPDATE users SET verified=1-verified WHERE id=?', o.id);
    else if (b.action === 'ban') {
      D.run('UPDATE users SET banned=1-banned WHERE id=?', o.id);
      D.run('DELETE FROM sessions WHERE user_id=?', o.id);
    } else fail(400, 'نامعتبر');
    return { ok: true };
  }
  return fail(404, 'not found');
}

function body(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', d => {
      size += d.length;
      if (size > C.MAX_UPLOAD * 1.4) { reject(new HttpError(413, 'حداکثر ۱۰ مگابایت')); req.removeAllListeners('data'); req.resume(); }
      else chunks.push(d);
    });
    req.on('end', () => {
      try {
        const v = JSON.parse(Buffer.concat(chunks).toString() || '{}');
        resolve(v && typeof v === 'object' ? v : {});
      } catch { reject(new HttpError(400, 'JSON نامعتبر')); }
    });
    req.on('error', reject);
  });
}

const STATIC = { '/': ['index.html', 'text/html'], '/styles.css': ['styles.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'],
  '/sw.js': ['sw.js', 'text/javascript'], '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/icon-192.png': ['icon-192.png', 'image/png'], '/icon-512.png': ['icon-512.png', 'image/png'] };

const server = http.createServer(async (req, res) => {
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('x-frame-options', 'DENY');
  res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data:");
  const json = (s, v) => { res.writeHead(s, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(v)); };
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/events') {
      const u = userOf(req) || fail(401, 'وارد شوید');
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      res.write(': ok\n\n');
      if (!streams.has(u.id)) streams.set(u.id, new Set());
      streams.get(u.id).add(res);
      D.run('UPDATE users SET last_seen=? WHERE id=?', Date.now(), u.id);
      const beat = setInterval(() => {
        if (!userOf(req)) return res.end('data: {"logout":true}\n\n');
        res.write(': beat\n\n');
      }, 15000);
      const expiry = setTimeout(() => res.end('data: {"logout":true}\n\n'), Math.min(u.expires - Date.now(), 2147483647));
      res.on('close', () => {
        clearInterval(beat); clearTimeout(expiry);
        streams.get(u.id)?.delete(res);
        D.run('UPDATE users SET last_seen=? WHERE id=?', Date.now(), u.id);
        if (!streams.get(u.id)?.size) { streams.delete(u.id); leaveVoice(u.id); }
      });
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      if (req.method === 'POST' && !String(req.headers['content-type']).startsWith('application/json')) fail(415, 'JSON لازم است');
      if (req.method === 'POST' && ['/api/send', '/api/gif-add', '/api/avatar', '/api/chat-photo'].includes(url.pathname) && !userOf(req)) fail(401, 'وارد شوید');
      const b = req.method === 'POST' ? await body(req) : {};
      return json(200, api(req, res, url, b));
    }
    if (url.pathname.startsWith('/uploads/')) {
      if (!userOf(req)) fail(401, 'وارد شوید');
      const name = path.basename(url.pathname);
      const file = path.join(C.UPLOAD_DIR, name);
      if (!/^[a-f0-9]{32}\.[a-z0-9]+$/.test(name) || !fs.existsSync(file)) fail(404, 'not found');
      const type = TYPES[name.split('.')[1]];
      res.setHeader('content-type', type || 'application/octet-stream');
      if (!type) res.setHeader('content-disposition', 'attachment');
      const size = fs.statSync(file).size;
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      let start = 0, end = size - 1;
      if (range && Number(range[1]) < size) {
        start = Number(range[1]);
        if (range[2]) end = Math.max(start, Math.min(end, Number(range[2])));
        res.statusCode = 206;
        res.setHeader('content-range', `bytes ${start}-${end}/${size}`);
      }
      res.setHeader('accept-ranges', 'bytes');
      res.setHeader('content-length', Math.max(0, end - start + 1));
      if (!size) return res.end();
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    if (Object.hasOwn(STATIC, url.pathname)) {
      const [file, type] = STATIC[url.pathname];
      res.writeHead(200, { 'content-type': type.startsWith('image/') ? type : type + '; charset=utf-8', 'cache-control': 'no-cache' });
      return res.end(fs.readFileSync(path.join(__dirname, 'public', file)));
    }
    fail(404, 'not found');
  } catch (e) {
    if (!e.status) console.error(e);
    if (!res.headersSent) json(e.status || 500, { error: e.status ? e.message : 'خطای سرور' });
    else res.end();
  }
});

setInterval(() => {
  const now = Date.now();
  D.run('DELETE FROM sessions WHERE expires<?', now);
  D.run('DELETE FROM codes WHERE expires<?', now);
  for (const [k, v] of hits) if (v.until < now) hits.delete(k);
}, 60000).unref();

server.listen(C.PORT, '0.0.0.0', () => console.log('Nova Chat on port ' + C.PORT));
bot.start();
