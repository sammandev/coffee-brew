/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const ORIGIN = "https://coffee.test";
const SERVICE_WORKER_SOURCE = readFileSync(fileURLToPath(new URL("../../../public/sw.js", import.meta.url)), "utf8");

interface StoredEntry {
	request: Request;
	response: Response;
}

class TestCache {
	private entries = new Map<string, StoredEntry>();

	constructor(
		private readonly name: string,
		private readonly matchCalls: string[],
	) {}

	private toRequest(request: RequestInfo | URL) {
		return request instanceof Request ? request : new Request(new URL(String(request), ORIGIN));
	}

	async put(request: RequestInfo | URL, response: Response) {
		const normalized = this.toRequest(request);
		this.entries.set(normalized.url, { request: normalized, response: response.clone() });
	}

	async match(request: RequestInfo | URL, options: CacheQueryOptions = {}) {
		const normalized = this.toRequest(request);
		this.matchCalls.push(this.name);
		const entry = this.entries.get(normalized.url);
		if (entry) return entry.response.clone();

		if (options.ignoreSearch) {
			const requestUrl = new URL(normalized.url);
			for (const candidate of this.entries.values()) {
				const candidateUrl = new URL(candidate.request.url);
				if (candidateUrl.origin === requestUrl.origin && candidateUrl.pathname === requestUrl.pathname) {
					return candidate.response.clone();
				}
			}
		}

		return undefined;
	}

	async delete(request: RequestInfo | URL, options: CacheQueryOptions = {}) {
		const normalized = this.toRequest(request);
		if (!options.ignoreSearch) return this.entries.delete(normalized.url);

		if (options.ignoreSearch) {
			const requestUrl = new URL(normalized.url);
			let deleted = false;
			for (const [key, entry] of this.entries) {
				const entryUrl = new URL(entry.request.url);
				if (entryUrl.origin === requestUrl.origin && entryUrl.pathname === requestUrl.pathname) {
					this.entries.delete(key);
					deleted = true;
				}
			}
			return deleted;
		}

		return false;
	}

	async keys() {
		return Array.from(this.entries.values(), ({ request }) => request);
	}

	async addAll(requests: RequestInfo[]) {
		for (const request of requests) {
			await this.put(request, new Response("precache"));
		}
	}
}

class TestCacheStorage {
	private cacheMap = new Map<string, TestCache>();
	readonly matchCalls: string[] = [];

	async open(name: string) {
		let cache = this.cacheMap.get(name);
		if (!cache) {
			cache = new TestCache(name, this.matchCalls);
			this.cacheMap.set(name, cache);
		}
		return cache;
	}

	async delete(name: string) {
		return this.cacheMap.delete(name);
	}

	async keys() {
		return Array.from(this.cacheMap.keys());
	}
}

interface WorkerTestEvent {
	request?: Request;
	data?: Record<string, unknown>;
	ports?: Array<{ postMessage: (message: unknown) => void }>;
	waitUntil?: (promise: Promise<void>) => void;
	respondWith?: (promise: Promise<Response>) => void;
}

type WorkerListener = (event: WorkerTestEvent) => void;

function createWorker(fetchStub: typeof fetch = fetch) {
	const listeners = new Map<string, WorkerListener>();
	const cacheStorage = new TestCacheStorage();
	const self = {
		location: { origin: ORIGIN },
		clients: { claim: vi.fn() },
		skipWaiting: vi.fn(),
		addEventListener(type: string, listener: WorkerListener) {
			listeners.set(type, listener);
		},
	};

	runInNewContext(SERVICE_WORKER_SOURCE, {
		self,
		caches: cacheStorage,
		fetch: fetchStub,
		URL,
		Request,
		Response,
		Headers,
		Promise,
		Set,
		Date,
		Math,
	});

	return {
		self: self as typeof self & {
			__cbSw: {
				isExcludedPath: (pathname: string) => boolean;
				isRecipePath: (pathname: string) => boolean;
				classifyRequest: (request: Request) => string;
			};
		},
		cacheStorage,
		listeners,
	};
}

