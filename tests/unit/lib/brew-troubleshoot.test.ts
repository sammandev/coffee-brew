import { describe, expect, it } from "vitest";
import {
	BREW_ISSUES,
	getBrewAdvice,
	getBrewIssueLabel,
	getMethodFamily,
	isLowRating,
	normalizeBrewIssues,
} from "@/lib/brew-troubleshoot";

describe("getMethodFamily", () => {
	it.each([
		["Espresso", "espresso"],
		["Moka Pot", "moka"],
		["French Press", "immersion"],
		["Clever Dripper", "immersion"],
		["AeroPress", "immersion"],
		["Siphon", "immersion"],
		["Cold Brew", "cold_brew"],
		["V60", "filter"],
		["Unknown method", "filter"],
	] as const)("maps %s to %s", (method, family) => {
		expect(getMethodFamily(method)).toBe(family);
	});
});

describe("normalizeBrewIssues", () => {
	it("keeps known issues in canonical order and removes duplicates and unknown values", () => {
		expect(normalizeBrewIssues(["strong", "sour", "unknown", "sour", "bitter"])).toEqual(["sour", "bitter", "strong"]);
		expect(normalizeBrewIssues("sour")).toEqual([]);
	});

	it("drops both weak and strong when both are selected", () => {
		expect(normalizeBrewIssues(["strong", "sour", "weak", "bitter"])).toEqual(["sour", "bitter"]);
	});
});

describe("isLowRating", () => {
	it("accepts ratings from 1 through 3 only", () => {
		expect(isLowRating(0)).toBe(false);
		expect(isLowRating(1)).toBe(true);
		expect(isLowRating(3)).toBe(true);
		expect(isLowRating(4)).toBe(false);
		expect(isLowRating(null)).toBe(false);
		expect(isLowRating(undefined)).toBe(false);
	});
});

const adviceCases = [
	{
		issues: ["sour", "bitter"],
		method: "V60",
		en: "Pour more slowly and evenly, and stir or swirl so all the grounds get wet.",
		id: "Tuang lebih perlahan dan merata, lalu aduk atau putar agar semua bubuk basah.",
	},
	{
		issues: ["sour", "bitter"],
		method: "Espresso",
		en: "Distribute and tamp the grounds evenly before pulling the shot.",
		id: "Ratakan dan padatkan bubuk secara merata sebelum menarik shot.",
	},
	{
		issues: ["sour", "bitter"],
		method: "Moka Pot",
		en: "Fill the basket level without tamping, and brew on medium low heat.",
		id: "Isi basket hingga rata tanpa dipadatkan, lalu seduh dengan api sedang kecil.",
	},
	{
		issues: ["sour"],
		method: "V60",
		en: "Grind a little finer next time. Sour usually means the water passed through too fast.",
		id: "Giling sedikit lebih halus lain kali. Rasa asam biasanya berarti air mengalir terlalu cepat.",
	},
	{
		issues: ["sour"],
		method: "French Press",
		en: "Steep 30 to 60 seconds longer next time, or grind a little finer.",
		id: "Rendam 30 sampai 60 detik lebih lama lain kali, atau giling sedikit lebih halus.",
	},
	{
		issues: ["sour"],
		method: "Espresso",
		en: "Grind finer so the shot runs closer to 25 to 30 seconds.",
		id: "Giling lebih halus agar shot mengalir sekitar 25 sampai 30 detik.",
	},
	{
		issues: ["sour"],
		method: "Cold Brew",
		en: "Steep 2 to 4 hours longer next time.",
		id: "Rendam 2 sampai 4 jam lebih lama lain kali.",
	},
	{
		issues: ["sour"],
		method: "Moka Pot",
		en: "Start with hot water in the base and grind a little finer.",
		id: "Mulai dengan air panas di bagian bawah dan giling sedikit lebih halus.",
	},
	{
		issues: ["bitter"],
		method: "V60",
		en: "Grind a little coarser next time, or use water a few degrees cooler.",
		id: "Giling sedikit lebih kasar lain kali, atau gunakan air beberapa derajat lebih dingin.",
	},
	{
		issues: ["bitter"],
		method: "French Press",
		en: "Steep 30 to 60 seconds less next time, or grind a little coarser.",
		id: "Rendam 30 sampai 60 detik lebih singkat lain kali, atau giling sedikit lebih kasar.",
	},
	{
		issues: ["bitter"],
		method: "Espresso",
		en: "Grind coarser or stop the shot a few seconds earlier.",
		id: "Giling lebih kasar atau hentikan shot beberapa detik lebih awal.",
	},
	{
		issues: ["bitter"],
		method: "Cold Brew",
		en: "Steep 2 to 4 hours less next time, or grind coarser.",
		id: "Rendam 2 sampai 4 jam lebih singkat lain kali, atau giling lebih kasar.",
	},
	{
		issues: ["bitter"],
		method: "Moka Pot",
		en: "Take the pot off the heat as soon as it starts to sputter, and grind a little coarser.",
		id: "Angkat moka pot dari api begitu mulai berdesis, dan giling sedikit lebih kasar.",
	},
	{
		issues: ["weak"],
		method: "V60",
		en: "Use 1 to 2 g more coffee with the same amount of water.",
		id: "Gunakan 1 sampai 2 g kopi lebih banyak dengan jumlah air yang sama.",
	},
	{
		issues: ["weak"],
		method: "Espresso",
		en: "Use 1 g more coffee in the basket, or pull a shorter shot.",
		id: "Gunakan 1 g kopi lebih banyak di basket, atau tarik shot yang lebih pendek.",
	},
	{
		issues: ["weak"],
		method: "Moka Pot",
		en: "Fill the basket to the top and level it, without pressing.",
		id: "Isi basket sampai penuh lalu ratakan, tanpa ditekan.",
	},
	{
		issues: ["strong"],
		method: "V60",
		en: "Use a little more water, or 1 to 2 g less coffee.",
		id: "Gunakan sedikit lebih banyak air, atau 1 sampai 2 g kopi lebih sedikit.",
	},
	{
		issues: ["strong"],
		method: "Espresso",
		en: "Pull a slightly longer shot, or add hot water for an americano.",
		id: "Tarik shot sedikit lebih panjang, atau tambahkan air panas untuk americano.",
	},
	{
		issues: ["strong"],
		method: "Moka Pot",
		en: "Add a little hot water to the cup when serving.",
		id: "Tambahkan sedikit air panas ke cangkir saat menyajikan.",
	},
	{
		issues: ["strong"],
		method: "Cold Brew",
		en: "Dilute with a little more water or milk when serving.",
		id: "Encerkan dengan sedikit air atau susu saat menyajikan.",
	},
] as const;

