import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { OfflineBanner } from "@/components/pwa/offline-banner";

let mockLocale: "en" | "id" = "en";

vi.mock("@/components/providers/app-preferences-provider", () => ({
	useAppPreferences: () => ({ locale: mockLocale }),
}));

describe("OfflineBanner", () => {
	const originalOnLine = navigator.onLine;

	beforeEach(() => {
		mockLocale = "en";
		Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
	});

	afterEach(() => {
		Object.defineProperty(navigator, "onLine", { configurable: true, value: originalOnLine });
	});

	it("shows the saved recipes link only while offline", () => {
		render(<OfflineBanner />);

		expect(screen.queryByText("You are offline.")).not.toBeInTheDocument();

		Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
		fireEvent(window, new Event("offline"));

		expect(screen.getByText("You are offline.")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "See saved recipes" })).toHaveAttribute("href", "/offline");

		Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
		fireEvent(window, new Event("online"));

		expect(screen.queryByText("You are offline.")).not.toBeInTheDocument();
	});

	it("uses Indonesian copy", () => {
		mockLocale = "id";
		Object.defineProperty(navigator, "onLine", { configurable: true, value: false });

		render(<OfflineBanner />);
		fireEvent(window, new Event("offline"));

		expect(screen.getByText("Kamu sedang offline.")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Lihat resep tersimpan" })).toHaveAttribute("href", "/offline");
	});
});
