import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/forum/comments/[commentId]/route";

const mockRequirePermission = vi.fn();
const mockCreateNotifications = vi.fn();
const mockRevalidatePublicCache = vi.fn();
const mockIsSuspiciousForumContent = vi.fn();
const mockMentionProfileLookups: string[][] = [];
let mockMentionProfiles: Array<{ id: string; mention_handle: string }>;
let mockComment: {
	id: string;
	thread_id: string;
	author_id: string;
	content: string;
	status: string;
	parent_comment_id: string | null;
	created_at: string;
	updated_at: string;
} | null;
let mockThread: { is_locked: boolean } | null;
let mockUpdatedFields: Record<string, unknown> | null;
let mockInsertedReports: Record<string, unknown>[];

const mockFrom = vi.fn((table: string) => {
	const query = {
		select: vi.fn(),
		insert: vi.fn(),
		update: vi.fn(),
		eq: vi.fn(),
		in: vi.fn(),
		maybeSingle: vi.fn(),
		single: vi.fn(),
	};
	query.select.mockReturnValue(query);
	query.eq.mockReturnValue(query);
	query.update.mockImplementation((fields: Record<string, unknown>) => {
		mockUpdatedFields = fields;
		return query;
	});
	query.in.mockImplementation(async (_column: string, handles: string[]) => {
		mockMentionProfileLookups.push(handles);
		return {
			data: mockMentionProfiles.filter((profile) => handles.includes(profile.mention_handle)),
			error: null,
		};
	});
	query.insert.mockImplementation((row: Record<string, unknown>) => {
		mockInsertedReports.push(row);
		return Promise.resolve({ data: null, error: null });
	});
	query.maybeSingle.mockImplementation(async () => {
		if (table === "forum_comments") return { data: mockComment, error: null };
		if (table === "forum_threads") return { data: mockThread, error: null };
		if (table === "profiles") return { data: { display_name: "Comment Owner", email: "owner@example.com" }, error: null };
		return { data: null, error: null };
	});
	query.single.mockImplementation(async () => ({
		data: mockComment ? { ...mockComment, content: mockUpdatedFields?.content } : null,
		error: null,
	}));
	return query;
});

vi.mock("@/lib/guards", () => ({
	requirePermission: (...args: unknown[]) => mockRequirePermission(...args),
}));

vi.mock("@/lib/forum-spam", () => ({
	isSuspiciousForumContent: (...args: unknown[]) => mockIsSuspiciousForumContent(...args),
}));

vi.mock("@/lib/notifications", () => ({
	createNotifications: (...args: unknown[]) => mockCreateNotifications(...args),
}));

vi.mock("@/lib/cache-invalidation", () => ({
	revalidatePublicCache: (...args: unknown[]) => mockRevalidatePublicCache(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
	createSupabaseServerClient: () => ({ from: mockFrom }),
}));

function createPatchRequest(content: unknown) {
	return new Request("http://localhost/api/forum/comments/comment-1", {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ content }),
	});
}

function patch(content: unknown) {
	return PATCH(createPatchRequest(content), { params: Promise.resolve({ commentId: "comment-1" }) });
}