function makeRequest(path: string, options: RequestInit & { mode?: RequestMode } = {}) {
	const { mode, ...requestOptions } = options;
	const request = new Request(new URL(path, ORIGIN), requestOptions);
	Object.defineProperty(request, "mode", { configurable: true, value: mode ?? request.mode });
	return request;
}

async function dispatchTask(listener: WorkerListener | undefined) {
	if (!listener) throw new Error("Service worker event listener is missing");

	let task: Promise<void> | undefined;
	listener({
		waitUntil(promise) {
			task = promise;
		},
	});
	if (!task) throw new Error("Service worker event did not register a task");
	await task;
}

async function dispatchFetch(listener: WorkerListener | undefined, request: Request) {
	if (!listener) throw new Error("Service worker fetch listener is missing");

	let responsePromise: Promise<Response> | undefined;
	listener({
		request,
		respondWith(promise) {
			responsePromise = promise;
		},
	});
	if (!responsePromise) throw new Error("Service worker did not handle the request");
	return responsePromise;
}

async function dispatchMessage(listener: WorkerListener | undefined, data: Record<string, unknown>) {
	if (!listener) throw new Error("Service worker message listener is missing");

	let task: Promise<void> | undefined;
	const replies: unknown[] = [];
	listener({
		data,
		ports: [{ postMessage: (message: unknown) => replies.push(message) }],
		waitUntil(promise: Promise<void>) {
			task = promise;
		},
	});
	if (!task) throw new Error("Service worker message did not register a task");
	await task;
	return replies[0];
}

