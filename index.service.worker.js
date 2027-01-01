// The game moved from this address to /play/. Phones that opened it here
// before still have the old worker, which would go on showing its own copy.
// This one takes its place: it hands the big files over when they are the same
// version (no second download of 115 MB), lets the old copy go and removes
// itself. The saved games are not in here and stay as they are.
const OLD = 'Trinova: Merge P-sw-cache-', NEW = 'Trinova play-sw-cache-';
self.addEventListener('install', (event) => event.waitUntil((async () => {
	// A game that is loading in /play/ may be getting its files through the old
	// worker: then this one waits until that page is closed.
	const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
	if (!pages.some((page) => new URL(page.url).pathname.startsWith('/play/'))) await self.skipWaiting();
})()));
self.addEventListener('activate', (event) => event.waitUntil((async () => {
	for (const key of await caches.keys()) {
		if (!key.startsWith(OLD)) continue;
		if (key === OLD + '1798660514|5417074') {
			try {
				const from = await caches.open(key), to = await caches.open(NEW + '1798660514|5417074');
				for (const name of ['index.wasm', 'index.pck']) {
					const file = (await from.match('/' + name)) || (await from.match('/play/' + name));
					if (file && !(await to.match('/play/' + name))) await to.put('/play/' + name, file);
				}
			} catch (e) { /* no room: it is downloaded again */ }
		}
		await caches.delete(key);
	}
	await self.registration.unregister();
})()));
