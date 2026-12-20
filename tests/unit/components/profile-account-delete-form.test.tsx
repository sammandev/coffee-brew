import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { ProfileAccountDeleteForm } from "@/components/forms/profile-account-delete-form";

const { mockPostToServiceWorker } = vi.hoisted(() => ({
	mockPostToServiceWorker: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({
		push: vi.fn(),
		refresh: vi.fn(),
	}),
}));

vi.mock("@/components/providers/app-preferences-provider", () => ({
	useAppPreferences: () => ({
		t: (key: string) => key,
	}),
}));

vi.mock("@/components/ui/delete-modal", () => ({
	DeleteModal: ({ open, onConfirm }: { open: boolean; onConfirm: () => void }) =>
		open ? (
			<button type="button" onClick={onConfirm}>
				Confirm deletion
			</button>
		) : null,
}));

vi.mock("@/lib/offline-recipes", () => ({
	postToServiceWorker: mockPostToServiceWorker,
}));

describe("ProfileAccountDeleteForm", () => {
	beforeEach(() => {
		mockPostToServiceWorker.mockReset();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	async function confirmDeletion() {
		render(<ProfileAccountDeleteForm accountRole="user" email="brew@example.com" />);
		fireEvent.change(screen.getByLabelText("auth.deleteAccountConfirmEmail"), {
			target: { value: "brew@example.com" },
		});
		fireEvent.click(screen.getByRole("button", { name: "auth.deleteAccountAction" }));
		fireEvent.click(screen.getByRole("button", { name: "Confirm deletion" }));
	}

	it("does not clear offline data when sign-out fails", async () => {
		const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false });
		vi.stubGlobal("fetch", fetchMock);

		await confirmDeletion();

		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
		expect(mockPostToServiceWorker).not.toHaveBeenCalled();
	});

	it("clears offline data after sign-out succeeds", async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: true });
		vi.stubGlobal("fetch", fetchMock);

		await confirmDeletion();

		await waitFor(() => {
			expect(mockPostToServiceWorker).toHaveBeenCalledWith({ type: "clear-user-data" });
		});
	});
});
