import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrewGuideMode } from "@/components/brew/brew-guide-mode";
import { getSessionContext } from "@/lib/auth";
import { canAccessBrew, shouldReadUnpublishedBrew } from "@/lib/brew-access";
import { formatMethodLabel, generateFallbackSteps, toBrewSteps, toPositiveNumber } from "@/lib/brew-guide";
import { getBrewAdvice, getBrewIssueLabel, normalizeBrewIssues } from "@/lib/brew-troubleshoot";
import { getServerI18n } from "@/lib/i18n/server";
import { getBrewDetail } from "@/lib/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false } };

export default async function BrewGuidePage({
	params,
}: {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ x?: string | string[] }>;
}) {
	const [{ id }, { locale }, session] = await Promise.all([params, getServerI18n(), getSessionContext()]);
	const { brew, steps: stepRows } = await getBrewDetail(id, {
		includeUnpublished: shouldReadUnpublishedBrew(session),
	});

	if (!brew || !canAccessBrew(brew.status, session?.role, { isOwner: session?.userId === brew.owner_id })) {
		notFound();
	}

	const coffeeDoseGrams = toPositiveNumber(brew.coffee_dose_grams);
	const waterGrams = toPositiveNumber(brew.water_grams);
	const stored = toBrewSteps(stepRows);
	// Keep the HTML/cache payload independent of x. The browser URL selects the batch after hydration.
	const baseRecipe = {
		coffeeDoseGrams,
		waterGrams,
		steps:
			stored.length > 0
				? stored
				: generateFallbackSteps(
						{ brewMethod: brew.brew_method, brewTimeSeconds: brew.brew_time_seconds, waterGrams, coffeeDoseGrams },
						locale,
					),
	};

	const details = [
		`${brew.temperature}°${brew.temperature_unit}`,
		`${locale === "id" ? "Giling" : "Grind"}: ${brew.grind_size}${brew.grind_clicks ? ` (${brew.grind_clicks} ${locale === "id" ? "klik" : "clicks"})` : ""}`,
	];

	let lastBrewTip: { issues: string[]; advice: string } | undefined;
	if (session) {
		const supabase = await createSupabaseServerClient();
		const { data: lastBrew } = await supabase
			.from("brew_sessions")
			.select("issues, brew_method")
			.eq("user_id", session.userId)
			.eq("brew_id", brew.id)
			.order("created_at", { ascending: false })
			.limit(1)
			.maybeSingle<{ issues: unknown; brew_method: string }>();
		if (lastBrew) {
			const issues = normalizeBrewIssues(lastBrew.issues);
			const advice = getBrewAdvice(issues, lastBrew.brew_method, locale);
			if (advice) {
				lastBrewTip = { issues: issues.map((issue) => getBrewIssueLabel(issue, locale)), advice };
			}
		}
	}

	return (
		<BrewGuideMode
			brewId={brew.id}
			brewName={brew.name}
			brewMethod={formatMethodLabel(brew.brew_method)}
			baseRecipe={baseRecipe}
			details={details}
			locale={locale}
			isSignedIn={Boolean(session)}
			lastBrewTip={lastBrewTip}
		/>
	);
}
