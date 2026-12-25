"use client";

import { type ComponentProps, useSyncExternalStore } from "react";
import { BrewMode } from "@/components/brew/brew-mode";
import { clampScaleFactor, type ScalableRecipe, scaleRecipe } from "@/lib/brew-guide";

type BrewGuideModeProps = Omit<
	ComponentProps<typeof BrewMode>,
	"coffeeDoseGrams" | "waterGrams" | "steps" | "guidePath"
> & { baseRecipe: ScalableRecipe };

function subscribe(callback: () => void) {
	window.addEventListener("popstate", callback);
	return () => window.removeEventListener("popstate", callback);
}

function getSearch() {
	return window.location.search;
}

function getServerSearch() {
	return null;
}

export function BrewGuideMode({ baseRecipe, details, ...props }: BrewGuideModeProps) {
	// Next's router state can describe the cached document, not the requested URL.
	// Use the real document URL, but never read it during SSR/initial hydration.
	const search = useSyncExternalStore(subscribe, getSearch, getServerSearch);
	if (search === null) {
		// Do not display incorrect quantities or allow the timer to start before
		// the actual scale is known, even on a slow device.
		return (
			<div className="fixed inset-0 z-[100] grid place-items-center bg-(--background) text-(--foreground)">
				<p role="status">{props.locale === "id" ? "Memuat panduan seduh…" : "Loading brew guide…"}</p>
			</div>
		);
	}

	const factor = clampScaleFactor(
		Number(new URLSearchParams(search).get("x")),
		baseRecipe.coffeeDoseGrams,
		baseRecipe.waterGrams,
	);
	const recipe = scaleRecipe(baseRecipe, factor);
	const guidePath = `/brew/${props.brewId}/guide${factor === 1 ? "" : `?x=${factor}`}`;
	const amountDetails = [
		recipe.coffeeDoseGrams ? `${props.locale === "id" ? "Kopi" : "Coffee"} ${recipe.coffeeDoseGrams} g` : null,
		recipe.waterGrams ? `${props.locale === "id" ? "Air" : "Water"} ${recipe.waterGrams} g` : null,
	].filter((detail): detail is string => detail !== null);

	return (
		<BrewMode key={guidePath} {...props} {...recipe} details={[...amountDetails, ...details]} guidePath={guidePath} />
	);
}
