import { render } from "@testing-library/react";
import { vi } from "vitest";
import { NavbarMessages } from "@/components/layout/navbar-messages";
import { NavbarNotifications } from "@/components/layout/navbar-notifications";

type FakeChannel = {
	on: (...args: unknown[]) => FakeChannel;
	subscribe: () => FakeChannel;
	subscribed: boolean;
};

const supabaseMock = vi.hoisted(() => ({
	channels: new Map<string, unknown>(),
	channel: vi.fn(),
	removeChannel: vi.fn(),
	topics: [] as string[],
}));

vi.mock("@/lib/supabase/browser", () => ({
	createSupabaseBrowserClient: () => supabaseMock,
}));

vi.mock("next/navigation", () => ({
	usePathname: () => "/",
	useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/components/providers/app-preferences-provider", () => ({
	useAppPreferences: () => ({
		locale: "en",
		t: (key: string) => key,
	}),
}));

describe("navbar realtime channels", () => {
	beforeEach(() => {
		const channels = supabaseMock.channels as Map<string, FakeChannel>;
		channels.clear();
		supabaseMock.topics.length = 0;
		supabaseMock.channel.mockReset();
		supabaseMock.removeChannel.mockReset();
		supabaseMock.channel.mockImplementation((topic: string) => {
			supabaseMock.topics.push(topic);
			const existingChannel = channels.get(topic);
			if (existingChannel) return existingChannel;

			const channel: FakeChannel = {
				subscribed: false,
				on() {
					if (channel.subscribed) {
						throw new Error(`cannot add postgres_changes callbacks for realtime:${topic} after subscribe()`);
					}
					return channel;
				},
				subscribe() {
					channel.subscribed = true;
					return channel;
				},
			};
			channels.set(topic, channel);
			return channel;
		});
		supabaseMock.removeChannel.mockImplementation((channel: FakeChannel) => {
			for (const [topic, existingChannel] of channels) {
				if (existingChannel === channel) channels.delete(topic);
			}
			return Promise.resolve("ok");
		});
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => Response.json({ notifications: [], unread_count: 0 })),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("uses distinct topics for multiple message components with the same user", () => {
		expect(() => {
			render(
				<>
					<NavbarMessages userId="user-1" />
					<NavbarMessages userId="user-1" />
				</>,
			);
		}).not.toThrow();

		expect(supabaseMock.topics).toHaveLength(2);
		expect(new Set(supabaseMock.topics).size).toBe(2);
		expect(supabaseMock.topics.every((topic: string) => topic.startsWith("dm-unread:user-1:"))).toBe(true);
	});

	it("uses distinct topics for multiple notification components with the same user", () => {
		expect(() => {
			render(
				<>
					<NavbarNotifications userId="user-1" />
					<NavbarNotifications userId="user-1" />
				</>,
			);
		}).not.toThrow();

		expect(supabaseMock.topics).toHaveLength(2);
		expect(new Set(supabaseMock.topics).size).toBe(2);
		expect(supabaseMock.topics.every((topic: string) => topic.startsWith("notifications:user-1:"))).toBe(true);
	});
});
