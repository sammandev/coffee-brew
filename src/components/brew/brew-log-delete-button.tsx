"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function BrewLogDeleteButton({ sessionId, label }: { sessionId: string; label: string }) {
	const router = useRouter();
	const [pending, setPending] = useState(false);

	async function remove() {
		setPending(true);
		const response = await fetch(`/api/brews/sessions?id=${encodeURIComponent(sessionId)}`, { method: "DELETE" }).catch(
			() => null,
		);
		if (response?.ok) router.refresh();
		setPending(false);
	}

	return (
		<button
			type="button"
			onClick={remove}
			disabled={pending}
			className="h-9 rounded-full border px-3 text-xs font-semibold text-(--danger) hover:bg-(--danger)/10 disabled:opacity-40"
		>
			{label}
		</button>
	);
}
