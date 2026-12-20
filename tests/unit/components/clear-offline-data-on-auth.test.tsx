import { render, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { ClearOfflineDataOnAuth } from "@/components/pwa/clear-offline-data-on-auth";
import { OFFLINE_DATA_CLEAR_COOKIE } from "@/lib/offline-auth-cookie";

const { mockPostToServiceWorker } = vi.hoisted(() => ({
	mockPostToServiceWorker: vi.fn(),
}));

vi.mock("@/lib/offline-recipes", () => ({
	postToServiceWorker: mockPostToServiceWorker,
}));

describe("ClearOfflineDataOnAuth", () => {
	beforeEach(() => {
		mockPostToServiceWorker.mockReset();
		// biome-ignore lint/suspicious/noDocumentCookie: Set the auth callback marker for this component test.
		document.cookie = `${OFFLINE_DATA_CLEAR_COOKIE}=; path=/; max-age=0`;
	});

	it("clears offline user data when the auth callback marker is present", async () => {
		// biome-ignore lint/suspicious/noDocumentCookie: Set the auth callback marker for this component test.
		document.cookie = `${OFFLINE_DATA_CLEAR_COOKIE}=1; path=/`;

		render(<ClearOfflineDataOnAuth />);

		await waitFor(() => {
			expect(mockPostToServiceWorker).toHaveBeenCalledWith({ type: "clear-user-data" });
		});
		expect(document.cookie).not.toContain(`${OFFLINE_DATA_CLEAR_COOKIE}=1`);
	});
});
