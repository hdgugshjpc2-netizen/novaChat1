'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { DatabaseSync } = require('node:sqlite');
const C = require('./config');
const D = require('./database');

const LIMIT = Number(process.env.BACKUP_LIMIT) || 45 * 1024 * 1024;

function snapshot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nova-backup-'));
  try {
    const file = path.join(dir, 'nova.db');
    D.run('VACUUM INTO ?', file);
    const copy = new DatabaseSync(file);
    copy.exec('DELETE FROM sessions; DELETE FROM codes; VACUUM');
    copy.close();
    return fs.readFileSync(file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function zip(entries) {
  const parts = [], central = [];
  let offset = 0;
  for (const [name, data] of entries) {
    const n = Buffer.from(name), packed = zlib.deflateRawSync(data), crc = zlib.crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8); local.writeUInt16LE(33, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(20, 6); head.writeUInt16LE(8, 10); head.writeUInt16LE(33, 14);
    head.writeUInt32LE(crc, 16); head.writeUInt32LE(packed.length, 20); head.writeUInt32LE(data.length, 24); head.writeUInt16LE(n.length, 28); head.writeUInt32LE(offset, 42);
    parts.push(local, n, packed);
    central.push(head, n);
    offset += 30 + n.length + packed.length;
  }
  const dirData = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dirData.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dirData, end]);
}

function build() {
  const db = ['nova.db', snapshot()];
  const files = fs.readdirSync(C.UPLOAD_DIR).map(f => path.join(C.UPLOAD_DIR, f));
  const size = files.reduce((n, f) => n + fs.statSync(f).size, db[1].length);
  let full = size <= LIMIT;
  const entries = full ? [db, ...files.map(f => ['uploads/' + path.basename(f), fs.readFileSync(f)])] : [db];
  return { data: zip(entries), full };
}

async function sendBackup() {
  if (!C.OWNER_TG) return;
  const { data, full } = build();
  if (data.length > 49 * 1024 * 1024) throw new Error('backup is too large for Telegram');
  const form = new FormData();
  form.set('chat_id', C.OWNER_TG);
  form.set('caption', `بکاپ نوا چت (${full ? 'پایگاه داده و فایل‌ها' : 'فقط پایگاه داده؛ فایل‌ها بزرگ‌تر از حد تلگرام هستند'})\nاین فایل شماره‌ها و پیام‌ها را دارد؛ برای هیچ‌کس نفرستید.`);
  form.set('document', new Blob([data]), `nova-backup-${new Date().toISOString().slice(0, 10)}.zip`);
  const r = await fetch(`${C.TELEGRAM_API}/bot${C.BOT_TOKEN}/sendDocument`, { method: 'POST', body: form, signal: AbortSignal.timeout(180000) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.description || 'telegram error');
  D.run("INSERT OR REPLACE INTO settings VALUES('last_backup',?)", String(Date.now()));
}

function schedule() {
  const check = () => {
    const last = Number(D.get("SELECT value FROM settings WHERE key='last_backup'")?.value || 0);
    if (Date.now() - last >= 86400000) sendBackup().catch(e => console.error('backup:', e.message));
  };
  setTimeout(check, 60000).unref();
  setInterval(check, 3600000).unref();
}

module.exports = { sendBackup, schedule };
