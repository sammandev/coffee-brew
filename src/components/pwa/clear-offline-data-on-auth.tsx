"use client";

import { useEffect } from "react";
import { OFFLINE_DATA_CLEAR_COOKIE } from "@/lib/offline-auth-cookie";
import { postToServiceWorker } from "@/lib/offline-recipes";

export function ClearOfflineDataOnAuth() {
	useEffect(() => {
		const hasClearCookie = document.cookie
			.split("; ")
			.some((cookie) => cookie.startsWith(`${OFFLINE_DATA_CLEAR_COOKIE}=1`));
		if (!hasClearCookie) return;

		document.cookie = `${OFFLINE_DATA_CLEAR_COOKIE}=; path=/; max-age=0; samesite=lax`;
		void postToServiceWorker({ type: "clear-user-data" });
	}, []);

	return null;
}
