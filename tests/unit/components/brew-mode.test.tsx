import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { vi } from "vitest";
import { BrewMode } from "@/components/brew/brew-mode";
import type { BrewStep } from "@/lib/brew-guide";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: mockPush }),
}));

vi.mock("next/link", () => ({
	default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

const steps: BrewStep[] = [{ kind: "finish", title: "Finish", instruction: "", durationSeconds: 0, waterGrams: null }];

function renderBrewMode(props: Partial<ComponentProps<typeof BrewMode>> = {}) {
	return render(
		<BrewMode
			brewId="brew-id"
			brewName="Morning V60"
			brewMethod="V60"
			coffeeDoseGrams={15}
			waterGrams={250}
			details={[]}
			steps={steps}
			locale="en"
			isSignedIn
			guidePath="/brew/brew-id/guide"
			{...props}
		/>,
	);
}

function finishBrew() {
	fireEvent.click(screen.getByRole("button", { name: "Finish" }));
}

describe("BrewMode troubleshooting", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("shows issue selection and one advice at three stars, then clears it at four", () => {
		renderBrewMode();
		finishBrew();

		expect(screen.queryByText("What was off?")).not.toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "3 stars" }));

		expect(screen.getByText("What was off?")).toBeInTheDocument();
		expect(screen.getByRole("group", { name: "What was off?" })).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Sour" }));
		expect(
			screen.getByText("Grind a little finer next time. Sour usually means the water passed through too fast."),
		).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "4 stars" }));
		expect(screen.queryByText("What was off?")).not.toBeInTheDocument();
		expect(
			screen.queryByText("Grind a little finer next time. Sour usually means the water passed through too fast."),
		).not.toBeInTheDocument();
	});

	it("keeps only the newly added selection when weak and strong are switched", () => {
		renderBrewMode();
		finishBrew();
		fireEvent.click(screen.getByRole("button", { name: "2 stars" }));

		const strong = screen.getByRole("button", { name: "Too strong" });
		const weak = screen.getByRole("button", { name: "Weak or watery" });
		fireEvent.click(strong);
		expect(strong).toHaveAttribute("aria-pressed", "true");
		fireEvent.click(weak);
		expect(weak).toHaveAttribute("aria-pressed", "true");
		expect(strong).toHaveAttribute("aria-pressed", "false");
	});

	it("shows the localized last-brew tip on the first step", () => {
		renderBrewMode({
			lastBrewTip: {
				issues: ["Asam"],
				advice: "Giling sedikit lebih halus lain kali.",
			},
			locale: "id",
		});

		expect(
			screen.getByText(
				(_, element) =>
					element?.tagName === "P" &&
					element.textContent === "Dari seduhan terakhirmu: Asam. Giling sedikit lebih halus lain kali.",
			),
		).toBeInTheDocument();
	});

	it("sends the selected issues when saving a low-rated brew", async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: true });
		vi.stubGlobal("fetch", fetchMock);
		renderBrewMode();
		finishBrew();
		fireEvent.click(screen.getByRole("button", { name: "2 stars" }));
		fireEvent.click(screen.getByRole("button", { name: "Sour" }));
		fireEvent.click(screen.getByRole("button", { name: "Save to my brew log" }));

		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
		const [, request] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		const body = JSON.parse(String(request.body)) as { issues: string[]; rating: number };
		expect(body.issues).toEqual(["sour"]);
		expect(body.rating).toBe(2);
	});

	it("shows the newly saved tip after brewing again", async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: true });
		vi.stubGlobal("fetch", fetchMock);
		renderBrewMode({
			lastBrewTip: {
				issues: ["Bitter"],
				advice: "Grind a little coarser next time.",
			},
		});
		finishBrew();
		fireEvent.click(screen.getByRole("button", { name: "2 stars" }));
		fireEvent.click(screen.getByRole("button", { name: "Sour" }));
		fireEvent.click(screen.getByRole("button", { name: "Save to my brew log" }));
		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

		fireEvent.click(screen.getByRole("button", { name: "Brew again" }));
		await waitFor(() => {
			expect(
				screen.getByText(
					(_, element) =>
						element?.tagName === "P" &&
						element.textContent ===
							"From your last brew: Sour. Grind a little finer next time. Sour usually means the water passed through too fast.",
				),
			).toBeInTheDocument();
		});
		expect(screen.queryByText(/Bitter\. Grind a little coarser/)).not.toBeInTheDocument();
	});

	it("clears the older tip after saving a five-star brew", async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: true });
		vi.stubGlobal("fetch", fetchMock);
		renderBrewMode({
			lastBrewTip: {
				issues: ["Bitter"],
				advice: "Grind a little coarser next time.",
			},
		});
		finishBrew();
		fireEvent.click(screen.getByRole("button", { name: "2 stars" }));
		fireEvent.click(screen.getByRole("button", { name: "Sour" }));
		fireEvent.click(screen.getByRole("button", { name: "5 stars" }));
		fireEvent.click(screen.getByRole("button", { name: "Save to my brew log" }));
		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

		fireEvent.click(screen.getByRole("button", { name: "Brew again" }));
		await waitFor(() => expect(screen.queryByText(/Bitter\. Grind a little coarser/)).not.toBeInTheDocument());
	});

	it("omits issues when saving a rating of four", async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: true });
		vi.stubGlobal("fetch", fetchMock);
		renderBrewMode();
		finishBrew();
		fireEvent.click(screen.getByRole("button", { name: "2 stars" }));
		fireEvent.click(screen.getByRole("button", { name: "Sour" }));
		fireEvent.click(screen.getByRole("button", { name: "4 stars" }));
		fireEvent.click(screen.getByRole("button", { name: "Save to my brew log" }));

		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
		const [, request] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		const body = JSON.parse(String(request.body)) as Record<string, unknown>;
		expect(body).not.toHaveProperty("issues");
	});
});
