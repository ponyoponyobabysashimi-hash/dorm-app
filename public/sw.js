// 기숙사 서비스 워커: 푸시 알림을 받아서 보여 주고, 누르면 사이트를 열어요.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "기숙사", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "기숙사", {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      tag: data.tag,
      renotify: !!data.tag && !data.silent,
      // 할 일 알림은 소리·진동 없이, 눌러서 닫을 때까지 남아 있게
      silent: !!data.silent,
      requireInteraction: !!data.sticky,
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      // 이미 열려 있는 창이 있으면 그 창으로
      // 이미 열려 있는 창이 있으면 그 창을 알림의 글 주소로 옮겨요 (옮기기가 안 되는 기기는 새 창)
      for (const c of list) {
        if (c.url.startsWith(self.location.origin) && "focus" in c) {
          return c.focus()
            .then((w) => ("navigate" in (w || c) ? (w || c).navigate(url) : null))
            .then((w) => w || self.clients.openWindow(url))
            .catch(() => self.clients.openWindow(url));
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
