const CACHE_VERSION = 'v4.4.33';
const CACHE_PREFIX = 'kelime-ezber-cache-';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;
// CDN ve yazı tipi kopyaları sürümden bağımsızdır: güncellemede silinmez
const CDN_CACHE = 'kelime-ezber-cdn';
// Ağ kopuk değil ama asılıysa: bu süre sonunda saklı kopya verilir, istek arkada sürer
const SLOW_MS = 3000;

const isCdn = (url) => url.includes('cdn.') || url.includes('unpkg.') || url.includes('fonts.googleapis') || url.includes('fonts.gstatic');

// İstek adresiyle saklanır (yönlendirme olabilir). Opak yanıtın durumu okunamaz, o da saklanır.
async function keep(cacheName, request, response) {
  if (response.status !== 200 && response.type !== 'opaque') return;
  try { await (await caches.open(cacheName)).put(request, response); } catch (e) { /* depolama dolu */ }
}

const tags = (html) => [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"[^>]*>/g)]
  .filter(([tag]) => !/rel="preconnect"/.test(tag)).map(([, url]) => url.replace(/&amp;/g, '&'));
// Sayfanın onsuz açılamayacağı yerel dosyalar (app.js, style.css, vendor/…)
const appFiles = (html) => tags(html).filter(url => !/^https?:/.test(url) && /\.(js|css)(\?|$)/.test(url));

// Sayfa, app.js ve style.css'i ile BİR BÜTÜN saklanır: depodaki her sayfanın dosyaları da depodadır.
// Biri inmezse yeni sayfa yazılmaz (eldeki eski sayfa kalır).
async function savePage(response) {
  if (response.status !== 200 || response.redirected) return;
  const cache = await caches.open(CACHE_NAME);
  for (const url of appFiles(await response.clone().text())) {
    if (!await cache.match(url)) await keep(CACHE_NAME, url, await fetch(url));
    if (!await cache.match(url)) return;
  }
  await cache.put('/', response.clone());
  await cache.put('/index.html', response);
}

// Yalnızca kullanılınca inen dosyalar (cümleler, ek anlamlar) kurulumda inmez: güncellemede silinmesin diye eski depodan taşınır.
// ek-anlam'ın adresi sürümlüdür; app.js'in artık istemediği eski sürümü taşınmaz.
async function carry(cache, keys) {
  const own = (await cache.keys()).filter(r => /^\/(app|yds\/yds)\.js$/.test(new URL(r.url).pathname));
  const code = (await Promise.all(own.map(async r => (await cache.match(r)).text()))).join('\n');
  for (const k of keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).reverse()) {
    const old = await caches.open(k);
    for (const r of await old.keys()) {
      const u = new URL(r.url);
      if ((/^\/vendor\/oku-7\//.test(u.pathname) || /^\/(sentences\.json|vendor\/ek-anlam\.json|yds\/foto(-goz)?\.js)$/.test(u.pathname) && code.includes((u.pathname + u.search).slice(1))) && !await cache.match(r)) await cache.put(r, await old.match(r));
    }
  }
}

// Eski sürüm depoları yalnızca yenisi açılabilecek durumdaysa silinir (yarım kurulumda dururlar)
async function cleanup() {
  const cache = await caches.open(CACHE_NAME);
  const page = await cache.match('/index.html');
  if (!page) return;
  for (const url of appFiles(await page.text())) if (!await cache.match(url)) return;
  // Artık dışarıdan indirilmeyen eski dosyalar yer kaplamasın
  const cdn = await caches.open(CDN_CACHE);
  for (const r of await cdn.keys()) if (/cdn\.tailwindcss|unpkg\./.test(r.url)) await cdn.delete(r);
  const keys = await caches.keys();
  await carry(cache, keys).catch(() => {});
  await Promise.all(keys.filter(k => k !== CACHE_NAME && k !== CDN_CACHE).map(k => caches.delete(k)));
}

// Saklı kopya: önce bu sürümün deposu, sonra (duruyorsa) eskiler. page: adres yoksa ana sayfa verilir
async function fromCache(request, external, page) {
  const names = external ? [CDN_CACHE]
    : [CACHE_NAME, ...(await caches.keys()).filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).reverse()];
  for (const name of names) {
    const cache = await caches.open(name);
    const hit = await cache.match(request, { ignoreVary: true }) || (page && await cache.match('/index.html'));
    if (hit) return hit;
  }
}

// İlk ziyaretten sonra internetsiz açılabilsin: adresler index.html'den okunur (sürümler hep uyumlu kalır).
// Bir dosya inmezse kurulum bozulmaz.
async function precache() {
  const urls = ['/yds/takvim.json', '/manifest.json', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/vendor/atkinson-latin.woff2', '/vendor/atkinson-latin-ext.woff2', '/vendor/literata-latin.woff2', '/vendor/literata-latin-ext.woff2'];
  let page = null;
  try {
    page = await fetch('/index.html', { cache: 'reload' });
    urls.push(...tags(await page.clone().text()));
  } catch (e) { /* temel liste yine denenir */ }
  await Promise.allSettled(urls.map(async (url) => {
    const external = /^https?:/.test(url);
    const request = external ? new Request(url, { mode: 'no-cors' }) : new Request(url, { cache: 'reload' });
    await keep(external ? CDN_CACHE : CACHE_NAME, request, await fetch(request));
  }));
  // Atölye metin dosyası olmadan açılmaz; adresi yds.js'te yazar. Güncelleme arkada inip uygulama internetsiz açılırsa hazır olsun ("reload" yok: az önce indiyse yeniden inmez)
  try {
    const code = await (await caches.open(CACHE_NAME)).match(urls.find(u => /yds\/yds\.js/.test(u)));
    const text = '/' + (await code.text()).match(/yds\/paragraf\.json\?v=[\d.]+/)[0];
    await keep(CACHE_NAME, text, await fetch(text));
  } catch (e) { /* ilk açılışta iner */ }
  if (page) await savePage(page).catch(() => {});   // dosyalardan sonra: eksik varsa sayfa yazılmaz
}

// Service Worker kurulumunda beklemeyi atla ve anında devreye gir
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
});

