"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAppPreferences } from "@/components/providers/app-preferences-provider";
import { Button } from "@/components/ui/button";
import { RichTextContent } from "@/components/ui/rich-text-content";
import { RichTextEditor } from "@/components/ui/rich-text-editor";

interface CommentBodyProps {
	commentId: string;
	html: string;
	canEdit: boolean;
}

export function CommentBody({ commentId, html, canEdit }: CommentBodyProps) {
	const { locale } = useAppPreferences();
	const router = useRouter();
	const [isEditing, setIsEditing] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [content, setContent] = useState(html);
	const [error, setError] = useState<string | null>(null);

	async function save() {
		setError(null);
		setIsSaving(true);

		const response = await fetch(`/api/forum/comments/${commentId}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ content }),
		}).catch(() => null);

		if (!response?.ok) {
			const body = response ? ((await response.json().catch(() => ({}))) as { error?: string; details?: string }) : null;
			setError(
				body?.details ??
					body?.error ??
					(locale === "id" ? "Tidak dapat memperbarui komentar." : "Could not update comment."),
			);
			setIsSaving(false);
			return;
		}

		setIsSaving(false);
		setIsEditing(false);
		router.refresh();
	}

	function cancel() {
		setContent(html);
		setError(null);
		setIsEditing(false);
	}

	return (
		<div>
			{isEditing ? (
				<div className="space-y-3">
					<RichTextEditor
						name="content"
						value={content}
						onChange={setContent}
						minPlainTextLength={1}
						maxPlainTextLength={3000}
						enableImageUpload
						enableMentions
						imageUploadEndpoint="/api/forum/media"
					/>
					{error ? <p className="text-sm text-(--danger)">{error}</p> : null}
					<div className="flex justify-end gap-2">
						<Button type="button" size="sm" variant="ghost" onClick={cancel} disabled={isSaving}>
							{locale === "id" ? "Batal" : "Cancel"}
						</Button>
						<Button type="button" size="sm" onClick={() => void save()} disabled={isSaving}>
							{isSaving ? (locale === "id" ? "Menyimpan..." : "Saving...") : locale === "id" ? "Simpan" : "Save"}
						</Button>
					</div>
				</div>
			) : (
				<>
					<RichTextContent html={html} />
					{canEdit ? (
						<Button
							type="button"
							size="sm"
							variant="ghost"
							onClick={() => {
								setContent(html);
								setError(null);
								setIsEditing(true);
							}}
							className="mt-2 h-8 px-3 text-xs"
						>
							{locale === "id" ? "Ubah" : "Edit"}
						</Button>
					) : null}
				</>
			)}
		</div>
	);
}
