export const BREW_STEP_KINDS = ["prep", "bloom", "pour", "stir", "wait", "press", "finish"] as const;
export type BrewStepKind = (typeof BREW_STEP_KINDS)[number];

export interface BrewStep {
	kind: BrewStepKind;
	title: string;
	instruction: string;
	/** 0 means the step is not timed: the brewer moves on when ready. */
	durationSeconds: number;
	waterGrams: number | null;
}

export interface BrewStepRow {
	position: number;
	kind: string;
	title: string;
	instruction: string | null;
	duration_seconds: number;
	water_grams: number | string | null;
}

export type MethodFamily = "pour_over" | "immersion" | "aeropress" | "espresso" | "cold_brew" | "moka_pot" | "generic";

type GuideLocale = "en" | "id";

const FAMILY_PATTERNS: Array<[MethodFamily, RegExp]> = [
	["cold_brew", /cold\s*brew|cold\s*drip/],
	["aeropress", /aero\s*press/],
	["espresso", /espresso|ristretto|lungo/],
	["moka_pot", /moka|bialetti|stovetop/],
	["immersion", /french\s*press|press\s*pot|plunger|clever|immersion|cupping|siphon|syphon/],
	["pour_over", /pour\s*over|v60|kalita|chemex|origami|drip|tubruk\s*filter|filter|kono|april|orea/],
];

export function resolveMethodFamily(brewMethod: string): MethodFamily {
	// Stored methods are either labels ("Pour Over") or slugs ("pour_over").
	const normalized = brewMethod
		.trim()
		.toLowerCase()
		.replace(/[_\p{Pd}]+/gu, " ");
	for (const [family, pattern] of FAMILY_PATTERNS) {
		if (pattern.test(normalized)) return family;
	}
	return "generic";
}

interface StepTemplate {
	kind: BrewStepKind;
	/** Share of the total brew time; untimed steps use 0. */
	time: number;
	/** Share of the total water. */
	water: number;
	en: [title: string, instruction: string];
	id: [title: string, instruction: string];
}

const PREP: StepTemplate = {
	kind: "prep",
	time: 0,
	water: 0,
	en: ["Get ready", "Heat the water, grind the coffee and rinse or preheat your brewer. Put it on the scale and tare."],
	id: [
		"Siapkan alat",
		"Panaskan air, giling kopi, lalu bilas atau panaskan alat seduh. Letakkan di timbangan dan nolkan.",
	],
};

