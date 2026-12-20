import type { BrewStep } from "@/lib/brew-guide";

export interface BrewRunState {
	stepIndex: number;
	running: boolean;
	done: boolean;
	stepElapsedMs: number;
	/** Time spent on timed steps only; preparation does not count as brew time. */
	totalElapsedMs: number;
	/** Number of steps the timer finished on its own; changes are the cue to beep. */
	completedSteps: number;
}

export type BrewRunAction =
	| { type: "start" }
	| { type: "pause" }
	| { type: "tick"; ms: number }
	| { type: "next" }
	| { type: "back" }
	| { type: "restart" }
	/** Reopens the completion screen of a run finished before signing in. */
	| { type: "restore"; totalElapsedMs: number };

export const initialBrewRun: BrewRunState = {
	stepIndex: 0,
	running: false,
	done: false,
	stepElapsedMs: 0,
	totalElapsedMs: 0,
	completedSteps: 0,
};

export function stepRemainingMs(state: BrewRunState, steps: BrewStep[]) {
	const duration = (steps[state.stepIndex]?.durationSeconds ?? 0) * 1000;
	return Math.max(0, duration - state.stepElapsedMs);
}

function enterStep(state: BrewRunState, stepIndex: number, steps: BrewStep[], keepRunning: boolean): BrewRunState {
	if (stepIndex >= steps.length) {
		return { ...state, stepIndex: steps.length - 1, running: false, done: true };
	}
	const timed = steps[stepIndex].durationSeconds > 0;
	return { ...state, stepIndex, stepElapsedMs: 0, running: keepRunning && timed };
}

export function brewRunReducer(state: BrewRunState, action: BrewRunAction, steps: BrewStep[]): BrewRunState {
	if (action.type === "restart") return initialBrewRun;
	if (action.type === "restore") {
		return {
			...initialBrewRun,
			stepIndex: Math.max(0, steps.length - 1),
			done: true,
			totalElapsedMs: Math.max(0, action.totalElapsedMs),
		};
	}
	if (state.done || steps.length === 0) return state;

	switch (action.type) {
		case "start":
			return steps[state.stepIndex].durationSeconds > 0 ? { ...state, running: true } : state;
		case "pause":
			return { ...state, running: false };
		case "next":
			return enterStep(state, state.stepIndex + 1, steps, state.running);
		case "back":
			if (state.stepIndex === 0 && state.stepElapsedMs === 0) return state;
			return {
				...state,
				// Mid-step, "back" restarts the current step first, like a music player.
				stepIndex: state.stepElapsedMs > 3000 ? state.stepIndex : Math.max(0, state.stepIndex - 1),
				stepElapsedMs: 0,
				running: false,
			};
		case "tick": {
			if (!state.running) return state;
			let next = state;
			let remaining = Math.max(0, action.ms);
			while (remaining > 0 && next.running) {
				const left = stepRemainingMs(next, steps);
				if (remaining < left) {
					next = { ...next, stepElapsedMs: next.stepElapsedMs + remaining, totalElapsedMs: next.totalElapsedMs + remaining };
					remaining = 0;
				} else {
					remaining -= left;
					next = enterStep(
						{ ...next, totalElapsedMs: next.totalElapsedMs + left, completedSteps: next.completedSteps + 1 },
						next.stepIndex + 1,
						steps,
						true,
					);
				}
			}
			return next;
		}
	}
}