describe("PATCH /api/forum/comments/[commentId]", () => {
	beforeEach(() => {
		mockRequirePermission.mockReset();
		mockCreateNotifications.mockReset();
		mockCreateNotifications.mockResolvedValue(undefined);
		mockRevalidatePublicCache.mockReset();
		mockFrom.mockClear();
		mockMentionProfileLookups.length = 0;
		mockMentionProfiles = [{ id: "mentioned-1", mention_handle: "coffee_pal" }];
		mockComment = {
			id: "comment-1",
			thread_id: "thread-1",
			author_id: "owner-1",
			content: "Existing comment",
			status: "visible",
			parent_comment_id: null,
			created_at: "2026-01-01T00:00:00.000Z",
			updated_at: "2026-01-01T00:00:00.000Z",
		};
		mockThread = { is_locked: false };
		mockUpdatedFields = null;
		mockInsertedReports = [];
		mockIsSuspiciousForumContent.mockReset();
		mockIsSuspiciousForumContent.mockReturnValue(false);
		mockRequirePermission.mockImplementation(async (_resource: string, action: string) => {
			if (action === "moderate") {
				return { response: Response.json({ error: "Forbidden" }, { status: 403 }) };
			}
			return { context: { userId: "owner-1", role: "user" } };
		});
	});

	it("returns 401 for signed-out users", async () => {
		mockRequirePermission.mockResolvedValue({
			response: Response.json({ error: "Unauthorized" }, { status: 401 }),
		});

		const response = await patch("Updated comment");

		expect(response.status).toBe(401);
		expect(mockRequirePermission).toHaveBeenCalledTimes(2);
		expect(mockFrom).not.toHaveBeenCalled();
	});

	it("returns 403 for a user without forum update or moderate permission", async () => {
		mockRequirePermission.mockResolvedValue({
			response: Response.json({ error: "Forbidden" }, { status: 403 }),
		});

		const response = await patch("Updated comment");

		expect(response.status).toBe(403);
		expect(mockRequirePermission).toHaveBeenNthCalledWith(1, "forum", "moderate");
		expect(mockRequirePermission).toHaveBeenNthCalledWith(2, "forum", "update");
		expect(mockFrom).not.toHaveBeenCalled();
	});

	it("allows the comment owner to update content", async () => {
		const response = await patch("<p>Updated @coffee_pal</p>");
		const body = (await response.json()) as {
			comment: {
				content: string;
				parent_comment_id: string | null;
				created_at: string;
				updated_at: string;
			};
		};

		expect(response.status).toBe(200);
		expect(body.comment.content).toBe("<p>Updated @coffee_pal</p>");
		expect(body.comment).toMatchObject({
			parent_comment_id: null,
			created_at: "2026-01-01T00:00:00.000Z",
			updated_at: "2026-01-01T00:00:00.000Z",
		});
		expect(mockUpdatedFields).toEqual({ content: "<p>Updated @coffee_pal</p>" });
		expect(mockCreateNotifications).toHaveBeenCalledWith([
			{
				recipientId: "mentioned-1",
				actorId: "owner-1",
				eventType: "mention",
				title: "Comment Owner mentioned you in a reply",
				body: "Comment Owner mentioned you in a discussion.",
				linkPath: "/forum/thread-1#comment-comment-1",
				metadata: { thread_id: "thread-1", comment_id: "comment-1", updated: true, mention: true },
			},
		]);
		expect(mockRevalidatePublicCache).toHaveBeenCalled();
	});

	it("does not notify a handle that was already mentioned", async () => {
		if (!mockComment) throw new Error("Comment mock was not initialized");
		mockComment = { ...mockComment, content: "<p>Existing @coffee_pal mention</p>" };

		const response = await patch("<p>Edited text with @coffee_pal</p>");

		expect(response.status).toBe(200);
		expect(mockMentionProfileLookups).toEqual([]);
		expect(mockCreateNotifications).not.toHaveBeenCalled();
	});

	it("returns 403 when another user tries to edit the comment", async () => {
		mockRequirePermission.mockImplementation(async (_resource: string, action: string) => {
			if (action === "moderate") {
				return { response: Response.json({ error: "Forbidden" }, { status: 403 }) };
			}
			return { context: { userId: "user-2", role: "user" } };
		});

		const response = await patch("Updated comment");

		expect(response.status).toBe(403);
		expect(mockUpdatedFields).toBeNull();
	});

	it("returns 404 for a hidden comment when the viewer is not a moderator", async () => {
		if (!mockComment) throw new Error("Comment mock was not initialized");
		mockComment = { ...mockComment, status: "hidden" };

		const response = await patch("Updated comment");

		expect(response.status).toBe(404);
		expect(mockUpdatedFields).toBeNull();
	});

	it("allows an admin to edit another user's comment", async () => {
		mockRequirePermission.mockImplementation(async (_resource: string, action: string) => {
			if (action === "moderate") {
				return { context: { userId: "admin-1", role: "admin" } };
			}
			return { response: Response.json({ error: "Forbidden" }, { status: 403 }) };
		});

		const response = await patch("Updated comment");

		expect(response.status).toBe(200);
		expect(mockRequirePermission).toHaveBeenCalledTimes(1);
		expect(mockRequirePermission).toHaveBeenCalledWith("forum", "moderate");
		expect(mockUpdatedFields).toEqual({ content: "<p>Updated comment</p>" });
	});

	it("returns 403 when a non-moderator edits a comment in a locked thread", async () => {
		mockThread = { is_locked: true };

		const response = await patch("Updated comment");
		const body = (await response.json()) as { error: string };

		expect(response.status).toBe(403);
		expect(body.error).toBe("Thread is locked");
		expect(mockUpdatedFields).toBeNull();
	});

	it("rejects empty plain-text content", async () => {
		const response = await patch("<p></p>");

		expect(response.status).toBe(400);
		expect(mockUpdatedFields).toBeNull();
	});

	it.each([
		{ parentCommentId: null, targetType: "comment" },
		{ parentCommentId: "parent-1", targetType: "reply" },
	])("reports suspicious edited $targetType content", async ({ parentCommentId, targetType }) => {
		if (!mockComment) throw new Error("Comment mock was not initialized");
		mockComment = { ...mockComment, parent_comment_id: parentCommentId };
		mockIsSuspiciousForumContent.mockImplementation((content: string) => content.includes("Suspicious"));

		const response = await patch("Suspicious edited content");

		expect(response.status).toBe(200);
		expect(mockUpdatedFields).toEqual({ content: "<p>Suspicious edited content</p>" });
		expect(mockInsertedReports).toEqual([
			{
				reporter_id: "owner-1",
				target_type: targetType,
				target_id: "comment-1",
				reason: "Automatic spam review",
				detail: "System detected suspicious link pattern in edited comment content.",
				status: "open",
				metadata: { auto_flagged: true, thread_id: "thread-1", edited: true },
			},
		]);
	});

	it("does not report a comment that was already suspicious before editing", async () => {
		if (!mockComment) throw new Error("Comment mock was not initialized");
		mockComment = { ...mockComment, content: "<p>Existing casino link</p>" };
		mockIsSuspiciousForumContent.mockImplementation((content: string) => content.toLowerCase().includes("casino"));

		const response = await patch("Corrected casino link");

		expect(response.status).toBe(200);
		expect(mockIsSuspiciousForumContent).toHaveBeenNthCalledWith(1, "<p>Corrected casino link</p>");
		expect(mockIsSuspiciousForumContent).toHaveBeenNthCalledWith(2, "<p>Existing casino link</p>");
		expect(mockInsertedReports).toEqual([]);
	});

	it("returns 404 for an unknown comment", async () => {
		mockComment = null;

		const response = await patch("Updated comment");
		const body = (await response.json()) as { error: string };

		expect(response.status).toBe(404);
		expect(body.error).toBe("Comment not found");
	});

	it("returns 404 when the comment's thread is missing", async () => {
		mockThread = null;

		const response = await patch("Updated comment");
		const body = (await response.json()) as { error: string };

		expect(response.status).toBe(404);
		expect(body.error).toBe("Thread not found");
	});
});
