"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { MultiSelect } from "@/components/ui/multi-select";
import { type BrewStep, buildTimeline, formatClock, formatGrams } from "@/lib/brew-guide";
import { getBrewGuideCopy, getStepKindLabel } from "@/lib/brew-guide-copy";
import { type BrewRunAction, type BrewRunState, brewRunReducer, initialBrewRun, stepRemainingMs } from "@/lib/brew-run";
import {
	BREW_ISSUES,
	type BrewIssue,
	getBrewAdvice,
	getBrewIssueLabel,
	isLowRating,
	normalizeBrewIssues,
} from "@/lib/brew-troubleshoot";
import { cn } from "@/lib/utils";

interface BrewModeProps {
	brewId: string;
	brewName: string;
	brewMethod: string;
	coffeeDoseGrams: number | null;
	waterGrams: number | null;
	details: string[];
	steps: BrewStep[];
	locale: "en" | "id";
	isSignedIn: boolean;
	/** This page with its scale, used to return here after signing in. */
	guidePath: string;
	lastBrewTip?: { issues: string[]; advice: string };
}

type SaveState = "idle" | "saving" | "saved" | "failed";

function useStepCue(enabled: boolean) {
	const contextRef = useRef<AudioContext | null>(null);

	// Browsers only allow audio after a tap, so the context is created from a click handler.
	const unlock = useCallback(() => {
		if (contextRef.current || typeof window === "undefined" || !("AudioContext" in window)) return;
		contextRef.current = new AudioContext();
	}, []);

	const play = useCallback(
		(beeps: number) => {
			if (!enabled) return;
			navigator.vibrate?.(beeps > 1 ? [200, 100, 200, 100, 400] : [200, 100, 200]);
			const context = contextRef.current;
			if (!context) return;
			for (let i = 0; i < beeps; i += 1) {
				const oscillator = context.createOscillator();
				const gain = context.createGain();
				const startAt = context.currentTime + i * 0.28;
				oscillator.frequency.value = 880;
				gain.gain.setValueAtTime(0.0001, startAt);
				gain.gain.exponentialRampToValueAtTime(0.4, startAt + 0.02);
				gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.22);
				oscillator.connect(gain).connect(context.destination);
				oscillator.start(startAt);
				oscillator.stop(startAt + 0.24);
			}
		},
		[enabled],
	);

	useEffect(() => () => void contextRef.current?.close(), []);

	return { unlock, play };
}

function useScreenWakeLock(active: boolean) {
	useEffect(() => {
		if (!active || !("wakeLock" in navigator)) return;
		let lock: WakeLockSentinel | null = null;
		let cancelled = false;

		async function acquire() {
			if (document.visibilityState !== "visible") return;
			try {
				const next = await navigator.wakeLock.request("screen");
				if (cancelled) await next.release();
				else lock = next;
			} catch {
				// Low battery or an unsupported browser: the brew still works, the screen may dim.
			}
		}

		void acquire();
		document.addEventListener("visibilitychange", acquire);
		return () => {
			cancelled = true;
			document.removeEventListener("visibilitychange", acquire);
			void lock?.release();
		};
	}, [active]);
}

const FINISHED_RUN_KEY = "coffee-brew.finished-run";

