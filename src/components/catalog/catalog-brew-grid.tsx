"use client";

import { GitCompare, Heart, MessageSquare, Play, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MethodRecommendationChips } from "@/components/brew/method-recommendation-chips";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { formatMethodLabel } from "@/lib/brew-guide";
import { resolveBrewImageUrl } from "@/lib/brew-images";
import { getMessage } from "@/lib/i18n/messages";
import { cn, formatDate } from "@/lib/utils";

interface CatalogBrewRow {
	bean_process: string | null;
	brew_method: string;
	brewer_name: string;
	brand_roastery: string;
	coffee_beans: string;
	created_at: string;
	id: string;
	image_alt: string | null;
	image_url: string | null;
	name: string;
	rating_avg: number;
	recommended_methods: string[] | null;
	review_total: number;
	tags: string[] | null;
	wishlist_count: number;
}

interface CatalogBrewGridProps {
	brews: CatalogBrewRow[];
	isAuthenticated: boolean;
	locale: "en" | "id";
}

const COMPARE_STORAGE_KEY = "coffee-brew.compare.ids";
const INITIAL_VISIBLE_CARDS = 12;
const LOAD_MORE_STEP = 9;

function toNextParam(value: string) {
	return encodeURIComponent(value);
}

function StarRating({ rating, count, locale }: { rating: number; count: number; locale: "en" | "id" }) {
	return (
		<span className="inline-flex items-center gap-1 text-xs text-(--muted)">
			<Star size={12} className="fill-(--crema) text-(--crema)" />
			{count > 0 ? `${rating.toFixed(1)} (${count})` : getMessage(locale, "catalog.noReviews")}
		</span>
	);
}

