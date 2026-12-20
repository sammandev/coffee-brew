import type { Metadata } from "next";
import { OfflineRecipeList } from "@/components/pwa/offline-recipe-list";
import { getServerI18n } from "@/lib/i18n/server";

export const metadata: Metadata = {
	robots: {
		index: false,
		follow: false,
	},
};

export default async function OfflinePage() {
	const { locale } = await getServerI18n();
	const isIndonesian = locale === "id";

	return (
		<section aria-labelledby="offline-title" className="mx-auto grid max-w-2xl gap-4 py-8">
			<div className="grid gap-2">
				<h1 id="offline-title" className="font-heading text-3xl text-(--espresso)">
					{isIndonesian ? "Kamu sedang offline" : "You are offline"}
				</h1>
				<p className="text-(--muted)">
					{isIndonesian
						? "Resep yang kamu simpan untuk offline tetap bisa dibuka. Pilih salah satu di bawah, atau sambungkan lagi untuk melihat yang lain."
						: "Recipes you saved for offline still work. Pick one below, or reconnect to see everything else."}
				</p>
			</div>
			<OfflineRecipeList locale={locale} />
		</section>
	);
}
