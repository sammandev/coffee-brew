import { describe, expect, it } from "vitest";
import { summarizeStarRatings } from "@/lib/rating";

describe("summarizeStarRatings", () => {
	it("averages stars only and counts every review", () => {
		const summary = summarizeStarRatings([
			{ brew_id: "a", star_rating: 4 },
			{ brew_id: "a", star_rating: null },
			{ brew_id: "a", star_rating: "5" },
			{ brew_id: "b", star_rating: null },
		]);
		expect(summary.get("a")).toEqual({ count: 3, average: 4.5 });
		expect(summary.get("b")).toEqual({ count: 1, average: 0 });
		expect(summary.get("c")).toBeUndefined();
	});
});
