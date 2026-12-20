import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { UserProfileMenu } from "@/components/layout/user-profile-menu";

let mockedPathname = "/";
const { mockPostToServiceWorker } = vi.hoisted(() => ({
	mockPostToServiceWorker: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	usePathname: () => mockedPathname,
	useRouter: () => ({
		push: vi.fn(),
		refresh: vi.fn(),
	}),
}));

vi.mock("next/image", () => ({
	default: () => <span data-testid="next-image-mock" />,
}));

vi.mock("@/lib/offline-recipes", () => ({
	postToServiceWorker: mockPostToServiceWorker,
}));

describe("UserProfileMenu", () => {
	beforeEach(() => {
		mockedPathname = "/";
		mockPostToServiceWorker.mockReset();
	});

	it("uses compact rounded rectangle trigger style", () => {
		render(
			<UserProfileMenu
				avatarUrl={null}
				displayName="John Doe"
				email="john@example.com"
				accountRole="user"
				labels={{
					dashboard: "Dashboard",
					profileSettings: "Profile Settings",
					signOut: "Sign Out",
				}}
			/>,
		);

		const trigger = screen.getByRole("button", { name: /John/ });
		expect(trigger).toHaveClass("h-9");
		expect(trigger).toHaveClass("rounded-lg");
	});

	it("closes on outside click and escape", () => {
		render(
			<UserProfileMenu
				avatarUrl={null}
				displayName="John Doe"
				email="john@example.com"
				accountRole="user"
				labels={{
					dashboard: "Dashboard",
					profileSettings: "Profile Settings",
					signOut: "Sign Out",
				}}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: /John/ }));
		expect(screen.getByText("John Doe")).toBeInTheDocument();
		expect(screen.getByText("User")).toBeInTheDocument();

		fireEvent.mouseDown(document.body);
		expect(screen.queryByText("John Doe")).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: /John/ }));
		expect(screen.getByText("John Doe")).toBeInTheDocument();
		fireEvent.keyDown(document, { key: "Escape" });
		expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
	});

	it("closes when pathname changes", () => {
		const { rerender } = render(
			<UserProfileMenu
				avatarUrl={null}
				displayName="John Doe"
				email="john@example.com"
				accountRole="user"
				labels={{
					dashboard: "Dashboard",
					profileSettings: "Profile Settings",
					signOut: "Sign Out",
				}}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: /John/ }));
		expect(screen.getByText("John Doe")).toBeInTheDocument();

		mockedPathname = "/dashboard";
		rerender(
			<UserProfileMenu
				avatarUrl={null}
				displayName="John Doe"
				email="john@example.com"
				accountRole="user"
				labels={{
					dashboard: "Dashboard",
					profileSettings: "Profile Settings",
					signOut: "Sign Out",
				}}
			/>,
		);

		expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
	});

	it("clears offline data only after sign-out succeeds", async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: false });
		vi.stubGlobal("fetch", fetchMock);
		render(
			<UserProfileMenu
				avatarUrl={null}
				displayName="John Doe"
				email="john@example.com"
				accountRole="user"
				labels={{ dashboard: "Dashboard", profileSettings: "Profile Settings", signOut: "Sign Out" }}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: /John/ }));
		fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
		await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/auth/signout", { method: "POST" }));
		expect(mockPostToServiceWorker).not.toHaveBeenCalled();

		fetchMock.mockResolvedValue({ ok: true });
		fireEvent.click(screen.getByRole("button", { name: /John/ }));
		fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
		await waitFor(() => {
			expect(mockPostToServiceWorker).toHaveBeenCalledWith({ type: "clear-user-data" });
		});
	});
});
