"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
	value: string;
	label: ReactNode;
}

export interface MultiSelectProps {
	id?: string;
	name?: string;
	options: MultiSelectOption[];
	value: string[];
	onChange: (next: string[]) => void;
	disabled?: boolean;
	className?: string;
	"aria-labelledby"?: string;
}

export function MultiSelect({
	id,
	name,
	options,
	value,
	onChange,
	disabled = false,
	className,
	"aria-labelledby": ariaLabelledBy,
}: MultiSelectProps) {
	const selectedValues = options.filter((option) => value.includes(option.value)).map((option) => option.value);
	const selected = new Set(selectedValues);

	function toggle(optionValue: string) {
		const nextSelected = new Set(selected);
		if (nextSelected.has(optionValue)) {
			nextSelected.delete(optionValue);
		} else {
			nextSelected.add(optionValue);
		}
		onChange(options.filter((option) => nextSelected.has(option.value)).map((option) => option.value));
	}

	return (
		<>
			{/* biome-ignore lint/a11y/useSemanticElements: This control requires a div group container. */}
			<div id={id} role="group" aria-labelledby={ariaLabelledBy} className={cn("flex flex-wrap gap-2", className)}>
				{options.map((option) => {
					const isSelected = selected.has(option.value);
					return (
						<button
							key={option.value}
							type="button"
							aria-pressed={isSelected}
							disabled={disabled}
							onClick={() => toggle(option.value)}
							className={cn(
								"inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
								isSelected
									? "border-(--espresso) bg-(--sand)/22 text-(--espresso)"
									: "border-(--border) bg-(--surface) text-foreground hover:border-(--accent)/55",
							)}
						>
							{isSelected ? <Check aria-hidden="true" className="size-4" /> : null}
							{option.label}
						</button>
					);
				})}
				{name
					? selectedValues.map((selectedValue) => (
							<input key={selectedValue} type="hidden" name={name} value={selectedValue} />
						))
					: null}
			</div>
		</>
	);
}
