import { describe, expect, it } from "vitest";
import {
	buildTimeline,
	clampScaleFactor,
	formatClock,
	formatMethodLabel,
	formatRatio,
	generateFallbackSteps,
	missingGuideParts,
	resolveMethodFamily,
	scaleGrams,
	scaleRecipe,
} from "@/lib/brew-guide";

describe("resolveMethodFamily", () => {
	it.each([
		["V60", "pour_over"],
		["Pour Over", "pour_over"],
		["pour_over", "pour_over"],
		["cold_brew", "cold_brew"],
		["french-press", "immersion"],
		["moka_pot", "moka_pot"],
		["Kalita Wave", "pour_over"],
		["Chemex", "pour_over"],
		["French Press", "immersion"],
		["AeroPress", "aeropress"],
		["Espresso", "espresso"],
		["Cold Brew", "cold_brew"],
		["Moka Pot", "moka_pot"],
		["IKEA UPPFYLLD", "generic"],
	])("maps %s to %s", (method, family) => {
		expect(resolveMethodFamily(method)).toBe(family);
	});
});

describe("generateFallbackSteps", () => {
	it("fills the whole brew time for a pour over and pours all the water", () => {
		const steps = generateFallbackSteps({
			brewMethod: "V60",
			brewTimeSeconds: 180,
			waterGrams: 250,
			coffeeDoseGrams: 15,
		});
		const timed = steps.filter((step) => step.kind !== "prep");

		expect(steps[0].kind).toBe("prep");
		expect(timed.reduce((sum, step) => sum + step.durationSeconds, 0)).toBe(180);
		expect(steps.reduce((sum, step) => sum + (step.waterGrams ?? 0), 0)).toBe(250);
		expect(steps.find((step) => step.kind === "bloom")?.waterGrams).toBe(45);
	});

	it("leaves water amounts empty when the recipe has no water amount", () => {
		const steps = generateFallbackSteps({
			brewMethod: "V60",
			brewTimeSeconds: 180,
			waterGrams: null,
			coffeeDoseGrams: null,
		});

		expect(steps.every((step) => step.waterGrams === null)).toBe(true);
	});

	it("produces a single timed step for an unknown method", () => {
		const steps = generateFallbackSteps({
			brewMethod: "IKEA UPPFYLLD",
			brewTimeSeconds: 240,
			waterGrams: 300,
			coffeeDoseGrams: 18,
		});
		const timed = steps.filter((step) => step.kind !== "prep");

		expect(timed.reduce((sum, step) => sum + step.durationSeconds, 0)).toBe(240);
		expect(steps.reduce((sum, step) => sum + (step.waterGrams ?? 0), 0)).toBe(300);
	});

	it("never produces a zero-length timed step for a very short brew", () => {
		const steps = generateFallbackSteps({
			brewMethod: "Espresso",
			brewTimeSeconds: 10,
			waterGrams: 36,
			coffeeDoseGrams: 18,
		});

		expect(steps.filter((step) => step.kind !== "prep").every((step) => step.durationSeconds > 0)).toBe(true);
		expect(steps.filter((step) => step.kind !== "prep").reduce((sum, step) => sum + step.durationSeconds, 0)).toBe(10);
	});

	it("returns Indonesian copy when asked", () => {
		const steps = generateFallbackSteps(
			{ brewMethod: "V60", brewTimeSeconds: 180, waterGrams: 250, coffeeDoseGrams: 15 },
			"id",
		);

		expect(steps[0].title).toBe("Siapkan alat");
	});
});

describe("scaling", () => {
	it("rounds scaled grams to one decimal below 100 g and whole grams above", () => {
		expect(scaleGrams(15, 1.5)).toBe(22.5);
		expect(scaleGrams(250, 1.5)).toBe(375);
		expect(scaleGrams(null, 2)).toBeNull();
	});

	it("keeps rounded cumulative pours equal to the displayed batch total", () => {
		const steps = generateFallbackSteps({
			brewMethod: "V60",
			brewTimeSeconds: 180,
			waterGrams: 250,
			coffeeDoseGrams: 15,
		});
		const scaled = scaleRecipe({ coffeeDoseGrams: 15, waterGrams: 250, steps }, 1.5);
		expect(buildTimeline(scaled.steps).totalWaterGrams).toBe(375);
		expect(scaled.steps.map((step) => step.waterGrams)).toEqual([null, 67.5, 157.5, 150, null]);
	});

	it("preserves fractional base water when generating steps before scaling", () => {
		const steps = generateFallbackSteps({
			brewMethod: "V60",
			brewTimeSeconds: 180,
			waterGrams: 250.5,
			coffeeDoseGrams: 15,
		});
		const scaled = scaleRecipe({ coffeeDoseGrams: 15, waterGrams: 250.5, steps }, 0.5);
		expect(scaled.waterGrams).toBe(125);
		expect(buildTimeline(scaled.steps).totalWaterGrams).toBe(125);
	});

	it("does not invent missing water in an authored partial guide", () => {
		const steps = [{ kind: "pour" as const, title: "Pour", instruction: "", durationSeconds: 60, waterGrams: 50 }];
		const scaled = scaleRecipe({ coffeeDoseGrams: 15, waterGrams: 250, steps }, 2);
		expect(scaled.waterGrams).toBe(500);
		expect(scaled.steps[0].waterGrams).toBe(100);
	});

	it("scales dose, water and step water but not durations", () => {
		const scaled = scaleRecipe(
			{
				coffeeDoseGrams: 15,
				waterGrams: 250,
				steps: [
					{ kind: "bloom", title: "Bloom", instruction: "", durationSeconds: 45, waterGrams: 45 },
					{ kind: "pour", title: "Pour", instruction: "", durationSeconds: 135, waterGrams: 205 },
				],
			},
			2,
		);

		expect(scaled.coffeeDoseGrams).toBe(30);
		expect(scaled.waterGrams).toBe(500);
		expect(scaled.steps.map((step) => step.waterGrams)).toEqual([90, 410]);
		expect(scaled.steps.map((step) => step.durationSeconds)).toEqual([45, 135]);
	});
});

