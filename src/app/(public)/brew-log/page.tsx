import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrewLogDeleteButton } from "@/components/brew/brew-log-delete-button";
import { getSessionContext } from "@/lib/auth";
import { formatClock, formatGrams, formatRatio, toPositiveNumber } from "@/lib/brew-guide";
import { getBrewGuideCopy } from "@/lib/brew-guide-copy";
import { groupBrewSessions, repeatFactor, summarizeBrewLog } from "@/lib/brew-log";
import { getBrewAdvice, getBrewIssueLabel, normalizeBrewIssues } from "@/lib/brew-troubleshoot";
import { getServerI18n } from "@/lib/i18n/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "My brew log", robots: { index: false } };

interface BrewSessionRow {
	id: string;
	brew_id: string | null;
	brew_name: string;
	brew_method: string;
	coffee_dose_grams: number | string | null;
	water_grams: number | string | null;
	duration_seconds: number;
	rating: number | null;
	issues: unknown;
	notes: string | null;
	created_at: string;
}

const LOG_COPY = {
	en: {
		brews: "Brews",
		recipes: "Recipes",
		average: "Average rating",
		times: (count: number) => (count === 1 ? "Brewed once" : `Brewed ${count} times`),
		best: "Your best",
		brewAgain: "Brew again",
		repeatBest: "Repeat your best",
		earlier: (count: number) => (count === 1 ? "Show 1 earlier brew" : `Show ${count} earlier brews`),
	},
	id: {
		brews: "Seduhan",
		recipes: "Resep",
		average: "Rata-rata nilai",
		times: (count: number) => `Diseduh ${count} kali`,
		best: "Terbaikmu",
		brewAgain: "Seduh lagi",
		repeatBest: "Ulangi yang terbaik",
		earlier: (count: number) => `Tampilkan ${count} seduhan sebelumnya`,
	},
} as const;

const VISIBLE_SESSIONS = 2;

function Stars({ rating, label }: { rating: number; label: string }) {
	return (
		<span className="text-(--crema)">
			<span aria-hidden="true">
				{"★".repeat(rating)}
				{"☆".repeat(5 - rating)}
			</span>
			<span className="sr-only">
				{rating} {label}
			</span>
		</span>
	);
}

function amounts(item: BrewSessionRow) {
	const dose = toPositiveNumber(item.coffee_dose_grams);
	const water = toPositiveNumber(item.water_grams);
	return [dose ? formatGrams(dose) : null, water ? formatGrams(water) : null, formatRatio(dose, water)].filter(Boolean);
}

