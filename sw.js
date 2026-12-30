/* 홈 화면 앱 설치용. 항상 인터넷에서 새 것을 먼저 받고(고친 내용이 바로 보이게), 인터넷이 없을 때만 지난번에 본 것을 보여 준다. */
const CACHE = "moyeo-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match(req, { ignoreSearch: true })))
  );
});
