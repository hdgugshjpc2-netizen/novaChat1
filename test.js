'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const PORT = 3000 + Math.floor(Math.random() * 2000);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nova-'));
const queue = [], sent = [], documents = [];
let updateId = 1;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const telegram = http.createServer((req, res) => {
  let raw = '';
  req.setEncoding('latin1');
  req.on('data', d => raw += d);
  req.on('end', async () => {
    if (req.url.endsWith('/sendDocument')) { documents.push(Buffer.from(raw, 'latin1')); return res.end('{"ok":true}'); }
    const b = JSON.parse(Buffer.from(raw, 'latin1').toString() || '{}');
    let result = true;
    if (req.url.endsWith('/getUpdates')) { if (!queue.length) await sleep(30); result = queue.splice(0); }
    else sent.push(b);
    res.end(JSON.stringify({ ok: true, result }));
  });
});
async function tg(from, extra) {
  const before = sent.length;
  queue.push({ update_id: updateId++, message: { chat: { id: from, type: 'private' }, from: { id: from, first_name: 'x' }, ...extra } });
  for (let i = 0; i < 200 && sent.length === before; i++) await sleep(10);
  return sent[sent.length - 1].text;
}
const client = () => {
  let cookie = '';
  const call = async (url, data, status = 200) => {
    const r = await fetch(`http://127.0.0.1:${PORT}${url}`, data ? { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(data) } : { headers: { cookie } });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await r.text();
    assert.equal(r.status, status, `${url} ${text.slice(0, 200)}`);
    return text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : text;
  };
  return call;
};

