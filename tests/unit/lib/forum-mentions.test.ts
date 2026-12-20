import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreateNotifications, mockFrom, mockIn } = vi.hoisted(() => ({
	mockCreateNotifications: vi.fn(),
	mockFrom: vi.fn(),
	mockIn: vi.fn(),
}));

vi.mock("@/lib/notifications", () => ({
	createNotifications: (...args: unknown[]) => mockCreateNotifications(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
	createSupabaseServerClient: async () => ({ from: (...args: unknown[]) => mockFrom(...args) }),
}));

import { notifyMentions } from "@/lib/forum-mentions";

describe("notifyMentions", () => {
	beforeEach(() => {
		mockCreateNotifications.mockReset();
		mockCreateNotifications.mockResolvedValue(undefined);
		mockFrom.mockReset();
		mockIn.mockReset();
		const query = { select: vi.fn(), in: mockIn };
		query.select.mockReturnValue(query);
		mockFrom.mockReturnValue(query);
		mockIn.mockResolvedValue({
			data: [{ id: "new-user", mention_handle: "new_handle" }],
			error: null,
		});
	});

	it("excludes existing handles before looking up profiles", async () => {
		await notifyMentions({
			actorId: "actor-1",
			actorName: "Actor",
			content: "<p>@old_handle @new_handle</p>",
			excludeHandles: ["OLD_HANDLE"],
			linkPath: "/forum/thread-1#comment-1",
			title: "Actor mentioned you",
			metadata: { updated: true },
		});

		expect(mockFrom).toHaveBeenCalledWith("profiles");
		expect(mockIn).toHaveBeenCalledWith("mention_handle", ["new_handle"]);
		expect(mockCreateNotifications).toHaveBeenCalledWith([
			{
				recipientId: "new-user",
				actorId: "actor-1",
				eventType: "mention",
				title: "Actor mentioned you",
				body: "Actor mentioned you in a discussion.",
				linkPath: "/forum/thread-1#comment-1",
				metadata: { updated: true, mention: true },
			},
		]);
	});
});
