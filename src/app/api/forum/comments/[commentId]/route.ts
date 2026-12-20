import { apiError, apiOk } from "@/lib/api";
import { revalidatePublicCache } from "@/lib/cache-invalidation";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { extractMentionHandles, notifyMentions } from "@/lib/forum-mentions";
import { isSuspiciousForumContent } from "@/lib/forum-spam";
import { requirePermission } from "@/lib/guards";
import { sanitizeForStorage, validatePlainTextLength } from "@/lib/rich-text";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { forumCommentSchema } from "@/lib/validators";

export async function PATCH(request: Request, { params }: { params: Promise<{ commentId: string }> }) {
	let permission = await requirePermission("forum", "moderate");
	const isModerator = !permission.response;
	if (permission.response) {
		permission = await requirePermission("forum", "update");
		if (permission.response) return permission.response;
	}

	const { commentId } = await params;
	const supabase = await createSupabaseServerClient();
	const { data: comment } = await supabase
		.from("forum_comments")
		.select("id, thread_id, author_id, status, content, parent_comment_id")
		.eq("id", commentId)
		.maybeSingle();
	if (!comment) {
		return apiError("Comment not found", 404);
	}

	const { data: thread } = await supabase
		.from("forum_threads")
		.select("is_locked")
		.eq("id", comment.thread_id)
		.maybeSingle();
	if (!thread) {
		return apiError("Thread not found", 404);
	}

	if (!isModerator && comment.status !== "visible") {
		return apiError("Comment not found", 404);
	}

	const isOwner = comment.author_id === permission.context.userId;
	if (!isOwner && !isModerator) {
		return apiError("Forbidden", 403);
	}
	if (thread.is_locked && !isModerator) {
		return apiError("Thread is locked", 403);
	}

	const body = await request.json().catch(() => null);
	const payload =
		body && typeof body === "object" && typeof (body as Record<string, unknown>).content === "string"
			? {
					...(body as Record<string, unknown>),
					content: sanitizeForStorage((body as Record<string, unknown>).content as string),
				}
			: body;
	const parsed = forumCommentSchema.safeParse(payload);
	if (!parsed.success) {
		return apiError("Invalid comment payload", 400, parsed.error.message);
	}

	if (!validatePlainTextLength(parsed.data.content, { min: 1, max: 3000 })) {
		return apiError("Invalid comment payload", 400, "Comment must be between 1 and 3000 characters.");
	}

	const { data, error } = await supabase
		.from("forum_comments")
		.update({ content: parsed.data.content })
		.eq("id", commentId)
		.select("id, thread_id, author_id, content, status, parent_comment_id, created_at, updated_at")
		.single();
	if (error) {
		return apiError("Could not update comment", 400, error.message);
	}

	try {
		const { data: actorProfile } = await supabase
			.from("profiles")
			.select("display_name, email")
			.eq("id", permission.context.userId)
			.maybeSingle<{ display_name: string | null; email: string | null }>();
		const actorName = actorProfile?.display_name?.trim() || actorProfile?.email || "Someone";
		await notifyMentions({
			actorId: permission.context.userId,
			actorName,
			content: parsed.data.content,
			excludeHandles: extractMentionHandles(comment.content),
			title: `${actorName} mentioned you in a reply`,
			linkPath: `/forum/${comment.thread_id}#comment-${comment.id}`,
			metadata: { thread_id: comment.thread_id, comment_id: comment.id, updated: true },
		});
		if (isSuspiciousForumContent(parsed.data.content) && !isSuspiciousForumContent(comment.content)) {
			await supabase.from("forum_reports").insert({
				reporter_id: permission.context.userId,
				target_type: comment.parent_comment_id ? "reply" : "comment",
				target_id: comment.id,
				reason: "Automatic spam review",
				detail: "System detected suspicious link pattern in edited comment content.",
				status: "open",
				metadata: { auto_flagged: true, thread_id: comment.thread_id, edited: true },
			});
		}
	} catch (sideEffectError) {
		console.error("[forum:comments] post-update mention notification failed:", sideEffectError);
	}

	revalidatePublicCache([CACHE_TAGS.FORUM]);

	return apiOk({ comment: data });
}
