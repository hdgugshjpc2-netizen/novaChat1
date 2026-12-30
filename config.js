'use strict';
const path = require('node:path');
const crypto = require('node:crypto');
const env = process.env;
const DB = env.DATABASE_URL || path.join(__dirname, 'data', 'nova.db');
if (!env.JWT_SECRET) console.warn('JWT_SECRET is not set: sessions will reset on every restart');

const TEXT_STICKERS = ['ایول کارت درسته!','مشتی گلی','دمت گرم','پرچم بالاست','حرف نداری','سلطان','عالی بود','بفرست بیاد','حق گفتی','نوکرتم','بوم!💣','چاکریم','تایید شد','کارت بیسته','بنازم','عشقی','فدایی داری','گل کاشتی','فوق‌العاده','درستش می‌کنیم','در جریانی که؟','حلش کن','منتظرم','مخلصیم','خبر بده','زنده باشی','برو جلو','خیالت راحت','ادامه بده','خسته نباشی'];
const ART_STICKERS = ['👑 سلطان','⚡ طوفانی','🔥 بمب انرژی','💖 عشقی داداش','🚀 برو بالا','💎 گرانبها','🛡️ پشتتم','🌟 درخشان','🎤 گوش میدم','🪐 فضایی شدی','👍 اوکیه','⏳ صبر کن','🔦 دقیق','🎯 زدیم به هدف','😉 حله','🔑 راهش همینه','🦁 پرچمدار','🕊️ آزاد','🧰 طلایی','🌍 جهانی','💡 ناب','☕ بزن بریم','😎 باحال','🏆 قهرمان','🎵 بشنو','🪂 رسیدم','🧩 تکمیل شد','🏍️ سرعتی','🎩 عجیبه','👑 پریمیوم'];

module.exports = {
  PORT: Number(env.PORT) || 3000,
  BOT_TOKEN: env.TELEGRAM_BOT_TOKEN || '',
  TELEGRAM_API: env.TELEGRAM_API || 'https://api.telegram.org',
  OWNER_TG: String(env.OWNER_TELEGRAM_ID || ''),
  ADMIN_TG: String(env.ADMIN_TELEGRAM_IDS || '').split(/[,،\s]+/).filter(Boolean),
  ICE: [{ urls: 'stun:stun.l.google.com:19302' }, ...(env.TURN_URL ? [{ urls: env.TURN_URL.split(','), username: env.TURN_USER || '', credential: env.TURN_PASS || '' }] : [])],
  VOICE_MAX: 8,
  SECRET: env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
  DB_PATH: DB,
  UPLOAD_DIR: path.join(path.dirname(DB), 'uploads'),
  OWNER_PHONE: '+2480975',
  GUEST_MS: Number(env.GUEST_MS) || 3600000,
  SESSION_MS: 30 * 86400000,
  MAX_UPLOAD: 10 * 1024 * 1024,
  TEXT_STICKERS,
  ART_STICKERS
};
