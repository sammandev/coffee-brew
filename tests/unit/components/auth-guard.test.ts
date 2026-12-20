import type { ReactNode } from "react";
import { vi } from "vitest";
import MeLayout from "@/app/(me)/me/layout";
import { requireRole } from "@/components/auth-guard";

const authMock = vi.hoisted(() => ({
	context: null as null | {
		email: string | null;
		role: "user" | "admin" | "superuser";
		status: "active";
		userId: string;
	},
}));

const navigationMock = vi.hoisted(() => ({
	forbidden: vi.fn(() => {
		throw new Error("forbidden");
	}),
	redirect: vi.fn((path: string) => {
		throw new Error(`redirect:${path}`);
	}),
}));

vi.mock("@/lib/auth", () => ({
	getSessionContext: () => Promise.resolve(authMock.context),
}));

vi.mock("next/navigation", () => navigationMock);

vi.mock("@/components/layout/site-shell", () => ({
	SiteShell: ({ children }: { children: ReactNode }) => children,
}));

const roles = ["user", "admin", "superuser"] as const;

function setRole(role: (typeof roles)[number]) {
	const context = {
		userId: `${role}-id`,
		email: `${role}@example.com`,
		role,
		status: "active" as const,
	};
	authMock.context = context;
	return context;
}

describe("requireRole", () => {
	beforeEach(() => {
		authMock.context = null;
		navigationMock.forbidden.mockClear();
		navigationMock.redirect.mockClear();
	});

	it.each(roles)("returns the %s context for minRole user", async (role) => {
		const context = setRole(role);

		await expect(requireRole({ minRole: "user" })).resolves.toBe(context);
	});

	it.each(["admin", "superuser"] as const)("allows %s through the /me layout", async (role) => {
		setRole(role);

		await expect(MeLayout({ children: null })).resolves.toBeDefined();
		expect(navigationMock.forbidden).not.toHaveBeenCalled();
	});
});
