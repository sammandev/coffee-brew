import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrewMode } from "@/components/brew/brew-mode";
import { getSessionContext } from "@/lib/auth";
import { canAccessBrew, shouldReadUnpublishedBrew } from "@/lib/brew-access";
import {
	clampScaleFactor,
	formatMethodLabel,
	generateFallbackSteps,
	scaleRecipe,
	toBrewSteps,
	toPositiveNumber,
} from "@/lib/brew-guide";
import { getServerI18n } from "@/lib/i18n/server";
import { getBrewDetail } from "@/lib/queries";

export const metadata: Metadata = { robots: { index: false } };

export default async function BrewGuidePage({
	params,
	searchParams,
}: {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ x?: string | string[] }>;
}) {
	const [{ id }, { x }, { locale }, session] = await Promise.all([
		params,
		searchParams,
		getServerI18n(),
		getSessionContext(),
	]);
	const { brew, steps: stepRows } = await getBrewDetail(id, {
		includeUnpublished: shouldReadUnpublishedBrew(session),
	});

	if (!brew || !canAccessBrew(brew.status, session?.role, { isOwner: session?.userId === brew.owner_id })) {
		notFound();
	}

	const requested = Number(Array.isArray(x) ? x[0] : x);
	const coffeeDoseGrams = toPositiveNumber(brew.coffee_dose_grams);
	const waterGrams = toPositiveNumber(brew.water_grams);
	const factor = clampScaleFactor(requested, coffeeDoseGrams, waterGrams);
	const stored = toBrewSteps(stepRows);
	const recipe = scaleRecipe(
		{
			coffeeDoseGrams,
			waterGrams,
			steps:
				stored.length > 0
					? stored
					: generateFallbackSteps(
							{ brewMethod: brew.brew_method, brewTimeSeconds: brew.brew_time_seconds, waterGrams, coffeeDoseGrams },
							locale,
						),
		},
		factor,
	);

	const details = [
		recipe.coffeeDoseGrams ? `${locale === "id" ? "Kopi" : "Coffee"} ${recipe.coffeeDoseGrams} g` : null,
		recipe.waterGrams ? `${locale === "id" ? "Air" : "Water"} ${recipe.waterGrams} g` : null,
		`${brew.temperature}°${brew.temperature_unit}`,
		`${locale === "id" ? "Giling" : "Grind"}: ${brew.grind_size}${brew.grind_clicks ? ` (${brew.grind_clicks} ${locale === "id" ? "klik" : "clicks"})` : ""}`,
	].filter((detail): detail is string => detail !== null);

	return (
		<BrewMode
			brewId={brew.id}
			brewName={brew.name}
			brewMethod={formatMethodLabel(brew.brew_method)}
			coffeeDoseGrams={recipe.coffeeDoseGrams}
			waterGrams={recipe.waterGrams}
			details={details}
			steps={recipe.steps}
			locale={locale}
			isSignedIn={Boolean(session)}
			guidePath={`/brew/${brew.id}/guide${factor === 1 ? "" : `?x=${factor}`}`}
		/>
	);
}
