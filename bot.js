'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const C = require('./config');
const D = require('./database');
const backup = require('./backup');

async function api(method, body) {
  const r = await fetch(`${C.TELEGRAM_API}/bot${C.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(40000)
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.description || 'telegram error');
  return j.result;
}
const send = (chat_id, text, extra = {}) => api('sendMessage', { chat_id, text: String(text).slice(0, 4000), ...extra });

function normalizePhone(p) {
  let d = String(p || '').replace(/[۰-۹]/g, c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/\D/g, '');
  if (d.startsWith('0098')) d = '0' + d.slice(4);
  else if (d.startsWith('98') && d.length === 12) d = '0' + d.slice(2);
  return d;
}
function issueCode(key, telegramId) {
  let code = '';
  for (let i = 0; i < 10; i++) code += crypto.randomInt(10);
  D.run('INSERT OR REPLACE INTO codes(phone,hash,telegram_id,expires,tries) VALUES(?,?,?,?,0)', key, D.hmac(code), telegramId, Date.now() + 300000);
  return code;
}
const codeText = code => `کد ورود نوا چت: ${code}\nاعتبار: ۵ دقیقه\nاین کد را در اختیار هیچ‌کس قرار ندهید`;

const HELP = `دستورهای مالک:
/pro نام‌کاربری رمز ماه (۱، ۲، ۳، ۱۲ یا 0 برای دائمی)
/users
/logs
/tick آیدی  |  /untick آیدی
/tickchat آیدی‌چت
/ban آیدی  |  /unban آیدی
/bg آیدی space|hearts|poetry|off  (یا ارسال عکس با کپشن /bg آیدی)
/chats
/backup  (بکاپ؛ روزی یک بار هم خودکار می‌رسد)
/test آیدی‌کانال تعداد  (اعضای آزمایشی با برچسب جدا)`;

async function savePhoto(fileId) {
  const f = await api('getFile', { file_id: fileId });
  const r = await fetch(`${C.TELEGRAM_API}/file/bot${C.BOT_TOKEN}/${f.file_path}`);
  if (!r.ok) throw new Error('download failed');
  const name = crypto.randomBytes(16).toString('hex') + '.jpg';
  fs.writeFileSync(path.join(C.UPLOAD_DIR, name), Buffer.from(await r.arrayBuffer()));
  return '/uploads/' + name;
}

const staff = () => [C.OWNER_TG, ...C.ADMIN_TG].filter(Boolean);
const isAdmin = id => id !== C.OWNER_TG && C.ADMIN_TG.includes(id);

async function adminCommand(chat, from, text) {
  const [cmd, a, b, c] = text.trim().split(/\s+/);
  const help = 'دستور فروشنده:\n/pro نام‌کاربری رمز ماه (۱، ۲، ۳، ۱۲ یا 0 برای دائمی)\nفقط اکانت جدید ساخته می‌شود.';
  if (cmd !== '/pro') return send(chat, help);
  if (/^(owner|u\d+)$/i.test(a || '') || D.get('SELECT 1 FROM users WHERE username=?', String(a || '').toLowerCase())) return send(chat, 'این نام کاربری قابل استفاده نیست؛ نام دیگری انتخاب کنید');
  if (c === undefined || !D.createPro(a || '', b || '', Number(c))) return send(chat, help);
  if (C.OWNER_TG) await send(C.OWNER_TG, `فروشنده ${from} اکانت پرو ساخت: ${a} (ماه: ${c})`).catch(e => console.error('bot:', e.message));
  return send(chat, `اکانت پرو ${a} آماده شد`);
}

async function ownerCommand(chat, text, photo) {
  const [cmd, a, b, c] = text.trim().split(/\s+/);
  const id = Number(a);
  const user = () => D.get('SELECT * FROM users WHERE id=?', id);
  if (cmd === '/pro') {
    const u = D.createPro(a || '', b || '', Number(c));
    return send(chat, u ? `اکانت پرو ${a} آماده شد` : 'مثال: /pro ali Passw0rd123 1 (رمز حداقل ۸ حرف)');
  }
  if (cmd === '/users') {
    const rows = D.all('SELECT * FROM users ORDER BY id DESC LIMIT 60');
    return send(chat, rows.map(u => `${u.id} | ${u.name} | ${D.role(u)} | ${u.phone || '-'} | tg:${u.telegram_id || '-'}${u.banned ? ' ⛔' : ''}`).join('\n') || 'کاربری نیست');
  }
  if (cmd === '/logs') {
    const rows = D.all('SELECT * FROM logs ORDER BY id DESC LIMIT 40');
    return send(chat, rows.map(l => `${l.user_id} ${l.action} ${new Date(l.at).toLocaleString('fa-IR', { timeZone: 'Asia/Tehran' })}`).join('\n') || 'لاگی نیست');
  }
  if (cmd === '/backup') return backup.sendBackup().catch(e => { console.error('backup:', e.message); return send(chat, 'بکاپ ناموفق بود'); });
  if (cmd === '/chats') {
    return send(chat, D.all("SELECT * FROM chats WHERE type IN ('group','channel')").map(x => `${x.id} | ${x.type} | ${x.title}`).join('\n') || 'گروه یا کانالی نیست');
  }
  if (cmd === '/test') {
    const n = Number(b);
    if (!Number.isInteger(n) || n < 0 || n > 100000) return send(chat, 'مثال: /test 5 100');
    const r = D.run("UPDATE chats SET test_members=? WHERE id=? AND type='channel'", n, id);
    return send(chat, r.changes ? 'انجام شد' : 'کانال پیدا نشد');
  }
  if (cmd === '/tickchat') {
    const r = D.run("UPDATE chats SET verified=1-verified WHERE id=? AND type IN ('group','channel')", id);
    return send(chat, r.changes ? 'تغییر کرد' : 'چت پیدا نشد');
  }
  if (['/tick', '/untick', '/ban', '/unban', '/bg'].includes(cmd)) {
    const u = user();
    if (!u || (u.role === 'owner' && cmd === '/ban')) return send(chat, 'کاربر معتبر نیست');
    if (cmd === '/tick' || cmd === '/untick') D.run('UPDATE users SET verified=? WHERE id=?', cmd === '/tick' ? 1 : 0, id);
    if (cmd === '/ban' || cmd === '/unban') {
      D.run('UPDATE users SET banned=? WHERE id=?', cmd === '/ban' ? 1 : 0, id);
      if (cmd === '/ban') D.run('DELETE FROM sessions WHERE user_id=?', id);
    }
    if (cmd === '/bg') {
      let bg = ['space', 'hearts', 'poetry'].includes(b) ? b : null;
      if (photo) bg = await savePhoto(photo);
      else if (!bg && b !== 'off') return send(chat, 'مثال: /bg 3 space');
      D.run('UPDATE users SET background=? WHERE id=?', bg, id);
    }
    return send(chat, 'انجام شد');
  }
  return send(chat, HELP);
}

async function handle(update) {
  const cb = update.callback_query;
  if (cb) {
    await api('answerCallbackQuery', { callback_query_id: cb.id });
    if (!staff().includes(String(cb.from.id))) return;
    const [action, tg, months] = String(cb.data).split(':');
    const key = 'request:' + tg;
    if (!D.get('SELECT 1 FROM settings WHERE key=?', key)) return send(cb.from.id, 'این درخواست قبلا رسیدگی شده');
    D.run('DELETE FROM settings WHERE key=?', key);
    if (action === 'no') return send(tg, 'درخواست پرو رد شد');
    const username = 'u' + tg;
    const password = crypto.randomBytes(9).toString('base64url');
    if (!D.createPro(username, password, Number(months))) return send(cb.from.id, 'ساخت اکانت ممکن نشد');
    if (isAdmin(String(cb.from.id)) && C.OWNER_TG) await send(C.OWNER_TG, `فروشنده ${cb.from.id} پرو کاربر ${tg} را تایید کرد (ماه: ${months})`).catch(e => console.error('bot:', e.message));
    await send(tg, `اکانت پرو شما\nنام کاربری: ${username}\nرمز: ${password}`);
    return send(cb.from.id, 'تایید شد');
  }
  const m = update.message;
  if (!m || m.chat.type !== 'private') return;
  const from = String(m.from.id);
  const text = m.text || m.caption || '';
  if (m.contact) {
    if (String(m.contact.user_id) !== from) return send(m.chat.id, 'فقط شماره خودتان را با دکمه بفرستید');
    const phone = normalizePhone(m.contact.phone_number);
    if (phone.length !== 11) return send(m.chat.id, 'ورود عادی فقط با شماره ۱۱ رقمی ایران ممکن است');
    return send(m.chat.id, codeText(issueCode(phone, from)), { reply_markup: { remove_keyboard: true } });
  }
  if (text === '/request') {
    if (!C.OWNER_TG) return;
    D.run('INSERT OR REPLACE INTO settings VALUES(?,?)', 'request:' + from, '1');
    const buttons = [1, 2, 3, 12, 0].map(n => ({ text: n ? `${n} ماه` : 'دائمی', callback_data: `ok:${from}:${n}` }));
    for (const id of staff()) {
      await send(id, `درخواست پرو از ${m.from.first_name} (${from})`, { reply_markup: { inline_keyboard: [buttons, [{ text: 'رد', callback_data: `no:${from}:0` }]] } }).catch(e => console.error('bot:', e.message));
    }
    return send(m.chat.id, 'درخواست شما فرستاده شد');
  }
  if (from === C.OWNER_TG && text.startsWith('/') && text !== '/start') {
    return ownerCommand(m.chat.id, text, m.photo && m.photo[m.photo.length - 1].file_id);
  }
  if (isAdmin(from) && text.startsWith('/') && text !== '/start') return adminCommand(m.chat.id, from, text);
  if (from === C.OWNER_TG && !D.get("SELECT 1 FROM users WHERE role='owner'")) {
    return send(m.chat.id, codeText(issueCode('owner', from)) + '\n(کد یک‌بار مصرف راه‌اندازی مالک)');
  }
  return send(m.chat.id, 'برای دریافت کد ورود، دکمه زیر را بزنید. برای درخواست پرو: /request\nشماره و گزارش ورود شما برای مالک سرویس قابل مشاهده است.', {
    reply_markup: { keyboard: [[{ text: '📱 ارسال شماره من', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true }
  });
}

async function start() {
  if (!C.BOT_TOKEN) return console.warn('TELEGRAM_BOT_TOKEN is not set: bot disabled');
  backup.schedule();
  let offset = 0;
  for (;;) {
    try {
      const updates = await api('getUpdates', { offset, timeout: 30 });
      for (const u of updates) {
        offset = u.update_id + 1;
        await handle(u).catch(e => console.error('bot:', e.message));
      }
    } catch (e) {
      console.error('bot polling:', e.message);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}
module.exports = { start, normalizePhone };
