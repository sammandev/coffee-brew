// v1 documents contain server-scaled steps and must never be used by the new guide.
const CACHE_VERSION = "v2";
const CACHE_STATIC = `cb-static-${CACHE_VERSION}`;
const CACHE_PAGES = `cb-pages-${CACHE_VERSION}`;
const CACHE_RECIPES = `cb-recipes-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline";
const OFFLINE_INDEX_URL = "/offline-index.json";
const MAX_STATIC_ENTRIES = 300;
const MAX_PAGE_ENTRIES = 30;
const CURRENT_CACHES = new Set([CACHE_STATIC, CACHE_PAGES, CACHE_RECIPES]);
const PRECACHE_ASSETS = [
	"/icons/apple-touch-icon.png",
	"/icons/icon-192.png",
	"/icons/icon-512.png",
	"/icons/icon-maskable-512.png",
	"/coffee-brew-logo.svg",
	"/coffee-brew-mark.svg",
];
const CORE_CACHE_PATHS = new Set([OFFLINE_URL, ...PRECACHE_ASSETS]);
// A response started before sign-out/sign-in must not refill a cleared cache.
let accountEpoch = 0;

function isExcludedPath(pathname) {
	if (pathname === "/api" || pathname.startsWith("/api/")) return true;
	if (pathname.startsWith("/auth")) return true;
	if (pathname === "/login" || pathname.startsWith("/login/")) return true;
	if (pathname === "/signup" || pathname.startsWith("/signup/")) return true;
	if (pathname.startsWith("/dashboard")) return true;
	if (pathname.startsWith("/me")) return true;
	if (pathname.startsWith("/messages")) return true;
	if (pathname === "/brew-log" || pathname.startsWith("/brew-log/")) return true;
	if (pathname === "/collections" || pathname.startsWith("/collections/")) return true;
	if (pathname === "/users" || pathname.startsWith("/users/")) return true;
	if (pathname === "/forum" || pathname.startsWith("/forum/")) return true;
	if (pathname === "/catalog/compare" || pathname.startsWith("/catalog/compare/")) return true;
	if (pathname === "/blog" || pathname.startsWith("/blog/")) return true;
	return false;
}

function isRecipePath(pathname) {
	return /^\/brew\/[^/]+(?:\/guide)?\/?$/.test(pathname);
}

function isRscRequest(request, url) {
	return request.headers?.get("RSC") === "1" || url.searchParams.has("_rsc");
}

function isCachedStaticPath(pathname) {
	return pathname.startsWith("/_next/static/") || PRECACHE_ASSETS.includes(pathname);
}

function classifyRequest(request) {
	let url;

	try {
		url = new URL(request.url, self.location.origin);
	} catch {
		return "ignore";
	}

	if (request.method !== "GET" || url.origin !== self.location.origin || isExcludedPath(url.pathname)) {
		return "ignore";
	}
	if (isRscRequest(request, url)) return "rsc";
	if (isCachedStaticPath(url.pathname)) return "static";
	if (request.mode === "navigate") return "navigation";
	return "network";
}

self.__cbSw = { isExcludedPath, isRecipePath, classifyRequest };

async function putAndTrim(cache, request, response, maxEntries) {
	await cache.delete(request);
	await cache.put(request, response);

	const keys = await cache.keys();
	const excess = Math.max(0, keys.length - maxEntries);
	const removable = keys.filter((key) => !CORE_CACHE_PATHS.has(new URL(key.url).pathname));
	const expired = removable.slice(0, excess);
	await Promise.all(expired.map((key) => cache.delete(key)));
}

function findStaticAssetUrls(html) {
	const urls = new Set();
	const attributePattern = /\b(?:src|href)\s*=\s*(["'])(.*?)\1/gi;

	for (const match of html.matchAll(attributePattern)) {
		try {
			const url = new URL(match[2], self.location.origin);
			if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) {
				urls.add(url.href);
			}
		} catch {}
	}

	return Array.from(urls);
}

async function cacheStaticAssetsFromHtml(html) {
	const cache = await caches.open(CACHE_STATIC);
	const assetUrls = findStaticAssetUrls(html);

	for (const url of assetUrls) {
		try {
			const response = await fetch(url, { credentials: "same-origin" });
			if (response.ok) {
				await putAndTrim(cache, url, response.clone(), MAX_STATIC_ENTRIES);
			}
		} catch {}
	}
}

async function precacheOfflinePage() {
	try {
		const response = await fetch(new URL(OFFLINE_URL, self.location.origin).href, {
			credentials: "omit",
			headers: { Accept: "text/html" },
		});
		if (!response.ok) return;

		const html = await response.clone().text();
		const cache = await caches.open(CACHE_STATIC);
		await putAndTrim(cache, OFFLINE_URL, response.clone(), MAX_STATIC_ENTRIES);
		await cacheStaticAssetsFromHtml(html);
	} catch {}
}

self.addEventListener("install", (event) => {
	event.waitUntil(
		(async () => {
			try {
				const cache = await caches.open(CACHE_STATIC);
				for (const path of PRECACHE_ASSETS) {
					try {
						const response = await fetch(new URL(path, self.location.origin).href);
						if (response.ok) {
							await putAndTrim(cache, path, response.clone(), MAX_STATIC_ENTRIES);
						}
					} catch {}
				}
				await precacheOfflinePage();
			} finally {
				await self.skipWaiting();
			}
		})(),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			const cacheNames = await caches.keys();
			await Promise.all(
				cacheNames
					.filter((name) => name.startsWith("cb-") && !CURRENT_CACHES.has(name))
					.map((name) => caches.delete(name)),
			);
			await self.clients.claim();
		})(),
	);
});

async function handleStaticRequest(request) {
	const cache = await caches.open(CACHE_STATIC);
	const cached = await cache.match(request, { ignoreVary: true });
	if (cached) return cached;

	const response = await fetch(request);
	if (response.ok) {
		await putAndTrim(cache, request, response.clone(), MAX_STATIC_ENTRIES);
	}
	return response;
}

function canonicalSavedGuidePath(url) {
	// Only the guide's scale is safe to vary: it is now computed from the real
	// browser URL. Never serve an arbitrary query variant or another recipe.
	if (!/^\/brew\/[\w-]+\/guide$/.test(url.pathname)) return null;
	if (!url.searchParams.has("x") || [...url.searchParams.keys()].some((key) => key !== "x")) return null;
	return url.pathname;
}

async function findNavigationFallback(request, epoch) {
	const url = new URL(request.url);
	if (epoch === accountEpoch) {
		const recipeCache = await caches.open(CACHE_RECIPES);
		const exactRecipe = await recipeCache.match(request, { ignoreVary: true });
		if (exactRecipe && epoch === accountEpoch) return exactRecipe;

		const pageCache = await caches.open(CACHE_PAGES);
		const exactPage = await pageCache.match(request, { ignoreVary: true });
		if (exactPage && epoch === accountEpoch) return exactPage;

		const canonicalPath = canonicalSavedGuidePath(url);
		if (canonicalPath && epoch === accountEpoch) {
			const savedGuide = await recipeCache.match(canonicalPath, { ignoreVary: true });
			if (savedGuide && epoch === accountEpoch) return savedGuide;
		}
	}
	const staticCache = await caches.open(CACHE_STATIC);
	const offlinePage = await staticCache.match(OFFLINE_URL, { ignoreVary: true });
	if (!offlinePage) return Response.error();
	return url.pathname === OFFLINE_URL
		? offlinePage
		: Response.redirect(new URL(OFFLINE_URL, self.location.origin).href, 302);
}

function isHtmlResponse(response, requestUrl) {
	return (
		response.ok &&
		!response.redirected &&
		(response.headers.get("content-type") ?? "").toLowerCase().includes("text/html") &&
		(!response.url || new URL(response.url).href === new URL(requestUrl, self.location.origin).href)
	);
}

async function handleNavigationRequest(request) {
	const epoch = accountEpoch;
	let response;
	try {
		response = await fetch(request);
	} catch {
		return findNavigationFallback(request, epoch);
	}
	if (epoch === accountEpoch && isHtmlResponse(response, request.url)) {
		try {
			const cache = await caches.open(CACHE_PAGES);
			if (epoch === accountEpoch) await putAndTrim(cache, request, response.clone(), MAX_PAGE_ENTRIES);
		} catch {
			// A cache/quota failure must not replace a successful network response.
		}
	}
	return response;
}

async function readSavedRecipes(cache) {
	const response = await cache.match(OFFLINE_INDEX_URL, { ignoreVary: true });
	if (!response) return [];

	try {
		const entries = await response.json();
		return Array.isArray(entries) ? entries : [];
	} catch {
		return [];
	}
}

function createIndexResponse(entries) {
	return new Response(JSON.stringify(entries), {
		headers: { "Content-Type": "application/json" },
	});
}

async function saveRecipe({ id, name }) {
	const epoch = accountEpoch;
	const recipeId = String(id ?? "").trim();
	if (!/^[\w-]+$/.test(recipeId)) return false;

	const encodedId = encodeURIComponent(recipeId);
	const pagePaths = [`/brew/${encodedId}`, `/brew/${encodedId}/guide`];
	const pageRecords = [];
	const assetUrls = new Set();

	for (const path of pagePaths) {
		const response = await fetch(new URL(path, self.location.origin).href, {
			credentials: "include",
			headers: { Accept: "text/html" },
		});
		if (epoch !== accountEpoch || !isHtmlResponse(response, path)) return false;

		const html = await response.clone().text();
		for (const url of findStaticAssetUrls(html)) {
			assetUrls.add(url);
		}
		pageRecords.push({ path, response });
	}

	const assetRecords = [];
	for (const url of assetUrls) {
		const response = await fetch(url, { credentials: "same-origin" });
		if (!response.ok) return false;
		assetRecords.push({ url, response });
	}

	if (epoch !== accountEpoch) return false;
	const recipeCache = await caches.open(CACHE_RECIPES);
	if (epoch !== accountEpoch) return false;
	for (const { path, response } of pageRecords) {
		await recipeCache.put(path, response.clone());
	}

	const staticCache = await caches.open(CACHE_STATIC);
	for (const { url, response } of assetRecords) {
		await putAndTrim(staticCache, url, response.clone(), MAX_STATIC_ENTRIES);
	}

	const recipes = await readSavedRecipes(recipeCache);
	if (epoch !== accountEpoch) return false;
	const nextIndex = recipes.filter((recipe) => recipe?.id !== recipeId);
	nextIndex.push({
		id: recipeId,
		name: String(name ?? "").trim() || recipeId,
		savedAt: new Date().toISOString(),
	});
	await recipeCache.put(OFFLINE_INDEX_URL, createIndexResponse(nextIndex));

	return epoch === accountEpoch;
}

async function removeRecipe(id) {
	const recipeId = String(id ?? "").trim();
	if (!/^[\w-]+$/.test(recipeId)) return false;

	const encodedId = encodeURIComponent(recipeId);
	const recipeCache = await caches.open(CACHE_RECIPES);
	const pageCache = await caches.open(CACHE_PAGES);
	await Promise.all([
		recipeCache.delete(`/brew/${encodedId}`),
		recipeCache.delete(`/brew/${encodedId}/guide`),
		pageCache.delete(`/brew/${encodedId}`, { ignoreSearch: true }),
		pageCache.delete(`/brew/${encodedId}/guide`, { ignoreSearch: true }),
	]);

	const recipes = await readSavedRecipes(recipeCache);
	const nextIndex = recipes.filter((recipe) => recipe?.id !== recipeId);
	await recipeCache.put(OFFLINE_INDEX_URL, createIndexResponse(nextIndex));
	return true;
}

async function processMessage(data) {
	if (data?.type === "save-recipe") {
		return { ok: await saveRecipe(data) };
	}

	if (data?.type === "remove-recipe") {
		return { ok: await removeRecipe(data.id) };
	}

	if (data?.type === "clear-user-data") {
		accountEpoch += 1;
		await Promise.all([caches.delete(CACHE_PAGES), caches.delete(CACHE_RECIPES)]);
		return { ok: true };
	}

	return { ok: false };
}

self.addEventListener("fetch", (event) => {
	const requestType = classifyRequest(event.request);
	if (requestType === "static") {
		event.respondWith(handleStaticRequest(event.request));
	} else if (requestType === "navigation") {
		event.respondWith(handleNavigationRequest(event.request));
	}
});

self.addEventListener("message", (event) => {
	const port = event.ports?.[0];
	const task = processMessage(event.data)
		.then((result) => {
			port?.postMessage(result);
		})
		.catch(() => {
			port?.postMessage({ ok: false });
		});

	event.waitUntil(task);
});
