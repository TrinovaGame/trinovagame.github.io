// Our own page's service worker (DESIGN.md 19.1): keeps the game on the
// device, so that it opens at once and without a connection.
// tools/portal/pack.py writes the two lists: the files of this build, each
// with its mark (the beginning of its SHA-256).
//
// A file is kept under its name and its mark. A new build therefore brings
// only what has changed, two builds are never mixed, and the one before stays
// whole until all of the new one is here. This worker's name and place are
// those of the version before the light one: on phones that have that version
// it is an update of it, and its copy of 115.8 MB goes. The saved games are
// not in here.
const CACHE_PREFIX = 'Trinova play-sw-cache-', CACHE_VERSION = 'light', CACHE = CACHE_PREFIX + CACHE_VERSION;
// Without these there is no game: all are here before this build takes over.
const FIRST = {"cover.webp":"e9f041492a593942","engine.bin":"a1a6d45d70363dcf","game.bin":"2cee14842ce2ee8c","index.audio.position.worklet.js":"be33985bc7160d6b","index.audio.worklet.js":"5b476a9c9ce642c0","index.html":"9ffb38dd106722dc","index.js":"5de97b6a52265e9a"};
// The looks' own files: kept once the game has asked for them.
const LATER = {"packs/artist.pck":"bb50e0691109f0d9","packs/atlantis.pck":"f7bb9cd7adf62c6c","packs/aurora.pck":"cf1614bcf22235b8","packs/aztec.pck":"be806a23ff4a0491","packs/beach.pck":"fe06f635c5371a79","packs/bonbon.pck":"78db1cf9b3695979","packs/brazil.pck":"2ebb45e9ac558567","packs/britain.pck":"b529b835c0a709b5","packs/cafe.pck":"339e644ce4e9d8a4","packs/cat_cafe.pck":"97dda344a3bd893a","packs/chronos.pck":"bab8cfad4ea13957","packs/cosmic_genesis.pck":"b3312ff105474cb0","packs/dino.pck":"2b56ca3dbedea943","packs/divine_light.pck":"9b7f4f2518a6648a","packs/dragon_hoard.pck":"e87d432d7c799652","packs/france.pck":"7a2e7be991b0ec94","packs/fruit.pck":"5bf017b1fd9c61ad","packs/garden.pck":"1e11043e8ab78174","packs/germany.pck":"886e01e07624ac3a","packs/indonesia.pck":"7b00ff92bbc1d1ae","packs/inferno.pck":"996ba73ce5d9ec04","packs/italy.pck":"fbc898c3192d214a","packs/knight.pck":"64b556c24445c9b2","packs/kraken.pck":"8bcd51f9b183938c","packs/library.pck":"ab7bb50229c35a09","packs/lists.pck":"b0f9abc401888bd9","packs/neon80s.pck":"886b57ea68919ee7","packs/nights.pck":"de8973bfd29feedc","packs/null.pck":"dcfac435fbb9ba2e","packs/olympus.pck":"a4294d42e856d602","packs/origami.pck":"31e226ab4b88f3c1","packs/pharaoh.pck":"53710f9658420a38","packs/pixel.pck":"3edf2b9c9c599e4b","packs/pond.pck":"30802e544d95b679","packs/russia.pck":"14a62380fbcc6020","packs/sakura.pck":"60886304c8f2782f","packs/spain.pck":"7b78e62a8cfcb43e","packs/symphony.pck":"8eab7a50cc97e461","packs/thunderstorm.pck":"419a4969f71ebd4e","packs/turkey.pck":"e510cf0fcdc50865","packs/usa.pck":"c641272097144b17","packs/winter.pck":"8c28dee03f91817c","packs/yggdrasil.pck":"a0aa753556053fb6"};
const HOME = new URL('./', location.href), FILES = { ...FIRST, ...LATER };
const key = (name) => new URL(name + '?' + FILES[name], HOME).href;

async function bring(name) {
	const cache = await caches.open(CACHE), kept = await cache.match(key(name));
	if (kept) return kept;
	// Asks the server even when the browser has the file: unchanged, it is not
	// sent again. By its mark, as the page does: for ten minutes after a new
	// build the web's own stores may still give out the file of the one before.
	const answer = await fetch(key(name), { cache: 'no-cache' });
	if (!answer.ok) throw new Error(name + ': ' + answer.status);
	const body = await answer.arrayBuffer(), sum = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
	const mark = [...sum.slice(0, 8)].map((n) => n.toString(16).padStart(2, '0')).join('');
	if (mark !== FILES[name]) throw new Error(name + ' is of another build');
	const file = new Response(body, { headers: { 'Content-Type': answer.headers.get('Content-Type') || 'application/octet-stream' } });
	await cache.put(key(name), file.clone());
	return file;
}

self.addEventListener('install', (event) => event.waitUntil((async () => {
	for (const name of Object.keys(FIRST)) await bring(name);
})()));

self.addEventListener('activate', (event) => event.waitUntil((async () => {
	// The version before had the browser fetch each page a second time.
	if (self.registration.navigationPreload) await self.registration.navigationPreload.disable();
	for (const name of await caches.keys()) if (name.startsWith(CACHE_PREFIX) && name !== CACHE) await caches.delete(name);
	const cache = await caches.open(CACHE), mine = new Set(Object.keys(FILES).map(key));
	for (const one of await cache.keys()) if (!mine.has(one.url)) await cache.delete(one);
	await self.clients.claim();
})()));

self.addEventListener('fetch', (event) => {
	const url = new URL(event.request.url);
	if (event.request.method !== 'GET' || url.origin !== HOME.origin || !url.pathname.startsWith(HOME.pathname)) return;
	const name = url.pathname.slice(HOME.pathname.length) || 'index.html';
	if (!(name in FILES)) return;
	event.respondWith((async () => {
		const kept = await (await caches.open(CACHE)).match(key(name));
		return kept || (name in LATER ? bring(name).catch(() => fetch(event.request)) : fetch(event.request));
	})());
});

// The page says when this build may take over (portal/own/kit.html; the page
// of the version before says it with the same word).
self.addEventListener('message', (event) => { if (event.origin === self.origin && event.data === 'claim') self.skipWaiting(); });
