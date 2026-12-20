import Link from "next/link";
import type { MissingGuidePart } from "@/lib/brew-guide";

const COPY: Record<"en" | "id", Record<MissingGuidePart | "both" | "action", string>> = {
	en: {
		amounts: "Add the coffee dose and water amount so brewers get the ratio and the serving scaler.",
		steps: "Add your own steps. Until then brewers see suggested steps for this method.",
		both: "Add the dose, the water amount and your steps. Until then brewers only see suggested steps with timing.",
		action: "Complete the brew guide",
	},
	id: {
		amounts: "Tambahkan dosis kopi dan jumlah air supaya penyeduh mendapat rasio dan pengatur porsi.",
		steps: "Tambahkan langkahmu sendiri. Sebelum itu penyeduh melihat langkah saran untuk metode ini.",
		both: "Tambahkan dosis, jumlah air, dan langkahmu. Sebelum itu penyeduh hanya melihat langkah saran dengan waktu.",
		action: "Lengkapi panduan seduh",
	},
};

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
			<p>{missing.length === 2 ? copy.both : copy[missing[0]]}</p>
			<Link href={editHref} className="mt-1 inline-block font-semibold text-(--accent) underline">
				{copy.action}
			</Link>
		</div>
	);
}
