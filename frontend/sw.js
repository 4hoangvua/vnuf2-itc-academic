// ====================================================================
// SERVICE WORKER NHẸ (PWA OFFLINE SHELL & STALE-WHILE-REVALIDATE)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
const APP_VERSION = '20261217_v352';
const CACHE_NAME = `bht-vnuf2-static-${APP_VERSION}`;

if (typeof self !== 'undefined') {
  const isHtmlRequest = (request, url) => (
    request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html')
  );

  const isCodeAsset = (url) => /\.(?:js|css)$/i.test(url.pathname);

  const isFontAsset = (url) => /\.(?:woff2?|ttf|otf)$/i.test(url.pathname);

  const isMediaAsset = (url) => (
    /\.(?:png|jpg|jpeg|svg|ico|webp|mp3|json)$/i.test(url.pathname)
  );

  self.addEventListener('install', (event) => {
    event.waitUntil(self.skipWaiting());
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('bht-vnuf2-static-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      ).then(() => self.clients.claim())
    );
  });

  self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (!request || request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (url.pathname.endsWith('/sw.js') || url.pathname === '/sw.js') return;
    if (url.pathname.includes('/rest/v1/') || url.pathname.includes('/auth/v1/')) return;

    // 1. Network-First cho HTML (index.html, views/*.html)
    if (isHtmlRequest(request, url)) {
      event.respondWith(
        fetch(request)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => caches.match(request))
      );
      return;
    }

    // 2. Network-First cho JS & CSS (tránh kẹt bản ES Module cũ sau khi cập nhật)
    if (isCodeAsset(url)) {
      event.respondWith(
        fetch(request)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => caches.match(request))
      );
      return;
    }

    // 3. Cache-First cho Font tự chứa (0ms trên GitHub Pages ở các lần mở sau)
    if (isFontAsset(url)) {
      event.respondWith(
        caches.open(CACHE_NAME).then((cache) =>
          cache.match(request).then((cached) => {
            if (cached) return cached;
            return fetch(request).then((res) => {
              if (res && res.ok) {
                cache.put(request, res.clone()).catch(() => {});
              }
              return res;
            });
          })
        )
      );
      return;
    }

    // 4. Stale-While-Revalidate cho ảnh tĩnh, audio, json
    if (isMediaAsset(url)) {
      event.respondWith(
        caches.open(CACHE_NAME).then((cache) =>
          cache.match(request).then((cached) => {
            const networkPromise = fetch(request)
              .then((res) => {
                if (res && res.ok) {
                  cache.put(request, res.clone()).catch(() => {});
                }
                return res;
              })
              .catch(() => cached);
            return cached || networkPromise;
          })
        )
      );
    }
  });
}
