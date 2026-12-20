"use client";

import { type ClipboardEvent, type FocusEvent, type KeyboardEvent, type MouseEvent, useRef, useState } from "react";
import { useAppPreferences } from "@/components/providers/app-preferences-provider";

export interface TagInputProps {
	id?: string;
	value: string[];
	onChange: (next: string[]) => void;
	placeholder?: string;
	maxTags?: number;
	maxTagLength?: number;
	normalize?: (raw: string) => string;
	splitOnComma?: boolean;
	removeLabel?: (tag: string) => string;
}

export function TagInput({
	id,
	value,
	onChange,
	placeholder,
	maxTags = Number.POSITIVE_INFINITY,
	maxTagLength = Number.POSITIVE_INFINITY,
	normalize,
	splitOnComma = true,
	removeLabel,
}: TagInputProps) {
	const { locale } = useAppPreferences();
	const [draft, setDraft] = useState("");
	const inputRef = useRef<HTMLInputElement>(null);

	function commit(rawValues: string[]) {
		const next = [...value];
		const seen = new Set(value);
		for (const raw of rawValues) {
			const tag = (normalize ?? ((item: string) => item.trim()))(raw);
			if (!tag || tag.length > maxTagLength || seen.has(tag) || next.length >= maxTags) continue;
			next.push(tag);
			seen.add(tag);
		}
		if (next.length !== value.length) onChange(next);
	}

	function commitDraft() {
		if (!draft.trim()) return;
		commit([draft]);
		setDraft("");
	}

	function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (event.nativeEvent.isComposing || event.keyCode === 229) return;
		if (event.key === "Enter") {
			event.preventDefault();
			commitDraft();
			return;
		}
		if (event.key === "," && splitOnComma) {
			event.preventDefault();
			commitDraft();
			return;
		}
		if (event.key === "Backspace" && draft.length === 0 && value.length > 0) {
			onChange(value.slice(0, -1));
		}
	}

	function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
		if (!splitOnComma) return;
		const pasted = event.clipboardData.getData("text");
		if (!pasted.includes(",")) return;
		event.preventDefault();
		const selectionStart = inputRef.current?.selectionStart ?? draft.length;
		const selectionEnd = inputRef.current?.selectionEnd ?? draft.length;
		const text = `${draft.slice(0, selectionStart)}${pasted}${draft.slice(selectionEnd)}`;
		commit(text.split(","));
		setDraft("");
	}

	function handleBlur(event: FocusEvent<HTMLFieldSetElement>) {
		const nextTarget = event.relatedTarget;
		if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) return;
		commitDraft();
	}

	function handleWrapperClick(event: MouseEvent<HTMLFieldSetElement>) {
		if ((event.target as HTMLElement).closest("button")) return;
		inputRef.current?.focus();
	}

	return (
		<>
			{/* biome-ignore lint/a11y/useKeyWithClickEvents: The input remains the keyboard-accessible control. */}
			<fieldset
				className="flex min-h-11 w-full min-w-0 flex-wrap items-center gap-2 rounded-2xl border bg-(--surface) px-3 py-2"
				onBlur={handleBlur}
				onClick={handleWrapperClick}
			>
				{value.map((tag) => (
					<span
						key={tag}
						className="inline-flex items-center gap-1 rounded-full bg-(--sand)/35 px-2.5 py-1 text-sm text-(--espresso)"
					>
						{tag}
						<button
							type="button"
							aria-label={removeLabel?.(tag) ?? (locale === "id" ? `Hapus ${tag}` : `Remove ${tag}`)}
							onClick={() => onChange(value.filter((item) => item !== tag))}
							className="inline-flex size-5 items-center justify-center rounded-full text-base leading-none text-(--muted) hover:bg-(--sand)/50 hover:text-(--espresso)"
						>
							×
						</button>
					</span>
				))}
				<input
					ref={inputRef}
					id={id}
					value={draft}
					maxLength={Number.isFinite(maxTagLength) ? maxTagLength : undefined}
					placeholder={placeholder}
					onChange={(event) => {
						const nextDraft = event.currentTarget.value;
						if (!splitOnComma || !nextDraft.includes(",")) {
							setDraft(nextDraft);
							return;
						}
						const parts = nextDraft.split(",");
						commit(parts.slice(0, -1));
						setDraft(parts.at(-1) ?? "");
					}}
					onKeyDown={handleKeyDown}
					onPaste={handlePaste}
					className="min-w-24 flex-1 border-0 bg-transparent p-0 text-sm text-foreground placeholder:text-(--muted)/80 outline-none"
				/>
			</fieldset>
		</>
	);
}
