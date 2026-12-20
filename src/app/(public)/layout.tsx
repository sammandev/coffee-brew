import { SiteShell } from "@/components/layout/site-shell";
import { OfflineBanner } from "@/components/pwa/offline-banner";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
	return (
		<SiteShell>
			<OfflineBanner />
			{children}
		</SiteShell>
	);
}
