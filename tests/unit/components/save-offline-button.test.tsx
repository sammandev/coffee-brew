import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SaveOfflineButton } from "@/components/pwa/save-offline-button";
import { isRecipeSaved, postToServiceWorker } from "@/lib/offline-recipes";

vi.mock("@/lib/offline-recipes", () => ({
	isRecipeSaved: vi.fn(),
	postToServiceWorker: vi.fn(),
}));

const mockIsRecipeSaved = vi.mocked(isRecipeSaved);
const mockPostToServiceWorker = vi.mocked(postToServiceWorker);

function enableOfflineSupport() {
	Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: {} });
	Object.defineProperty(window, "caches", { configurable: true, value: {} });
}

describe("SaveOfflineButton", () => {
	beforeEach(() => {
		enableOfflineSupport();
		mockIsRecipeSaved.mockResolvedValue(false);
		mockPostToServiceWorker.mockReset();
	});

	afterEach(() => {
		Reflect.deleteProperty(navigator, "serviceWorker");
		Reflect.deleteProperty(window, "caches");
	});

	it("shows saving, saved, and remove states", async () => {
		let resolveSave: ((result: { ok: boolean }) => void) | undefined;
		mockPostToServiceWorker.mockImplementationOnce(
			() =>
				new Promise<{ ok: boolean }>((resolve) => {
					resolveSave = resolve;
				}),
		);
		mockPostToServiceWorker.mockResolvedValueOnce({ ok: true });

		render(<SaveOfflineButton brewId="recipe-1" brewName="Test Coffee" locale="en" />);
		const saveButton = await screen.findByRole("button", { name: "Save for offline" });

		fireEvent.click(saveButton);
		expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
		expect(mockPostToServiceWorker).toHaveBeenCalledWith({
			type: "save-recipe",
			id: "recipe-1",
			name: "Test Coffee",
		});

		await act(async () => {
			resolveSave?.({ ok: true });
		});
		expect(await screen.findByRole("status")).toHaveTextContent("Saved for offline");

		fireEvent.click(screen.getByRole("button", { name: "Remove from offline" }));
		await waitFor(() => expect(screen.getByRole("button", { name: "Save for offline" })).toBeInTheDocument());
		expect(mockPostToServiceWorker).toHaveBeenLastCalledWith({ type: "remove-recipe", id: "recipe-1" });
	});

	it("shows the localized failure message when saving fails", async () => {
		mockPostToServiceWorker.mockResolvedValue({ ok: false });
		render(<SaveOfflineButton brewId="recipe-1" brewName="Test Coffee" locale="id" />);

		fireEvent.click(await screen.findByRole("button", { name: "Simpan untuk offline" }));
		expect(await screen.findByRole("alert")).toHaveTextContent("Gagal menyimpan untuk offline. Coba lagi.");
	});

	it("renders nothing when service workers or Cache API are unavailable", () => {
		Reflect.deleteProperty(navigator, "serviceWorker");
		Reflect.deleteProperty(window, "caches");

		const { container } = render(<SaveOfflineButton brewId="recipe-1" brewName="Test Coffee" locale="en" />);
		expect(container).toBeEmptyDOMElement();
	});
});
