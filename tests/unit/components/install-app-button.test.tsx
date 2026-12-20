import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InstallAppButton } from "@/components/pwa/install-app-button";

function setMatchMedia(matches: boolean) {
	Object.defineProperty(window, "matchMedia", {
		configurable: true,
		value: vi.fn(() => ({ matches })),
	});
}

function setUserAgent(userAgent: string) {
	Object.defineProperty(navigator, "userAgent", { configurable: true, value: userAgent });
}

describe("InstallAppButton", () => {
	afterEach(() => {
		Reflect.deleteProperty(window, "matchMedia");
		Reflect.deleteProperty(navigator, "standalone");
	});

	it("prompts installation after beforeinstallprompt", async () => {
		setMatchMedia(false);
		setUserAgent("Mozilla/5.0 Chrome/126.0.0.0 Safari/537.36");
		const prompt = vi.fn().mockResolvedValue(undefined);
		const userChoice = Promise.resolve({ outcome: "accepted" as const, platform: "web" });

		render(<InstallAppButton locale="en" />);
		const event = new Event("beforeinstallprompt", { cancelable: true });
		Object.defineProperties(event, {
			prompt: { value: prompt },
			userChoice: { value: userChoice },
		});
		act(() => window.dispatchEvent(event));

		expect(event.defaultPrevented).toBe(true);
		fireEvent.click(await screen.findByRole("button", { name: "Install app" }));
		await waitFor(() => expect(prompt).toHaveBeenCalledOnce());
	});

	it("shows the iOS Safari home screen hint", async () => {
		setMatchMedia(false);
		setUserAgent(
			"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
		);

		render(<InstallAppButton locale="id" />);
		expect(await screen.findByText("Di iPhone, ketuk Bagikan lalu Tambahkan ke Layar Utama.")).toBeInTheDocument();
	});

	it("renders nothing when already standalone", async () => {
		setMatchMedia(true);
		setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1");

		const { container } = render(<InstallAppButton locale="en" />);
		await waitFor(() => expect(container).toBeEmptyDOMElement());
	});

	it("renders nothing when navigator reports standalone mode", async () => {
		setMatchMedia(false);
		setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1");
		Object.defineProperty(navigator, "standalone", { configurable: true, value: true });

		const { container } = render(<InstallAppButton locale="en" />);
		await waitFor(() => expect(container).toBeEmptyDOMElement());
	});
});
