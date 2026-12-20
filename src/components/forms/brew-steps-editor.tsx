"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BREW_STEP_KINDS, type BrewStep, type BrewStepKind, formatClock, formatGrams } from "@/lib/brew-guide";
import { getStepKindLabel } from "@/lib/brew-guide-copy";

export interface EditableBrewStep {
	key: string;
	kind: BrewStepKind;
	title: string;
	instruction: string;
	durationSeconds: string;
	waterGrams: string;
}

export const MAX_BREW_STEPS = 20;

let nextKey = 0;
function newKey() {
	nextKey += 1;
	return `step-${nextKey}`;
}

export function toEditableSteps(steps: BrewStep[]): EditableBrewStep[] {
	return steps.map((step) => ({
		key: newKey(),
		kind: step.kind,
		title: step.title,
		instruction: step.instruction,
		durationSeconds: String(step.durationSeconds),
		waterGrams: step.waterGrams === null ? "" : String(step.waterGrams),
	}));
}

/** Rows left completely blank are dropped; a row with only timing or water is named after its type. */
export function toStepPayload(steps: EditableBrewStep[], locale: "en" | "id" = "en") {
	return steps
		.map((step) => ({
			kind: step.kind,
			title: step.title.trim(),
			instruction: step.instruction.trim(),
			durationSeconds: Math.max(0, Math.round(Number(step.durationSeconds) || 0)),
			waterGrams: Number(step.waterGrams) > 0 ? Number(step.waterGrams) : null,
		}))
		.filter((step) => step.title || step.instruction || step.durationSeconds > 0 || step.waterGrams !== null)
		.map((step) => ({ ...step, title: step.title || getStepKindLabel(step.kind, locale) }));
}

interface BrewStepsEditorProps {
	locale: "en" | "id";
	steps: EditableBrewStep[];
	onChange: (steps: EditableBrewStep[]) => void;
	onSuggest: () => void;
}