(async () => {
  await new Promise(r => telegram.listen(0, r));
  const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], {
    cwd: __dirname, stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, PORT, DATABASE_URL: path.join(dir, 'nova.db'), JWT_SECRET: 'test', TELEGRAM_BOT_TOKEN: 'T', OWNER_TELEGRAM_ID: '1', ADMIN_TELEGRAM_IDS: '7', GUEST_MS: '1500', TELEGRAM_API: `http://127.0.0.1:${telegram.address().port}` }
  });
  try {
    for (let i = 0; i < 100; i++) { try { await fetch(`http://127.0.0.1:${PORT}/api/status`); break; } catch { await sleep(50); } }
    const code = text => /\d{10}/.exec(text)[0];
    const owner = client(), user = client(), pro = client(), guest = client(), anon = client();
    for (const p of ['/', '/app.js', '/styles.css', '/sw.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png']) await anon(p);
    await anon('/config.js', null, 404);
    await anon('/api/chats', null, 401);

    const ownerCode = code(await tg(1, { text: '/start' }));
    await owner('/api/auth/owner', { phone: '+2480975', code: '0000000000x', password: 'ownerpass1' }, 401);
    await owner('/api/auth/owner', { phone: '+2480975', code: ownerCode, password: 'ownerpass1' });
    assert.equal((await anon('/api/status')).ownerSetup, false);
    await anon('/api/auth/owner', { phone: '+2480975', code: ownerCode, password: 'ownerpass1' }, 403);

    assert.match(await tg(5, { contact: { user_id: 99, phone_number: '+989120000000' } }), /خودتان/);
    const userCode = code(await tg(5, { contact: { user_id: 5, phone_number: '+989121234567' } }));
    await user('/api/auth/normal', { phone: '09121234567', code: userCode });
    await anon('/api/auth/normal', { phone: '09121234567', code: userCode }, 401);

    assert.match(await tg(1, { text: '/pro arya secretpass1 1' }), /آماده/);
    await pro('/api/auth/pro', { username: 'arya', password: 'wrongpass' }, 401);
    await pro('/api/auth/pro', { username: 'arya', password: 'secretpass1' });

    const ownerId = (await owner('/api/me')).id, userId = (await user('/api/me')).id, proId = (await pro('/api/me')).id;
    await user('/api/private', { userId: ownerId }, 403);
    const pv = (await owner('/api/private', { userId })).id;
    await user('/api/send', { chatId: pv, body: 'x' }, 403);
    await owner('/api/send', { chatId: pv, body: 'سلام' });
    await user('/api/send', { chatId: pv, body: 'درود', color: true });
    let msgs = await user('/api/messages?chat=' + pv);
    assert.equal(msgs.length, 2);
    assert.equal(msgs[1].color, false);
    await user('/api/delete', { messageId: msgs[0].id }, 403);
    await user('/api/react', { messageId: msgs[0].id, emoji: '🔥' });
    await user('/api/send', { chatId: pv, kind: 'sticker', body: 't0' }, 403);
    await pro('/api/messages?chat=' + pv, null, 404);
    await pro('/api/delete', { messageId: msgs[0].id }, 404);
    await user('/api/forward', { messageId: msgs[0].id, chatId: 9999 }, 404);

    const pp = (await pro('/api/private', { userId })).id;
    await pro('/api/send', { chatId: pp, kind: 'sticker', body: 'a29' });
    await pro('/api/send', { chatId: pp, body: 'رنگی', color: true });
    msgs = await user('/api/messages?chat=' + pp);
    assert.equal(msgs[1].color, true);
    await user('/api/delete', { messageId: msgs[0].id }, 403);
    await user('/api/block', { userId: proId, on: true }, 403);
    await pro('/api/block', { userId, on: true });
    await user('/api/send', { chatId: pp, body: 'x' }, 403);
    await pro('/api/block', { userId, on: false });

    const png = 'data:image/png;base64,iVBORw0KGgo=';
    await user('/api/send', { chatId: pp, kind: 'image', data: png });
    await user('/api/send', { chatId: pp, kind: 'image', data: 'data:text/html;base64,PGI+' }, 400);
    await user('/api/send', { chatId: pp, kind: 'file', data: 'data:text/html;base64,PGI+', fileName: 'a.html' });
    msgs = await user('/api/messages?chat=' + pp);
    await user(msgs[2].file);
    await anon(msgs[2].file, null, 401);
    assert.match(msgs[3].file, /\.bin$/);

    const channel = (await owner('/api/chats', { type: 'channel', title: 'Nova' })).id;
    const invite = (await owner('/api/chats')).find(c => c.id === channel).invite;
    await user('/api/join', { invite });
    await user('/api/send', { chatId: channel, body: 'x' }, 403);
    await tg(1, { text: `/test ${channel} 100` });
    const view = (await user('/api/chats')).find(c => c.id === channel);
    assert.deepEqual([view.members, view.testMembers], [2, 100]);
    assert.doesNotMatch(await tg(5, { text: '/users' }), /tg:/);
    await user('/api/admin', null, 404);

    const gif = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    await user('/api/gif-add', { data: gif }, 404);
    await owner('/api/gif-add', { data: png }, 400);
    await owner('/api/gif-add', { data: gif });
    const [item] = await user('/api/gifs');
    await user('/api/gif-send', { chatId: pp, gifId: item.id });
    await user('/api/gif-send', { chatId: channel, gifId: item.id }, 403);
    const sentGif = (await user('/api/messages?chat=' + pp)).at(-1);
    await user('/api/delete', { messageId: sentGif.id });
    await user(item.file);
    await owner('/api/gif-remove', { gifId: item.id });
    await user(item.file, null, 404);

    const count = async () => (await user('/api/chats')).find(c => c.id === pp).unread;
    await user('/api/read', { chatId: pp });
    await pro('/api/send', { chatId: pp, body: 'new' });
    assert.equal(await count(), 1);
    assert.equal((await pro('/api/messages?chat=' + pp)).at(-1).seen, false);
    await user('/api/read', { chatId: pp });
    assert.equal(await count(), 0);
    assert.equal((await pro('/api/messages?chat=' + pp)).at(-1).seen, true);
    await user('/api/typing', { chatId: pp });
    await user('/api/typing', { chatId: 9999 }, 404);
    await user('/api/bio', { bio: 'hi' });
    assert.equal((await user('/api/me')).bio, 'hi');
    await user('/api/avatar', { data: png }, 400);
    await user('/api/avatar', { data: 'data:image/jpeg;base64,/9j/4AAQ' });
    await user((await user('/api/me')).avatar);

    await tg(7, { text: '/pro buyer1 buyerpass1 12' });
    await sleep(200);
    assert.ok(sent.some(x => String(x.chat_id) === '7' && /buyer1 آماده/.test(x.text)));
    assert.match(await tg(7, { text: '/pro arya hacked12345 1' }), /قابل استفاده نیست/);
    assert.match(await tg(7, { text: '/pro owner hacked12345 1' }), /قابل استفاده نیست/);
    assert.match(await tg(7, { text: '/users' }), /دستور فروشنده/);
    assert.match(await tg(7, { text: '/ban 2' }), /دستور فروشنده/);
    assert.ok(sent.some(x => String(x.chat_id) === '1' && /buyer1/.test(x.text)));
    await client()('/api/auth/pro', { username: 'buyer1', password: 'buyerpass1' });
    await owner('/api/block', { userId, on: true });
    await owner('/api/send', { chatId: pv, body: 'پیام مالک' });
    await user('/api/send', { chatId: pv, body: 'x' }, 403);
    await owner('/api/block', { userId, on: false });
    await pro('/api/block', { userId, on: true });
    await pro('/api/send', { chatId: pp, body: 'x' }, 403);
    await pro('/api/block', { userId, on: false });

    assert.equal((await pro('/api/profile?id=' + userId)).phone, null);
    assert.equal((await owner('/api/profile?id=' + userId)).phone, '09121234567');
    await user('/api/privacy', { showPhone: true, hideSeen: true });
    const shown = await pro('/api/profile?id=' + userId);
    assert.deepEqual([shown.phone, shown.lastSeen, shown.online, shown.bio], ['09121234567', null, false, 'hi']);

    const room = (await owner('/api/chats', { type: 'group', title: 'G' })).id;
    const link = (await owner('/api/chats')).find(c => c.id === room).invite;
    await user('/api/join', { invite: link });
    await pro('/api/join', { invite: link });
    assert.equal((await user('/api/members?chat=' + room)).members.length, 3);
    await user('/api/members?chat=' + channel, null, 403);
    await user('/api/admins', { chatId: room, userId, on: true }, 403);
    const jpg = 'data:image/jpeg;base64,/9j/4AAQ';
    await user('/api/chat-photo', { chatId: room, data: jpg }, 403);
    await user('/api/chat-photo', { chatId: pp, data: jpg }, 403);
    await owner('/api/admins', { chatId: room, userId, on: true });
    await user('/api/chat-photo', { chatId: room, data: jpg });
    await user((await user('/api/chats')).find(c => c.id === room).avatar);
    await owner('/api/admins', { chatId: channel, userId, on: true });
    await user('/api/send', { chatId: channel, body: 'admin post' });
    await owner('/api/admins', { chatId: channel, userId, on: false });
    await user('/api/send', { chatId: channel, body: 'x' }, 403);
    await user('/api/voice/join', { chatId: room }, 409);
    await user('/api/voice/join', { chatId: channel }, 400);
    await user('/api/voice/signal', { chatId: room, from: 'a', to: 'b', data: {} }, 404);

    await tg(5, { text: '/backup' });
    assert.equal(documents.length, 0);
    queue.push({ update_id: updateId++, message: { chat: { id: 1, type: 'private' }, from: { id: 1, first_name: 'x' }, text: '/backup' } });
    for (let i = 0; i < 300 && !documents.length; i++) await sleep(10);
    assert.equal(documents.length, 1);
    const doc = documents[0];
    const archive = path.join(dir, 'b.zip');
    fs.writeFileSync(archive, doc.subarray(doc.indexOf('PK\x03\x04'), doc.lastIndexOf('PK\x05\x06') + 22));
    const out = path.join(dir, 'restore');
    require('node:child_process').execFileSync('python3', ['-I', '-m', 'zipfile', '-e', archive, out]);
    const { DatabaseSync } = require('node:sqlite');
    const restored = new DatabaseSync(path.join(out, 'nova.db'));
    assert.ok(restored.prepare('SELECT COUNT(*) n FROM messages').get().n > 0);
    assert.equal(restored.prepare('SELECT COUNT(*) n FROM sessions').get().n, 0);
    restored.close();
    assert.ok(fs.readdirSync(path.join(out, 'uploads')).length > 0);

    await guest('/api/auth/guest', {});
    await guest('/api/me');
    assert.equal((await guest('/api/profile?id=' + userId)).phone, null);
    await sleep(1600);
    await guest('/api/me', null, 401);

    await owner('/api/admin', { userId, action: 'ban' });
    await user('/api/me', null, 401);
    await pro('/api/logout', {});
    await pro('/api/me', null, 401);
    console.log('ALL TESTS PASSED');
  } finally {
    server.kill();
    telegram.close();
    telegram.closeAllConnections();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exit(1); });
