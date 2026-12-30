# Nova Chat

## ساختار
    novachat/
    ├── package.json  server.js  bot.js  database.js  config.js  test.js  README.md
    └── public/  index.html  styles.css  app.js

## دیپلوی روی Railway
1. در @BotFather ربات بسازید و توکن بگیرید. آیدی عددی خودتان را از @userinfobot بگیرید.
2. فایل‌ها را در یک مخزن GitHub بگذارید و در Railway از همان مخزن پروژه بسازید (یا در پوشه پروژه: `railway up`).
3. روی سرویس یک Volume با مسیر `/data` بسازید.
4. متغیرها را وارد کنید و از Settings > Networking دامنه بسازید.
5. فقط یک نمونه (replica) اجرا کنید.

| متغیر | مقدار |
|---|---|
| PORT | خود Railway تنظیم می‌کند |
| TELEGRAM_BOT_TOKEN | توکن ربات |
| OWNER_TELEGRAM_ID | آیدی عددی مالک |
| ADMIN_TELEGRAM_IDS | آیدی عددی فروشنده‌ها، با ویرگول (اختیاری) |
| TURN_URL / TURN_USER / TURN_PASS | سرور TURN برای گفتگوی صوتی روی شبکه‌هایی که اتصال مستقیم ندارند (اختیاری) |
| JWT_SECRET | یک رشته تصادفی بلند |
| DATABASE_URL | /data/nova.db |

## اولین ورود مالک
خودتان `/start` را در ربات بزنید، کد را بگیرید، در سایت «راه‌اندازی مالک» را باز کنید: شماره `+2480975`، کد و یک رمز جدید.
دفعه‌های بعد از «ورود پرو» با نام کاربری `owner` و همان رمز وارد شوید.

## دستورهای ربات
مالک: `/help` (هر دستور ناشناخته فهرست را نشان می‌دهد). کاربران: `/start` و `/request`.

## بکاپ
مالک در ربات `/backup` می‌فرستد؛ روزی یک بار هم خودکار ارسال می‌شود. برای بازیابی، سرویس را متوقف کنید و `nova.db` و پوشه `uploads` را در `/data` بگذارید.

## زیپ
    zip -r novachat.zip . -x "node_modules/*" "data/*"