function getAdviceCase(issues: readonly string[], method: string) {
	return adviceCases.find(
		(candidate) =>
			candidate.method === method &&
			candidate.issues.length === issues.length &&
			issues.every((issue) => (candidate.issues as readonly string[]).includes(issue)),
	);
}

describe("getBrewAdvice", () => {
	it.each(adviceCases)("returns the $method advice in both locales", ({ issues, method, en, id }) => {
		expect(getBrewAdvice([...issues], method, "en")).toBe(en);
		expect(getBrewAdvice([...issues], method, "id")).toBe(id);
	});

	it.each(["en", "id"] as const)("uses the first matching rule when multiple issues are present in %s", (locale) => {
		expect(getBrewAdvice(["sour", "bitter", "weak", "strong"], "V60", locale)).toBe(
			getAdviceCase(["sour", "bitter"], "V60")?.[locale],
		);
		expect(getBrewAdvice(["sour", "weak"], "V60", locale)).toBe(getAdviceCase(["sour"], "V60")?.[locale]);
		expect(getBrewAdvice(["bitter", "weak"], "V60", locale)).toBe(getAdviceCase(["bitter"], "V60")?.[locale]);
		expect(getBrewAdvice(["weak", "strong"], "V60", locale)).toBe(getAdviceCase(["weak"], "V60")?.[locale]);
	});

	it("returns null when there are no issues", () => {
		expect(getBrewAdvice([], "V60", "en")).toBeNull();
		expect(getBrewAdvice([], "V60", "id")).toBeNull();
	});
});

describe("troubleshooting copy", () => {
	it("labels each issue in both locales", () => {
		expect(BREW_ISSUES.map((issue) => getBrewIssueLabel(issue, "en"))).toEqual([
			"Sour",
			"Bitter",
			"Weak or watery",
			"Too strong",
		]);
		expect(BREW_ISSUES.map((issue) => getBrewIssueLabel(issue, "id"))).toEqual([
			"Asam",
			"Pahit",
			"Encer",
			"Terlalu kuat",
		]);
	});

	it("has no semicolons or em dashes in any label or advice", () => {
		const families = [
			["filter", "V60"],
			["immersion", "French Press"],
			["espresso", "Espresso"],
			["moka", "Moka Pot"],
			["cold_brew", "Cold Brew"],
		] as const;
		const copy = (["en", "id"] as const).flatMap((locale) => [
			...BREW_ISSUES.map((issue) => getBrewIssueLabel(issue, locale)),
			...families.flatMap(([, method]) => [
				getBrewAdvice(["sour", "bitter"], method, locale),
				...BREW_ISSUES.map((issue) => getBrewAdvice([issue], method, locale)),
			]),
		]);

		expect(copy.every((text) => text !== null && !text.includes(";") && !text.includes("—"))).toBe(true);
	});
});
