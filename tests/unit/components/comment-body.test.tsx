import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommentBody } from "@/components/forum/comment-body";

const mockRefresh = vi.fn();
const mockFetch = vi.fn();

vi.mock("next/navigation", () => ({
	useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock("@/components/providers/app-preferences-provider", () => ({
	useAppPreferences: () => ({ locale: "en" }),
}));

vi.mock("@/components/ui/rich-text-content", () => ({
	RichTextContent: ({ html }: { html: string | null | undefined }) => <div>{html}</div>,
}));

vi.mock("@/components/ui/rich-text-editor", () => ({
	RichTextEditor: ({ value, onChange }: { value: string; onChange: (next: string) => void }) => (
		<textarea aria-label="Comment editor" value={value} onChange={(event) => onChange(event.currentTarget.value)} />
	),
}));

describe("CommentBody", () => {
	beforeEach(() => {
		mockRefresh.mockReset();
		mockFetch.mockReset();
		mockFetch.mockResolvedValue(Response.json({ comment: { id: "comment-1" } }));
		vi.stubGlobal("fetch", mockFetch);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("does not show Edit when the viewer cannot edit", () => {
		render(<CommentBody commentId="comment-1" html="<p>Existing comment</p>" canEdit={false} />);

		expect(screen.getByText("<p>Existing comment</p>")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
	});

	it("saves with PATCH and refreshes the page", async () => {
		render(<CommentBody commentId="comment-1" html="<p>Existing comment</p>" canEdit />);

		fireEvent.click(screen.getByRole("button", { name: "Edit" }));
		fireEvent.change(screen.getByRole("textbox", { name: "Comment editor" }), {
			target: { value: "<p>Updated comment</p>" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Save" }));

		await waitFor(() =>
			expect(mockFetch).toHaveBeenCalledWith(
				"/api/forum/comments/comment-1",
				expect.objectContaining({
					method: "PATCH",
					body: JSON.stringify({ content: "<p>Updated comment</p>" }),
				}),
			),
		);
		await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
	});

	it("shows the API error when saving fails", async () => {
		mockFetch.mockResolvedValue(
			Response.json(
				{ error: "Invalid comment payload", details: "Comment must be between 1 and 3000 characters." },
				{ status: 400 },
			),
		);
		render(<CommentBody commentId="comment-1" html="<p>Existing comment</p>" canEdit />);

		fireEvent.click(screen.getByRole("button", { name: "Edit" }));
		fireEvent.click(screen.getByRole("button", { name: "Save" }));

		expect(await screen.findByText("Comment must be between 1 and 3000 characters.")).toBeInTheDocument();
		expect(mockRefresh).not.toHaveBeenCalled();
	});
});
