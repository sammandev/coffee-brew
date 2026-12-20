import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";
import { SignupForm } from "@/components/forms/signup-form";

const PREPARED_CALLBACK_URL = "https://app.test/api/auth/callback?state=prepared";
const mockRefresh = vi.fn();
const mockPush = vi.fn();
const mockSignUp = vi.fn();
const mockSignInWithOAuth = vi.fn();
const { mockPostToServiceWorker } = vi.hoisted(() => ({
	mockPostToServiceWorker: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({
		refresh: mockRefresh,
		push: mockPush,
	}),
}));

vi.mock("@/lib/supabase/browser", () => ({
	createSupabaseBrowserClient: () => ({
		auth: {
			signUp: mockSignUp,
			signInWithOAuth: mockSignInWithOAuth,
		},
	}),
}));

vi.mock("@/lib/offline-recipes", () => ({
	postToServiceWorker: mockPostToServiceWorker,
}));

vi.mock("@/components/providers/app-preferences-provider", () => ({
	useAppPreferences: () => ({
		locale: "en",
		t: (key: string) => {
			const labels: Record<string, string> = {
				"auth.createAccount": "Create Account",
				"auth.continueGoogle": "Continue with Google",
				"auth.orContinueWith": "Or continue with",
				"auth.accountCreated": "Account created. Check your email for verification link.",
			};

			return labels[key] ?? key;
		},
	}),
}));

describe("SignupForm", () => {
	beforeEach(() => {
		mockRefresh.mockReset();
		mockPush.mockReset();
		mockSignUp.mockReset();
		mockSignInWithOAuth.mockReset();
		mockPostToServiceWorker.mockReset();
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => Response.json({ callbackUrl: PREPARED_CALLBACK_URL })),
		);
	});

	function submitSignup() {
		render(<SignupForm />);
		fireEvent.change(screen.getByLabelText("Display Name"), { target: { value: "Brew User" } });
		fireEvent.change(screen.getByLabelText("Email"), { target: { value: "brew@example.com" } });
		fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
		fireEvent.click(screen.getByRole("button", { name: "Create Account" }));
	}

	it("clears offline user data when sign-up starts a session", async () => {
		mockSignUp.mockResolvedValue({ data: { session: { access_token: "token" } }, error: null });
		submitSignup();

		await waitFor(() => {
			expect(mockPostToServiceWorker).toHaveBeenCalledWith({ type: "clear-user-data" });
		});
	});

	it("keeps offline data when sign-up still needs email confirmation", async () => {
		mockSignUp.mockResolvedValue({ data: { session: null }, error: null });
		submitSignup();

		await screen.findByText("Account created. Check your email for verification link.");
		expect(mockPostToServiceWorker).not.toHaveBeenCalled();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("renders Google OAuth button inside the same signup form card", () => {
		render(<SignupForm />);

		const googleButton = screen.getByRole("button", { name: "Continue with Google" });
		const form = googleButton.closest("form");

		expect(form).not.toBeNull();
		expect(within(form as HTMLFormElement).getByRole("heading", { name: "Create Account" })).toBeInTheDocument();
	});

	it("triggers Google OAuth from the in-card button", async () => {
		mockSignInWithOAuth.mockResolvedValue({ error: null });
		render(<SignupForm />);

		fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

		await waitFor(() => {
			expect(mockSignInWithOAuth).toHaveBeenCalledWith(
				expect.objectContaining({
					provider: "google",
					options: { redirectTo: PREPARED_CALLBACK_URL },
				}),
			);
		});
	});
});