export function BrewStepsEditor({ locale, steps, onChange, onSuggest }: BrewStepsEditorProps) {
	const text = (en: string, id: string) => (locale === "id" ? id : en);
	const payload = toStepPayload(steps, locale);
	const totalSeconds = payload.reduce((sum, step) => sum + step.durationSeconds, 0);
	const totalWater = payload.reduce((sum, step) => sum + (step.waterGrams ?? 0), 0);

	function update(key: string, patch: Partial<EditableBrewStep>) {
		onChange(steps.map((step) => (step.key === key ? { ...step, ...patch } : step)));
	}

	function move(index: number, offset: number) {
		const target = index + offset;
		if (target < 0 || target >= steps.length) return;
		const next = [...steps];
		[next[index], next[target]] = [next[target], next[index]];
		onChange(next);
	}

	return (
		<div className="space-y-3">
			{steps.length === 0 ? (
				<p className="rounded-2xl bg-(--sand)/15 px-4 py-3 text-sm text-(--muted)">
					{text(
						"No steps yet. Without steps, brewers see suggested steps for your brew method.",
						"Belum ada langkah. Tanpa langkah, penyeduh melihat langkah yang disarankan untuk metode Anda.",
					)}
				</p>
			) : null}

			<ol className="space-y-3">
				{steps.map((step, index) => (
					<li key={step.key} className="space-y-3 rounded-2xl border bg-(--surface-elevated) p-3 sm:p-4">
						<div className="flex items-center justify-between gap-2">
							<p className="text-sm font-semibold text-(--espresso)">
								{text("Step", "Langkah")} {index + 1}
							</p>
							<div className="flex gap-1">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={index === 0}
									onClick={() => move(index, -1)}
									aria-label={text(`Move step ${index + 1} up`, `Naikkan langkah ${index + 1}`)}
								>
									↑
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={index === steps.length - 1}
									onClick={() => move(index, 1)}
									aria-label={text(`Move step ${index + 1} down`, `Turunkan langkah ${index + 1}`)}
								>
									↓
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="text-(--danger)"
									onClick={() => onChange(steps.filter((item) => item.key !== step.key))}
									aria-label={text(`Remove step ${index + 1}`, `Hapus langkah ${index + 1}`)}
								>
									{text("Remove", "Hapus")}
								</Button>
							</div>
						</div>
						<div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
							<div className="grid gap-1.5">
								<Label htmlFor={`${step.key}-kind`}>{text("Type", "Jenis")}</Label>
								<select
									id={`${step.key}-kind`}
									value={step.kind}
									onChange={(event) => update(step.key, { kind: event.currentTarget.value as BrewStepKind })}
									className="h-11 w-full rounded-2xl border bg-(--surface) px-3 text-sm text-foreground focus-visible:border-(--accent) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)/25"
								>
									{BREW_STEP_KINDS.map((kind) => (
										<option key={kind} value={kind}>
											{getStepKindLabel(kind, locale)}
										</option>
									))}
								</select>
							</div>
							<div className="grid gap-1.5">
								<Label htmlFor={`${step.key}-title`}>{text("Title", "Judul")}</Label>
								<Input
									id={`${step.key}-title`}
									value={step.title}
									maxLength={80}
									placeholder={text("Bloom", "Blooming")}
									onChange={(event) => update(step.key, { title: event.currentTarget.value })}
								/>
							</div>
						</div>
						<div className="grid gap-1.5">
							<Label htmlFor={`${step.key}-instruction`}>{text("Instruction", "Instruksi")}</Label>
							<textarea
								id={`${step.key}-instruction`}
								value={step.instruction}
								maxLength={600}
								rows={2}
								placeholder={text(
									"Pour gently in circles until all the grounds are wet.",
									"Tuang perlahan melingkar sampai semua bubuk basah.",
								)}
								onChange={(event) => update(step.key, { instruction: event.currentTarget.value })}
								className="w-full rounded-2xl border bg-(--surface) px-4 py-2.5 text-sm text-foreground placeholder:text-(--muted)/80 focus-visible:border-(--accent) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)/25"
							/>
						</div>
						<div className="grid grid-cols-2 gap-3">
							<div className="grid gap-1.5">
								<Label htmlFor={`${step.key}-duration`}>{text("Duration (seconds)", "Durasi (detik)")}</Label>
								<Input
									id={`${step.key}-duration`}
									type="number"
									inputMode="numeric"
									min={0}
									max={86400}
									value={step.durationSeconds}
									onChange={(event) => update(step.key, { durationSeconds: event.currentTarget.value })}
								/>
							</div>
							<div className="grid gap-1.5">
								<Label htmlFor={`${step.key}-water`}>{text("Water to pour (g)", "Air dituang (g)")}</Label>
								<Input
									id={`${step.key}-water`}
									type="number"
									inputMode="decimal"
									min={0}
									step="0.1"
									value={step.waterGrams}
									onChange={(event) => update(step.key, { waterGrams: event.currentTarget.value })}
								/>
							</div>
						</div>
					</li>
				))}
			</ol>

			<div className="flex flex-wrap items-center gap-2">
				<Button
					type="button"
					variant="secondary"
					size="sm"
					disabled={steps.length >= MAX_BREW_STEPS}
					onClick={() =>
						onChange([
							...steps,
							{ key: newKey(), kind: "pour", title: "", instruction: "", durationSeconds: "30", waterGrams: "" },
						])
					}
				>
					{text("Add step", "Tambah langkah")}
				</Button>
				<Button type="button" variant="ghost" size="sm" onClick={onSuggest}>
					{steps.length > 0
						? text("Replace with suggested steps", "Ganti dengan langkah saran")
						: text("Fill in suggested steps", "Isi langkah saran")}
				</Button>
				{payload.length > 0 ? (
					<p className="text-xs tabular-nums text-(--muted)">
						{text("Steps total", "Total langkah")}: {formatClock(totalSeconds)}
						{totalWater > 0 ? `, ${formatGrams(Math.round(totalWater * 10) / 10)}` : ""}
					</p>
				) : null}
			</div>
			<p className="text-xs text-(--muted)">
				{text(
					"Use 0 seconds for a step without a timer, such as preparation.",
					"Gunakan 0 detik untuk langkah tanpa timer, misalnya persiapan.",
				)}
			</p>
		</div>
	);
}
