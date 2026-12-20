import { toPositiveNumber } from "@/lib/brew-guide";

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

/**
 * Batch size of a past brew relative to the recipe as it is written now, for the guide's `x` parameter.
 * Water is the larger number, so its ratio loses the least to the rounding of the logged amounts.
 */
export function repeatFactor(session: Amounts, recipe: Amounts | undefined) {
	const loggedWater = toPositiveNumber(session.water_grams);
	const writtenWater = toPositiveNumber(recipe?.water_grams);
	const logged = loggedWater && writtenWater ? loggedWater : toPositiveNumber(session.coffee_dose_grams);
	const written = loggedWater && writtenWater ? writtenWater : toPositiveNumber(recipe?.coffee_dose_grams);
	if (!logged || !written) return 1;
	return Math.round((logged / written) * 10000) / 10000;
}