describe("public service worker", () => {
	it("classifies excluded paths, static files, navigations, RSC, and network-only requests", () => {
		const { self } = createWorker();
		const excludedPaths = [
			"/api/recipes",
			"/auth/callback",
			"/login",
			"/signup",
			"/dashboard/settings",
			"/me/profile",
			"/messages/inbox",
			"/brew-log",
			"/collections",
			"/collections/share/shared-token",
			"/users/user-1",
			"/forum/thread-1",
			"/catalog/compare",
			"/blog/coffee-bloom",
		];

		for (const path of excludedPaths) {
			expect(self.__cbSw.isExcludedPath(path)).toBe(true);
			expect(self.__cbSw.classifyRequest(makeRequest(path, { mode: "navigate" }))).toBe("ignore");
		}

		expect(self.__cbSw.isRecipePath("/brew/recipe-1")).toBe(true);
		expect(self.__cbSw.isRecipePath("/brew/recipe-1/guide")).toBe(true);
		expect(self.__cbSw.classifyRequest(makeRequest("/_next/static/chunks/app.js"))).toBe("static");
		expect(self.__cbSw.classifyRequest(makeRequest("/icons/icon-192.png"))).toBe("static");
		expect(self.__cbSw.classifyRequest(makeRequest("/catalog", { mode: "navigate" }))).toBe("navigation");
		expect(self.__cbSw.classifyRequest(makeRequest("/brew/recipe-1?_rsc=abc", { mode: "navigate" }))).toBe("rsc");
		expect(self.__cbSw.classifyRequest(makeRequest("/brew/recipe-1", { headers: { RSC: "1" } }))).toBe("rsc");
		expect(self.__cbSw.classifyRequest(makeRequest("/api/recipes", { method: "POST" }))).toBe("ignore");
		expect(self.__cbSw.classifyRequest(makeRequest("https://other.test/catalog", { mode: "navigate" }))).toBe("ignore");
		expect(self.__cbSw.classifyRequest(makeRequest("/manifest.webmanifest"))).toBe("network");
		expect(self.__cbSw.classifyRequest(makeRequest("/brew/recipe-1", { method: "POST" }))).toBe("ignore");
	});

	it("pre-caches the offline shell and claims clients after deleting stale caches", async () => {
		const fetchStub = vi.fn(async (input: RequestInfo | URL) => {
			const url = new URL(input instanceof Request ? input.url : String(input), ORIGIN);
			if (url.pathname === "/offline") {
				return new Response('<html><script src="/_next/static/chunks/offline.js"></script></html>', {
					headers: { "Content-Type": "text/html" },
				});
			}
			return new Response(url.pathname);
		}) as typeof fetch;
		const { self, cacheStorage, listeners } = createWorker(fetchStub);
		await cacheStorage.open("cb-pages-v2");
		await cacheStorage.open("cb-recipes-v2");
		await cacheStorage.open("cb-stale-v0");
		await (await cacheStorage.open("cb-recipes-v1")).put("/brew/recipe-1/guide", new Response("legacy scaled document"));
		await cacheStorage.open("cb-pages-v1");
		await cacheStorage.open("cb-static-v1");
		await cacheStorage.open("unrelated-cache");

		await dispatchTask(listeners.get("install"));

		const staticCache = await cacheStorage.open("cb-static-v2");
		expect(await staticCache.match("/offline")).toBeTruthy();
		expect(await staticCache.match("/icons/icon-192.png")).toBeTruthy();
		expect(await staticCache.match("/coffee-brew-logo.svg")).toBeTruthy();
		expect(await staticCache.match("/_next/static/chunks/offline.js")).toBeTruthy();
		expect(self.skipWaiting).toHaveBeenCalledOnce();
		expect(fetchStub).toHaveBeenCalledWith(`${ORIGIN}/offline`, expect.objectContaining({ credentials: "omit" }));

		await dispatchTask(listeners.get("activate"));

		expect(await cacheStorage.keys()).toEqual(["cb-pages-v2", "cb-recipes-v2", "unrelated-cache", "cb-static-v2"]);
		expect(self.clients.claim).toHaveBeenCalledOnce();
		expect(await cacheStorage.keys()).not.toContain("cb-recipes-v1");
	});

	it("trims static assets while retaining the offline shell", async () => {
		const { cacheStorage, listeners } = createWorker(async () => new Response("new asset"));
		const cache = await cacheStorage.open("cb-static-v2");
		await cache.put("/offline", new Response("offline"));
		for (let index = 0; index < 300; index += 1) {
			await cache.put(`/_next/static/chunks/asset-${index}.js`, new Response("asset"));
		}

		const response = await dispatchFetch(listeners.get("fetch"), makeRequest("/_next/static/chunks/new.js"));
		expect(await response.text()).toBe("new asset");
		expect((await cache.keys()).length).toBe(300);
		expect(await cache.match("/offline")).toBeTruthy();
		expect(await cache.match("/_next/static/chunks/new.js")).toBeTruthy();
		expect(await cache.match("/_next/static/chunks/asset-0.js")).toBeUndefined();
	});

	it("caches only the newest 30 successful public navigation pages", async () => {
		const fetchStub = vi.fn(async (input: RequestInfo | URL) => {
			const requestUrl = new URL(input instanceof Request ? input.url : String(input));
			return new Response(`page:${requestUrl.pathname}`, {
				headers: { "Content-Type": "text/html" },
			});
		}) as typeof fetch;
		const { cacheStorage, listeners } = createWorker(fetchStub);

		for (let index = 0; index < 31; index += 1) {
			const response = await dispatchFetch(listeners.get("fetch"), makeRequest(`/visited/${index}`, { mode: "navigate" }));
			expect(await response.text()).toBe(`page:/visited/${index}`);
		}

		const pages = await cacheStorage.open("cb-pages-v2");
		expect((await pages.keys()).length).toBe(30);
		expect(await pages.match("/visited/0")).toBeUndefined();
		expect(await pages.match("/visited/30")).toBeTruthy();
	});

	it("falls back from saved recipes to public pages and then the offline page", async () => {
		const { cacheStorage, listeners } = createWorker(async () => {
			throw new Error("offline");
		});
		const recipes = await cacheStorage.open("cb-recipes-v2");
		const pages = await cacheStorage.open("cb-pages-v2");
		const staticCache = await cacheStorage.open("cb-static-v2");
		const request = makeRequest("/brew/recipe-1", { mode: "navigate" });
		const staticOffline = async () => {
			await staticCache.put("/offline", new Response("offline"));
		};

		await staticOffline();
		await pages.put(request, new Response("page"));
		await recipes.put(request, new Response("recipe"));
		let response = await dispatchFetch(listeners.get("fetch"), request);
		expect(await response.text()).toBe("recipe");
		expect(cacheStorage.matchCalls).toEqual(["cb-recipes-v2"]);

		cacheStorage.matchCalls.length = 0;
		await recipes.delete(request);
		response = await dispatchFetch(listeners.get("fetch"), request);
		expect(await response.text()).toBe("page");
		expect(cacheStorage.matchCalls).toEqual(["cb-recipes-v2", "cb-pages-v2"]);

		cacheStorage.matchCalls.length = 0;
		const guideRequest = makeRequest("/brew/recipe-1/guide?x=2", { mode: "navigate" });
		await recipes.put("/brew/recipe-1/guide", new Response("saved guide"));
		await pages.put("/brew/recipe-1/guide", new Response("page guide"));
		response = await dispatchFetch(listeners.get("fetch"), guideRequest);
		expect(await response.text()).toBe("saved guide");
		expect(cacheStorage.matchCalls).toEqual(["cb-recipes-v2", "cb-pages-v2", "cb-recipes-v2"]);

		cacheStorage.matchCalls.length = 0;
		await pages.delete(request);
		await recipes.delete("/brew/recipe-1/guide");
		await pages.delete("/brew/recipe-1/guide");
		const queryRequest = makeRequest("/brew/recipe-1?x=2", { mode: "navigate" });
		response = await dispatchFetch(listeners.get("fetch"), queryRequest);
		expect(response.status).toBe(302);
		expect(response.headers.get("location")).toBe(`${ORIGIN}/offline`);
		expect(cacheStorage.matchCalls).toEqual(["cb-recipes-v2", "cb-pages-v2", "cb-static-v2"]);

		cacheStorage.matchCalls.length = 0;
		response = await dispatchFetch(listeners.get("fetch"), makeRequest("/offline", { mode: "navigate" }));
		expect(await response.text()).toBe("offline");
		expect(cacheStorage.matchCalls).toEqual(["cb-recipes-v2", "cb-pages-v2", "cb-static-v2"]);
	});

	it("uses only the canonical saved guide for a missing scaled URL, never another query variant", async () => {
		const { cacheStorage, listeners } = createWorker(async () => {
			throw new Error("offline");
		});
		const recipes = await cacheStorage.open("cb-recipes-v2");
		const staticCache = await cacheStorage.open("cb-static-v2");
		await recipes.put("/brew/recipe-1/guide?x=3", new Response("wrong variant"));
		await recipes.put("/brew/recipe-1/guide", new Response("canonical"));
		await staticCache.put("/offline", new Response("offline"));
		for (const search of ["?x=2", "?x=1.1333333333333333", "?x=1.5"]) {
			const response = await dispatchFetch(
				listeners.get("fetch"),
				makeRequest(`/brew/recipe-1/guide${search}`, { mode: "navigate" }),
			);
			expect(await response.text()).toBe("canonical");
		}
		for (const path of ["/brew/recipe-1/guide?private=1", "/brew/recipe-2/guide?x=2"]) {
			const response = await dispatchFetch(listeners.get("fetch"), makeRequest(path, { mode: "navigate" }));
			expect(response.status).toBe(302);
			expect(response.headers.get("location")).toBe(`${ORIGIN}/offline`);
		}
		await recipes.delete("/brew/recipe-1/guide");
		const missing = await dispatchFetch(
			listeners.get("fetch"),
			makeRequest("/brew/recipe-1/guide?x=2", { mode: "navigate" }),
		);
		expect(missing.status).toBe(302);
	});

	it("prefers the exact cached scaled page over the canonical saved guide", async () => {
		const { cacheStorage, listeners } = createWorker(async () => {
			throw new Error("offline");
		});
		const recipes = await cacheStorage.open("cb-recipes-v2");
		const pages = await cacheStorage.open("cb-pages-v2");
		await recipes.put("/brew/recipe-1/guide", new Response("canonical"));
		await pages.put("/brew/recipe-1/guide?x=2", new Response("exact"));
		const response = await dispatchFetch(
			listeners.get("fetch"),
			makeRequest("/brew/recipe-1/guide?x=2", { mode: "navigate" }),
		);
		expect(await response.text()).toBe("exact");
	});

	it("does not save a redirected or non-HTML recipe response", async () => {
		for (const response of [
			new Response("flight", { headers: { "Content-Type": "text/x-component" } }),
			Object.defineProperty(new Response("login", { headers: { "Content-Type": "text/html" } }), "redirected", {
				value: true,
			}),
		]) {
			const { cacheStorage, listeners } = createWorker(async () => response);
			const result = await dispatchMessage(listeners.get("message"), {
				type: "save-recipe",
				id: "recipe-1",
				name: "Test Coffee",
			});
			expect(result).toEqual({ ok: false });
			expect(await (await cacheStorage.open("cb-recipes-v2")).match("/offline-index.json")).toBeUndefined();
		}
	});

	it("saves both recipe pages, referenced static assets, and the offline index", async () => {
		const fetchStub = vi.fn(async (input: RequestInfo | URL) => {
			const url = new URL(input instanceof Request ? input.url : String(input), ORIGIN);
			if (url.pathname === "/brew/recipe-1" || url.pathname === "/brew/recipe-1/guide") {
				return new Response(
					`<html><head><link href="/_next/static/css/app.css" rel="stylesheet"></head><body><script src="/_next/static/chunks/app.js"></script></body></html>`,
					{ headers: { "Content-Type": "text/html" } },
				);
			}
			if (url.pathname.startsWith("/_next/static/")) {
				return new Response(`asset:${url.pathname}`);
			}
			return new Response("missing", { status: 404 });
		}) as typeof fetch;
		const { cacheStorage, listeners } = createWorker(fetchStub);

		const result = await dispatchMessage(listeners.get("message"), {
			type: "save-recipe",
			id: "recipe-1",
			name: "Test Coffee",
		});

		expect(result).toEqual({ ok: true });
		const recipes = await cacheStorage.open("cb-recipes-v2");
		const staticCache = await cacheStorage.open("cb-static-v2");
		expect(await recipes.match("/brew/recipe-1")).toBeTruthy();
		expect(await recipes.match("/brew/recipe-1/guide")).toBeTruthy();
		expect(await staticCache.match("/_next/static/css/app.css")).toBeTruthy();
		expect(await staticCache.match("/_next/static/chunks/app.js")).toBeTruthy();
		await expect(recipes.match("/offline-index.json").then((response) => response?.json())).resolves.toEqual([
			expect.objectContaining({ id: "recipe-1", name: "Test Coffee", savedAt: expect.any(String) }),
		]);
		expect(fetchStub).toHaveBeenCalledWith(
			`${ORIGIN}/brew/recipe-1`,
			expect.objectContaining({ credentials: "include" }),
		);
	});

	it("does not repopulate the page cache from a navigation started before auth changed", async () => {
		let finish!: (response: Response) => void;
		const fetchStub = (() =>
			new Promise<Response>((resolve) => {
				finish = resolve;
			})) as typeof fetch;
		const { cacheStorage, listeners } = createWorker(fetchStub);
		const pending = dispatchFetch(listeners.get("fetch"), makeRequest("/brew/recipe-1/guide?x=2", { mode: "navigate" }));
		await dispatchMessage(listeners.get("message"), { type: "clear-user-data" });
		finish(new Response("old account", { headers: { "Content-Type": "text/html" } }));
		expect(await (await pending).text()).toBe("old account");
		expect(await (await cacheStorage.open("cb-pages-v2")).match("/brew/recipe-1/guide?x=2")).toBeUndefined();
	});

	it("does not complete a save started before auth changed", async () => {
		let finish!: (response: Response) => void;
		const fetchStub = vi
			.fn<typeof fetch>()
			.mockImplementationOnce(
				() =>
					new Promise<Response>((resolve) => {
						finish = resolve;
					}),
			)
			.mockImplementation(
				async () => new Response("<html>old account</html>", { headers: { "Content-Type": "text/html" } }),
			);
		const { cacheStorage, listeners } = createWorker(fetchStub);
		const pending = dispatchMessage(listeners.get("message"), {
			type: "save-recipe",
			id: "recipe-1",
			name: "Test Coffee",
		});
		await dispatchMessage(listeners.get("message"), { type: "clear-user-data" });
		finish(new Response("<html>old account</html>", { headers: { "Content-Type": "text/html" } }));
		expect(await pending).toEqual({ ok: false });
		expect(await (await cacheStorage.open("cb-recipes-v2")).match("/brew/recipe-1/guide")).toBeUndefined();
	});

	it("clears cached user pages and recipes while retaining static assets", async () => {
		const { cacheStorage, listeners } = createWorker();
		await (await cacheStorage.open("cb-static-v2")).put("/coffee-brew-logo.svg", new Response("logo"));
		await (await cacheStorage.open("cb-pages-v2")).put("/catalog", new Response("page"));
		await (await cacheStorage.open("cb-recipes-v2")).put("/brew/recipe-1", new Response("recipe"));

		await expect(dispatchMessage(listeners.get("message"), { type: "clear-user-data" })).resolves.toEqual({
			ok: true,
		});
		expect(await cacheStorage.keys()).toEqual(["cb-static-v2"]);
	});

	it("removes both saved pages and the matching index entry", async () => {
		const { cacheStorage, listeners } = createWorker();
		const recipes = await cacheStorage.open("cb-recipes-v2");
		const pages = await cacheStorage.open("cb-pages-v2");
		await recipes.put("/brew/recipe-1", new Response("recipe"));
		await recipes.put("/brew/recipe-1/guide", new Response("guide"));
		await pages.put("/brew/recipe-1?view=full", new Response("public recipe"));
		await pages.put("/brew/recipe-1/guide?view=full", new Response("public guide"));
		await pages.put("/brew/recipe-1/guide?x=2", new Response("scaled guide"));
		await pages.put("/brew/recipe-1/guide", new Response("canonical guide"));
		await recipes.put(
			"/offline-index.json",
			new Response(
				JSON.stringify([
					{ id: "recipe-1", name: "Test Coffee", savedAt: "2026-12-20T00:00:00.000Z" },
					{ id: "recipe-2", name: "Other Coffee", savedAt: "2026-12-20T00:00:00.000Z" },
				]),
			),
		);

		await expect(dispatchMessage(listeners.get("message"), { type: "remove-recipe", id: "recipe-1" })).resolves.toEqual({
			ok: true,
		});
		expect(await recipes.match("/brew/recipe-1")).toBeUndefined();
		expect(await recipes.match("/brew/recipe-1/guide")).toBeUndefined();
		expect(await pages.match("/brew/recipe-1?view=full")).toBeUndefined();
		expect(await pages.match("/brew/recipe-1/guide?view=full")).toBeUndefined();
		expect(await pages.match("/brew/recipe-1/guide?x=2")).toBeUndefined();
		expect(await pages.match("/brew/recipe-1/guide")).toBeUndefined();
		await expect(recipes.match("/offline-index.json").then((response) => response?.json())).resolves.toEqual([
			{ id: "recipe-2", name: "Other Coffee", savedAt: "2026-12-20T00:00:00.000Z" },
		]);
	});
});
