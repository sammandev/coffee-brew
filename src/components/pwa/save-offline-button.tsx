"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { isRecipeSaved, postToServiceWorker } from "@/lib/offline-recipes";

interface SaveOfflineButtonProps {
	brewId: string;
	brewName: string;
	locale: "en" | "id";
}

export function SaveOfflineButton({ brewId, brewName, locale }: SaveOfflineButtonProps) {
	const [available, setAvailable] = useState(false);
	const [saved, setSaved] = useState(false);
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);
	const isIndonesian = locale === "id";

	useEffect(() => {
		if (!("serviceWorker" in navigator) || typeof window.caches === "undefined") return;

		let mounted = true;
		setAvailable(true);
		void isRecipeSaved(brewId).then((isSaved) => {
			if (mounted) setSaved(isSaved);
		});

		return () => {
			mounted = false;
		};
	}, [brewId]);

	async function toggleOfflineSave() {
		setBusy(true);
		setFailed(false);

		const result = saved
			? await postToServiceWorker({ type: "remove-recipe", id: brewId })
			: await postToServiceWorker({ type: "save-recipe", id: brewId, name: brewName });

		setBusy(false);
		if (result.ok) {
			setSaved(!saved);
		} else if (!saved) {
			setFailed(true);
		}
	}

	if (!available) return null;

	if (saved) {
		return (
			<div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
				<span role="status" className="text-sm font-medium text-(--accent)">
					{isIndonesian ? "Tersimpan untuk offline" : "Saved for offline"}
				</span>
				<Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void toggleOfflineSave()}>
					{isIndonesian ? "Hapus dari offline" : "Remove from offline"}
				</Button>
			</div>
		);
	}

	return (
		<div className="grid w-full gap-1 sm:w-auto">
			<Button
				type="button"
				variant="outline"
				disabled={busy}
				onClick={() => void toggleOfflineSave()}
				className="w-full sm:w-auto"
			>
				{busy ? (isIndonesian ? "Menyimpan..." : "Saving...") : isIndonesian ? "Simpan untuk offline" : "Save for offline"}
			</Button>
			{failed ? (
				<p role="alert" className="text-sm text-(--danger)">
					{isIndonesian ? "Gagal menyimpan untuk offline. Coba lagi." : "Could not save for offline. Try again."}
				</p>
			) : null}
		</div>
	);
}
