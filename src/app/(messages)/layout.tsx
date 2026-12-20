import { SiteHeader } from "@/components/layout/site-header";
import { SHELL_BACKGROUND } from "@/components/layout/site-shell";

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
	return (
		<div className={SHELL_BACKGROUND}>
			<SiteHeader />
			<main className="mx-auto flex min-h-[calc(100dvh-4.5rem)] w-full max-w-7xl flex-1 px-2 py-3 sm:px-4 sm:py-4 lg:px-6">
				{children}
			</main>
		</div>
	);
}
