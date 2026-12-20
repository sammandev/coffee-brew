import Image from "next/image";
import Link from "next/link";
import { resolveLocalizedConfig, resolveLocalizedText } from "@/lib/i18n/localize";
import type { Locale } from "@/lib/i18n/types";
import type { LandingSection } from "@/lib/types";

interface LandingSectionRendererProps {
	section: LandingSection;
	locale: Locale;
	eagerImage?: boolean;
	reverse?: boolean;
}

export function LandingSectionRenderer({
	section,
	locale,
	eagerImage = false,
	reverse = false,
}: LandingSectionRendererProps) {
	const title = resolveLocalizedText(locale, section.title, section.title_id);
	const subtitle = resolveLocalizedText(locale, section.subtitle, section.subtitle_id);
	const body = resolveLocalizedText(locale, section.body, section.body_id);
	const mergedConfig = resolveLocalizedConfig(locale, section.config, section.config_id);

	const ctaText = typeof mergedConfig.ctaText === "string" ? mergedConfig.ctaText : null;
	const ctaLink = typeof mergedConfig.ctaLink === "string" ? mergedConfig.ctaLink : null;
	const assetUrl = typeof mergedConfig.assetUrl === "string" ? mergedConfig.assetUrl : null;
	const assetAlt = typeof mergedConfig.assetAlt === "string" ? mergedConfig.assetAlt : "Coffee visual";

	if (section.section_type === "hero") {
		const id = locale === "id";
		return (
			<section className="grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
				<div>
					<p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-(--surface) px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-(--muted)">
						<span className="inline-block h-1.5 w-1.5 rounded-full bg-(--moss)" />
						{id ? "Panduan seduh langkah demi langkah" : "Step-by-step brew guides"}
					</p>
					<h1 className="font-heading text-[2.5rem] leading-[1.05] tracking-tight text-(--espresso) sm:text-6xl lg:text-[4.25rem]">
						{title}
					</h1>
					{subtitle && <p className="mt-5 max-w-xl text-lg leading-relaxed text-(--muted) sm:text-xl">{subtitle}</p>}
					<div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
						{ctaText && ctaLink && (
							<Link
								href={ctaLink}
								className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-(--espresso) px-7 text-base font-semibold text-(--surface-elevated) shadow-(--shadow-raised) transition hover:opacity-90"
							>
								{ctaText}
								<svg
									xmlns="http://www.w3.org/2000/svg"
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="2"
									strokeLinecap="round"
									strokeLinejoin="round"
									aria-hidden="true"
								>
									<path d="M5 12h14" />
									<path d="m12 5 7 7-7 7" />
								</svg>
							</Link>
						)}
						<Link
							href="#how-it-works"
							className="inline-flex h-13 items-center justify-center rounded-full border bg-(--surface) px-7 text-base font-semibold text-(--espresso) transition hover:bg-(--sand)/25"
						>
							{id ? "Cara kerjanya" : "How it works"}
						</Link>
					</div>
				</div>

				{/* Static preview of Brew mode */}
				<div aria-hidden="true" className="relative mx-auto w-full max-w-sm lg:max-w-md">
					<div className="absolute -inset-4 -z-10 rounded-[3rem] bg-(--crema)/25 blur-2xl" />
					<div className="rounded-[2rem] border bg-(--surface-elevated) p-5 shadow-(--shadow-raised) sm:p-6">
						<div className="flex gap-1.5">
							<span className="h-1.5 flex-1 rounded-full bg-(--moss)" />
							<span className="h-1.5 flex-1 overflow-hidden rounded-full bg-(--sand)/50">
								<span className="block h-full w-3/5 rounded-full bg-(--moss)" />
							</span>
							<span className="h-1.5 flex-1 rounded-full bg-(--sand)/50" />
							<span className="h-1.5 flex-1 rounded-full bg-(--sand)/50" />
						</div>
						<p className="mt-6 text-center text-xs font-semibold uppercase tracking-[0.16em] text-(--moss)">
							{id ? "Langkah 2 dari 4 · Blooming" : "Step 2 of 4 · Bloom"}
						</p>
						<p className="mt-1 text-center font-heading text-7xl tabular-nums tracking-tight text-(--espresso)">0:27</p>
						<p className="mx-auto mt-2 max-w-64 text-center text-sm text-(--muted)">
							{id
								? "Tuang 45 g air melingkar sampai semua bubuk basah."
								: "Pour 45 g of water in circles until all the grounds are wet."}
						</p>
						<div className="mt-5 grid grid-cols-3 gap-2 text-center">
							{[
								[id ? "Kopi" : "Coffee", "15 g"],
								[id ? "Air" : "Water", "45 / 250 g"],
								[id ? "Rasio" : "Ratio", "1:16.7"],
							].map(([label, value]) => (
								<div key={label} className="rounded-2xl bg-(--sand)/20 px-2 py-2.5">
									<p className="text-[0.6875rem] uppercase tracking-wide text-(--muted)">{label}</p>
									<p className="text-sm font-semibold tabular-nums text-(--espresso)">{value}</p>
								</div>
							))}
						</div>
						<div className="mt-5 flex h-12 items-center justify-center rounded-full bg-(--espresso) text-sm font-semibold text-(--surface-elevated)">
							{id ? "Jeda" : "Pause"}
						</div>
					</div>
				</div>
			</section>
		);
	}

	if (section.section_type === "stats") {
		const items = Array.isArray(mergedConfig.items) ? mergedConfig.items : [];
		return (
			<section aria-label={title ?? undefined}>
				<dl className="grid grid-cols-2 overflow-hidden rounded-3xl border bg-(--surface-elevated) shadow-(--shadow-card) lg:grid-cols-4">
					{(items as Array<{ label: string; label_id?: string; value: string }>).map((item) => (
						<div
							key={`${item.label}-${item.value}`}
							className="flex flex-col-reverse border-b border-r px-4 py-5 text-center last:border-r-0 sm:py-7 [&:nth-child(2n)]:border-r-0 [&:nth-last-child(-n+2)]:border-b-0 lg:border-b-0 lg:[&:nth-child(2n)]:border-r lg:last:border-r-0"
						>
							<dt className="mt-1 text-sm text-(--muted)">{locale === "id" && item.label_id ? item.label_id : item.label}</dt>
							<dd className="font-heading text-3xl tracking-tight text-(--espresso) sm:text-4xl">{item.value}</dd>
						</div>
					))}
				</dl>
			</section>
		);
	}

	// Generic section: feature_grid, testimonial, CTA, custom
	return (
		<section className="group grid overflow-hidden rounded-3xl border bg-(--surface-elevated) shadow-(--shadow-card) md:grid-cols-2">
			{assetUrl && (
				<div
					className={`relative h-56 w-full overflow-hidden sm:h-72 md:h-full md:min-h-80 ${reverse ? "md:order-2" : ""}`}
				>
					<Image
						src={assetUrl}
						alt={assetAlt}
						fill
						sizes="(max-width: 768px) 100vw, 640px"
						loading={eagerImage ? "eager" : "lazy"}
						fetchPriority={eagerImage ? "high" : "auto"}
						className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
					/>
				</div>
			)}
			<div className={`flex flex-col justify-center p-6 sm:p-10 ${assetUrl ? "" : "md:col-span-2"}`}>
				<h2 className="font-heading text-3xl tracking-tight text-(--espresso) sm:text-4xl">{title}</h2>
				{subtitle && <p className="mt-3 text-lg text-(--muted)">{subtitle}</p>}
				{body && <p className="mt-3 whitespace-pre-wrap leading-relaxed text-(--foreground)/85">{body}</p>}
				{ctaText && ctaLink && (
					<Link
						href={ctaLink}
						className="mt-6 inline-flex h-11 items-center gap-2 self-start rounded-full border border-(--accent)/60 px-5 text-sm font-semibold text-(--accent) transition hover:bg-(--accent) hover:text-(--surface-elevated)"
					>
						{ctaText}
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="16"
							height="16"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden="true"
						>
							<path d="M5 12h14" />
							<path d="m12 5 7 7-7 7" />
						</svg>
					</Link>
				)}
			</div>
		</section>
	);
}
