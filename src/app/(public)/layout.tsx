import { OfflineBanner } from "@/components/pwa/offline-banner";
import { SiteShell } from "@/components/layout/site-shell";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
	return (
		<SiteShell>
			<OfflineBanner />
			{children}
		</SiteShell>
	);
}
