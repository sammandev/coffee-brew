import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export const SHELL_BACKGROUND =
	"relative flex min-h-dvh flex-col bg-[radial-gradient(60rem_30rem_at_50%_-10rem,color-mix(in_oklab,var(--crema)_16%,transparent),transparent)] text-foreground";

export function SiteShell({ children }: { children: React.ReactNode }) {
	return (
		<div className={SHELL_BACKGROUND}>
			<a
				href="#main"
				className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-(--espresso) focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-(--surface-elevated)"
			>
				Skip to content
			</a>
			<SiteHeader tabBar />
			<main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
				{children}
			</main>
			<SiteFooter />
		</div>
	);
}
