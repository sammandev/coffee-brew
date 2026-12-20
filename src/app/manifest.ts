import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: "Coffee Brew",
		short_name: "Coffee Brew",
		description: "Brew coffee step by step with guided recipes.",
		start_url: "/",
		scope: "/",
		display: "standalone",
		background_color: "#faf6f0",
		theme_color: "#33211a",
		shortcuts: [{ name: "Saved recipes", url: "/offline" }],
		icons: [
			{
				src: "/icons/icon-192.png",
				sizes: "192x192",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/icons/icon-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/icons/icon-maskable-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "maskable",
			},
		],
	};
}