export function BrewMode({
	brewId,
	brewName,
	brewMethod,
	coffeeDoseGrams,
	waterGrams,
	details,
	steps,
	locale,
	isSignedIn,
	guidePath,
	lastBrewTip,
}: BrewModeProps) {
	const copy = getBrewGuideCopy(locale);
	const router = useRouter();
	const timeline = useMemo(() => buildTimeline(steps), [steps]);
	const [state, dispatch] = useReducer(
		(current: BrewRunState, action: BrewRunAction) => brewRunReducer(current, action, steps),
		initialBrewRun,
	);
	const [soundOn, setSoundOn] = useState(true);
	const [rating, setRating] = useState(0);
	const [issues, setIssues] = useState<BrewIssue[]>([]);
	const [notes, setNotes] = useState("");
	const [saveState, setSaveState] = useState<SaveState>("idle");
	const [lastTip, setLastTip] = useState(lastBrewTip);
	const advice = getBrewAdvice(issues, brewMethod, locale);
	const { unlock, play } = useStepCue(soundOn);
	const started = state.stepIndex > 0 || state.totalElapsedMs > 0;
	const inProgress = started && !state.done;

	useScreenWakeLock(!state.done);

	// A guest who finished a brew and then signed in comes back here to log that run.
	useEffect(() => {
		try {
			const raw = window.sessionStorage.getItem(FINISHED_RUN_KEY);
			if (!raw) return;
			const saved = JSON.parse(raw) as { guidePath?: unknown; totalElapsedMs?: unknown };
			if (saved.guidePath !== guidePath) return;
			window.sessionStorage.removeItem(FINISHED_RUN_KEY);
			if (typeof saved.totalElapsedMs === "number" && Number.isFinite(saved.totalElapsedMs)) {
				dispatch({ type: "restore", totalElapsedMs: saved.totalElapsedMs });
			}
		} catch {
			// Unreadable storage: start a fresh run.
		}
	}, [guidePath]);

	useEffect(() => {
		if (!state.running) return;
		let last = Date.now();
		// Measured from the clock, not counted, so a throttled or sleeping tab catches up.
		const timer = window.setInterval(() => {
			const now = Date.now();
			dispatch({ type: "tick", ms: now - last });
			last = now;
		}, 200);
		return () => window.clearInterval(timer);
	}, [state.running]);

	const cueCount = useRef(0);
	useEffect(() => {
		if (state.completedSteps === cueCount.current) return;
		cueCount.current = state.completedSteps;
		if (state.completedSteps > 0) play(state.done ? 3 : 2);
	}, [state.completedSteps, state.done, play]);

	useEffect(() => {
		if (!inProgress) return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [inProgress]);

	function act(action: BrewRunAction) {
		unlock();
		dispatch(action);
	}

	function exit() {
		if (inProgress && !window.confirm(copy.exitConfirm)) return;
		router.push(`/brew/${brewId}`);
	}

	function changeRating(value: number) {
		const nextRating = rating === value ? 0 : value;
		setRating(nextRating);
		if (!isLowRating(nextRating)) setIssues([]);
	}

	function changeIssues(nextIssues: string[]) {
		const addedIssue = BREW_ISSUES.find((issue) => nextIssues.includes(issue) && !issues.includes(issue));
		let nextSelection = nextIssues;
		if (addedIssue === "weak" && issues.includes("strong")) {
			nextSelection = nextIssues.filter((issue) => issue !== "strong");
		} else if (addedIssue === "strong" && issues.includes("weak")) {
			nextSelection = nextIssues.filter((issue) => issue !== "weak");
		}
		setIssues(normalizeBrewIssues(nextSelection));
	}

	async function saveLog() {
		setSaveState("saving");
		const response = await fetch("/api/brews/sessions", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				brewId,
				coffeeDoseGrams,
				waterGrams,
				durationSeconds: Math.round(state.totalElapsedMs / 1000),
				rating: rating > 0 ? rating : null,
				notes: notes.trim() || undefined,
				issues: isLowRating(rating) ? issues : undefined,
			}),
		}).catch(() => null);
		setSaveState(response?.ok ? "saved" : "failed");
		if (response?.ok) {
			setLastTip(advice ? { issues: issues.map((issue) => getBrewIssueLabel(issue, locale)), advice } : undefined);
		}
	}

	const shell = "fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-(--background) text-(--foreground)";
	const header = (
		<header className="flex items-center justify-between gap-3 border-b px-4 py-3">
			<button
				type="button"
				onClick={exit}
				className="inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold text-(--espresso) hover:bg-(--sand)/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)/40"
			>
				<span aria-hidden="true">×</span> {copy.exit}
			</button>
			<p className="min-w-0 flex-1 truncate text-center text-sm font-medium text-(--muted)">{brewName}</p>
			<button
				type="button"
				aria-pressed={soundOn}
				onClick={() => {
					unlock();
					setSoundOn((value) => !value);
				}}
				className="inline-flex h-11 items-center rounded-full border px-4 text-sm font-semibold text-(--espresso) hover:bg-(--sand)/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)/40"
			>
				{soundOn ? copy.soundOn : copy.soundOff}
			</button>
		</header>
	);

	if (state.done) {
		return (
			<div className={shell}>
				{header}
				<main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-4 py-8">
					<div className="text-center">
						<h1 className="font-heading text-4xl text-(--espresso)">{copy.doneTitle}</h1>
						<p className="mt-2 text-(--muted)">{copy.doneBody}</p>
						<p className="mt-4 font-heading text-5xl tabular-nums text-(--espresso)">
							{formatClock(state.totalElapsedMs / 1000)}
						</p>
						<p className="text-sm text-(--muted)">{copy.elapsed}</p>
					</div>

					{isSignedIn ? (
						saveState === "saved" ? (
							<p role="status" className="rounded-2xl bg-(--accent)/15 px-4 py-3 text-center font-medium text-(--accent)">
								{copy.saved}{" "}
								<Link href="/brew-log" className="underline">
									{copy.viewLog}
								</Link>
							</p>
						) : (
							<div className="space-y-4 rounded-3xl border bg-(--surface-elevated) p-4 sm:p-6">
								<fieldset>
									<legend className="mb-2 text-sm font-medium text-(--espresso)">{copy.rate}</legend>
									<div className="flex gap-1">
										{[1, 2, 3, 4, 5].map((value) => (
											<button
												key={value}
												type="button"
												aria-label={`${value} ${copy.stars}`}
												aria-pressed={rating === value}
												onClick={() => changeRating(value)}
												className="flex h-12 w-12 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)/40"
											>
												<svg
													width="30"
													height="30"
													viewBox="0 0 24 24"
													fill={value <= rating ? "var(--crema)" : "none"}
													stroke={value <= rating ? "var(--crema)" : "var(--muted)"}
													strokeWidth="1.5"
													aria-hidden="true"
													focusable="false"
												>
													<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
												</svg>
											</button>
										))}
									</div>
								</fieldset>
								{isLowRating(rating) ? (
									<div className="space-y-3">
										<div className="space-y-1">
											<p id="brew-issues-title" className="text-sm font-medium text-(--espresso)">
												{copy.issuesTitle}
											</p>
											<p className="text-sm text-(--muted)">{copy.issuesHint}</p>
										</div>
										<MultiSelect
											aria-labelledby="brew-issues-title"
											options={BREW_ISSUES.map((issue) => ({
												value: issue,
												label: getBrewIssueLabel(issue, locale),
											}))}
											value={issues}
											onChange={changeIssues}
										/>
										{advice ? (
											<div aria-live="polite" className="rounded-2xl bg-(--crema)/10 px-4 py-3 text-sm text-(--espresso)">
												<p>
													<strong>{copy.nextTime}:</strong> {advice}
												</p>
											</div>
										) : null}
									</div>
								) : null}
								<label className="grid gap-2 text-sm font-medium text-(--espresso)">
									{copy.notes}
									<textarea
										value={notes}
										onChange={(event) => setNotes(event.currentTarget.value)}
										maxLength={2000}
										rows={3}
										placeholder={copy.notesPlaceholder}
										className="w-full rounded-2xl border bg-(--surface) px-4 py-3 text-sm font-normal text-foreground placeholder:text-(--muted)/80"
									/>
								</label>
								{saveState === "failed" ? (
									<p role="alert" className="text-sm text-(--danger)">
										{copy.saveFailed}
									</p>
								) : null}
								<button
									type="button"
									onClick={saveLog}
									disabled={saveState === "saving"}
									className="h-12 w-full rounded-full bg-(--espresso) px-6 font-semibold text-(--surface-elevated) hover:opacity-90 disabled:opacity-40"
								>
									{saveState === "saving" ? copy.saving : copy.saveLog}
								</button>
							</div>
						)
					) : (
						<Link
							href={`/login?next=${encodeURIComponent(guidePath)}`}
							onClick={() => {
								try {
									window.sessionStorage.setItem(
										FINISHED_RUN_KEY,
										JSON.stringify({ guidePath, totalElapsedMs: state.totalElapsedMs }),
									);
								} catch {
									// Storage unavailable: signing in still works, the run just cannot be carried over.
								}
							}}
							className="rounded-2xl border px-4 py-3 text-center font-medium text-(--accent) hover:bg-(--sand)/15"
						>
							{copy.loginToSave}
						</Link>
					)}

					<div className="grid gap-3 sm:grid-cols-2">
						<button
							type="button"
							onClick={() => {
								setSaveState("idle");
								setRating(0);
								setIssues([]);
								setNotes("");
								dispatch({ type: "restart" });
							}}
							className="h-12 rounded-full border px-6 font-semibold text-(--espresso) hover:bg-(--sand)/20"
						>
							{copy.brewAgain}
						</button>
						<Link
							href={`/brew/${brewId}`}
							className="inline-flex h-12 items-center justify-center rounded-full border px-6 font-semibold text-(--espresso) hover:bg-(--sand)/20"
						>
							{copy.backToRecipe}
						</Link>
					</div>
				</main>
			</div>
		);
	}

	const step = timeline.steps[state.stepIndex];
	const nextStep = timeline.steps[state.stepIndex + 1];
	const timed = step.durationSeconds > 0;
	const remainingMs = stepRemainingMs(state, steps);
	const stepProgress = timed ? Math.min(1, state.stepElapsedMs / (step.durationSeconds * 1000)) : 0;
	const isLast = state.stepIndex === steps.length - 1;
	const primaryLabel = timed
		? state.running
			? copy.pause
			: state.stepElapsedMs > 0
				? copy.resume
				: copy.startTimer
		: isLast
			? copy.finish
			: copy.nextStep;

	return (
		<div className={shell}>
			{header}
			<div className="flex gap-1 px-4 pt-3" aria-hidden="true">
				{timeline.steps.map((item) => (
					<div key={item.index} className="h-1.5 flex-1 overflow-hidden rounded-full bg-(--sand)/40">
						<div
							className="h-full rounded-full bg-(--accent)"
							style={{
								width: `${item.index < state.stepIndex ? 100 : item.index === state.stepIndex ? stepProgress * 100 : 0}%`,
							}}
						/>
					</div>
				))}
			</div>

			<main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 px-4 py-6 text-center">
				<p className="text-sm font-semibold uppercase tracking-widest text-(--accent)">
					{copy.step} {state.stepIndex + 1} {copy.of} {steps.length} · {getStepKindLabel(step.kind, locale)}
				</p>
				<h1 className="font-heading text-4xl leading-tight text-(--espresso) sm:text-5xl">{step.title}</h1>

				{timed ? (
					<p
						role="timer"
						aria-label={`${formatClock(Math.ceil(remainingMs / 1000))}`}
						className={cn(
							"font-heading text-[5.5rem] leading-none tabular-nums text-(--espresso) sm:text-[8rem]",
							!state.running && state.stepElapsedMs > 0 && "opacity-50",
						)}
					>
						{formatClock(Math.ceil(remainingMs / 1000))}
					</p>
				) : null}

				{step.waterGrams ? (
					<div className="rounded-3xl border bg-(--surface-elevated) px-6 py-3">
						<p className="font-heading text-3xl tabular-nums text-(--espresso)">+{formatGrams(step.waterGrams)}</p>
						<p className="text-sm text-(--muted)">
							{copy.totalWater}:{" "}
							<span className="font-semibold text-(--espresso)">{formatGrams(step.cumulativeWaterGrams)}</span>
						</p>
					</div>
				) : null}

				{step.instruction ? <p className="max-w-xl text-lg text-(--foreground)">{step.instruction}</p> : null}

				{state.stepIndex === 0 && lastTip ? (
					<div className="max-w-xl rounded-2xl bg-(--crema)/10 px-4 py-3 text-left text-sm text-(--espresso)">
						<p>
							<strong>{copy.lastBrew}:</strong> {lastTip.issues.join(", ")}. {lastTip.advice}
						</p>
					</div>
				) : null}

				{state.stepIndex === 0 && details.length > 0 ? (
					<ul className="flex flex-wrap justify-center gap-2">
						{details.map((detail) => (
							<li key={detail} className="rounded-full bg-(--sand)/25 px-3 py-1.5 text-sm font-medium text-(--espresso)">
								{detail}
							</li>
						))}
					</ul>
				) : null}

				<p className="text-sm text-(--muted)" aria-live="polite">
					{nextStep ? (
						<>
							{copy.next}: <span className="font-medium text-(--espresso)">{nextStep.title}</span>
							{nextStep.waterGrams ? ` (+${formatGrams(nextStep.waterGrams)})` : ""}
						</>
					) : (
						copy.lastStep
					)}
				</p>
			</main>

			<footer className="sticky bottom-0 border-t bg-(--background) px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
				<div className="mx-auto flex w-full max-w-2xl items-center gap-3">
					<button
						type="button"
						onClick={() => act({ type: "back" })}
						disabled={state.stepIndex === 0 && state.stepElapsedMs === 0}
						className="h-14 rounded-full border px-5 font-semibold text-(--espresso) hover:bg-(--sand)/20 disabled:opacity-40"
					>
						{copy.back}
					</button>
					<button
						type="button"
						onClick={() => act(timed ? { type: state.running ? "pause" : "start" } : { type: "next" })}
						className="h-16 flex-1 rounded-full bg-(--espresso) px-6 text-lg font-semibold text-(--surface-elevated) hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)/40"
					>
						{primaryLabel}
					</button>
					{timed ? (
						<button
							type="button"
							onClick={() => act({ type: "next" })}
							className="h-14 rounded-full border px-5 font-semibold text-(--espresso) hover:bg-(--sand)/20"
						>
							{isLast ? copy.finish : copy.skip}
						</button>
					) : null}
				</div>
				<p className="mt-2 text-center text-xs tabular-nums text-(--muted)">
					{brewMethod} · {copy.elapsed} {formatClock(state.totalElapsedMs / 1000)} / {formatClock(timeline.totalSeconds)}
				</p>
			</footer>
		</div>
	);
}
