import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrewLogDeleteButton } from "@/components/brew/brew-log-delete-button";
import { getSessionContext } from "@/lib/auth";
import { formatClock, formatGrams, formatRatio, toPositiveNumber } from "@/lib/brew-guide";
import { getBrewGuideCopy } from "@/lib/brew-guide-copy";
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
	notes: string | null;
	created_at: string;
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
			"id, brew_id, brew_name, brew_method, coffee_dose_grams, water_grams, duration_seconds, rating, notes, created_at",
		)
		.eq("user_id", session.userId)
		.order("created_at", { ascending: false })
		.limit(100);
	const sessions = (data ?? []) as BrewSessionRow[];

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
				<ul className="space-y-3">
					{sessions.map((item) => {
						const dose = toPositiveNumber(item.coffee_dose_grams);
						const water = toPositiveNumber(item.water_grams);
						const facts = [
							item.brew_method,
							formatClock(item.duration_seconds),
							dose ? formatGrams(dose) : null,
							water ? formatGrams(water) : null,
							formatRatio(dose, water),
						].filter(Boolean);

						return (
							<li key={item.id} className="rounded-3xl border bg-(--surface-elevated) p-4 sm:p-5">
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div className="min-w-0">
										{item.brew_id ? (
											<Link href={`/brew/${item.brew_id}`} className="font-heading text-xl text-(--espresso) hover:underline">
												{item.brew_name}
											</Link>
										) : (
											<p className="font-heading text-xl text-(--espresso)">{item.brew_name}</p>
										)}
										<p className="text-sm text-(--muted)">{formatDate(item.created_at, locale)}</p>
									</div>
									<BrewLogDeleteButton sessionId={item.id} label={copy.logDelete} />
								</div>
								<p className="mt-2 text-sm tabular-nums text-(--espresso)">{facts.join(" · ")}</p>
								{item.rating ? (
									<p className="mt-1 text-sm text-(--crema)">
										<span aria-hidden="true">
											{"★".repeat(item.rating)}
											{"☆".repeat(5 - item.rating)}
										</span>
										<span className="sr-only">
											{item.rating} {copy.stars}
										</span>
									</p>
								) : null}
								{item.notes ? <p className="mt-2 whitespace-pre-wrap text-sm text-(--muted)">{item.notes}</p> : null}
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
