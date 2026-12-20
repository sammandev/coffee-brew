"use client";

export type ServiceWorkerMessage =
	| { type: "save-recipe"; id: string; name: string }
	| { type: "remove-recipe"; id: string }
	| { type: "clear-user-data" };

export interface SavedRecipe {
	id: string;
	name: string;
	savedAt: string;
}

const RECIPE_CACHE_NAME = "cb-recipes-v1";
const OFFLINE_INDEX_URL = "/offline-index.json";

function isSavedRecipe(entry: unknown): entry is SavedRecipe {
	if (!entry || typeof entry !== "object") return false;

	const recipe = entry as Record<string, unknown>;
	return typeof recipe.id === "string" && typeof recipe.name === "string" && typeof recipe.savedAt === "string";
}

export async function postToServiceWorker(message: ServiceWorkerMessage): Promise<{ ok: boolean }> {
	if (
		typeof window === "undefined" ||
		typeof navigator === "undefined" ||
		!("serviceWorker" in navigator) ||
		typeof MessageChannel === "undefined"
	) {
		return { ok: false };
	}

	return new Promise((resolve) => {
		let port: MessagePort | undefined;
		let settled = false;
		const timeout = window.setTimeout(() => finish({ ok: false }), 30_000);

		function finish(result: { ok: boolean }) {
			if (settled) return;
			settled = true;
			window.clearTimeout(timeout);
			port?.close();
			resolve(result);
		}

		navigator.serviceWorker.ready
			.then((registration) => {
				if (settled) return;
				const worker = registration.active ?? navigator.serviceWorker.controller;
				if (!worker) {
					finish({ ok: false });
					return;
				}

				const channel = new MessageChannel();
				port = channel.port1;
				port.onmessage = (event: MessageEvent<{ ok?: unknown }>) => {
					finish({ ok: event.data?.ok === true });
				};
				port.onmessageerror = () => finish({ ok: false });
				worker.postMessage(message, [channel.port2]);
			})
			.catch(() => finish({ ok: false }));
	});
}

export async function listSavedRecipes(): Promise<SavedRecipe[]> {
	if (typeof caches === "undefined") return [];

	try {
		const cache = await caches.open(RECIPE_CACHE_NAME);
		const response = await cache.match(OFFLINE_INDEX_URL);
		if (!response) return [];

		const entries: unknown = await response.json();
		if (!Array.isArray(entries)) return [];

		return entries.filter(isSavedRecipe);
	} catch {
		return [];
	}
}

export async function isRecipeSaved(id: string): Promise<boolean> {
	const recipes = await listSavedRecipes();
	return recipes.some((recipe) => recipe.id === id);
}
