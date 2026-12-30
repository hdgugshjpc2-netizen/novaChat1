'use strict';
const TEXT_STICKERS = ["ایول کارت درسته!","مشتی گلی","دمت گرم","پرچم بالاست","حرف نداری","سلطان","عالی بود","بفرست بیاد","حق گفتی","نوکرتم","بوم!💣","چاکریم","تایید شد","کارت بیسته","بنازم","عشقی","فدایی داری","گل کاشتی","فوق‌العاده","درستش می‌کنیم","در جریانی که؟","حلش کن","منتظرم","مخلصیم","خبر بده","زنده باشی","برو جلو","خیالت راحت","ادامه بده","خسته نباشی"];
const ART_STICKERS = ["👑 سلطان","⚡ طوفانی","🔥 بمب انرژی","💖 عشقی داداش","🚀 برو بالا","💎 گرانبها","🛡️ پشتتم","🌟 درخشان","🎤 گوش میدم","🪐 فضایی شدی","👍 اوکیه","⏳ صبر کن","🔦 دقیق","🎯 زدیم به هدف","😉 حله","🔑 راهش همینه","🦁 پرچمدار","🕊️ آزاد","🧰 طلایی","🌍 جهانی","💡 ناب","☕ بزن بریم","😎 باحال","🏆 قهرمان","🎵 بشنو","🪂 رسیدم","🧩 تکمیل شد","🏍️ سرعتی","🎩 عجیبه","👑 پریمیوم"];
const L = {
  fa: { normal: 'ورود عادی', guest: 'ورود مهمان', pro: 'ورود پرو', owner: 'راه‌اندازی مالک', phone: 'شماره موبایل', code: 'کد ۱۰ رقمی', user: 'نام کاربری', pass: 'رمز عبور', enter: 'ورود', back: 'بازگشت',
    hint: 'در ربات تلگرام /start بزنید و شماره خود را بفرستید. شماره و گزارش ورود برای مالک قابل مشاهده است.', chats: 'چت‌ها', contacts: 'مخاطبین', calls: 'تماس‌ها', settings: 'تنظیمات',
    all: 'همه', group: 'گروه', channel: 'کانال', saved: 'ذخیره‌ها', new: 'ساخت گروه/کانال', join: 'پیوستن با لینک', title: 'نام', write: 'پیام خود را بنویسید…', gifSend: 'ارسال GIF از گوشی', gifAdd: 'افزودن به کتابخانه', edit: 'ویرایش پروفایل', share: 'اشتراک‌گذاری', buy: 'خرید پریمیوم', buyHint: 'در ربات تلگرام دستور /request را بفرستید.', privacy: 'حساب کاربری و حریم خصوصی', blockedList: 'لیست مسدودشده‌ها', look: 'شخصی‌سازی و تم‌ها', fontSize: 'اندازه فونت پیام', corners: 'تیزی گوشه‌های پیام', media: 'رسانه', auto: 'دانلود خودکار رسانه‌ها', typing: 'در حال نوشتن…', install: 'نصب برنامه', installHelp: 'اندروید: در Chrome منوی ⋮ و سپس «نصب برنامه» یا «افزودن به صفحه اصلی». ویندوز: در Chrome یا Edge آیکون نصب کنار نوار آدرس. اگر برنامه نصب شده، از فهرست برنامه‌ها بازش کنید.', chatPhoto: 'تغییر عکس', creator: 'سازنده', adminWord: 'ادمین', promote: 'ادمین کن', demote: 'برداشتن ادمین', voice: 'گفتگوی صوتی', leave: 'خروج', tapAudio: 'برای پخش صدا صفحه را لمس کنید', voiceFail: 'اتصال صوتی برقرار نشد', hidePhone: 'مخفی کردن شماره', hideSeen: 'مخفی کردن آخرین بازدید', lastSeen: 'آخرین بازدید', seenHidden: 'آخرین بازدید مخفی', phoneHidden: 'مخفی', online: 'آنلاین', stickerWord: 'استیکر', bio: 'بیو', photo: 'عکس پروفایل', nocalls: 'تماس صوتی و تصویری در این نسخه وجود ندارد.',
    reply: 'ریپلای', forward: 'فوروارد', copy: 'کپی', del: 'حذف', logout: 'خروج', theme: 'تم', rename: 'تغییر نام', admin: 'پنل مالک', verify: 'تیک آبی', ban: 'مسدود/رفع', block: 'مسدود کردن', unblock: 'رفع مسدودی',
    members: 'عضو', test: 'آزمایشی', invite: 'لینک دعوت', color: 'متن رنگی', ad: 'تبلیغ: با اکانت پرو، نوا چت را بدون تبلیغ تجربه کنید ✨', pick: 'یک گفتگو را انتخاب کنید', empty: 'هنوز چیزی نیست', send: 'ارسال' },
  en: { normal: 'Normal Login', guest: 'Guest Access', pro: 'Pro Login', owner: 'Owner Setup', phone: 'Phone number', code: '10-digit code', user: 'Username', pass: 'Password', enter: 'Sign in', back: 'Back',
    hint: 'Send /start to the Telegram bot and share your number. The owner can see numbers and login logs.', chats: 'Chats', contacts: 'Contacts', calls: 'Calls', settings: 'Settings',
    all: 'All', group: 'Groups', channel: 'Channels', saved: 'Saved', new: 'New group/channel', join: 'Join by link', title: 'Name', write: 'Write a message…', gifSend: 'Send GIF from device', gifAdd: 'Add to library', edit: 'Edit profile', share: 'Share', buy: 'Buy premium', buyHint: 'Send /request to the Telegram bot.', privacy: 'Account & privacy', blockedList: 'Blocked users', look: 'Appearance', fontSize: 'Message font size', corners: 'Message corners', media: 'Media', auto: 'Auto-download media', typing: 'is typing…', install: 'Install app', installHelp: 'Android: Chrome menu ⋮, then Install app or Add to Home screen. Windows: the install icon in the Chrome or Edge address bar. If already installed, open it from your apps.', chatPhoto: 'Change photo', creator: 'Creator', adminWord: 'Admin', promote: 'Make admin', demote: 'Remove admin', voice: 'Voice chat', leave: 'Leave', tapAudio: 'Tap the screen to play audio', voiceFail: 'Voice connection failed', hidePhone: 'Hide my number', hideSeen: 'Hide last seen', lastSeen: 'Last seen', seenHidden: 'Last seen hidden', phoneHidden: 'Hidden', online: 'online', stickerWord: 'Sticker', bio: 'Bio', photo: 'Profile photo', nocalls: 'Voice and video calls are not in this version.',
    reply: 'Reply', forward: 'Forward', copy: 'Copy', del: 'Delete', logout: 'Log out', theme: 'Theme', rename: 'Rename', admin: 'Owner panel', verify: 'Blue tick', ban: 'Ban/unban', block: 'Block', unblock: 'Unblock',
    members: 'members', test: 'test', invite: 'Invite link', color: 'Color text', ad: 'Ad: go Pro for an ad-free Nova Chat ✨', pick: 'Choose a chat', empty: 'Nothing here yet', send: 'Send' }
};
function read(k, d) { try { return localStorage.getItem(k) || d; } catch { return d; } }
function write(k, v) { try { localStorage.setItem(k, v); } catch {} }
let lang = read('lang', 'fa'), theme = read('theme', 'space'), me = null, chats = [], tab = 'chats', filter = 'all', current = null, replyTo = null, color = false, events = null, recorder = null, expiryTimer = null, version = 0;
const t = k => L[lang][k];
const $ = s => document.querySelector(s);
const isPro = () => me && (me.role === 'pro' || me.role === 'owner');

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false));
  return n;
}
const btn = (label, fn, cls = '') => el('button', { type: 'button', class: cls, onclick: () => Promise.resolve(fn()).catch(e => toast(e.message)) }, label);
const ICONS = {
  chats: 'M21 11.5a8.4 8.4 0 0 1-12 7.6L3 21l1.9-5.6A8.4 8.4 0 1 1 21 11.5z', contacts: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0-1-6M18 14a6 6 0 0 1 4 6',
  calls: 'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2 1-2 4-2-1-2 1v3h-6v-3l-2-1-2 1-2-4 2-1v-2L3 9l2-4 2 1 2-1V3h6v2l2 1 2-1 2 4-2 1z',
  clip: 'M21 11l-9 9a6 6 0 0 1-8-8l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8', smile: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM8 14s1 3 4 3 4-3 4-3M9 9h.01M15 9h.01',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', send: 'M22 2L2 10l8 3 3 9z', back: 'M15 5l-7 7 7 7', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1' };
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICONS[name]); s.append(p);
  return s;
}
const avatar = (name, src, online, cls = '') => el('div', { class: 'avatar ' + cls }, src ? el('img', { src, alt: '' }) : [...name][0], online ? el('i', { class: 'dot' }) : null);
const clock = at => new Date(at).toLocaleTimeString(lang === 'fa' ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' });
function prefs() {
  document.documentElement.style.setProperty('--font', read('font', '15') + 'px');
  document.documentElement.style.setProperty('--radius', read('radius', '18') + 'px');
}
function setting(label, control) { return el('div', { class: 'setting' }, el('span', { dir: 'auto', class: 'grow' }, label), control); }
function toggle(on, fn) { return el('button', { type: 'button', class: 'switch' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: fn }); }
const card = (title, ...kids) => el('div', { class: 'card glass' }, el('h3', { dir: 'auto' }, title), ...kids);
async function profile(id) {
  const p = await api('/profile?id=' + id);
  const seen = p.online ? t('online') : p.lastSeen ? t('lastSeen') + ' ' + new Date(p.lastSeen).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US', { dateStyle: 'short', timeStyle: 'short' }) : t('seenHidden');
  sheet(el('div', { class: 'row' }, avatar(p.name, p.avatar, p.online, 'xl'), el('div', { class: 'grow' }, nameNode(p.name, p.verified, p.role),
      el('div', { class: 'sub' }, p.username ? '@' + p.username : ''), el('div', { class: 'sub', dir: 'auto' }, seen))),
    el('p', { dir: 'auto' }, t('bio') + ': ' + (p.bio || '—')),
    el('p', { dir: 'auto' }, t('phone') + ': ', el('bdi', { dir: 'ltr' }, p.phone || t('phoneHidden'))));
}
const openProfile = id => e => { e.stopPropagation(); profile(id).catch(x => toast(x.message)); };
function photoInput(upload) {
  const input = el('input', { type: 'file', accept: 'image/*', onchange: () => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const c = el('canvas', { width: 256, height: 256 }), s = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
        try { await upload(c.toDataURL('image/jpeg', 0.85)); } catch (e) { toast(e.message); }
      };
      img.onerror = () => toast('image?');
      img.src = reader.result;
    };
    if (input.files[0]) reader.readAsDataURL(input.files[0]);
  } });
  return input;
}
async function chatInfo(id) {
  const c = chats.find(x => x.id === id);
  if (!c) return;
  const data = c.type === 'group' || c.manage ? await api('/members?chat=' + id) : null;
  const input = photoInput(async photo => { await api('/chat-photo', { chatId: id, data: photo }); await refresh(); drawMain(); await loadMessages(); await chatInfo(id); });
  sheet(el('div', { class: 'row' }, avatar(c.title, c.avatar, false, 'xl'), el('div', { class: 'grow' }, nameNode(c.title, c.verified), el('div', { class: 'sub' }, `${c.members} ${t('members')}`))),
    c.manage ? el('p', {}, t('chatPhoto')) : null, c.manage ? input : null,
    data ? data.members.map(m => el('div', { class: 'row glass', onclick: openProfile(m.id) }, avatar(m.name, m.avatar, m.online, 'small'),
      el('div', { class: 'grow' }, nameNode(m.name, m.verified, m.role), el('div', { class: 'sub' }, m.creator ? t('creator') : m.admin ? t('adminWord') : '')),
      data.canPromote && !m.creator && m.role !== 'guest' ? el('button', { type: 'button', onclick: async e => {
        e.stopPropagation();
        try { await api('/admins', { chatId: id, userId: m.id, on: !m.admin }); await chatInfo(id); } catch (x) { toast(x.message); }
      } }, t(m.admin ? 'demote' : 'promote')) : null)) : null);
}

