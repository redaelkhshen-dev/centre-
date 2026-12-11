/* Service worker — يجعل لوحة التحكم تعمل بدون إنترنت.
   - الصفحة نفسها: الشبكة أولًا (حتى لا تظهر نسخة قديمة) ثم المخزّن عند انقطاع الاتصال.
   - مكتبات CDN والخطوط: من المخزّن أولًا ثم تحديثها بالخلفية. */
const CACHE = 'centre-shell-v118';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'logo.jpg'];
const CDN = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap'
];
const CDN_HOSTS = ['www.gstatic.com', 'cdnjs.cloudflare.com', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await Promise.allSettled(SHELL.map(u => c.add(u)));
    await Promise.allSettled(CDN.map(u => { const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 10000); return fetch(new Request(u, { mode: 'no-cors', signal: ac.signal })).then(r => c.put(u, r)).finally(() => clearTimeout(t)); }));
  }));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    const fallback = () => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'));
    const net = fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
      return res;
    });
    /* إنترنت بطيء: بعد 2.5 ثانية نعرض النسخة المخزّنة فورًا (والتحديث يكتمل بالخلفية) */
    e.respondWith(Promise.race([net.catch(() => fallback()), new Promise(res => setTimeout(() => res(fallback()), 2500))]).then(x => x || net));
    return;
  }
  if (CDN_HOSTS.includes(u.hostname)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(r);
      const net = fetch(r).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; }).catch(() => null);
      return hit || (await net) || Response.error();
    }));
  }
});
