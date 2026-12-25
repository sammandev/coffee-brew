import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import BrewGuidePage from "@/app/(public)/brew/[id]/guide/page";
import BrewLogPage from "@/app/(public)/brew-log/page";
import { BrewGuidePanel } from "@/components/brew/brew-guide-panel";
import { repeatFactor } from "@/lib/brew-log";

const base = { coffee_dose_grams: 15, water_grams: 250 };
const recipeId = "recipe-1";
const guidePath = `/brew/${recipeId}/guide`;

const auth = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/lib/auth", () => ({
	getSessionContext: async () => (auth.signedIn ? { userId: "user-1", role: "user", status: "active" } : null),
}));
vi.mock("@/lib/i18n/server", () => ({ getServerI18n: async () => ({ locale: "en" }) }));
vi.mock("@/lib/queries", () => ({
	getBrewDetail: async () => ({
		brew: {
			id: recipeId,
			name: "Morning V60",
			brew_method: "V60",
			brew_time_seconds: 180,
			status: "published",
			temperature: 93,
			temperature_unit: "C",
			grind_size: "Medium",
			...base,
		},
		steps: [
			{ position: 0, kind: "prep", title: "Prepare", instruction: "", duration_seconds: 0, water_grams: null },
			{ position: 1, kind: "bloom", title: "Bloom", instruction: "", duration_seconds: 45, water_grams: 45 },
			{ position: 2, kind: "pour", title: "First pour", instruction: "", duration_seconds: 60, water_grams: 105 },
			{ position: 3, kind: "pour", title: "Last pour", instruction: "", duration_seconds: 75, water_grams: 100 },
		],
	}),
}));
vi.mock("@/lib/supabase/server", () => ({
	createSupabaseServerClient: async () => ({
		from: (table: string) => ({
			select: () => ({
				in: async () => ({ data: [{ id: recipeId, ...base }] }),
				eq: () => ({
					eq: () => ({
						order: () => ({
							limit: () => ({ maybeSingle: async () => ({ data: null }) }),
						}),
					}),
					order: () => ({
						limit: async () => ({
							data:
								table === "brew_sessions"
									? [
											{
												id: "latest",
												brew_id: recipeId,
												brew_name: "Morning V60",
												brew_method: "V60",
												coffee_dose_grams: 15,
												water_grams: 250,
												duration_seconds: 180,
												rating: 3,
												issues: [],
												notes: null,
												created_at: "2026-12-21T00:00:00Z",
											},
											{
												id: "best",
												brew_id: recipeId,
												brew_name: "Morning V60",
												brew_method: "V60",
												coffee_dose_grams: 22.5,
												water_grams: 375,
												duration_seconds: 180,
												rating: 5,
												issues: [],
												notes: null,
												created_at: "2026-12-20T00:00:00Z",
											},
										]
									: [],
						}),
					}),
				}),
			}),
		}),
	}),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({
	default: ({ href, children, ...props }: React.ComponentProps<"a">) => (
		<a href={href} data-next-link="" {...props}>
			{children}
		</a>
	),
}));

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(async () => {
	if (root) await act(async () => root?.unmount());
	container?.remove();
	root = undefined;
	container = undefined;
	window.history.replaceState(null, "", "/");
	auth.signedIn = false;
	window.sessionStorage.clear();
	vi.unstubAllGlobals();
});

async function hydrateCachedGuide(requestedUrl: string, cachedX?: string) {
	// This is the actual server page, rendered as if saved on a different URL.
	const cached = await BrewGuidePage({
		params: Promise.resolve({ id: recipeId }),
		searchParams: Promise.resolve({ x: cachedX }),
	});
	const html = renderToString(cached);
	const host = document.createElement("div");
	container = host;
	document.body.appendChild(host);
	host.innerHTML = html;
	expect(within(host).getByRole("status")).toHaveTextContent("Loading brew guide");
	expect(within(host).queryByRole("button", { name: "Next step" })).not.toBeInTheDocument();
	window.history.replaceState(null, "", requestedUrl);
	const onRecoverableError = vi.fn();
	await act(async () => {
		root = hydrateRoot(host, cached, { onRecoverableError });
	});
	expect(onRecoverableError).not.toHaveBeenCalled();
	return within(host);
}

describe("hydrating a saved guide at a different URL", () => {
	const repeat = repeatFactor({ coffee_dose_grams: 22.5, water_grams: 375 }, base);
	it.each([
		["1x", "", 15, 250, 45, 105, 100],
		["2x", "?x=2", 30, 500, 90, 210, 200],
		["custom 17 g", `?x=${17 / 15}`, 17, 283, 51, 119, 113],
		["Repeat your best", `?x=${repeat}`, 22.5, 375, 67.5, 157.5, 150],
	] as const)(
		"shows the requested %s amounts and cumulative pours",
		async (_name, search, dose, water, bloom, first, last) => {
			const guide = await hydrateCachedGuide(guidePath + search);
			expect(guide.getByText(`Coffee ${dose} g`)).toBeInTheDocument();
			expect(guide.getByText(`Water ${water} g`)).toBeInTheDocument();
			expect(guide.getByText("93°C")).toBeInTheDocument();
			fireEvent.click(guide.getByRole("button", { name: "Next step" }));
			expect(guide.getByText(`+${bloom} g`)).toBeInTheDocument();
			expect(guide.getByRole("timer")).toHaveTextContent("0:45");
			fireEvent.click(guide.getByRole("button", { name: "Skip" }));
			expect(guide.getByText(`+${first} g`)).toBeInTheDocument();
			fireEvent.click(guide.getByRole("button", { name: "Skip" }));
			expect(guide.getByText(`+${last} g`)).toBeInTheDocument();
			expect(guide.getByText(`${water} g`, { exact: true })).toBeInTheDocument();
			fireEvent.click(guide.getByRole("button", { name: "Finish" }));
			expect(screen.getByRole("link", { name: /Log in to save/ })).toHaveAttribute(
				"href",
				`/login?next=${encodeURIComponent(guidePath + search)}`,
			);
		},
	);

	it("does not multiply a previously scaled page a second time", async () => {
		const guide = await hydrateCachedGuide(`${guidePath}?x=2`, "3");
		expect(guide.getByText("Coffee 30 g")).toBeInTheDocument();
		expect(guide.getByText("Water 500 g")).toBeInTheDocument();
	});

	it("clamps an unsupported factor with the same rules as the recipe preview", async () => {
		const guide = await hydrateCachedGuide(`${guidePath}?x=100`);
		expect(guide.getByText("Coffee 300 g")).toBeInTheDocument();
		expect(guide.getByText("Water 5000 g")).toBeInTheDocument();
	});
	it("uses the custom dose selected in the real preview via a document link", async () => {
		const preview = render(
			<BrewGuidePanel
				brewId={recipeId}
				brewMethod="V60"
				brewTimeSeconds={180}
				coffeeDoseGrams={15}
				waterGrams={250}
				yieldServings={1}
				storedSteps={[]}
				locale="en"
			/>,
		);
		fireEvent.click(preview.getByRole("button", { name: "2×" }));
		const start = preview.getByRole("link", { name: "Start brewing" });
		expect(start).toHaveAttribute("href", `${guidePath}?x=2`);
		expect(start).not.toHaveAttribute("data-next-link");
		fireEvent.change(preview.getByLabelText("Custom coffee dose (g)"), { target: { value: "17" } });
		const href = start.getAttribute("href");
		expect(href).toBe(`${guidePath}?x=${17 / 15}`);
		preview.unmount();
		const guide = await hydrateCachedGuide(href ?? "");
		expect(guide.getByText("Coffee 17 g")).toBeInTheDocument();
		expect(guide.getByText("Water 283 g")).toBeInTheDocument();
	});

	it("opens Repeat your best using the best session, then saves the actual scaled dose and water", async () => {
		auth.signedIn = true;
		const log = render(await BrewLogPage());
		const repeatLink = log.getByRole("link", { name: "Repeat your best" });
		expect(repeatLink).not.toHaveAttribute("data-next-link");
		const href = repeatLink.getAttribute("href");
		expect(href).toBe(`${guidePath}?x=1.5`);
		log.unmount();

		const fetchMock = vi.fn().mockResolvedValue({ ok: true });
		vi.stubGlobal("fetch", fetchMock);
		const guide = await hydrateCachedGuide(href ?? "");
		expect(guide.getByText("Coffee 22.5 g")).toBeInTheDocument();
		expect(guide.getByText("Water 375 g")).toBeInTheDocument();
		fireEvent.click(guide.getByRole("button", { name: "Next step" }));
		fireEvent.click(guide.getByRole("button", { name: "Skip" }));
		fireEvent.click(guide.getByRole("button", { name: "Skip" }));
		fireEvent.click(guide.getByRole("button", { name: "Finish" }));
		fireEvent.click(guide.getByRole("button", { name: "Save to my brew log" }));
		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
		const [url, request] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe("/api/brews/sessions");
		expect(JSON.parse(String(request.body))).toMatchObject({ coffeeDoseGrams: 22.5, waterGrams: 375 });
	});

	it.each(["?x=NaN", "?x=-2", "?x=Infinity", "?x=", "?x=0"])("uses 1x for invalid scale %s", async (search) => {
		const guide = await hydrateCachedGuide(guidePath + search);
		expect(guide.getByText("Coffee 15 g")).toBeInTheDocument();
		expect(guide.getByText("Water 250 g")).toBeInTheDocument();
	});
});