let call = null, joining = false;
async function joinVoice(chatId, title) {
  if (call?.chatId === chatId || joining) return;
  joining = true;
  try {
    await endCall();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mine = call = { chatId, stream, peers: new Map(), peer: null, ice: [], early: [], queue: Promise.resolve() };
    try {
      const r = await api('/voice/join', { chatId });
      if (call !== mine) return;
      Object.assign(mine, { peer: r.peer, ice: r.ice });
      drawCall(title);
      for (const id of r.peers) {
        const p = peerFor(id);
        await p.pc.setLocalDescription(await p.pc.createOffer());
        signal(id, { sdp: p.pc.localDescription });
      }
      for (const d of mine.early.splice(0)) voiceEvent(d);
    } catch (e) { await endCall(); throw e; }
  } finally { joining = false; }
}
function peerFor(id) {
  let p = call.peers.get(id);
  if (p) return p;
  const pc = new RTCPeerConnection({ iceServers: call.ice });
  const audio = el('audio', { autoplay: true });
  p = { pc, audio, pending: [] };
  call.peers.set(id, p);
  document.body.append(audio);
  for (const track of call.stream.getTracks()) pc.addTrack(track, call.stream);
  pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.play().catch(() => toast(t('tapAudio'))); };
  pc.onicecandidate = e => { if (e.candidate) signal(id, { candidate: e.candidate }); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') toast(t('voiceFail')); };
  return p;
}
function signal(to, data) {
  const mine = call;
  if (!mine) return;
  mine.queue = mine.queue.then(() => call === mine && api('/voice/signal', { chatId: mine.chatId, from: mine.peer, to, data })).catch(e => console.warn(e.message));
}
let incoming = Promise.resolve();
function voiceEvent(d) {
  incoming = incoming.then(async () => {
    if (!call || d.voice !== call.chatId) return;
    if (d.left) return dropPeer(d.left);
    if (!call.peer) return call.early.push(d);
    if (d.to !== call.peer) return;
    const p = peerFor(d.from);
    if (d.data.candidate) {
      if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.data.candidate);
      else p.pending.push(d.data.candidate);
      return;
    }
    await p.pc.setRemoteDescription(d.data.sdp);
    for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c);
    if (d.data.sdp.type === 'offer') {
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      signal(d.from, { sdp: p.pc.localDescription });
    }
  }).catch(e => console.warn(e.message));
}
function dropPeer(id) {
  const p = call?.peers.get(id);
  if (!p) return;
  p.pc.close(); p.audio.remove(); call.peers.delete(id);
}
async function endCall() {
  const old = call;
  if (!old) return;
  for (const id of [...old.peers.keys()]) dropPeer(id);
  call = null;
  old.stream.getTracks().forEach(x => x.stop());
  $('#call')?.remove();
  if (old.peer && me) await api('/voice/leave', { chatId: old.chatId, peer: old.peer }).catch(() => {});
}
function drawCall(title) {
  $('#call')?.remove();
  const mic = btn('🎤', () => {
    const track = call.stream.getAudioTracks()[0];
    track.enabled = !track.enabled;
    mic.textContent = track.enabled ? '🎤' : '🔇';
  });
  document.body.append(el('div', { id: 'call', class: 'glass' }, el('span', { class: 'grow', dir: 'auto' }, '🎙 ' + title), mic, btn(t('leave'), endCall, 'purple')));
}