export function CatalogBrewGrid({ brews, isAuthenticated, locale }: CatalogBrewGridProps) {
	const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
	const [compareIds, setCompareIds] = useState<string[]>([]);
	const [wishlistBusyId, setWishlistBusyId] = useState<string | null>(null);
	const [feedback, setFeedback] = useState<string | null>(null);
	const [visibleCount, setVisibleCount] = useState(() => Math.min(INITIAL_VISIBLE_CARDS, brews.length));

	const brewNameMap = useMemo(() => new Map(brews.map((brew) => [brew.id, brew.name])), [brews]);

	useEffect(() => {
		try {
			const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
			if (!raw) return;
			const parsed = JSON.parse(raw) as string[];
			if (!Array.isArray(parsed)) return;
			setCompareIds(parsed.filter((value) => typeof value === "string"));
		} catch {
			// no-op
		}
	}, []);

	useEffect(() => {
		try {
			window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(compareIds));
		} catch {
			// no-op
		}
	}, [compareIds]);

	useEffect(() => {
		setVisibleCount(Math.min(INITIAL_VISIBLE_CARDS, brews.length));
	}, [brews.length]);

	useEffect(() => {
		if (!isAuthenticated) return;
		void (async () => {
			const response = await fetch("/api/brews/wishlist", { method: "GET" }).catch(() => null);
			if (!response?.ok) return;
			const body = (await response.json().catch(() => ({}))) as {
				items?: Array<{ brew_id?: string }>;
			};
			const ids = new Set(
				(body.items ?? [])
					.map((item) => (typeof item.brew_id === "string" ? item.brew_id : ""))
					.filter((value) => value.length > 0),
			);
			setWishlistIds(ids);
		})();
	}, [isAuthenticated]);

	function toggleCompare(brewId: string) {
		setFeedback(null);
		setCompareIds((current) => {
			if (current.includes(brewId)) return current.filter((value) => value !== brewId);
			if (current.length >= 3) {
				setFeedback(getMessage(locale, "catalog.maxCompare"));
				return current;
			}
			return [...current, brewId];
		});
	}

	async function toggleWishlist(brewId: string) {
		if (!isAuthenticated) return;
		const alreadySaved = wishlistIds.has(brewId);
		setWishlistBusyId(brewId);
		setFeedback(null);
		const response = await fetch(alreadySaved ? `/api/brews/wishlist/${brewId}` : "/api/brews/wishlist", {
			method: alreadySaved ? "DELETE" : "POST",
			headers: alreadySaved
				? undefined
				: {
						"Content-Type": "application/json",
					},
			body: alreadySaved ? undefined : JSON.stringify({ brewId }),
		}).catch(() => null);
		if (!response?.ok) {
			const body = response ? ((await response.json().catch(() => ({}))) as { error?: string }) : null;
			setFeedback(body?.error ?? getMessage(locale, "catalog.wishlistFail"));
			setWishlistBusyId(null);
			return;
		}

		setWishlistIds((current) => {
			const next = new Set(current);
			if (alreadySaved) next.delete(brewId);
			else next.add(brewId);
			return next;
		});
		setWishlistBusyId(null);
	}

	const compareHref =
		compareIds.length > 0 ? `/catalog/compare?ids=${encodeURIComponent(compareIds.join(","))}` : "/catalog/compare";
	const visibleBrews = useMemo(() => brews.slice(0, visibleCount), [brews, visibleCount]);
	const canLoadMore = visibleCount < brews.length;

	const m = (key: Parameters<typeof getMessage>[1]) => getMessage(locale, key);

	return (
		<div className="space-y-4">
			{feedback ? <p className="text-sm text-(--danger)">{feedback}</p> : null}

			<ul className="grid gap-3 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
				{visibleBrews.map((brew, index) => {
					const isWishlisted = wishlistIds.has(brew.id);
					const inCompare = compareIds.includes(brew.id);
					const discussHref = isAuthenticated
						? `/forum?discussBrewId=${brew.id}`
						: `/login?next=${toNextParam(`/forum?discussBrewId=${brew.id}`)}`;

					return (
						<li key={brew.id}>
							<Card className="group grid h-full grid-cols-[7.5rem_1fr] overflow-hidden p-0 transition-shadow hover:shadow-(--shadow-raised) sm:flex sm:flex-col">
								<div className="relative overflow-hidden">
									<Link href={`/brew/${brew.id}`} className="block h-full" tabIndex={-1} aria-hidden="true">
										<div className="relative h-full min-h-36 w-full overflow-hidden sm:aspect-16/10 sm:h-auto sm:min-h-0">
											<Image
												src={resolveBrewImageUrl(brew.image_url)}
												alt=""
												fill
												sizes="(max-width: 640px) 120px, (max-width: 1280px) 50vw, 33vw"
												loading={index < 3 ? "eager" : "lazy"}
												fetchPriority={index < 3 ? "high" : "auto"}
												className="object-cover transition-transform duration-300 group-hover:scale-105"
											/>
										</div>
									</Link>
									<span className="absolute top-3 left-3 z-10 hidden max-w-[70%] truncate rounded-full bg-(--surface-elevated)/90 px-2.5 py-1 text-xs font-semibold text-(--espresso) shadow-sm backdrop-blur-sm sm:block">
										{formatMethodLabel(brew.brew_method)}
									</span>
									{isAuthenticated ? (
										<button
											type="button"
											onClick={() => void toggleWishlist(brew.id)}
											disabled={wishlistBusyId === brew.id}
											className="absolute top-2 right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-(--surface-elevated)/85 shadow-sm backdrop-blur-sm transition hover:bg-(--surface-elevated) disabled:opacity-50"
											aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
											aria-pressed={isWishlisted}
										>
											<Heart size={16} className={cn(isWishlisted ? "fill-(--danger) text-(--danger)" : "text-(--muted)")} />
										</button>
									) : null}
								</div>

								<div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5 sm:gap-2.5 sm:p-5">
									<div>
										<p className="mb-0.5 truncate text-xs font-semibold uppercase tracking-wide text-(--moss) sm:hidden">
											{formatMethodLabel(brew.brew_method)}
										</p>
										<Link href={`/brew/${brew.id}`} className="hover:underline">
											<CardTitle className="line-clamp-2 text-base leading-snug sm:text-lg">{brew.name}</CardTitle>
										</Link>
										<p className="mt-1 line-clamp-1 text-sm text-(--muted)">
											{[brew.coffee_beans, brew.brand_roastery, brew.bean_process].filter(Boolean).join(" · ")}
										</p>
									</div>

									<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
										<StarRating rating={brew.rating_avg} count={brew.review_total} locale={locale} />
										<span
											className="inline-flex items-center gap-1 text-xs text-(--muted)"
											title={`${brew.wishlist_count} ${m("catalog.favorites")}`}
										>
											<Heart size={12} className={brew.wishlist_count > 0 ? "fill-(--danger) text-(--danger)" : "text-(--sand)"} />
											{brew.wishlist_count}
										</span>
									</div>

									<div className="hidden sm:block">
										<MethodRecommendationChips locale={locale} methods={brew.recommended_methods ?? []} />
									</div>

									{Array.isArray(brew.tags) && brew.tags.length > 0 ? (
										<div className="hidden flex-wrap gap-1.5 sm:flex">
											{brew.tags.slice(0, 4).map((tag) => (
												<Link
													key={`${brew.id}-${tag}`}
													href={`/catalog?tag=${toNextParam(tag)}`}
													className="rounded-full bg-(--sand)/25 px-2.5 py-1 text-xs font-medium text-(--muted) transition hover:bg-(--sand)/45"
												>
													#{tag}
												</Link>
											))}
										</div>
									) : null}

									<p className="mt-auto hidden pt-1 text-xs text-(--muted) sm:block">
										{m("catalog.by")} {brew.brewer_name} · {formatDate(brew.created_at, locale)}
									</p>

									<div className="mt-auto flex flex-wrap items-center gap-2 sm:mt-0 sm:border-t sm:pt-3">
										<Link
											href={`/brew/${brew.id}/guide`}
											className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-(--espresso) px-4 text-sm font-semibold text-(--surface-elevated) transition hover:opacity-90"
										>
											<Play size={13} className="fill-current" aria-hidden="true" />
											{locale === "id" ? "Seduh" : "Brew"}
										</Link>
										<Link
											href={discussHref}
											className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-(--muted) transition hover:bg-(--sand)/25"
											aria-label={`${m("catalog.discuss")}: ${brew.name}`}
											title={m("catalog.discuss")}
										>
											<MessageSquare size={15} />
										</Link>
										<button
											type="button"
											onClick={() => toggleCompare(brew.id)}
											className={cn(
												"inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition",
												inCompare ? "border-(--accent) bg-(--accent)/15 text-(--accent)" : "text-(--muted) hover:bg-(--sand)/25",
											)}
											aria-label={`${inCompare ? "Remove from compare" : "Add to compare"}: ${brew.name}`}
											aria-pressed={inCompare}
											title={inCompare ? m("catalog.selected") : m("catalog.compare")}
										>
											<GitCompare size={15} />
										</button>
									</div>
								</div>
							</Card>
						</li>
					);
				})}
			</ul>

			{brews.length > INITIAL_VISIBLE_CARDS ? (
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-(--surface-elevated) p-4">
					<p className="text-sm text-(--muted)">
						{locale === "id"
							? `Menampilkan ${visibleBrews.length} dari ${brews.length} brew.`
							: `Showing ${visibleBrews.length} of ${brews.length} brews.`}
					</p>
					{canLoadMore ? (
						<Button
							type="button"
							variant="outline"
							onClick={() => setVisibleCount((current) => Math.min(current + LOAD_MORE_STEP, brews.length))}
						>
							{locale === "id" ? "Muat lebih banyak" : "Load More"}
						</Button>
					) : null}
				</div>
			) : null}

			{/* Compare Tray */}
			{compareIds.length > 0 ? (
				<div className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-40 lg:bottom-3 mx-auto max-w-4xl rounded-2xl border bg-(--surface-elevated)/95 p-4 shadow-xl backdrop-blur md:inset-x-6">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div className="flex items-center gap-2">
							<span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-(--accent)/15 text-xs font-bold text-(--accent)">
								{compareIds.length}
							</span>
							<p className="text-sm font-medium text-(--espresso)">{m("catalog.compareTray")}</p>
							<p className="hidden text-sm text-(--muted) sm:block">
								{compareIds.map((id) => brewNameMap.get(id) ?? id.slice(0, 8)).join(", ")}
							</p>
						</div>
						<div className="flex items-center gap-2">
							<Button
								type="button"
								size="sm"
								variant="ghost"
								onClick={() => setCompareIds([])}
								aria-label={locale === "id" ? "Kosongkan compare tray" : "Clear compare tray"}
							>
								{m("catalog.clearCompare")}
							</Button>
							<Link href={compareHref}>
								<Button type="button" size="sm" disabled={compareIds.length < 2}>
									<GitCompare size={14} />
									{m("catalog.compareAction")}
								</Button>
							</Link>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
}
