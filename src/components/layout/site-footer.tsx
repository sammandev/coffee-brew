import Image from "next/image";
import Link from "next/link";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { getServerI18n } from "@/lib/i18n/server";
import { getSiteSettings } from "@/lib/site-settings";

export async function SiteFooter() {
	const [{ locale, t }, settings] = await Promise.all([getServerI18n(), getSiteSettings()]);

	const year = new Date().getFullYear();
	const footerLinks = settings.footer_links.filter((link) => link.is_visible);
	const grouped = {
		sitemap: footerLinks.filter((link) => link.group === "sitemap"),
		community: footerLinks.filter((link) => link.group === "community"),
		support: footerLinks.filter((link) => link.group === "support"),
	};

	return (
		<footer className="mt-8 border-t bg-(--surface) pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
			<div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
				<div className="col-span-2 max-w-sm space-y-2 sm:col-span-3 lg:col-span-1">
					<div className="flex items-center gap-2">
						<Image src="/coffee-brew-mark.svg" alt={settings.app_name} width={26} height={26} />
						<p className="font-heading text-2xl text-(--espresso)">{settings.app_name}</p>
					</div>
					<p className="text-(--muted)">{locale === "id" ? settings.footer_tagline_id : settings.footer_tagline_en}</p>
					<p className="text-(--muted)">
						{locale === "id" ? settings.footer_description_id : settings.footer_description_en}
					</p>
					<InstallAppButton locale={locale} />
				</div>

				<div>
					<h3 className="mb-2 font-semibold text-(--espresso)">{t("footer.sitemap")}</h3>
					<ul className="space-y-2 text-(--muted)">
						{grouped.sitemap.map((link) => (
							<li key={`${link.group}-${link.href}`}>
								<Link href={link.href} className="inline-block py-0.5 hover:text-(--espresso) hover:underline">
									{locale === "id" ? link.label_id : link.label_en}
								</Link>
							</li>
						))}
					</ul>
				</div>

				<div>
					<h3 className="mb-2 font-semibold text-(--espresso)">{t("footer.community")}</h3>
					<ul className="space-y-2 text-(--muted)">
						{grouped.community.map((link) => (
							<li key={`${link.group}-${link.href}`}>
								<Link href={link.href} className="inline-block py-0.5 hover:text-(--espresso) hover:underline">
									{locale === "id" ? link.label_id : link.label_en}
								</Link>
							</li>
						))}
					</ul>
				</div>

				<div>
					<h3 className="mb-2 font-semibold text-(--espresso)">{t("footer.support")}</h3>
					<ul className="space-y-2 text-(--muted)">
						{grouped.support.map((link) => (
							<li key={`${link.group}-${link.href}`}>
								<Link href={link.href} className="inline-block py-0.5 hover:text-(--espresso) hover:underline">
									{locale === "id" ? link.label_id : link.label_en}
								</Link>
							</li>
						))}
					</ul>
				</div>
			</div>
			<div className="border-t px-4 py-4 text-center text-xs text-(--muted) sm:px-6 lg:px-8">
				© {year} {settings.app_name}. {t("footer.rights")}
			</div>
		</footer>
	);
}