// Eski sürüm önbelleklerini temizle ve istemcileri sahiplen
self.addEventListener('activate', (event) => {
  event.waitUntil(cleanup().catch(() => {}).then(() => self.clients.claim()));
});

// Network-First (Önce Ağ / İnternet) Stratejisi
// İnternet bağlı olduğu sürece her zaman Vercel'den en güncel dosyaları çek
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const request = event.request;
  const url = new URL(request.url);

  // API yanıtları (kullanıcıya özel) ASLA SW önbelleğine girmez: tarayıcı doğrudan ağa gider
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return;

  const external = url.origin !== self.location.origin;
  if (external && !isCdn(url.href)) return;
  // yds/…?v= de sürümlüdür (asılı ağda bağlantı sayısını doldurmasın)
  // vendor/…?v= adresi sürümlüdür, içeriği değişmez: saklıysa ağa hiç gidilmez (zayıf bağlantıda bekletmez)
  // Fotoğraf okuyucusunun (vendor/oku-7) sürümü klasör adındadır
  if (!external && (/^\/vendor\/oku-/.test(url.pathname) || /^\/(vendor|yds)\//.test(url.pathname) && url.search.startsWith('?v='))) {
    event.respondWith(fromCache(request, false, false).then(hit => hit || fetch(request).then((response) => {
      event.waitUntil(keep(CACHE_NAME, request, response.clone()));
      return response;
    })));
    return;
  }
  const navigate = request.mode === 'navigate';
  // Sorgulu sayfa açılışı (?reset=, ?verify_email=) tek kullanımlık anahtar taşır: saklanmaz
  const secret = navigate && !!url.search;
  // Uygulamanın kendi sürüm sorgusu da (/index.html) sayfadır: dosyaları eksikken tek başına saklanırsa internetsiz açılış boş kalırdı
  const home = !external && (url.pathname === '/index.html' || (navigate && url.pathname === '/'));

  const network = fetch(request);
  // Geç de gelse depo güncellenir
  event.waitUntil(network.then((response) => {
    if (secret) return;
    const copy = response.clone();
    return home ? savePage(copy).then(cleanup) : keep(external ? CDN_CACHE : CACHE_NAME, request, copy);
  }).catch(() => {}));

  event.respondWith((async () => {
    let response;
    try {
      response = await Promise.race([network, new Promise(r => setTimeout(r, SLOW_MS, null))]);
    } catch (error) {
      // Bağlantı yok
      const cached = await fromCache(request, external, navigate);
      if (cached) return cached;
      throw error;
    }
    // Asılı ağ: kopya varsa o, yoksa beklemeye devam
    if (!response) return await fromCache(request, external, navigate) || network;
    // Sunucu hatasında yerel dosyanın saklı kopyasıyla açıl
    if (!external && (response.status >= 500 || response.status === 404)) {
      return await fromCache(request, external, navigate && response.status >= 500) || response;
    }
    return response;
  })());
});
