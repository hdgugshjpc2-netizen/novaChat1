'use strict';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response('<meta charset="utf-8"><body dir="rtl" style="background:#090b1c;color:#eef;font-family:sans-serif;text-align:center;padding-top:40vh">اتصال اینترنت برقرار نیست</body>', { headers: { 'content-type': 'text/html; charset=utf-8' } })));
});
