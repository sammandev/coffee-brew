import { describe, expect, it } from "vitest";
import type { BrewStep } from "@/lib/brew-guide";
import { type BrewRunState, brewRunReducer, initialBrewRun, stepRemainingMs } from "@/lib/brew-run";

const step = (durationSeconds: number): BrewStep => ({
	kind: durationSeconds === 0 ? "prep" : "pour",
	title: "Step",
	instruction: "",
	durationSeconds,
	waterGrams: null,
});

const steps = [step(0), step(30), step(60)];

function run(state: BrewRunState, ...actions: Parameters<typeof brewRunReducer>[1][]) {
	return actions.reduce((current, action) => brewRunReducer(current, action, steps), state);
}

describe("brewRunReducer", () => {
	it("starts on the first step, not running", () => {
		expect(initialBrewRun).toMatchObject({
			stepIndex: 0,
			running: false,
			done: false,
			stepElapsedMs: 0,
			totalElapsedMs: 0,
		});
	});

	it("does not start the timer by itself after an untimed step", () => {
		const state = run(initialBrewRun, { type: "next" });

		expect(state).toMatchObject({ stepIndex: 1, running: false });
	});

	it("ignores ticks while paused and on untimed steps", () => {
		expect(run(initialBrewRun, { type: "tick", ms: 5000 }).totalElapsedMs).toBe(0);
		expect(run(initialBrewRun, { type: "next" }, { type: "tick", ms: 5000 }).stepElapsedMs).toBe(0);
	});

	it("counts down, then moves on and keeps running when the step ends", () => {
		const state = run(initialBrewRun, { type: "next" }, { type: "start" }, { type: "tick", ms: 31_000 });

		expect(state).toMatchObject({
			stepIndex: 2,
			running: true,
			stepElapsedMs: 1000,
			totalElapsedMs: 31_000,
			completedSteps: 1,
		});
		expect(stepRemainingMs(state, steps)).toBe(59_000);
	});

	it("crosses several steps in one long tick, such as after the tab was asleep", () => {
		const state = run(initialBrewRun, { type: "next" }, { type: "start" }, { type: "tick", ms: 500_000 });

		expect(state).toMatchObject({ done: true, running: false, totalElapsedMs: 90_000 });
	});

	it("pauses and resumes without losing time", () => {
		const state = run(
			initialBrewRun,
			{ type: "next" },
			{ type: "start" },
			{ type: "tick", ms: 10_000 },
			{ type: "pause" },
			{ type: "tick", ms: 10_000 },
			{ type: "start" },
			{ type: "tick", ms: 5000 },
		);

		expect(state).toMatchObject({ stepIndex: 1, running: true, stepElapsedMs: 15_000 });
	});

	it("skips to the next step and keeps the timer running", () => {
		const state = run(
			initialBrewRun,
			{ type: "next" },
			{ type: "start" },
			{ type: "tick", ms: 10_000 },
			{ type: "next" },
		);

		expect(state).toMatchObject({ stepIndex: 2, running: true, stepElapsedMs: 0, totalElapsedMs: 10_000 });
	});

	it("goes back to the start of the previous step and pauses", () => {
		const state = run(initialBrewRun, { type: "next" }, { type: "next" }, { type: "start" }, { type: "back" });

		expect(state).toMatchObject({ stepIndex: 1, running: false, stepElapsedMs: 0 });
		expect(run(initialBrewRun, { type: "back" }).stepIndex).toBe(0);
	});

	it("finishes when the last step is skipped", () => {
		const state = run(initialBrewRun, { type: "next" }, { type: "next" }, { type: "next" });

		expect(state).toMatchObject({ done: true, running: false });
	});

	it("restarts from the beginning", () => {
		const state = run(initialBrewRun, { type: "next" }, { type: "next" }, { type: "next" }, { type: "restart" });

		expect(state).toEqual(initialBrewRun);
	});

	it("restores a finished run on its completion screen", () => {
		const restored = brewRunReducer(initialBrewRun, { type: "restore", totalElapsedMs: 95_000 }, steps);
		expect(restored).toMatchObject({ done: true, running: false, totalElapsedMs: 95_000, completedSteps: 0 });
	});
});