describe("formatRatio", () => {
	it("formats water per gram of coffee", () => {
		expect(formatRatio(15, 250)).toBe("1:16.7");
		expect(formatRatio(18, 36)).toBe("1:2");
	});

	it("returns null without both amounts", () => {
		expect(formatRatio(null, 250)).toBeNull();
		expect(formatRatio(0, 250)).toBeNull();
	});
});

describe("buildTimeline", () => {
	it("adds start offsets and the running water total", () => {
		const timeline = buildTimeline([
			{ kind: "prep", title: "Prep", instruction: "", durationSeconds: 0, waterGrams: null },
			{ kind: "bloom", title: "Bloom", instruction: "", durationSeconds: 45, waterGrams: 45 },
			{ kind: "pour", title: "Pour", instruction: "", durationSeconds: 60, waterGrams: 205 },
		]);

		expect(timeline.totalSeconds).toBe(105);
		expect(timeline.totalWaterGrams).toBe(250);
		expect(timeline.steps.map((step) => step.startsAtSeconds)).toEqual([0, 0, 45]);
		expect(timeline.steps.map((step) => step.cumulativeWaterGrams)).toEqual([0, 45, 250]);
	});
});

describe("formatClock", () => {
	it("formats seconds as m:ss and never goes negative", () => {
		expect(formatClock(0)).toBe("0:00");
		expect(formatClock(65)).toBe("1:05");
		expect(formatClock(3725)).toBe("1:02:05");
		expect(formatClock(-3)).toBe("0:00");
	});

	it("shows the moka pot water on the step that fills the base", () => {
		const steps = generateFallbackSteps({
			brewMethod: "Moka Pot",
			brewTimeSeconds: 300,
			waterGrams: 150,
			coffeeDoseGrams: 15,
		});
		expect(steps[0].waterGrams).toBe(150);
		expect(steps.slice(1).every((step) => step.waterGrams === null)).toBe(true);
	});
});

describe("clampScaleFactor", () => {
	it("keeps the exact factor inside the supported range", () => {
		expect(clampScaleFactor(17 / 15, 15, 250)).toBe(17 / 15);
		expect(clampScaleFactor(50, 15, 250)).toBe(20);
		expect(clampScaleFactor(0.01, 15, 250)).toBe(0.1);
		expect(clampScaleFactor(Number.NaN, 15, 250)).toBe(1);
	});

	it("stops where the scaled batch could no longer be logged", () => {
		expect(clampScaleFactor(20, 2000, 20000) * 2000).toBeLessThanOrEqual(9999);
		expect(clampScaleFactor(20, 100, 20000) * 20000).toBeLessThanOrEqual(99999);
	});
});

describe("display formatting", () => {
	it("shows long brews with hours", () => {
		expect(formatClock(39600)).toBe("11:00:00");
		expect(formatClock(3599)).toBe("59:59");
	});

	it("turns method slugs into labels and leaves typed labels alone", () => {
		expect(formatMethodLabel("cold_brew")).toBe("Cold Brew");
		expect(formatMethodLabel("V60")).toBe("V60");
		expect(formatMethodLabel("AeroPress")).toBe("AeroPress");
	});
});

describe("missingGuideParts", () => {
	it("reports nothing when a recipe has amounts and steps", () => {
		expect(missingGuideParts({ coffeeDoseGrams: 15, waterGrams: 250, stepCount: 3 })).toEqual([]);
	});

	it("names the one amount that is missing", () => {
		expect(missingGuideParts({ coffeeDoseGrams: 15, waterGrams: null, stepCount: 3 })).toEqual(["water"]);
		expect(missingGuideParts({ coffeeDoseGrams: null, waterGrams: 250, stepCount: 3 })).toEqual(["dose"]);
	});

	it("reports steps when the author wrote none", () => {
		expect(missingGuideParts({ coffeeDoseGrams: 15, waterGrams: 250, stepCount: 0 })).toEqual(["steps"]);
	});

	it("reports both for a recipe saved before guided brewing", () => {
		expect(missingGuideParts({ coffeeDoseGrams: null, waterGrams: null, stepCount: 0 })).toEqual([
			"dose",
			"water",
			"steps",
		]);
	});
});