const TEMPLATES: Record<MethodFamily, StepTemplate[]> = {
	pour_over: [
		PREP,
		{
			kind: "bloom",
			time: 0.25,
			water: 0.18,
			en: ["Bloom", "Pour gently in circles until all the grounds are wet, then let the coffee release gas."],
			id: ["Blooming", "Tuang perlahan melingkar sampai semua bubuk basah, lalu biarkan kopi melepas gas."],
		},
		{
			kind: "pour",
			time: 0.25,
			water: 0.42,
			en: ["First pour", "Pour steadily in slow circles from the center outwards. Avoid the paper edge."],
			id: ["Tuangan pertama", "Tuang stabil melingkar dari tengah ke luar. Hindari tepi kertas."],
		},
		{
			kind: "pour",
			time: 0.2,
			water: 0.4,
			en: ["Second pour", "Pour the rest of the water in the same slow circles."],
			id: ["Tuangan kedua", "Tuang sisa air dengan gerakan melingkar yang sama."],
		},
		{
			kind: "wait",
			time: 0.3,
			water: 0,
			en: ["Drawdown", "Give the brewer a gentle swirl and let the water drain through the bed."],
			id: ["Tunggu tetesan", "Goyang alat seduh perlahan dan biarkan air turun sampai habis."],
		},
	],
	immersion: [
		PREP,
		{
			kind: "pour",
			time: 0.1,
			water: 1,
			en: ["Add water", "Pour all the water over the grounds so everything is soaked."],
			id: ["Tuang air", "Tuang semua air ke bubuk kopi sampai terendam merata."],
		},
		{
			kind: "stir",
			time: 0.05,
			water: 0,
			en: ["Stir", "Stir gently a few times to break the crust."],
			id: ["Aduk", "Aduk perlahan beberapa kali untuk memecah kerak."],
		},
		{
			kind: "wait",
			time: 0.75,
			water: 0,
			en: ["Steep", "Put the lid on and leave the coffee to steep."],
			id: ["Rendam", "Tutup dan biarkan kopi terendam."],
		},
		{
			kind: "press",
			time: 0.1,
			water: 0,
			en: ["Press and pour", "Press down slowly and pour straight away so the coffee stops extracting."],
			id: ["Tekan dan tuang", "Tekan perlahan lalu segera tuang agar ekstraksi berhenti."],
		},
	],
	aeropress: [
		PREP,
		{
			kind: "pour",
			time: 0.15,
			water: 1,
			en: ["Add water", "Pour all the water over the grounds."],
			id: ["Tuang air", "Tuang semua air ke bubuk kopi."],
		},
		{
			kind: "stir",
			time: 0.1,
			water: 0,
			en: ["Stir", "Stir a few times, then fit the plunger to stop dripping."],
			id: ["Aduk", "Aduk beberapa kali, lalu pasang plunger agar tidak menetes."],
		},
		{
			kind: "wait",
			time: 0.5,
			water: 0,
			en: ["Steep", "Leave the coffee to steep."],
			id: ["Rendam", "Biarkan kopi terendam."],
		},
		{
			kind: "press",
			time: 0.25,
			water: 0,
			en: ["Press", "Press down with steady pressure and stop when you hear a hiss."],
			id: ["Tekan", "Tekan dengan tekanan stabil dan berhenti saat terdengar desis."],
		},
	],
	espresso: [
		{
			kind: "prep",
			time: 0,
			water: 0,
			en: [
				"Prepare the puck",
				"Dose into the portafilter, distribute, tamp level and lock it in. Put a cup on the scale and tare.",
			],
			id: [
				"Siapkan puck",
				"Masukkan kopi ke portafilter, ratakan, tamping, lalu pasang. Letakkan cangkir di timbangan dan nolkan.",
			],
		},
		{
			kind: "pour",
			time: 1,
			water: 1,
			en: ["Pull the shot", "Start the pump and the timer together. Stop when you reach the target weight in the cup."],
			id: ["Tarik shot", "Nyalakan pompa bersamaan dengan timer. Hentikan saat berat di cangkir tercapai."],
		},
	],
	cold_brew: [
		PREP,
		{
			kind: "pour",
			time: 0.01,
			water: 1,
			en: ["Add water", "Pour cold water over the grounds and stir until everything is wet."],
			id: ["Tuang air", "Tuang air dingin ke bubuk kopi dan aduk sampai semuanya basah."],
		},
		{
			kind: "wait",
			time: 0.99,
			water: 0,
			en: [
				"Steep",
				"Cover and leave in the fridge. Keep this page open to keep the timer, then filter the coffee when the time is up.",
			],
			id: [
				"Rendam",
				"Tutup dan simpan di kulkas. Biarkan halaman ini terbuka agar timer tetap jalan, lalu saring kopi saat waktunya habis.",
			],
		},
	],
	moka_pot: [
		{
			kind: "prep",
			time: 0,
			water: 1,
			en: [
				"Fill and assemble",
				"Fill the base with hot water to the valve, add coffee to the basket without tamping and screw the pot together.",
			],
			id: [
				"Isi dan rakit",
				"Isi bagian bawah dengan air panas sampai katup, masukkan kopi tanpa ditekan, lalu rakit moka pot.",
			],
		},
		{
			kind: "wait",
			time: 0.85,
			water: 0,
			en: ["Heat", "Put it on medium-low heat with the lid open and wait for coffee to flow."],
			id: ["Panaskan", "Letakkan di api kecil-sedang dengan tutup terbuka dan tunggu kopi mengalir."],
		},
		{
			kind: "finish",
			time: 0.15,
			water: 0,
			en: ["Stop the brew", "When the stream turns pale and starts to sputter, take it off the heat and cool the base."],
			id: ["Hentikan seduhan", "Saat aliran memucat dan mulai menyembur, angkat dari api dan dinginkan bagian bawah."],
		},
	],
	generic: [
		PREP,
		{
			kind: "pour",
			time: 1,
			water: 1,
			en: ["Brew", "Add the water and brew for the recipe's total time."],
			id: ["Seduh", "Tuang air dan seduh selama total waktu resep."],
		},
	],
};

