import Link from "next/link";
import { requireRole } from "@/components/auth-guard";
import { GuideCompletenessHint } from "@/components/brew/guide-completeness-hint";
import { ForumBreadcrumbs } from "@/components/forum/forum-breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { formatMethodLabel, missingGuideParts, toPositiveNumber } from "@/lib/brew-guide";
import { getServerI18n } from "@/lib/i18n/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export default async function MePage() {
	const [session, { locale, t }, supabase] = await Promise.all([
		requireRole({ exactRole: "user", onUnauthorized: "forbidden" }),
		getServerI18n(),
		createSupabaseServerClient(),
	]);

	const { data: brews } = await supabase
		.from("brews")
		.select("id, name, status, brew_method, updated_at, coffee_dose_grams, water_grams")
		.eq("owner_id", session.userId)
		.order("updated_at", { ascending: false })
		.limit(20);
	const brewIds = (brews ?? []).map((brew) => brew.id);
	const { data: stepRows } = brewIds.length
		? await supabase.from("brew_steps").select("brew_id").in("brew_id", brewIds)
		: { data: [] };
	const stepCounts = new Map<string, number>();
	for (const row of stepRows ?? []) stepCounts.set(row.brew_id, (stepCounts.get(row.brew_id) ?? 0) + 1);

	return (
		<div className="space-y-6">
			<ForumBreadcrumbs
				items={[{ href: "/", label: t("nav.home") }, { label: locale === "id" ? "Dashboard Saya" : "My Dashboard" }]}
			/>

			<header className="flex flex-wrap items-center justify-between gap-4">
				<div>
					<Badge>{t("nav.dashboard")}</Badge>
					<h1 className="mt-2 font-heading text-4xl text-(--espresso)">{t("dashboard.title")}</h1>
				</div>
				<div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
					<Link
						href="/me/collections"
						className="inline-flex h-11 items-center justify-center rounded-full border bg-(--surface-elevated) px-4 text-center text-sm font-semibold transition hover:bg-(--sand)/25"
					>
						{locale === "id" ? "Koleksi" : "Collections"}
					</Link>
					<Link
						href="/brew-log"
						className="inline-flex h-11 items-center justify-center rounded-full border bg-(--surface-elevated) px-4 text-center text-sm font-semibold transition hover:bg-(--sand)/25"
					>
						{locale === "id" ? "Catatan Seduh" : "Brew Log"}
					</Link>
					<Link
						href="/me/profile"
						className="inline-flex h-11 items-center justify-center rounded-full border bg-(--surface-elevated) px-4 text-center text-sm font-semibold transition hover:bg-(--sand)/25"
					>
						{t("dashboard.profile")}
					</Link>
					<Link
						href="/me/brews/new"
						className="col-span-3 inline-flex h-11 items-center justify-center rounded-full bg-(--espresso) px-5 text-center text-sm font-semibold text-(--surface-elevated) transition hover:opacity-90 sm:order-last"
					>
						{t("dashboard.newBrew")}
					</Link>
				</div>
			</header>

			{brews?.length ? (
				<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
					{brews.map((brew) => (
						<Card key={brew.id}>
							<CardTitle>{brew.name}</CardTitle>
							<CardDescription className="mt-1">{formatMethodLabel(brew.brew_method)}</CardDescription>
							<p className="mt-3 text-sm text-(--muted)">Status: {brew.status}</p>
							<p className="text-xs text-(--muted)">
								{locale === "id" ? "Diperbarui" : "Updated"} {formatDate(brew.updated_at, locale)}
							</p>
							<GuideCompletenessHint
								className="mt-3"
								editHref={`/me/brews/${brew.id}/edit`}
								locale={locale}
								missing={missingGuideParts({
									coffeeDoseGrams: toPositiveNumber(brew.coffee_dose_grams),
									waterGrams: toPositiveNumber(brew.water_grams),
									stepCount: stepCounts.get(brew.id) ?? 0,
								})}
							/>
							<div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-(--accent)">
								<Link href={`/me/brews/${brew.id}/edit`} className="underline">
									{locale === "id" ? "Ubah Racikan" : "Edit Brew"}
								</Link>
								<Link href={`/brew/${brew.id}`} className="underline">
									{brew.status === "published"
										? locale === "id"
											? "Lihat"
											: "View"
										: locale === "id"
											? "Pratinjau"
											: "Preview"}
								</Link>
								<Link href={`/brew/${brew.id}/guide`} className="underline">
									{locale === "id" ? "Seduh" : "Brew"}
								</Link>
							</div>
						</Card>
					))}
				</div>
			) : (
				<Card>
					<CardTitle>{locale === "id" ? "Belum ada racikan" : "No brews yet"}</CardTitle>
					<CardDescription className="mt-2">
						{locale === "id"
							? "Buat resep pertamamu untuk mengisi dashboard."
							: "Create your first recipe to populate your dashboard."}
					</CardDescription>
					<Link
						href="/me/brews/new"
						className="mt-4 inline-flex h-11 items-center justify-center rounded-full bg-(--espresso) px-5 text-sm font-semibold text-(--surface-elevated) transition hover:opacity-90"
					>
						{t("dashboard.newBrew")}
					</Link>
				</Card>
			)}
		</div>
	);
}