function changeAvatar() {
  const input = photoInput(async data => { await api('/avatar', { data }); me = await api('/me'); closeSheet(); await drawSide(); });
  const bio = el('input', { value: me.bio || '', placeholder: t('bio'), maxLength: 100, dir: 'auto' });
  const name = el('input', { value: me.name, placeholder: t('title'), maxLength: 30, dir: 'auto' });
  sheet(el('p', {}, t('photo')), input, name, bio, btn(t('send'), async () => { await api('/name', { name: name.value }); await api('/bio', { bio: bio.value }); me = await api('/me'); closeSheet(); await drawSide(); }, 'cyan'));
}
function toast(m) { const n = $('#toast'); n.textContent = m; n.hidden = false; clearTimeout(n.timer); n.timer = setTimeout(() => n.hidden = true, 3500); }
async function api(url, data) {
  const r = await fetch('/api' + url, data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && me) signedOut(); throw new Error(j.error || r.status); }
  return j;
}
function sheet(...kids) {
  const s = $('#sheet');
  s.replaceChildren(el('div', { class: 'glass' }, ...kids, btn(t('back'), closeSheet)));
  s.onclick = e => { if (e.target === s) closeSheet(); };
  s.hidden = false;
}
function closeSheet() { $('#sheet').hidden = true; }
function tick() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'tick');
  s.innerHTML = '<path fill="#2aabee" d="M12 1l2.6 2 3.3-.2 1 3.1 2.7 1.8-1 3.1 1 3.1-2.7 1.8-1 3.1-3.3-.2-2.6 2-2.6-2-3.3.2-1-3.1-2.7-1.8 1-3.1-1-3.1 2.7-1.8 1-3.1 3.3.2z"/><path fill="none" stroke="#fff" stroke-width="2.2" d="M7.5 12l3 3 6-6"/>';
  return s;
}
const nameNode = (name, verified, role) => el('div', {}, name, verified ? tick() : null, role === 'pro' ? el('span', { class: 'badge' }, 'PRO') : role === 'owner' ? el('span', { class: 'badge' }, 'OWNER') : null);
function applyLang() { document.documentElement.lang = lang; document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr'; }

async function loginScreen(mode) {
  applyLang();
  const root = $('#root');
  const setLang = v => { lang = v; write('lang', v); loginScreen(mode); };
  const head = [el('div', { class: 'lang glass' }, '🌐', btn('فارسی', () => setLang('fa'), lang === 'fa' ? 'on' : ''), btn('EN', () => setLang('en'), lang === 'en' ? 'on' : '')),
    el('div', { class: 'logo glass' }, el('h1', { dir: 'ltr' }, 'Nova Chat'))];
  if (!mode) {
    const { ownerSetup } = await api('/status');
    root.replaceChildren(el('div', { class: 'login' }, head,
      btn(t('normal'), () => loginScreen('normal'), 'big cyan'),
      btn(t('guest'), async () => { await api('/auth/guest', {}); await boot(); }, 'big purple'),
      btn(t('pro'), () => loginScreen('pro'), 'big gold'),
      ownerSetup ? btn(t('owner'), () => loginScreen('owner')) : null,
      installed() ? null : btn('📲 ' + t('install'), install)));
    return;
  }
  const fields = { normal: [['phone', 'phone'], ['code', 'code']], pro: [['username', 'user'], ['password', 'pass']], owner: [['phone', 'phone'], ['code', 'code'], ['password', 'pass']] }[mode];
  const form = el('form', { class: 'login', onsubmit: async e => {
    e.preventDefault();
    try { await api('/auth/' + mode, Object.fromEntries(new FormData(form))); await boot(); } catch (x) { toast(x.message); }
  } }, head, fields.map(([n, k]) => el('input', { name: n, placeholder: t(k), required: true, type: n === 'password' ? 'password' : 'text', dir: 'ltr' })),
  el('button', { class: 'big cyan' }, t('enter')), btn(t('back'), () => loginScreen()), mode === 'pro' ? null : el('p', { class: 'note' }, t('hint')));
  root.replaceChildren(form);
}

function signedOut() {
  endCall().catch(() => {});
  me = null; current = null; version++;
  events?.close(); clearTimeout(expiryTimer);
  if (recorder) { recorder.onstop = null; recorder.stream.getTracks().forEach(x => x.stop()); recorder = null; }
  closeSheet(); setTheme('space'); loginScreen().catch(e => toast(e.message));
}

async function boot() {
  me = await api('/me');
  setTheme(me.background || (isPro() ? theme : 'simple'));
  applyLang(); tab = 'chats'; current = null;
  $('#root').replaceChildren(el('div', { class: 'app', id: 'app' }, el('section', { class: 'side', id: 'side' }), el('section', { class: 'main', id: 'main' })));
  events?.close();
  events = new EventSource('/api/events');
  events.onmessage = async e => {
    const d = JSON.parse(e.data);
    if (d.logout) return signedOut();
    if (d.voice) return voiceEvent(d);
    if (d.typing) {
      const s = $('#status');
      if (s && d.typing === current) {
        s.dataset.old ??= s.textContent;
        s.textContent = d.name + ' ' + t('typing');
        clearTimeout(s.timer); s.timer = setTimeout(() => { s.textContent = s.dataset.old; }, 4000);
      }
      return;
    }
    await refresh(d.chat).catch(x => toast(x.message));
  };
  events.onopen = () => refresh(current).catch(x => toast(x.message));
  events.onerror = () => { endCall().catch(() => {}); };
  clearTimeout(expiryTimer);
  if (me.role === 'guest') expiryTimer = setTimeout(signedOut, Math.max(0, me.expires - Date.now()));
  drawMain(); await refresh();
}
async function refresh(changed) {
  if (!me) return;
  chats = await api('/chats');
  if (tab === 'chats') await drawSide();
  if (current && !chats.some(c => c.id === current)) current = null;
  const v = $('#voice'), now = chats.find(c => c.id === current);
  if (v && now) v.textContent = '🎙' + (now.voice || '');
  if (current && changed === current) await loadMessages();
}

async function privacy(showPhone, hideSeen) {
  try { await api('/privacy', { showPhone, hideSeen }); me = await api('/me'); await drawSide(); } catch (e) { toast(e.message); }
}
async function drawSide() {
  const side = $('#side');
  if (!side) return;
  const mine = ++version;
  const list = el('div', { class: 'list' });
  const extra = [];
  if (tab === 'chats') {
    extra.push(el('div', { class: 'tabs' }, ['all', 'group', 'channel', 'saved'].map(f => btn(t(f), () => { filter = f; return drawSide(); }, filter === f ? 'on' : ''))));
    if (!isPro()) extra.push(el('div', { class: 'ad' }, t('ad')));
    for (const c of chats.filter(c => filter === 'all' || c.type === filter)) {
      const preview = c.last ? (c.last.kind === 'text' ? c.last.text : c.last.kind === 'sticker' ? '✨ ' + t('stickerWord') : '📎 ' + t('media')) : '';
      list.append(el('div', { class: 'row chat glass c' + (c.id % 4), onclick: () => openChat(c.id).catch(e => toast(e.message)) }, avatar(c.title, c.avatar, c.peer?.online),
        el('div', { class: 'grow' }, nameNode(c.title, c.verified, c.peer?.role), el('div', { class: 'sub', dir: 'auto' }, preview)),
        el('div', { class: 'side-meta' }, el('span', {}, c.last ? clock(c.last.at) : ''), c.unread ? el('b', { class: 'count' }, c.unread) : null)));
    }
    if (me.role !== 'guest') list.append(btn(t('new'), newChat, 'cyan'));
    list.append(btn(t('join'), joinChat));
  } else if (tab === 'contacts') {
    const people = await api('/contacts');
    for (const p of people) {
      list.append(el('div', { class: 'row chat glass c' + (p.id % 4) }, el('div', { onclick: openProfile(p.id) }, avatar(p.name, p.avatar, p.online)),
        el('div', { class: 'grow', onclick: async () => { try { const { id } = await api('/private', { userId: p.id }); await refresh(); await openChat(id); } catch (e) { toast(e.message); } } }, nameNode(p.name, p.verified, p.role)),
        isPro() && p.role !== 'owner' ? btn(t(p.blocked ? 'unblock' : 'block'), async () => { await api('/block', { userId: p.id, on: !p.blocked }); await drawSide(); }) : null));
    }
    if (!people.length) list.append(el('p', { class: 'note' }, t('empty')));
  } else if (tab === 'calls') {
    list.append(el('p', { class: 'note' }, t('nocalls')));
  } else {
    const themes = isPro() ? ['space', 'hearts', 'poetry', 'simple'] : ['simple'];
    const slider = (key, def, min, max) => el('input', { type: 'range', min, max, value: read(key, def), oninput: e => { write(key, e.target.value); prefs(); } });
    list.append(el('div', { class: 'card profile glass' },
        el('div', { class: 'row' }, avatar(me.name, me.avatar, true, 'xl'), el('div', { class: 'grow' }, nameNode(me.name, me.verified, me.role),
          el('div', { class: 'sub' }, me.username ? '@' + me.username : ''), el('div', { class: 'sub', dir: 'ltr' }, me.phone || ''), el('div', { class: 'sub', dir: 'auto' }, me.bio || ''))),
        el('div', { class: 'tabs' }, btn('✏️ ' + t('edit'), changeAvatar), btn('🔗 ' + t('share'), async () => { await navigator.clipboard.writeText(location.origin); toast('✓'); }),
          isPro() ? null : btn('⭐ ' + t('buy'), () => sheet(el('p', { dir: 'auto' }, t('buyHint')))))),
      card(t('privacy'),
        setting('📞 ' + t('hidePhone'), toggle(!me.showPhone, () => privacy(!me.showPhone, me.hideSeen))),
        setting('👁 ' + t('hideSeen'), toggle(me.hideSeen, () => privacy(me.showPhone, !me.hideSeen))),
        setting('🚫 ' + t('blockedList'), el('span', { class: 'sub' }, String(me.blockedCount)))),
      card(t('look'), el('div', { class: 'tabs' }, themes.map(x => btn(x, () => { theme = x; write('theme', x); setTheme(me.background || x); return drawSide(); }, theme === x ? 'on' : ''))),
        setting('Aa ' + t('fontSize'), slider('font', '15', 13, 22)), setting('▢ ' + t('corners'), slider('radius', '18', 4, 28)),
        isPro() ? setting('🌈 ' + t('color'), toggle(read('color', '') === '1', () => { write('color', read('color', '') === '1' ? '0' : '1'); return drawSide(); })) : null),
      card(t('media'), setting('⬇️ ' + t('auto'), toggle(read('auto', '1') === '1', () => { write('auto', read('auto', '1') === '1' ? '0' : '1'); drawMain(); if (current) loadMessages().catch(e => toast(e.message)); return drawSide(); }))));
    if (me.role === 'owner') list.append(el('div', { class: 'card glass gold-card' }, el('h3', {}, t('admin')), btn('☆ ' + t('admin'), adminPanel, 'gold')));
    if (!installed()) list.append(btn('📲 ' + t('install'), install, 'cyan'));
    list.append(btn(t('logout'), async () => { await endCall(); await api('/logout', {}); signedOut(); }, 'purple'));
  }
  if (mine !== version) return;
  const scroll = side.querySelector('.list')?.scrollTop || 0;
  side.replaceChildren(el('header', { class: 'bar glass', dir: 'ltr' }, el('b', { class: 'brand grow' }, tab === 'chats' ? 'Nova Chat' : t(tab)), avatar(me.name, me.avatar, false, 'small')), ...extra, list,
    el('nav', { class: 'nav glass' }, ['chats', 'contacts', 'calls', 'settings'].map(x => btn([icon(x), el('span', {}, t(x))], () => { tab = x; return drawSide(); }, tab === x ? 'on' : ''))));
  list.scrollTop = scroll;
}
function ask(label, done) {
  const input = el('input', { placeholder: label });
  sheet(input, btn(t('send'), async () => { await done(input.value); closeSheet(); }, 'cyan'));
}
function newChat() {
  const input = el('input', { placeholder: t('title') });
  const make = type => async () => { const { id } = await api('/chats', { type, title: input.value }); closeSheet(); await refresh(); await openChat(id); };
  sheet(input, btn(t('group'), make('group')), btn(t('channel'), make('channel')));
}
function joinChat(value = '') {
  const input = el('input', { placeholder: t('invite'), value, dir: 'ltr' });
  sheet(input, btn(t('join'), async () => { const { id } = await api('/join', { invite: input.value.split('#join=').pop() }); closeSheet(); await refresh(); await openChat(id); }, 'cyan'));
}
async function adminPanel() {
  const users = await api('/admin');
  sheet(users.map(u => el('div', { class: 'row glass' }, el('div', { class: 'grow' }, nameNode(u.name + (u.banned ? ' ⛔' : ''), u.verified, u.role),
    el('div', { class: 'sub', dir: 'ltr' }, `#${u.id} ${u.phone || ''} tg:${u.telegram || '-'}`)),
    u.role === 'owner' ? null : [btn(t('verify'), async () => { await api('/admin', { userId: u.id, action: 'verify' }); await adminPanel(); }),
      btn(t('ban'), async () => { await api('/admin', { userId: u.id, action: 'ban' }); await adminPanel(); })])));
}

const openInfo = c => c.type === 'group' || c.type === 'channel' ? () => chatInfo(c.id).catch(e => toast(e.message)) : null;
async function openChat(id) {
  current = id; replyTo = null; color = isPro() && read('color', '') === '1';
  $('#app').classList.add('open');
  drawMain(); await loadMessages();
}
function drawMain() {
  const main = $('#main');
  const c = chats.find(x => x.id === current);
  if (!c) { $('#app').classList.remove('open'); return main.replaceChildren(el('p', { class: 'note' }, t('pick'))); }
  const sub = c.type === 'group' || c.type === 'channel' ? `${c.members} ${t('members')}${c.testMembers ? ` + ${c.testMembers} ${t('test')}` : ''}` : c.peer?.online ? t('online') : '';
  let typed = 0;
  const input = el('input', { id: 'text', placeholder: t('write'), maxLength: 4000, autocomplete: 'off', dir: 'auto', oninput: () => {
    if (Date.now() - typed > 3000) { typed = Date.now(); api('/typing', { chatId: current }).catch(() => {}); }
  } });
  const picker = el('input', { type: 'file', hidden: true, onchange: () => { const f = picker.files[0]; if (f) sendFile(f).catch(e => toast(e.message)); picker.value = ''; } });
  const form = el('form', { class: 'composer glass', onsubmit: async e => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    input.value = '';
    try { await send({ kind: 'text', body, color }); } catch (x) { input.value = body; toast(x.message); }
  } }, isPro() ? btn(icon('smile'), stickers) : btn('🔒', () => toast('PRO')), btn(icon('clip'), () => picker.click()), picker, btn('GIF', gifs), input,
    btn(icon('mic'), record), el('button', { class: 'cyan send', 'aria-label': t('send') }, icon('send')));
  main.replaceChildren(el('header', { class: 'bar glass', dir: 'ltr' }, btn(icon('back'), () => { current = null; drawMain(); }, 'back'), el('div', { onclick: c.peer ? openProfile(c.peer.id) : openInfo(c) }, avatar(c.title, c.avatar, c.peer?.online)),
    el('div', { class: 'grow', onclick: c.peer ? openProfile(c.peer.id) : openInfo(c) }, nameNode(c.title, c.verified, c.peer?.role), el('div', { class: 'sub', id: 'status' }, sub)),
    c.type === 'group' ? el('button', { type: 'button', id: 'voice', title: t('voice'), onclick: () => joinVoice(c.id, c.title).catch(e => toast(e.message)) }, '🎙' + (c.voice || '')) : null,
    c.invite ? btn(icon('link'), () => sheet(el('input', { value: location.origin + '/#join=' + c.invite, readOnly: true, dir: 'ltr', onfocus: e => e.target.select() }))) : null),
    el('div', { class: 'list', id: 'messages' }), el('div', { id: 'replying', class: 'note' }), c.canPost ? form : el('div'));
}
async function loadMessages() {
  const id = current;
  const messages = await api('/messages?chat=' + id);
  const box = $('#messages');
  if (!box || id !== current) return;
  const bottom = !box.childElementCount || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.replaceChildren(...messages.map(messageNode));
  if (bottom) box.scrollTop = box.scrollHeight;
  if (!document.hidden) await api('/read', { chatId: id });
}
function rich(text, rainbow) {
  return text.split(/(\][^\]\[]+\[)/).map(part => {
    if (/^\][^\]\[]+\[$/.test(part)) return el('span', { class: 'spoiler', onclick: e => { e.stopPropagation(); e.target.classList.toggle('open'); } }, part.slice(1, -1));
    return rainbow ? el('span', { class: 'rainbow' }, part) : part;
  });
}
function sticker(id) {
  const i = Number(id.slice(1));
  if (id[0] === 't') return el('div', { class: 'sticker' }, TEXT_STICKERS[i]);
  const [icon, ...words] = ART_STICKERS[i].split(' ');
  return el('div', { class: 'sticker' }, el('b', {}, icon), words.join(' '));
}
function wave(seed) {
  return el('div', { class: 'wave' }, Array.from({ length: 28 }, (_, i) => el('i', { style: `height:${6 + (parseInt(seed[i % seed.length], 36) * (i + 3)) % 24}px` })));
}
function media(m, make) {
  if (read('auto', '1') === '1') return make();
  const holder = el('button', { type: 'button', onclick: e => { e.stopPropagation(); holder.replaceWith(make()); } }, '⬇️ ' + (m.fileName || t('media')));
  return holder;
}
function messageNode(m) {
  let content;
  if (m.kind === 'text') content = el('div', { dir: 'auto' }, rich(m.body, m.color));
  else if (m.kind === 'sticker') content = sticker(m.body);
  else if (m.kind === 'image') content = media(m, () => el('img', { src: m.file, alt: m.fileName }));
  else if (m.kind === 'video') content = media(m, () => el('video', { src: m.file, controls: true, playsInline: true }));
  else if (m.kind === 'voice') content = media(m, () => el('div', {}, wave(m.file.slice(9)), el('audio', { src: m.file, controls: true })));
  else content = el('a', { href: m.file, download: m.fileName, style: 'color:#8ef' }, '📄 ' + m.fileName);
  const mine = m.user.id === me.id;
  const bubble = el('div', { class: 'msg' + (mine ? ' mine' : '') + (m.color ? ' colorful' : '') + (m.kind === 'sticker' ? ' bare' : ''), onclick: e => { if (!e.target.closest('audio,video,a,button')) menu(m); } },
    mine ? null : nameNode(m.user.name, m.user.verified, m.user.role), m.forwarded ? el('div', { class: 'meta' }, '↪ ' + m.forwarded) : null,
    m.reply ? el('div', { class: 'quote', dir: 'auto' }, m.reply) : null, content,
    el('div', { class: 'meta' }, clock(m.at), mine ? el('span', { class: 'checks' + (m.seen ? ' seen' : '') }, m.seen ? ' ✓✓' : ' ✓') : null, ' ', m.reactions.map(r => `${r.emoji}${r.n} `)));
  return el('div', { class: 'line' + (mine ? ' mine' : '') }, mine ? null : el('div', { onclick: openProfile(m.user.id) }, avatar(m.user.name, m.user.avatar, m.user.online, 'small')), bubble);
}
function menu(m) {
  sheet(el('div', { class: 'tabs' }, ['👍', '❤️', '🔥', '😂', '😮', '😢'].map(emoji => btn(emoji, async () => { await api('/react', { messageId: m.id, emoji }); closeSheet(); }))),
    btn(t('reply'), () => { replyTo = m.id; closeSheet(); const r = $('#replying'); r.textContent = '↩ ' + (m.body || m.kind).replace(/\][^\]\[]+\[/g, '•••').slice(0, 50) + ' ✕'; r.onclick = () => { replyTo = null; r.textContent = ''; }; }),
    btn(t('forward'), () => sheet(chats.filter(c => c.canPost).map(c => btn(c.title, async () => { await api('/forward', { messageId: m.id, chatId: c.id }); closeSheet(); })))),
    m.kind === 'text' ? btn(t('copy'), async () => { await navigator.clipboard.writeText(m.body); closeSheet(); }) : null,
    m.canDelete ? btn(t('del'), async () => { await api('/delete', { messageId: m.id }); closeSheet(); }, 'purple') : null);
}
async function send(data) {
  const chatId = current, reply = replyTo;
  await api('/send', { ...data, chatId, replyTo: reply });
  if (replyTo === reply) replyTo = null;
  const r = $('#replying'); if (r) r.textContent = '';
}
function stickers() {
  sheet([['t', TEXT_STICKERS], ['a', ART_STICKERS]].map(([p, items]) => el('div', { class: 'stickers' }, items.map((_, i) =>
    el('div', { onclick: async () => { try { await send({ kind: 'sticker', body: p + i }); closeSheet(); } catch (e) { toast(e.message); } } }, sticker(p + i))))));
}
async function gifs() {
  const library = await api('/gifs');
  const owner = me.role === 'owner';
  const pick = fn => {
    const input = el('input', { type: 'file', accept: 'image/gif', hidden: true, onchange: () => {
      const f = input.files[0];
      if (!f) return;
      if (f.type !== 'image/gif' || f.size > 10 * 1024 * 1024) return toast('GIF ≤ 10MB');
      fn(f).catch(e => toast(e.message));
    } });
    input.click();
  };
  const add = f => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => api('/gif-add', { data: reader.result }).then(gifs).then(resolve, reject);
    reader.readAsDataURL(f);
  });
  sheet(btn('📤 ' + t('gifSend'), () => pick(async f => { await sendFile(f); closeSheet(); })),
    owner ? btn('➕ ' + t('gifAdd'), () => pick(add), 'gold') : null,
    library.length ? null : el('p', { class: 'note' }, t('empty')),
    el('div', { class: 'stickers' }, library.map(g => el('div', {},
      el('img', { src: g.file, alt: 'GIF', loading: 'lazy', style: 'width:100%;border-radius:10px;cursor:pointer', onclick: async () => {
        try { await api('/gif-send', { chatId: current, gifId: g.id, replyTo }); replyTo = null; const r = $('#replying'); if (r) r.textContent = ''; closeSheet(); } catch (e) { toast(e.message); }
      } }),
      owner ? btn(t('del'), async () => { await api('/gif-remove', { gifId: g.id }); await gifs(); }) : null))));
}
function sendFile(file, forced) {
  if (file.size > 10 * 1024 * 1024) return Promise.reject(new Error('max 10MB'));
  const type = file.type.split(';')[0];
  const kind = forced || (/^image\/(jpeg|png|gif|webp)$/.test(type) ? 'image' : /^video\/(mp4|webm)$/.test(type) ? 'video' : 'file');
  const chat = current;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const data = 'data:' + (type || 'application/octet-stream') + ';base64,' + reader.result.split(',').pop();
      if (chat !== current) return resolve();
      send({ kind, data, fileName: file.name || 'voice' }).then(resolve, reject);
    };
    reader.readAsDataURL(file);
  });
}
async function record() {
  if (recorder) return recorder.stop();
  const chat = current;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const parts = [];
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = e => parts.push(e.data);
  recorder.onstop = () => {
    const type = recorder.mimeType.split(';')[0];
    stream.getTracks().forEach(x => x.stop()); recorder = null;
    if (chat === current) sendFile(new Blob(parts, { type }), 'voice').catch(e => toast(e.message));
  };
  recorder.start();
  toast('🔴 🎤');
}

