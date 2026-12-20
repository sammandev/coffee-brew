"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAppPreferences } from "@/components/providers/app-preferences-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Select } from "@/components/ui/select";
import { TagInput } from "@/components/ui/tag-input";
import { cn } from "@/lib/utils";

interface ForumSubforumOption {
	id: string;
	name_en: string;
	name_id: string;
	slug: string;
}

interface ThreadComposerProps {
	formId?: string;
	hideTitle?: boolean;
	initialContent?: string;
	initialTags?: string[];
	initialTitle?: string;
	onStateChange?: (state: { isSubmitting: boolean; canSubmit: boolean }) => void;
	initialSubforumId?: string;
	onSubmitted?: () => void;
	showSubmitButton?: boolean;
	subforums?: ForumSubforumOption[];
	variant?: "embedded" | "standalone";
}

function normalizeThreadTags(tags: string[]) {
	return Array.from(new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))).slice(0, 10);
}

function normalizePollOptions(options: string[]) {
	return Array.from(new Set(options.map((option) => option.trim()).filter(Boolean))).slice(0, 10);
}

function parseLegacyList(value: string) {
	return value
		.split(",")
		.map((item) => item.trim())
		.filter(Boolean);
}

export function ThreadComposer({
	formId,
	hideTitle = false,
	initialContent = "",
	initialTags = [],
	initialTitle = "",
	onStateChange,
	initialSubforumId,
	onSubmitted,
	showSubmitButton = true,
	subforums = [],
	variant = "standalone",
}: ThreadComposerProps) {
	const { t, locale } = useAppPreferences();
	const router = useRouter();
	const [error, setError] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [subforumId, setSubforumId] = useState(initialSubforumId ?? subforums[0]?.id ?? "");
	const [title, setTitle] = useState(initialTitle);
	const [content, setContent] = useState(initialContent);
	const [tags, setTags] = useState(() => normalizeThreadTags(initialTags));
	const [draftId, setDraftId] = useState<string | null>(null);
	const [draftLoaded, setDraftLoaded] = useState(false);
	const [enablePoll, setEnablePoll] = useState(false);
	const [pollQuestion, setPollQuestion] = useState("");
	const [pollOptions, setPollOptions] = useState<string[]>([]);
	const [pollClosesAt, setPollClosesAt] = useState("");
	const hasPrefill = useMemo(
		() => initialTitle.trim().length > 0 || initialContent.trim().length > 0 || initialTags.length > 0,
		[initialContent, initialTags, initialTitle],
	);
	const canSubmit = useMemo(() => {
		const plainContent = content
			.replace(/<[^>]*>/g, " ")
			.replace(/&nbsp;/g, " ")
			.trim();
		return !isSubmitting && subforumId.trim().length > 0 && title.trim().length > 0 && plainContent.length > 0;
	}, [content, isSubmitting, subforumId, title]);

	useEffect(() => {
		setSubforumId(initialSubforumId ?? subforums[0]?.id ?? "");
	}, [initialSubforumId, subforums]);

	useEffect(() => {
		if (!hasPrefill) return;
		setTitle(initialTitle);
		setContent(initialContent);
		setTags(normalizeThreadTags(initialTags));
	}, [hasPrefill, initialContent, initialTags, initialTitle]);

	useEffect(() => {
		if (!subforumId) return;
		if (hasPrefill) {
			setDraftLoaded(true);
			return;
		}
		let active = true;
		void (async () => {
			const response = await fetch(`/api/forum/drafts?type=thread&subforumId=${encodeURIComponent(subforumId)}`, {
				method: "GET",
			}).catch(() => null);
			if (!active) return;
			if (!response?.ok) {
				setDraftLoaded(true);
				return;
			}
			const body = (await response.json().catch(() => ({}))) as {
				draft?: {
					id?: string;
					payload?: {
						title?: string;
						content?: string;
						tags?: string[];
						tagsInput?: string;
						pollQuestion?: string;
						pollOptions?: string[];
						pollOptionsInput?: string;
						pollClosesAt?: string;
						enablePoll?: boolean;
					};
				};
			};
			const draft = body.draft;
			if (draft?.id) setDraftId(draft.id);
			if (draft?.payload) {
				if (typeof draft.payload.title === "string") setTitle(draft.payload.title);
				if (typeof draft.payload.content === "string") setContent(draft.payload.content);
				if (Array.isArray(draft.payload.tags)) {
					setTags(normalizeThreadTags(draft.payload.tags.filter((tag): tag is string => typeof tag === "string")));
				} else if (typeof draft.payload.tagsInput === "string") {
					setTags(normalizeThreadTags(parseLegacyList(draft.payload.tagsInput)));
				}
				if (typeof draft.payload.enablePoll === "boolean") setEnablePoll(draft.payload.enablePoll);
				if (typeof draft.payload.pollQuestion === "string") setPollQuestion(draft.payload.pollQuestion);
				if (Array.isArray(draft.payload.pollOptions)) {
					setPollOptions(
						normalizePollOptions(draft.payload.pollOptions.filter((option): option is string => typeof option === "string")),
					);
				} else if (typeof draft.payload.pollOptionsInput === "string") {
					setPollOptions(normalizePollOptions(parseLegacyList(draft.payload.pollOptionsInput)));
				}
				if (typeof draft.payload.pollClosesAt === "string") setPollClosesAt(draft.payload.pollClosesAt);
			}
			setDraftLoaded(true);
		})();

		return () => {
			active = false;
		};
	}, [hasPrefill, subforumId]);

	useEffect(() => {
		if (!draftLoaded) return;
		if (!subforumId) return;
		const timeout = setTimeout(() => {
			void fetch("/api/forum/drafts", {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					draftType: "thread",
					subforumId,
					payload: {
						title,
						content,
						tags,
						enablePoll,
						pollQuestion,
						pollOptions,
						pollClosesAt,
					},
				}),
			})
				.then(async (response) => {
					if (!response.ok) return null;
					return (await response.json().catch(() => ({}))) as { draft?: { id?: string } };
				})
				.then((body) => {
					if (body?.draft?.id) {
						setDraftId(body.draft.id);
					}
				})
				.catch(() => null);
		}, 1200);

		return () => clearTimeout(timeout);
	}, [title, content, tags, enablePoll, pollQuestion, pollOptions, pollClosesAt, subforumId, draftLoaded]);

	useEffect(() => {
		onStateChange?.({
			isSubmitting,
			canSubmit,
		});
	}, [canSubmit, isSubmitting, onStateChange]);

	async function clearDraft() {
		if (!draftId) return;
		await fetch(`/api/forum/drafts/${draftId}`, { method: "DELETE" }).catch(() => null);
		setDraftId(null);
	}

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError(null);
		setIsSubmitting(true);
		const normalizedTags = normalizeThreadTags(tags);
		const normalizedPollOptions = normalizePollOptions(pollOptions);

		if (enablePoll && normalizedPollOptions.length < 2) {
			setError(locale === "id" ? "Polling memerlukan minimal dua opsi unik." : "Polls need at least two unique options.");
			setIsSubmitting(false);
			return;
		}

		const payload = {
			subforumId,
			title,
			content,
			tags: normalizedTags,
		};

		const response = await fetch("/api/forum/threads", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify(payload),
		}).catch(() => null);

		if (!response?.ok) {
			const body = response ? ((await response.json().catch(() => ({}))) as { error?: string }) : null;
			setError(body?.error ?? (locale === "id" ? "Tidak dapat membuat thread." : "Could not create thread."));
			setIsSubmitting(false);
			return;
		}

		const body = (await response.json().catch(() => ({}))) as { thread?: { id?: string } };
		const threadId = body.thread?.id;
		if (threadId && enablePoll) {
			if (pollQuestion.trim().length > 0 && normalizedPollOptions.length >= 2) {
				await fetch(`/api/forum/threads/${threadId}/poll`, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						question: pollQuestion,
						options: normalizedPollOptions,
						closesAt: pollClosesAt.trim().length > 0 ? new Date(pollClosesAt).toISOString() : null,
					}),
				}).catch(() => null);
			}
		}

		setSubforumId(initialSubforumId ?? subforums[0]?.id ?? "");
		setTitle("");
		setContent("");
		setTags([]);
		setEnablePoll(false);
		setPollQuestion("");
		setPollOptions([]);
		setPollClosesAt("");
		setIsSubmitting(false);
		void clearDraft();
		onSubmitted?.();
		router.refresh();
	}

	return (
		<form
			id={formId}
			onSubmit={onSubmit}
			className={cn(
				"grid gap-3",
				variant === "standalone"
					? "rounded-3xl border bg-(--surface-elevated) p-5"
					: "rounded-none border-0 bg-transparent p-0",
			)}
		>
			{hideTitle ? null : <h2 className="font-heading text-xl text-(--espresso)">{t("forum.startDiscussion")}</h2>}
			<div>
				<Label htmlFor="thread-subforum">{locale === "id" ? "Sub-Forum" : "Sub-forum"}</Label>
				<Select
					id="thread-subforum"
					name="subforumId"
					required
					value={subforumId}
					onChange={(event) => setSubforumId(event.currentTarget.value)}
				>
					{subforums.map((subforum) => (
						<option key={subforum.id} value={subforum.id}>
							{locale === "id" ? subforum.name_id : subforum.name_en}
						</option>
					))}
				</Select>
			</div>
			<div>
				<Label htmlFor="thread-title">{locale === "id" ? "Judul" : "Title"}</Label>
				<Input
					id="thread-title"
					name="title"
					required
					maxLength={180}
					value={title}
					onChange={(event) => setTitle(event.currentTarget.value)}
				/>
			</div>
			<div>
				<Label htmlFor="thread-content">{locale === "id" ? "Konten" : "Content"}</Label>
				<RichTextEditor
					id="thread-content"
					name="content"
					value={content}
					onChange={setContent}
					minPlainTextLength={4}
					maxPlainTextLength={6000}
					enableImageUpload
					enableMentions
					imageUploadEndpoint="/api/forum/media"
				/>
			</div>
			<div>
				<Label htmlFor="thread-tags">{locale === "id" ? "Tag" : "Tags"}</Label>
				<TagInput
					id="thread-tags"
					placeholder="espresso"
					value={tags}
					onChange={setTags}
					maxTags={10}
					maxTagLength={32}
					normalize={(tag) => tag.trim().toLowerCase()}
				/>
				<p className="text-xs text-(--muted)">
					{locale === "id" ? "Tekan Enter atau koma untuk menambah tag." : "Press Enter or a comma to add a tag."}
				</p>
			</div>
			<div className="space-y-3 rounded-2xl border bg-(--surface) p-3">
				<Label htmlFor="thread-enable-poll" className="inline-flex items-center gap-2 text-sm">
					<Checkbox
						id="thread-enable-poll"
						checked={enablePoll}
						onChange={(event) => setEnablePoll(event.currentTarget.checked)}
					/>
					<span>{locale === "id" ? "Tambahkan polling" : "Add a poll"}</span>
				</Label>
				{enablePoll ? (
					<div className="grid gap-3">
						<div>
							<Label htmlFor="thread-poll-question">{locale === "id" ? "Pertanyaan Polling" : "Poll Question"}</Label>
							<Input
								id="thread-poll-question"
								value={pollQuestion}
								onChange={(event) => setPollQuestion(event.currentTarget.value)}
								maxLength={240}
							/>
						</div>
						<div>
							<Label htmlFor="thread-poll-options">{locale === "id" ? "Opsi" : "Options"}</Label>
							<TagInput
								id="thread-poll-options"
								value={pollOptions}
								onChange={setPollOptions}
								maxTags={10}
								maxTagLength={120}
								splitOnComma={false}
							/>
							<p className="text-xs text-(--muted)">
								{locale === "id" ? "Tekan Enter untuk menambah setiap opsi." : "Press Enter to add each option."}
							</p>
						</div>
						<div>
							<Label htmlFor="thread-poll-closes">{locale === "id" ? "Tutup pada (opsional)" : "Close at (optional)"}</Label>
							<Input
								id="thread-poll-closes"
								type="datetime-local"
								value={pollClosesAt}
								onChange={(event) => setPollClosesAt(event.currentTarget.value)}
							/>
						</div>
					</div>
				) : null}
			</div>
			{error && <p className="text-sm text-(--danger)">{error}</p>}
			{showSubmitButton ? (
				<Button type="submit" disabled={!canSubmit}>
					{isSubmitting ? t("forum.posting") : t("forum.postThread")}
				</Button>
			) : null}
		</form>
	);
}
