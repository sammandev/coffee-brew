/** Methods offered in the recipe form. The label is what gets stored in `brews.brew_method`. */
export const BREW_METHODS = [
	"Pour Over",
	"V60",
	"Chemex",
	"Kalita Wave",
	"AeroPress",
	"French Press",
	"Clever Dripper",
	"Siphon",
	"Espresso",
	"Moka Pot",
	"Cold Brew",
] as const;

function methodKey(method: string) {
	// Only separators are dropped, so a qualifier in any script still makes the method a different one.
	return method.toLowerCase().replace(/[\s_\p{Pd}]+/gu, "");
}

const METHOD_BY_KEY = new Map<string, string>(BREW_METHODS.map((method) => [methodKey(method), method]));

export function isListedBrewMethod(method: string) {
	return METHOD_BY_KEY.has(methodKey(method));
}

/** Returns the listed label for a stored slug or loosely typed name, and leaves unlisted methods as typed. */
export function normalizeBrewMethod(method: string) {
	return METHOD_BY_KEY.get(methodKey(method)) ?? method.trim();
}
