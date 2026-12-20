import { normalizeBrewMethod } from "@/lib/brew-methods";

export const BREW_ISSUES = ["sour", "bitter", "weak", "strong"] as const;
export type BrewIssue = (typeof BREW_ISSUES)[number];
export type MethodFamily = "filter" | "immersion" | "espresso" | "moka" | "cold_brew";
type Locale = "en" | "id";
type AdviceRule = "uneven" | BrewIssue;
type AdviceOptions = Partial<Record<MethodFamily | "default", Record<Locale, string>>>;

const ISSUE_LABELS: Record<BrewIssue, Record<Locale, string>> = {
	sour: { en: "Sour", id: "Asam" },
	bitter: { en: "Bitter", id: "Pahit" },
	weak: { en: "Weak or watery", id: "Encer" },
	strong: { en: "Too strong", id: "Terlalu kuat" },
};

const ADVICE: Record<AdviceRule, AdviceOptions> = {
	uneven: {
		default: {
			en: "Pour more slowly and evenly, and stir or swirl so all the grounds get wet.",
			id: "Tuang lebih perlahan dan merata, lalu aduk atau putar agar semua bubuk basah.",
		},
		espresso: {
			en: "Distribute and tamp the grounds evenly before pulling the shot.",
			id: "Ratakan dan padatkan bubuk secara merata sebelum menarik shot.",
		},
		moka: {
			en: "Fill the basket level without tamping, and brew on medium low heat.",
			id: "Isi basket hingga rata tanpa dipadatkan, lalu seduh dengan api sedang kecil.",
		},
	},
	sour: {
		default: {
			en: "Grind a little finer next time. Sour usually means the water passed through too fast.",
			id: "Giling sedikit lebih halus lain kali. Rasa asam biasanya berarti air mengalir terlalu cepat.",
		},
		immersion: {
			en: "Steep 30 to 60 seconds longer next time, or grind a little finer.",
			id: "Rendam 30 sampai 60 detik lebih lama lain kali, atau giling sedikit lebih halus.",
		},
		espresso: {
			en: "Grind finer so the shot runs closer to 25 to 30 seconds.",
			id: "Giling lebih halus agar shot mengalir sekitar 25 sampai 30 detik.",
		},
		cold_brew: {
			en: "Steep 2 to 4 hours longer next time.",
			id: "Rendam 2 sampai 4 jam lebih lama lain kali.",
		},
		moka: {
			en: "Start with hot water in the base and grind a little finer.",
			id: "Mulai dengan air panas di bagian bawah dan giling sedikit lebih halus.",
		},
	},
	bitter: {
		default: {
			en: "Grind a little coarser next time, or use water a few degrees cooler.",
			id: "Giling sedikit lebih kasar lain kali, atau gunakan air beberapa derajat lebih dingin.",
		},
		immersion: {
			en: "Steep 30 to 60 seconds less next time, or grind a little coarser.",
			id: "Rendam 30 sampai 60 detik lebih singkat lain kali, atau giling sedikit lebih kasar.",
		},
		espresso: {
			en: "Grind coarser or stop the shot a few seconds earlier.",
			id: "Giling lebih kasar atau hentikan shot beberapa detik lebih awal.",
		},
		cold_brew: {
			en: "Steep 2 to 4 hours less next time, or grind coarser.",
			id: "Rendam 2 sampai 4 jam lebih singkat lain kali, atau giling lebih kasar.",
		},
		moka: {
			en: "Take the pot off the heat as soon as it starts to sputter, and grind a little coarser.",
			id: "Angkat moka pot dari api begitu mulai berdesis, dan giling sedikit lebih kasar.",
		},
	},
	weak: {
		default: {
			en: "Use 1 to 2 g more coffee with the same amount of water.",
			id: "Gunakan 1 sampai 2 g kopi lebih banyak dengan jumlah air yang sama.",
		},
		espresso: {
			en: "Use 1 g more coffee in the basket, or pull a shorter shot.",
			id: "Gunakan 1 g kopi lebih banyak di basket, atau tarik shot yang lebih pendek.",
		},
		moka: {
			en: "Fill the basket to the top and level it, without pressing.",
			id: "Isi basket sampai penuh lalu ratakan, tanpa ditekan.",
		},
	},
	strong: {
		default: {
			en: "Use a little more water, or 1 to 2 g less coffee.",
			id: "Gunakan sedikit lebih banyak air, atau 1 sampai 2 g kopi lebih sedikit.",
		},
		espresso: {
			en: "Pull a slightly longer shot, or add hot water for an americano.",
			id: "Tarik shot sedikit lebih panjang, atau tambahkan air panas untuk americano.",
		},
		cold_brew: {
			en: "Dilute with a little more water or milk when serving.",
			id: "Encerkan dengan sedikit air atau susu saat menyajikan.",
		},
		moka: {
			en: "Add a little hot water to the cup when serving.",
			id: "Tambahkan sedikit air panas ke cangkir saat menyajikan.",
		},
	},
};

export function isLowRating(rating: number | null | undefined) {
	return typeof rating === "number" && rating >= 1 && rating <= 3;
}

export function getMethodFamily(method: string): MethodFamily {
	switch (normalizeBrewMethod(method)) {
		case "Espresso":
			return "espresso";
		case "Moka Pot":
			return "moka";
		case "French Press":
		case "Clever Dripper":
		case "AeroPress":
		case "Siphon":
			return "immersion";
		case "Cold Brew":
			return "cold_brew";
		default:
			return "filter";
	}
}

export function normalizeBrewIssues(input: unknown): BrewIssue[] {
	if (!Array.isArray(input)) return [];
	const known = new Set<string>(BREW_ISSUES);
	const selected = new Set(input.filter((issue): issue is BrewIssue => typeof issue === "string" && known.has(issue)));
	if (selected.has("weak") && selected.has("strong")) {
		selected.delete("weak");
		selected.delete("strong");
	}
	return BREW_ISSUES.filter((issue) => selected.has(issue));
}

export function getBrewIssueLabel(issue: BrewIssue, locale: Locale) {
	return ISSUE_LABELS[issue][locale];
}

export function getBrewAdvice(issues: BrewIssue[], method: string, locale: Locale): string | null {
	const hasSour = issues.includes("sour");
	const hasBitter = issues.includes("bitter");
	const rule: AdviceRule | null =
		hasSour && hasBitter
			? "uneven"
			: hasSour
				? "sour"
				: hasBitter
					? "bitter"
					: issues.includes("weak")
						? "weak"
						: issues.includes("strong")
							? "strong"
							: null;
	if (!rule) return null;

	const options = ADVICE[rule];
	const family = getMethodFamily(method);
	return (options[family] ?? options.default)?.[locale] ?? null;
}
