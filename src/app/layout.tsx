import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import Script from "next/script";
import { AppPreferencesProvider } from "@/components/providers/app-preferences-provider";
import { ClearOfflineDataOnAuth } from "@/components/pwa/clear-offline-data-on-auth";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { getServerPreferences } from "@/lib/i18n/server";
import { getSiteSettings } from "@/lib/site-settings";
import { resolveTabIconUrl } from "@/lib/tab-icons";
import "./globals.css";

const fraunces = Fraunces({
	variable: "--font-heading",
	subsets: ["latin"],
});

const manrope = Manrope({
	variable: "--font-body",
	subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
	const settings = await getSiteSettings();
	const baseTitle = settings.tab_title.trim().length > 0 ? settings.tab_title : settings.app_name;
	const tabIconUrl = resolveTabIconUrl(settings.tab_icon_url);

	return {
		title: {
			default: baseTitle,
			template: `%s | ${baseTitle}`,
		},
		description: "Coffee brew recipes, catalog, community, and reviews.",
		manifest: "/manifest.webmanifest",
		icons: {
			icon: tabIconUrl,
			shortcut: tabIconUrl,
			apple: [
				{
					url: "/icons/apple-touch-icon.png",
					sizes: "180x180",
					type: "image/png",
				},
			],
		},
		appleWebApp: {
			capable: true,
			title: "Coffee Brew",
			statusBarStyle: "default",
		},
	};
}

export const viewport: Viewport = {
	themeColor: "#33211a",
};

function getThemeBootstrapScript() {
	return `
(function () {
  function readCookie(name) {
    const item = document.cookie
      .split('; ')
      .find((entry) => entry.startsWith(name + '='));
    return item ? decodeURIComponent(item.split('=')[1]) : null;
  }

  const savedTheme = readCookie('cb_theme');
  const resolved = savedTheme === 'dark' ? 'dark' : 'light';

  document.documentElement.dataset.theme = resolved;
})();`;
}

export default async function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const { locale, themePreference } = await getServerPreferences();

	return (
		<html lang={locale} suppressHydrationWarning>
			<body className={`${fraunces.variable} ${manrope.variable} bg-background text-foreground antialiased`}>
				<Script id="theme-bootstrap" strategy="beforeInteractive">
					{getThemeBootstrapScript()}
				</Script>
				<ServiceWorkerRegister />
				<ClearOfflineDataOnAuth />
				<AppPreferencesProvider initialLocale={locale} initialThemePreference={themePreference}>
					{children}
				</AppPreferencesProvider>
			</body>
		</html>
	);
}
