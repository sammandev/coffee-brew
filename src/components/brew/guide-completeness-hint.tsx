import Link from "next/link";
import type { MissingGuidePart } from "@/lib/brew-guide";

const COPY = {
	en: {
		lead: "Still missing from your brew guide:",
		dose: "the coffee dose",
		water: "the water amount",
		steps: "your own steps",
		and: "and",
		outcome: "Brewers see the ratio and your steps once they are added.",
		action: "Complete the brew guide",
	},
	id: {
		lead: "Yang masih kurang dari panduan seduhmu:",
		dose: "dosis kopi",
		water: "jumlah air",
		steps: "langkahmu sendiri",
		and: "dan",
		outcome: "Penyeduh melihat rasio dan langkahmu setelah semuanya ditambahkan.",
		action: "Lengkapi panduan seduh",
	},
} as const;

function joinParts(parts: string[], and: string) {
	if (parts.length < 3) return parts.join(` ${and} `);
	return `${parts.slice(0, -1).join(", ")} ${and} ${parts[parts.length - 1]}`;
}

export function GuideCompletenessHint({
	missing,
	editHref,
	locale,
	className = "",
}: {
	missing: MissingGuidePart[];
	editHref: string;
	locale: "en" | "id";
	className?: string;
}) {
	if (missing.length === 0) return null;
	const copy = COPY[locale];

	return (
		<div
			className={`rounded-2xl border border-(--crema)/50 bg-(--crema)/10 px-4 py-3 text-sm text-(--espresso) ${className}`}
		>
			<p>
				{copy.lead}{" "}
				{joinParts(
					missing.map((part) => copy[part]),
					copy.and,
				)}
				. {copy.outcome}
			</p>
			<Link href={editHref} className="mt-1 inline-block font-semibold text-(--accent) underline">
				{copy.action}
			</Link>
		</div>
	);
}