/** Splits a whole number by weights so the parts are whole numbers that add up exactly. */
function splitByShare(total: number, shares: number[], minimum: number) {
	const active = shares.map((share) => share > 0);
	const count = active.filter(Boolean).length;
	if (count === 0 || total <= 0) return shares.map(() => 0);

	const floor = total >= count * minimum ? minimum : 0;
	const remaining = total - floor * count;
	const shareTotal = shares.reduce((sum, share) => sum + share, 0);
	const parts = shares.map((share, index) => (active[index] ? floor + Math.floor((remaining * share) / shareTotal) : 0));
	let leftover = total - parts.reduce((sum, part) => sum + part, 0);
	const order = shares.map((share, index) => ({ share, index })).sort((a, b) => b.share - a.share);
	for (let i = 0; leftover > 0; i = (i + 1) % order.length) {
		if (!active[order[i].index]) continue;
		parts[order[i].index] += 1;
		leftover -= 1;
	}
	return parts;
}

export interface FallbackStepInput {
	brewMethod: string;
	brewTimeSeconds: number;
	waterGrams: number | null;
	coffeeDoseGrams: number | null;
}

export function generateFallbackSteps(input: FallbackStepInput, locale: GuideLocale = "en"): BrewStep[] {
	const templates = TEMPLATES[resolveMethodFamily(input.brewMethod)];
	const totalSeconds = Math.max(0, Math.round(input.brewTimeSeconds));
	let usable = templates;
	// A very short brew cannot give every timed step at least a second: keep the longest ones.
	const timedCount = templates.filter((template) => template.time > 0).length;
	if (totalSeconds < timedCount) {
		const keep = new Set(
			templates
				.filter((template) => template.time > 0)
				.sort((a, b) => b.time - a.time)
				.slice(0, Math.max(1, totalSeconds)),
		);
		const droppedWater = templates.filter((t) => t.time > 0 && !keep.has(t)).reduce((sum, t) => sum + t.water, 0);
		usable = templates
			.filter((template) => template.time === 0 || keep.has(template))
			.map((template, index, list) =>
				droppedWater > 0 && index === list.findIndex((t) => t.time > 0)
					? { ...template, water: template.water + droppedWater }
					: template,
			);
	}

	const durations = splitByShare(
		totalSeconds,
		usable.map((template) => template.time),
		1,
	);
	// Preserve a fractional base amount until scaling; the stored numeric has two decimal places.
	const waterUnit = Number.isInteger(input.waterGrams) ? 1 : 100;
	const waterTotal = input.waterGrams && input.waterGrams > 0 ? Math.round(input.waterGrams * waterUnit) : null;
	const water = waterTotal
		? splitByShare(
				waterTotal,
				usable.map((template) => template.water),
				0,
			)
		: null;

	return usable.map((template, index) => {
		const [title, instruction] = template[locale];
		return {
			kind: template.kind,
			title,
			instruction,
			durationSeconds: durations[index],
			waterGrams: water && water[index] > 0 ? water[index] / waterUnit : null,
		};
	});
}

export function toBrewSteps(rows: BrewStepRow[] | null | undefined): BrewStep[] {
	if (!rows) return [];
	return [...rows]
		.sort((a, b) => a.position - b.position)
		.map((row) => {
			const water = row.water_grams === null ? null : Number(row.water_grams);
			return {
				kind: (BREW_STEP_KINDS as readonly string[]).includes(row.kind) ? (row.kind as BrewStepKind) : "pour",
				title: row.title,
				instruction: row.instruction ?? "",
				durationSeconds: Math.max(0, Number(row.duration_seconds) || 0),
				waterGrams: water !== null && Number.isFinite(water) && water > 0 ? water : null,
			};
		});
}

export function scaleGrams(grams: number | null, factor: number): number | null {
	if (grams === null || !Number.isFinite(grams)) return null;
	const scaled = grams * factor;
	return scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10;
}

export interface ScalableRecipe {
	coffeeDoseGrams: number | null;
	waterGrams: number | null;
	steps: BrewStep[];
}

