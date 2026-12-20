"use client";

import { useEffect, useState } from "react";
import { useAppPreferences } from "@/components/providers/app-preferences-provider";

export function OfflineBanner() {
	const { locale } = useAppPreferences();
	const [mounted, setMounted] = useState(false);
	const [isOffline, setIsOffline] = useState(false);

	useEffect(() => {
		const updateOnlineStatus = () => setIsOffline(!navigator.onLine);
		setMounted(true);
		updateOnlineStatus();
		window.addEventListener("online", updateOnlineStatus);
		window.addEventListener("offline", updateOnlineStatus);

		return () => {
			window.removeEventListener("online", updateOnlineStatus);
			window.removeEventListener("offline", updateOnlineStatus);
		};
	}, []);

	if (!mounted || !isOffline) return null;

	return (
		<aside
			role="status"
			className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-(--accent)/30 bg-(--surface-elevated) px-4 py-3 text-sm"
		>
			<p className="font-medium text-(--espresso)">
				{locale === "id" ? "Kamu sedang offline." : "You are offline."}
			</p>
			<a href="/offline" className="font-semibold text-(--accent) underline">
				{locale === "id" ? "Lihat resep tersimpan" : "See saved recipes"}
			</a>
		</aside>
	);
}
