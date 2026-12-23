/* Lets the teachers' page (/phone) open without internet. Registered for /phone only, so the big screen is never cached.
 * Events themselves are kept by the page (localStorage); this stores the page, its scripts, icons and fonts. */
const PAGE = 'phone-page-v1';
const FONTS = 'phone-fonts-v1';
const ASSET = /\/_next\/static\/[^"'\\\s<>()]+/g;
const EXTRA = ['/phone.webmanifest', '/icons/icon-192.png', '/icons/apple-touch-icon.png'];

/** Save the page together with every file it needs; keep the old copy unless all of them arrived. */
async function savePage(res) {
  const html = await res.clone().text();
  const cache = await caches.open(PAGE);
  const files = [...new Set([...(html.match(ASSET) || []).map((u) => u.replace(/&amp;/g, '&')), ...EXTRA])];
  await Promise.all(files.map(async (u) => (await cache.match(u)) || cache.add(u)));
  await cache.put('/phone', res);
  const keep = new Set([...files, '/phone'].map((u) => new URL(u, self.location.origin).href));
  for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    fetch('/phone', { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error('phone page unavailable');
      return savePage(r);
    }),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('phone-') && k !== PAGE && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function openPage(e) {
  const saved = await caches.open(PAGE).then((c) => c.match('/phone'));
  try {
    // Weak signal: don't leave the teacher waiting when a saved copy exists.
    const res = await fetch(e.request, saved ? { signal: AbortSignal.timeout(4000) } : undefined);
    if (res.ok && !res.redirected) e.waitUntil(savePage(res.clone()).catch(() => {}));
    return res.ok || !saved ? res : saved;
  } catch (err) {
    if (saved) return saved;
    throw err;
  }
}

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (name === FONTS && (res.ok || res.type === 'opaque')) await cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (e.request.mode === 'navigate') {
    if (url.origin === self.location.origin && url.pathname === '/phone') e.respondWith(openPage(e));
  } else if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/_next/static/') || EXTRA.includes(url.pathname)) e.respondWith(cacheFirst(e.request, PAGE));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(e.request, FONTS));
  }
});
