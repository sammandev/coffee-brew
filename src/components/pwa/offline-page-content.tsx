"use client";

import { useEffect, useState } from "react";
import { OfflineRecipeList } from "@/components/pwa/offline-recipe-list";
import { getClientLocale } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n/types";

export function OfflinePageContent() {
	const [locale, setLocale] = useState<Locale | null>(null);

	useEffect(() => {
		setLocale(getClientLocale());
	}, []);

	if (!locale) return null;

	return (
		<section aria-labelledby="offline-title" className="mx-auto grid max-w-2xl gap-4 py-8">
			<div className="grid gap-2">
				<h1 id="offline-title" className="font-heading text-3xl text-(--espresso)">
					{locale === "id" ? "Kamu sedang offline" : "You are offline"}
				</h1>
				<p className="text-(--muted)">
					{locale === "id"
						? "Resep yang kamu simpan untuk offline tetap bisa dibuka. Pilih salah satu di bawah, atau sambungkan lagi untuk melihat yang lain."
						: "Recipes you saved for offline still work. Pick one below, or reconnect to see everything else."}
				</p>
			</div>
			<OfflineRecipeList locale={locale} />
		</section>
	);
}
