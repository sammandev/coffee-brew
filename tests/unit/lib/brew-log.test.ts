import { describe, expect, it } from "vitest";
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
	it("returns the batch size of a past brew relative to the recipe", () => {
		expect(repeatFactor(30, 15)).toBe(2);
		expect(repeatFactor(22.5, 15)).toBe(1.5);
	});

	it("keeps enough precision to reproduce the logged dose", () => {
		const factor = repeatFactor(18, 21);
		expect(Math.round(21 * factor * 10) / 10).toBe(18);
	});

	it("falls back to the recipe as written when either dose is unknown", () => {
		expect(repeatFactor(null, 15)).toBe(1);
		expect(repeatFactor(30, null)).toBe(1);
	});
});
