import type { Metadata } from "next";
import { OfflinePageContent } from "@/components/pwa/offline-page-content";

export const metadata: Metadata = {
	robots: {
		index: false,
		follow: false,
	},
};

export default function OfflinePage() {
	return <OfflinePageContent />;
}
