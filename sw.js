const CACHE_NAME = 'regi-close-cache-v295';
const PRECACHE_ASSETS = [
  './',
  './?key=demo',
  './index.html',
  './manifest.json',
  './favicon.ico',
  './icon-192.png',
  './icon-512.png',
  './sortable.min.js'
];

// インストール時: 必須アセットをプリキャッシュ（Chromeのオフライン要件クリア）
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    }).catch((err) => {
      console.warn('Pre-cache error:', err);
    })
  );
});

// アクティベート時: 古いキャッシュを即時クリーンアップ
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// フェッチ時: ネットワーク優先（Network-First）戦略
// 常にサーバーから最新を取得（キャッシュ事故ゼロ）。電波がないオフライン時のみキャッシュへフォールバック
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // テスト用スナップショットは端末に残さない（キャッシュしない）
  if (new URL(event.request.url).pathname.indexOf('/api/snapshot') === 0) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          if (event.request.mode === 'navigate') {
            return caches.match('./');
          }
        });
      })
  );
});
