import { scaleGrams, toPositiveNumber } from "@/lib/brew-guide";

export interface LoggedBrew {
	id: string;
	brew_id: string | null;
	brew_name: string;
	coffee_dose_grams: number | string | null;
	water_grams: number | string | null;
	rating: number | null;
	created_at: string;
}

export interface BrewLogGroup<T extends LoggedBrew> {
	key: string;
	brewId: string | null;
	name: string;
	/** Newest first. */
	sessions: T[];
	/** Highest rated session, newest on a tie. Null when nothing was rated. */
	best: T | null;
}

/** Groups a brew log by recipe. Recipes come out ordered by their most recent brew. */
export function groupBrewSessions<T extends LoggedBrew>(sessions: T[]): BrewLogGroup<T>[] {
	const newestFirst = [...sessions].sort((a, b) => b.created_at.localeCompare(a.created_at));
	const groups = new Map<string, BrewLogGroup<T>>();

	for (const item of newestFirst) {
		// A deleted recipe leaves brew_id empty, so its sessions are grouped by the name saved with them.
		const key = item.brew_id ?? `name:${item.brew_name}`;
		const group = groups.get(key) ?? { key, brewId: item.brew_id, name: item.brew_name, sessions: [], best: null };
		group.sessions.push(item);
		if (item.rating && (!group.best?.rating || item.rating > group.best.rating)) group.best = item;
		groups.set(key, group);
	}

	return [...groups.values()];
}

export function summarizeBrewLog(sessions: LoggedBrew[]) {
	const ratings = sessions.map((item) => item.rating).filter((rating): rating is number => Boolean(rating));
	return {
		brews: sessions.length,
		recipes: new Set(sessions.map((item) => item.brew_id ?? `name:${item.brew_name}`)).size,
		averageRating: ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null,
	};
}

type Amounts = { coffee_dose_grams: unknown; water_grams: unknown };

/** The factors that scale a recipe amount to a logged amount, given how the guide rounds what it shows. */
function factorRange(logged: number | null, written: number | null) {
	if (!logged || !written) return null;
	// The guide shows whole grams from 100 g and tenths below that, so exactly 100 g has a narrow lower side.
	const below = logged > 100 ? 0.5 : 0.05;
	const above = logged >= 100 ? 0.5 : 0.05;
	return { low: (logged - below) / written, high: (logged + above) / written, exact: logged / written };
}

/**
 * Batch size of a past brew relative to the recipe as it is written now, for the guide's `x` parameter.
 * Logged amounts are rounded, so the factor is taken from the middle of the range that reproduces both of them.
 */
export function repeatFactor(session: Amounts, recipe: Amounts | undefined) {
	const water = factorRange(toPositiveNumber(session.water_grams), toPositiveNumber(recipe?.water_grams));
	const dose = factorRange(toPositiveNumber(session.coffee_dose_grams), toPositiveNumber(recipe?.coffee_dose_grams));
	const known = water ?? dose;
	if (!known) return 1;

	let factor = known.exact;
	if (water && dose) {
		const middle = roundFactor((Math.max(water.low, dose.low) + Math.min(water.high, dose.high)) / 2);
		const fitsBoth =
			scaleGrams(toPositiveNumber(recipe?.water_grams), middle) === toPositiveNumber(session.water_grams) &&
			scaleGrams(toPositiveNumber(recipe?.coffee_dose_grams), middle) === toPositiveNumber(session.coffee_dose_grams);
		// No factor fits both amounts when the recipe was edited since this brew. Water then decides.
		if (fitsBoth) factor = middle;
	}
	return roundFactor(factor);
}

function roundFactor(factor: number) {
	return Math.round(factor * 1000000) / 1000000;
}
