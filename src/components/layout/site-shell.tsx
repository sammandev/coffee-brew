import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getSessionContext } from "@/lib/auth";

export const SHELL_BACKGROUND =
	"relative min-h-dvh bg-[radial-gradient(60rem_30rem_at_50%_-10rem,color-mix(in_oklab,var(--crema)_16%,transparent),transparent)] text-foreground";

export async function SiteShell({ children }: { children: React.ReactNode }) {
	const session = await getSessionContext();

	return (
		<div className={SHELL_BACKGROUND}>
			<a
				href="#main"
				className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-(--espresso) focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-(--surface-elevated)"
			>
				Skip to content
			</a>
			<SiteHeader />
			<main id="main" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
				{children}
			</main>
			<SiteFooter />
			<MobileTabBar
				isAuthenticated={Boolean(session)}
				accountHref={session && session.role !== "user" ? "/dashboard" : "/me"}
			/>
		</div>
	);
}
