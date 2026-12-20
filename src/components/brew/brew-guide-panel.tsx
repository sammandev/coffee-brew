"use client";

import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import {
	type BrewStep,
	buildTimeline,
	clampScaleFactor,
	formatClock,
	formatGrams,
	formatRatio,
	generateFallbackSteps,
	scaleRecipe,
} from "@/lib/brew-guide";
import { getBrewGuideCopy, getStepKindLabel } from "@/lib/brew-guide-copy";
import { cn } from "@/lib/utils";

interface BrewGuidePanelProps {
	brewId: string;
	brewMethod: string;
	brewTimeSeconds: number;
	coffeeDoseGrams: number | null;
	waterGrams: number | null;
	yieldServings: number | null;
	storedSteps: BrewStep[];
	locale: "en" | "id";
	offlineAction?: ReactNode;
}

const PRESETS = [0.5, 1, 2, 3];

export function BrewGuidePanel({
	brewId,
	brewMethod,
	brewTimeSeconds,
	coffeeDoseGrams,
	waterGrams,
	yieldServings,
	storedSteps,
	locale,
	offlineAction,
}: BrewGuidePanelProps) {
	const copy = getBrewGuideCopy(locale);
	const [factor, setFactor] = useState(1);
	const [customDose, setCustomDose] = useState("");
	const canScale = coffeeDoseGrams !== null || waterGrams !== null;
	const generated = storedSteps.length === 0;

	const recipe = useMemo(() => {
		const steps = generated
			? generateFallbackSteps({ brewMethod, brewTimeSeconds, waterGrams, coffeeDoseGrams }, locale)
			: storedSteps;
		return scaleRecipe({ coffeeDoseGrams, waterGrams, steps }, factor);
	}, [generated, storedSteps, brewMethod, brewTimeSeconds, waterGrams, coffeeDoseGrams, locale, factor]);
	const timeline = useMemo(() => buildTimeline(recipe.steps), [recipe.steps]);
	const ratio = formatRatio(coffeeDoseGrams, waterGrams);
	const servings = yieldServings ? Math.round(yieldServings * factor * 10) / 10 : null;

	function onCustomDose(value: string) {
		setCustomDose(value);
		const dose = Number(value);
		if (coffeeDoseGrams && Number.isFinite(dose) && dose > 0) {
			setFactor(clampScaleFactor(dose / coffeeDoseGrams, coffeeDoseGrams, waterGrams));
		}
	}

	const summary = [
		{ label: copy.coffee, value: recipe.coffeeDoseGrams !== null ? formatGrams(recipe.coffeeDoseGrams) : null },
		{ label: copy.water, value: recipe.waterGrams !== null ? formatGrams(recipe.waterGrams) : null },
		{ label: copy.ratio, value: ratio },
		{ label: copy.time, value: formatClock(timeline.totalSeconds || brewTimeSeconds) },
	].filter((item) => item.value !== null);

	return (
		<section aria-labelledby="brew-guide-title" className="overflow-hidden rounded-3xl border bg-(--surface-elevated)">
			<div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-6">
				<div>
					<h2 id="brew-guide-title" className="font-heading text-2xl text-(--espresso)">
						{copy.guideTitle}
					</h2>
					{servings ? (
						<p className="text-sm text-(--muted)">
							{copy.servings}: {servings}
						</p>
					) : null}
				</div>
				<div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
					{offlineAction}
					<Link
						href={`/brew/${brewId}/guide${factor === 1 ? "" : `?x=${factor}`}`}
						className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--espresso) px-6 text-base font-semibold text-(--surface-elevated) transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)/40 sm:w-auto"
					>
						<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
							<path d="M8 5v14l11-7z" />
						</svg>
						{copy.startBrewing}
					</Link>
				</div>
			</div>

			<dl className="flex flex-wrap border-b">
				{summary.map((item) => (
					<div
						key={item.label}
						className="min-w-[50%] flex-1 border-b border-r px-4 py-3 last:border-r-0 sm:min-w-0 sm:border-b-0 sm:px-6"
					>
						<dt className="text-xs uppercase tracking-wide text-(--muted)">{item.label}</dt>
						<dd className="font-heading text-xl tabular-nums text-(--espresso)">{item.value}</dd>
					</div>
				))}
			</dl>

			{canScale ? (
				<div className="flex flex-wrap items-end gap-3 border-b px-4 py-4 sm:px-6">
					<fieldset>
						<legend className="mb-1.5 text-xs uppercase tracking-wide text-(--muted)">{copy.batchSize}</legend>
						<div className="flex gap-1.5">
							{PRESETS.map((preset) => (
								<button
									key={preset}
									type="button"
									aria-pressed={factor === preset}
									onClick={() => {
										setFactor(preset);
										setCustomDose("");
									}}
									className={cn(
										"h-11 min-w-12 rounded-full border px-3 text-sm font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)/40",
										factor === preset
											? "border-(--espresso) bg-(--espresso) text-(--surface-elevated)"
											: "text-(--espresso) hover:bg-(--sand)/20",
									)}
								>
									{preset === 0.5 ? "½" : preset}×
								</button>
							))}
						</div>
					</fieldset>
					{coffeeDoseGrams ? (
						<label htmlFor="brew-guide-custom-dose" className="grid gap-1.5 text-xs uppercase tracking-wide text-(--muted)">
							{copy.customDose}
							<Input
								id="brew-guide-custom-dose"
								type="number"
								inputMode="decimal"
								min={1}
								step="0.1"
								value={customDose}
								placeholder={String(coffeeDoseGrams)}
								onChange={(event) => onCustomDose(event.currentTarget.value)}
								className="w-36 normal-case"
							/>
						</label>
					) : null}
				</div>
			) : null}

			<div className="px-4 py-4 sm:px-6">
				{generated || !canScale ? (
					<p className="mb-4 rounded-2xl bg-(--sand)/15 px-4 py-3 text-sm text-(--muted)">
						{generated ? copy.generatedNote : null} {!canScale ? copy.missingAmounts : null}
					</p>
				) : null}
				<ol className="space-y-3">
					{timeline.steps.map((step) => (
						<li key={step.index} className="flex gap-3 sm:gap-4">
							<span
								aria-hidden="true"
								className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--sand)/30 text-sm font-semibold text-(--espresso)"
							>
								{step.index + 1}
							</span>
							<div className="min-w-0 flex-1 border-b pb-3">
								<div className="flex flex-wrap items-baseline justify-between gap-x-3">
									<h3 className="font-semibold text-(--espresso)">
										{step.title}
										<span className="ml-2 text-xs font-normal uppercase tracking-wide text-(--muted)">
											{getStepKindLabel(step.kind, locale)}
										</span>
									</h3>
									<p className="text-sm tabular-nums text-(--muted)">
										{step.durationSeconds > 0
											? `${formatClock(step.startsAtSeconds)} - ${formatClock(step.startsAtSeconds + step.durationSeconds)}`
											: copy.untimed}
									</p>
								</div>
								{step.instruction ? <p className="mt-1 text-sm text-(--muted)">{step.instruction}</p> : null}
								{step.waterGrams ? (
									<p className="mt-1 text-sm font-medium text-(--accent)">
										+{formatGrams(step.waterGrams)}, {copy.pourTo} {formatGrams(step.cumulativeWaterGrams)}
									</p>
								) : null}
							</div>
						</li>
					))}
				</ol>
			</div>
		</section>
	);
}