export function scaleRecipe(recipe: ScalableRecipe, factor: number): ScalableRecipe {
	// For complete water schedules round cumulative targets, then derive each pour.
	// Independent rounding can otherwise disagree with the batch total. A partial
	// authored schedule is intentionally not filled with invented water.
	const writtenWater = recipe.steps.reduce((sum, step) => sum + (step.waterGrams ?? 0), 0);
	const complete = recipe.waterGrams !== null && Math.abs(writtenWater - recipe.waterGrams) < 1e-6;
	let cumulative = 0;
	let previous = 0;
	const steps = recipe.steps.map((step) => {
		if (step.waterGrams === null) return { ...step };
		if (!complete) return { ...step, waterGrams: scaleGrams(step.waterGrams, factor) };

		cumulative += step.waterGrams;
		const target = scaleGrams(Math.round(cumulative * 100) / 100, factor) ?? 0;
		const waterGrams = Math.round((target - previous) * 10) / 10;
		previous = target;
		return { ...step, waterGrams };
	});
	return {
		coffeeDoseGrams: scaleGrams(recipe.coffeeDoseGrams, factor),
		waterGrams: scaleGrams(recipe.waterGrams, factor),
		steps,
	};
}

export function formatRatio(coffeeDoseGrams: number | null, waterGrams: number | null): string | null {
	if (!coffeeDoseGrams || !waterGrams || coffeeDoseGrams <= 0 || waterGrams <= 0) return null;
	const ratio = Math.round((waterGrams / coffeeDoseGrams) * 10) / 10;
	return `1:${ratio}`;
}

export interface TimelineStep extends BrewStep {
	index: number;
	startsAtSeconds: number;
	cumulativeWaterGrams: number;
}

export interface BrewTimeline {
	steps: TimelineStep[];
	totalSeconds: number;
	totalWaterGrams: number;
}

export function buildTimeline(steps: BrewStep[]): BrewTimeline {
	let elapsed = 0;
	let water = 0;
	const timeline = steps.map((step, index) => {
		const startsAtSeconds = elapsed;
		elapsed += step.durationSeconds;
		water = Math.round((water + (step.waterGrams ?? 0)) * 10) / 10;
		return { ...step, index, startsAtSeconds, cumulativeWaterGrams: water };
	});
	return { steps: timeline, totalSeconds: elapsed, totalWaterGrams: water };
}

export function formatClock(seconds: number): string {
	const safe = Math.max(0, Math.round(seconds));
	const secs = String(safe % 60).padStart(2, "0");
	if (safe < 3600) return `${Math.floor(safe / 60)}:${secs}`;
	return `${Math.floor(safe / 3600)}:${String(Math.floor((safe % 3600) / 60)).padStart(2, "0")}:${secs}`;
}

/** Shows a stored method slug such as "cold_brew" as "Cold Brew"; labels typed by authors are left alone. */
export function formatMethodLabel(method: string): string {
	if (!/^[a-z0-9]+([_-][a-z0-9]+)*$/.test(method)) return method;
	return method
		.split(/[_-]/)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");
}

export function formatGrams(grams: number): string {
	return `${Number.isInteger(grams) ? grams : grams.toFixed(1)} g`;
}

/** Reads a Postgres numeric (returned as a string) or a number; anything not above zero is "not set". */
export function toPositiveNumber(value: unknown): number | null {
	const parsed = value === null || value === undefined || value === "" ? Number.NaN : Number(value);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/** Largest dose and water the brew log columns can store. */
export const MAX_LOGGED_DOSE_GRAMS = 9999;
export const MAX_LOGGED_WATER_GRAMS = 99999;

/** Keeps a requested scale between 0.1x and 20x, and inside what a finished batch can be logged with. */
export function clampScaleFactor(requested: number, coffeeDoseGrams: number | null, waterGrams: number | null) {
	if (!Number.isFinite(requested) || requested <= 0) return 1;
	const ceiling = Math.min(
		20,
		coffeeDoseGrams ? MAX_LOGGED_DOSE_GRAMS / coffeeDoseGrams : 20,
		waterGrams ? MAX_LOGGED_WATER_GRAMS / waterGrams : 20,
	);
	return Math.min(ceiling, Math.max(Math.min(0.1, ceiling), requested));
}

export type MissingGuidePart = "dose" | "water" | "steps";

/** What an author still has to add before brewers get the ratio and the author's own steps. */
export function missingGuideParts(recipe: {
	coffeeDoseGrams: number | null;
	waterGrams: number | null;
	stepCount: number;
}): MissingGuidePart[] {
	const missing: MissingGuidePart[] = [];
	if (!recipe.coffeeDoseGrams) missing.push("dose");
	if (!recipe.waterGrams) missing.push("water");
	if (recipe.stepCount === 0) missing.push("steps");
	return missing;
}
