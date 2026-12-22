const CACHE = "tax-plan-shell-v1";
const BASE = "/TAX-PLAN/";
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll([
          BASE,
          `${BASE}favicon.svg`,
          `${BASE}manifest.webmanifest`,
          `${BASE}icons/icon-192.png`,
          `${BASE}icons/icon-512.png`,
        ]),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("tax-plan-shell-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !url.pathname.startsWith(BASE)
  )
    return;
  const isAsset = url.pathname.startsWith(`${BASE}assets/`);
  if (
    event.request.mode !== "navigate" &&
    !isAsset &&
    ![`${BASE}favicon.svg`, `${BASE}manifest.webmanifest`].includes(
      url.pathname,
    )
  )
    return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          event.waitUntil(
            caches
              .open(CACHE)
              .then((cache) =>
                cache.put(
                  event.request.mode === "navigate" ? BASE : event.request,
                  copy,
                ),
              ),
          );
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(
          event.request.mode === "navigate" ? BASE : event.request,
        );
        return cached || Response.error();
      }),
  );
});
