// Service Worker برای بلومیا
// اجازه میده اپ آفلاین کار کنه و مثل اپ native اجرا بشه

const CACHE_NAME = "bloomia-v1";
const STATIC_ASSETS = [
  "/",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/favicon.png",
  "/apple-touch-icon.png",
];

// نصب Service Worker
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.log("Cache addAll error:", err);
      });
    })
  );
  self.skipWaiting();
});

// فعال‌سازی
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// استراتژی cache:
// - API requests: Network first, fallback to cache
// - Static assets: Cache first
// - Pages: Network first with cache fallback
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // فقط GET requests رو کش کن
  if (request.method !== "GET") return;

  // API requests - network first
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // کش کن اگه موفق بود
          if (response.ok) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone).catch(() => {});
            });
          }
          return response;
        })
        .catch(() => {
          // fallback to cache
          return caches.match(request).then((cached) => {
            return cached || new Response("آفلاین هستید", { status: 503 });
          });
        })
    );
    return;
  }

  // Static assets و صفحات - cache first
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        // در پس‌زمینه آپدیت کن
        fetch(request)
          .then((response) => {
            if (response.ok) {
              const responseClone = response.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, responseClone).catch(() => {});
              });
            }
          })
          .catch(() => {});
        return cached;
      }

      // اگه تو کش نبود، از شبکه بگیر
      return fetch(request)
        .then((response) => {
          if (!response || response.status !== 200 || response.type !== "basic") {
            return response;
          }
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone).catch(() => {});
          });
          return response;
        })
        .catch(() => {
          // اگه صفحه بود و آفلاین بودیم، صفحه اصلی رو نشون بده
          if (request.destination === "document") {
            return caches.match("/");
          }
        });
    })
  );
});

// پیام از کلاینت
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
