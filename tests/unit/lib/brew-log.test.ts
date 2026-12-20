import { describe, expect, it } from "vitest";
import { scaleGrams } from "@/lib/brew-guide";
import { groupBrewSessions, repeatFactor, summarizeBrewLog } from "@/lib/brew-log";

function session(overrides: Partial<Parameters<typeof groupBrewSessions>[0][number]>) {
	return {
		id: "s",
		brew_id: "a",
		brew_name: "Morning V60",
		coffee_dose_grams: 15,
		water_grams: 250,
		rating: null,
		created_at: "2026-12-01T08:00:00Z",
		...overrides,
	};
}

describe("groupBrewSessions", () => {
	it("groups sessions by recipe and keeps the most recently brewed recipe first", () => {
		const groups = groupBrewSessions([
			session({ id: "3", brew_id: "b", brew_name: "Cold Brew", created_at: "2026-12-03T08:00:00Z" }),
			session({ id: "2", created_at: "2026-12-02T08:00:00Z" }),
			session({ id: "1", created_at: "2026-12-01T08:00:00Z" }),
		]);
		expect(groups.map((group) => [group.name, group.sessions.length])).toEqual([
			["Cold Brew", 1],
			["Morning V60", 2],
		]);
	});

	it("picks the highest rated session as the best, and the newest on a tie", () => {
		const [group] = groupBrewSessions([
			session({ id: "new", rating: 5, created_at: "2026-12-03T08:00:00Z" }),
			session({ id: "old", rating: 5, created_at: "2026-12-01T08:00:00Z" }),
			session({ id: "low", rating: 3, created_at: "2026-12-04T08:00:00Z" }),
		]);
		expect(group.best?.id).toBe("new");
	});

	it("has no best session when nothing was rated", () => {
		const [group] = groupBrewSessions([session({})]);
		expect(group.best).toBeNull();
	});

	it("groups sessions of a deleted recipe by their saved name", () => {
		const groups = groupBrewSessions([
			session({ id: "1", brew_id: null, brew_name: "Gone" }),
			session({ id: "2", brew_id: null, brew_name: "Gone" }),
			session({ id: "3", brew_id: null, brew_name: "Also gone" }),
		]);
		expect(groups.map((group) => group.sessions.length)).toEqual([2, 1]);
	});
});

describe("summarizeBrewLog", () => {
	it("counts brews and recipes and averages only rated brews", () => {
		const summary = summarizeBrewLog([
			session({ id: "1", rating: 5 }),
			session({ id: "2", rating: 4, brew_id: "b" }),
			session({ id: "3", rating: null }),
		]);
		expect(summary).toEqual({ brews: 3, recipes: 2, averageRating: 4.5 });
	});

	it("has no average when nothing was rated", () => {
		expect(summarizeBrewLog([session({})]).averageRating).toBeNull();
	});
});

describe("repeatFactor", () => {
	const amounts = (coffee_dose_grams: number | null, water_grams: number | null) => ({ coffee_dose_grams, water_grams });
	const scaled = (value: number, factor: number) => scaleGrams(value, factor);

	it("returns the batch size of a past brew relative to the recipe", () => {
		expect(repeatFactor(amounts(30, 500), amounts(15, 250))).toBe(2);
		expect(repeatFactor(amounts(22.5, 375), amounts(15, 250))).toBe(1.5);
	});

	it("reproduces the logged dose and water of a custom batch", () => {
		const factor = repeatFactor(amounts(18, 300), amounts(21, 350));
		expect(scaled(21, factor)).toBe(18);
		expect(scaled(350, factor)).toBe(300);
	});

	it("is not thrown off by a logged dose that was rounded", () => {
		const factor = repeatFactor(amounts(7.6, 125), amounts(15.1, 250));
		expect(scaled(15.1, factor)).toBe(7.6);
		expect(scaled(250, factor)).toBe(125);
	});

	it("reproduces both amounts when water was rounded to whole grams", () => {
		// 16 g and 133.5 g brewed at 45.3 g of coffee: the log holds 45.3 g and 378 g.
		const factor = repeatFactor(amounts(45.3, 378), amounts(16, 133.5));
		expect(scaleGrams(16, factor)).toBe(45.3);
		expect(scaleGrams(133.5, factor)).toBe(378);
	});

	it("reproduces both amounts when they sit on a rounding edge", () => {
		const factor = repeatFactor(amounts(scaleGrams(8.1, 1.5), scaleGrams(41.7, 1.5)), amounts(8.1, 41.7));
		expect(factor).toBe(1.5);
	});

	it("follows the logged water when the recipe changed and no factor fits both", () => {
		expect(repeatFactor(amounts(15, 500), amounts(15, 250))).toBe(2);
	});

	it("uses the dose when water is unknown", () => {
		const factor = repeatFactor(amounts(18, null), amounts(21, 350));
		expect(scaled(21, factor)).toBe(18);
	});

	it("falls back to the recipe as written when the amounts are unknown", () => {
		expect(repeatFactor(amounts(null, null), amounts(15, 250))).toBe(1);
		expect(repeatFactor(amounts(30, 500), amounts(null, null))).toBe(1);
		expect(repeatFactor(amounts(30, 500), undefined)).toBe(1);
	});
});
