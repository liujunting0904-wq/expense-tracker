const CACHE_NAME = 'expense-tracker-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './pdfjs/pdf.js',
  './pdfjs/pdf.worker.js',
  './pdfjs/cmaps/Identity-H.bcmap',
  './pdfjs/cmaps/Identity-V.bcmap',
  './pdfjs/cmaps/Adobe-GB1-UCS2.bcmap',
  './pdfjs/cmaps/Adobe-GB1-0.bcmap',
  './pdfjs/cmaps/UniGB-UCS2-H.bcmap',
  './pdfjs/cmaps/UniGB-UTF16-H.bcmap',
  './pdfjs/cmaps/GBK-EUC-H.bcmap',
  './pdfjs/cmaps/GBK2K-H.bcmap',
  './ocr/jsQR.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const isStaticLib = /\/(pdfjs|ocr)\//.test(event.request.url);
  if (isStaticLib) {
    // 静态解析引擎库走缓存优先，秒加载且零流量
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  event.respondWith(
    new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        caches.match(event.request).then((cached) => {
          if (cached && !settled) {
            settled = true;
            resolve(cached);
          }
        });
      }, 1500);

      fetch(event.request, { cache: 'no-cache' })
        .then((res) => {
          clearTimeout(timer);
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          if (!settled) {
            settled = true;
            resolve(res);
          }
        })
        .catch(() => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            caches.match(event.request).then((cached) => resolve(cached));
          }
        });
    })
  );
});