export default async function BrewLogPage() {
	const [session, { locale }] = await Promise.all([getSessionContext(), getServerI18n()]);
	if (!session) {
		redirect("/login?next=%2Fbrew-log");
	}

	const copy = getBrewGuideCopy(locale);
	const supabase = await createSupabaseServerClient();
	const { data } = await supabase
		.from("brew_sessions")
		.select(
			"id, brew_id, brew_name, brew_method, coffee_dose_grams, water_grams, duration_seconds, rating, issues, notes, created_at",
		)
		.eq("user_id", session.userId)
		.order("created_at", { ascending: false })
		.limit(100);
	const sessions = (data ?? []) as BrewSessionRow[];
	const groups = groupBrewSessions(sessions);
	const summary = summarizeBrewLog(sessions);

	// Recipes that still exist and that this viewer may open. Only these can be brewed again.
	const brewIds = groups.map((group) => group.brewId).filter((id): id is string => Boolean(id));
	const { data: recipeRows } = brewIds.length
		? await supabase.from("brews").select("id, coffee_dose_grams, water_grams").in("id", brewIds)
		: { data: [] };
	const recipeAmounts = new Map((recipeRows ?? []).map((row) => [row.id as string, row]));
	const text = LOG_COPY[locale];

	const renderSession = (item: BrewSessionRow) => {
		const issues = normalizeBrewIssues(item.issues);
		const advice = getBrewAdvice(issues, item.brew_method, locale);

		return (
			<li key={item.id} className="flex items-start justify-between gap-3 py-3">
				<div className="min-w-0">
					<p className="text-sm text-(--muted)">{formatDate(item.created_at, locale)}</p>
					<p className="mt-0.5 text-sm tabular-nums text-(--espresso)">
						{[formatClock(item.duration_seconds), ...amounts(item)].join(" · ")}
					</p>
					{item.rating ? (
						<p className="mt-0.5 text-sm">
							<Stars rating={item.rating} label={copy.stars} />
						</p>
					) : null}
					{issues.length > 0 ? (
						<div className="mt-2">
							<div className="flex flex-wrap gap-1.5">
								{issues.map((issue) => (
									<span key={issue} className="rounded-full bg-(--sand)/25 px-2.5 py-1 text-xs font-medium text-(--espresso)">
										{getBrewIssueLabel(issue, locale)}
									</span>
								))}
							</div>
							{advice ? (
								<p className="mt-2 text-sm text-(--muted)">
									<strong className="text-(--espresso)">{copy.nextTime}:</strong> {advice}
								</p>
							) : null}
						</div>
					) : null}
					{item.notes ? <p className="mt-1 whitespace-pre-wrap text-sm text-(--muted)">{item.notes}</p> : null}
				</div>
				<BrewLogDeleteButton sessionId={item.id} label={copy.logDelete} />
			</li>
		);
	};

	return (
		<div className="mx-auto max-w-3xl space-y-6">
			<header>
				<h1 className="font-heading text-4xl text-(--espresso)">{copy.logTitle}</h1>
			</header>

			{sessions.length === 0 ? (
				<div className="rounded-3xl border bg-(--surface-elevated) p-6 text-center">
					<p className="text-(--muted)">{copy.logEmpty}</p>
					<Link
						href="/catalog"
						className="mt-4 inline-flex h-11 items-center rounded-full bg-(--espresso) px-5 text-sm font-semibold text-(--surface-elevated)"
					>
						{locale === "id" ? "Cari resep" : "Find a recipe"}
					</Link>
				</div>
			) : (
				<>
					<dl className="grid grid-cols-3 gap-3">
						{[
							[text.brews, String(summary.brews)],
							[text.recipes, String(summary.recipes)],
							[text.average, summary.averageRating ? `${summary.averageRating.toFixed(1)} / 5` : "-"],
						].map(([label, value]) => (
							<div key={label} className="rounded-3xl border bg-(--surface-elevated) p-4">
								<dt className="text-xs text-(--muted)">{label}</dt>
								<dd className="mt-1 font-heading text-2xl tabular-nums text-(--espresso)">{value}</dd>
							</div>
						))}
					</dl>

					<ul className="space-y-4">
						{groups.map((group) => {
							const canBrew = group.brewId !== null && recipeAmounts.has(group.brewId);
							const repeatOf = group.best ?? group.sessions[0];
							const factor = canBrew ? repeatFactor(repeatOf, recipeAmounts.get(group.brewId as string)) : 1;
							const shown = group.sessions.slice(0, VISIBLE_SESSIONS);
							const earlier = group.sessions.slice(VISIBLE_SESSIONS);

							return (
								<li key={group.key} className="rounded-3xl border bg-(--surface-elevated) p-4 sm:p-5">
									<div className="flex flex-wrap items-start justify-between gap-3">
										<div className="min-w-0">
											{canBrew ? (
												<Link href={`/brew/${group.brewId}`} className="font-heading text-xl text-(--espresso) hover:underline">
													{group.name}
												</Link>
											) : (
												<p className="font-heading text-xl text-(--espresso)">{group.name}</p>
											)}
											<p className="text-sm text-(--muted)">
												{[group.sessions[0].brew_method, text.times(group.sessions.length)].join(" · ")}
											</p>
										</div>
										{canBrew ? (
											<Link
												href={`/brew/${group.brewId}/guide${factor === 1 ? "" : `?x=${factor}`}`}
												className="inline-flex h-11 items-center rounded-full bg-(--espresso) px-5 text-sm font-semibold text-(--surface-elevated)"
											>
												{group.best ? text.repeatBest : text.brewAgain}
											</Link>
										) : null}
									</div>

									{group.best?.rating ? (
										<p className="mt-3 rounded-2xl bg-(--crema)/10 px-3 py-2 text-sm tabular-nums text-(--espresso)">
											<span className="font-semibold">{text.best}:</span> <Stars rating={group.best.rating} label={copy.stars} />{" "}
											{amounts(group.best).join(" · ")}
										</p>
									) : null}

									<ul className="mt-2 divide-y">{shown.map(renderSession)}</ul>
									{earlier.length > 0 ? (
										<details className="border-t pt-2">
											<summary className="cursor-pointer py-2 text-sm font-semibold text-(--accent)">
												{text.earlier(earlier.length)}
											</summary>
											<ul className="divide-y">{earlier.map(renderSession)}</ul>
										</details>
									) : null}
								</li>
							);
						})}
					</ul>
				</>
			)}
		</div>
	);
}