const canvas = $('#bg'), ctx = canvas.getContext('2d');
let dots = [], mode = 'space';
function setTheme(x) {
  mode = x;
  canvas.style.backgroundImage = x.startsWith('/uploads/') ? `url("${x}")` : '';
  canvas.style.backgroundSize = 'cover';
}
function resize() {
  canvas.width = innerWidth; canvas.height = innerHeight;
  dots = Array.from({ length: 70 }, (_, i) => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, s: 0.2 + Math.random(), i }));
}
function frame(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (['space', 'hearts', 'poetry'].includes(mode)) {
    const list = mode === 'poetry' ? dots.slice(0, 18) : dots;
    for (const d of list) {
      d.y -= d.s * 0.3;
      if (d.y < -40) d.y = canvas.height + 40;
      ctx.shadowBlur = 12; ctx.shadowColor = ctx.fillStyle = d.i % 3 ? '#5ee7ff' : '#e58cff';
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(now / 700 + d.i);
      if (mode === 'space') { ctx.beginPath(); ctx.arc(d.x, d.y, d.s * 1.8, 0, 7); ctx.fill(); }
      else {
        ctx.font = `${mode === 'hearts' ? 10 + d.s * 16 * (1 + 0.15 * Math.sin(now / 300 + d.i)) : 22 + d.s * 22}px serif`;
        ctx.fillText(mode === 'hearts' ? '♥' : ['مهر', 'نور', 'امید', 'دل', 'ماه', 'باران'][d.i % 6], d.x, d.y);
      }
    }
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}
addEventListener('resize', resize); resize();
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(frame);

addEventListener('click', () => { for (const p of call?.peers.values() || []) p.audio.play().catch(() => {}); });
let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
async function install() {
  if (!installEvent) return sheet(el('p', { dir: 'auto' }, t('installHelp')));
  const e = installEvent; installEvent = null;
  await e.prompt();
}
const installed = () => matchMedia('(display-mode: standalone)').matches;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(e => console.warn(e.message));
prefs();
(async () => {
  try {
    await boot();
    if (location.hash.startsWith('#join=')) joinChat(location.href);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && me && current) loadMessages().catch(e => toast(e.message)); });
  } catch { me = null; await loginScreen().catch(e => toast(e.message)); }
})();
