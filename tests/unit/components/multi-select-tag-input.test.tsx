import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import { type FormEvent, useState } from "react";
import { vi } from "vitest";
import { MultiSelect } from "@/components/ui/multi-select";
import { TagInput } from "@/components/ui/tag-input";

vi.mock("@/components/providers/app-preferences-provider", () => ({
	useAppPreferences: () => ({ locale: "en" }),
}));

function ControlledTagInput({
	maxTags,
	maxTagLength,
	splitOnComma,
	normalize,
}: {
	maxTags?: number;
	maxTagLength?: number;
	splitOnComma?: boolean;
	normalize?: (raw: string) => string;
}) {
	const [value, setValue] = useState<string[]>([]);
	return (
		<TagInput
			id="tags"
			value={value}
			onChange={setValue}
			maxTags={maxTags}
			maxTagLength={maxTagLength}
			splitOnComma={splitOnComma}
			normalize={normalize}
		/>
	);
}

function ControlledMultiSelect() {
	const [value, setValue] = useState<string[]>(["cold_brew"]);
	return (
		<form>
			<span id="methods-label">Methods</span>
			<MultiSelect
				name="methods"
				options={[
					{ value: "espresso", label: "Espresso" },
					{ value: "cold_brew", label: "Cold Brew" },
					{ value: "pour_over", label: "Pour Over" },
				]}
				value={value}
				onChange={setValue}
				aria-labelledby="methods-label"
			/>
		</form>
	);
}

function formDataFrom(container: HTMLElement) {
	const form = container.querySelector("form");
	if (!form) throw new Error("Form not found");
	return new FormData(form);
}

describe("TagInput", () => {
	it("adds a tag on Enter", () => {
		render(<ControlledTagInput />);
		const input = screen.getByRole("textbox");

		fireEvent.change(input, { target: { value: "espresso" } });
		fireEvent.keyDown(input, { key: "Enter" });

		expect(screen.getByText("espresso")).toBeInTheDocument();
	});

	it.each([{ isComposing: true }, { keyCode: 229 }])("does not commit Enter during IME composition", (options) => {
		render(<ControlledTagInput />);
		const input = screen.getByRole("textbox");

		fireEvent.change(input, { target: { value: "にほん" } });
		const enterEvent = createEvent.keyDown(input, { key: "Enter", ...options });
		fireEvent(input, enterEvent);

		expect(enterEvent.defaultPrevented).toBe(false);
		expect(input).toHaveValue("にほん");
		expect(screen.queryByText("にほん")).not.toBeInTheDocument();
	});

	it("adds a tag on comma", () => {
		render(<ControlledTagInput />);
		const input = screen.getByRole("textbox");

		fireEvent.change(input, { target: { value: "v60" } });
		fireEvent.keyDown(input, { key: "," });

		expect(screen.getByText("v60")).toBeInTheDocument();
	});

	it("splits comma-separated change values and keeps the final draft", () => {
		render(<ControlledTagInput />);
		const input = screen.getByRole("textbox");

		fireEvent.change(input, { target: { value: "a,b,c" } });

		expect(screen.getByText("a")).toBeInTheDocument();
		expect(screen.getByText("b")).toBeInTheDocument();
		expect(input).toHaveValue("c");
	});

	it("splits comma-separated pasted text into tags", () => {
		render(<ControlledTagInput />);
		const input = screen.getByRole("textbox");

		fireEvent.paste(input, {
			clipboardData: { getData: () => "espresso, pour over" },
		});

		expect(screen.getByText("espresso")).toBeInTheDocument();
		expect(screen.getByText("pour over")).toBeInTheDocument();
	});

	it("replaces selected draft text when pasting comma-separated tags", () => {
		render(<ControlledTagInput />);
		const input = screen.getByRole("textbox") as HTMLInputElement;

		fireEvent.change(input, { target: { value: "abcd" } });
		input.setSelectionRange(1, 3);
		fireEvent.paste(input, {
			clipboardData: { getData: () => "X,Y" },
		});

		expect(screen.getByText("aX")).toBeInTheDocument();
		expect(screen.getByText("Yd")).toBeInTheDocument();
		expect(screen.queryByText("abcd")).not.toBeInTheDocument();
		expect(input).toHaveValue("");
	});

	it("normalizes and deduplicates tags", () => {
		render(<ControlledTagInput normalize={(tag) => tag.trim().toLowerCase()} />);
		const input = screen.getByRole("textbox");

		for (const tag of ["Espresso", "espresso"]) {
			fireEvent.change(input, { target: { value: tag } });
			fireEvent.keyDown(input, { key: "Enter" });
		}

		expect(screen.getAllByText("espresso")).toHaveLength(1);
	});

	it("ignores tags beyond the configured maximum", () => {
		render(<ControlledTagInput maxTags={2} />);
		const input = screen.getByRole("textbox");

		for (const tag of ["first", "second", "third"]) {
			fireEvent.change(input, { target: { value: tag } });
			fireEvent.keyDown(input, { key: "Enter" });
		}

		expect(screen.getByText("first")).toBeInTheDocument();
		expect(screen.getByText("second")).toBeInTheDocument();
		expect(screen.queryByText("third")).not.toBeInTheDocument();
	});

	it("ignores tags longer than the configured maximum", () => {
		render(<ControlledTagInput maxTagLength={3} />);
		const input = screen.getByRole("textbox");

		fireEvent.change(input, { target: { value: "long" } });
		fireEvent.keyDown(input, { key: "Enter" });

		expect(screen.queryByText("long")).not.toBeInTheDocument();
	});

	it("removes the last tag when Backspace is pressed on an empty draft", () => {
		render(<ControlledTagInput />);
		const input = screen.getByRole("textbox");

		for (const tag of ["first", "second"]) {
			fireEvent.change(input, { target: { value: tag } });
			fireEvent.keyDown(input, { key: "Enter" });
		}
		fireEvent.keyDown(input, { key: "Backspace" });

		expect(screen.getByText("first")).toBeInTheDocument();
		expect(screen.queryByText("second")).not.toBeInTheDocument();
	});

	it("removes a chip with its accessible remove button", () => {
		render(<ControlledTagInput />);
		const input = screen.getByRole("textbox");

		fireEvent.change(input, { target: { value: "espresso" } });
		fireEvent.keyDown(input, { key: "Enter" });
		fireEvent.click(screen.getByRole("button", { name: "Remove espresso" }));

		expect(screen.queryByText("espresso")).not.toBeInTheDocument();
	});

	it("commits a pending draft on blur", () => {
		render(<ControlledTagInput />);
		const input = screen.getByRole("textbox");

		fireEvent.change(input, { target: { value: "aeropress" } });
		fireEvent.blur(input);

		expect(screen.getByText("aeropress")).toBeInTheDocument();
	});

	it("prevents Enter from submitting its parent form", () => {
		const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
		render(
			<form onSubmit={onSubmit}>
				<ControlledTagInput />
			</form>,
		);
		const input = screen.getByRole("textbox");

		fireEvent.change(input, { target: { value: "espresso" } });
		const enterEvent = createEvent.keyDown(input, { key: "Enter" });
		fireEvent(input, enterEvent);

		expect(enterEvent.defaultPrevented).toBe(true);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("keeps commas in an option when splitOnComma is false", () => {
		render(<ControlledTagInput splitOnComma={false} />);
		const input = screen.getByRole("textbox");

		fireEvent.change(input, { target: { value: "Light, medium" } });
		fireEvent.keyDown(input, { key: "," });

		expect(screen.queryByText("Light, medium")).not.toBeInTheDocument();
		expect(input).toHaveValue("Light, medium");

		fireEvent.keyDown(input, { key: "Enter" });

		expect(screen.getByText("Light, medium")).toBeInTheDocument();
	});
});

describe("MultiSelect", () => {
	it("toggles options with accessible pressed state and option ordering", () => {
		const { container } = render(<ControlledMultiSelect />);
		const group = screen.getByRole("group", { name: "Methods" });
		const espresso = screen.getByRole("button", { name: "Espresso" });
		const coldBrew = screen.getByRole("button", { name: "Cold Brew" });

		expect(group).toBeInTheDocument();
		expect(espresso).toHaveAttribute("aria-pressed", "false");
		expect(coldBrew).toHaveAttribute("aria-pressed", "true");

		fireEvent.click(espresso);
		expect(espresso).toHaveAttribute("aria-pressed", "true");
		expect(Array.from(formDataFrom(container).getAll("methods"))).toEqual(["espresso", "cold_brew"]);

		fireEvent.click(coldBrew);
		expect(coldBrew).toHaveAttribute("aria-pressed", "false");
		expect(Array.from(formDataFrom(container).getAll("methods"))).toEqual(["espresso"]);
	});

	it("renders hidden inputs only for selected values when a name is supplied", () => {
		const { container } = render(<ControlledMultiSelect />);
		const values = Array.from(formDataFrom(container).getAll("methods"));

		expect(values).toEqual(["cold_brew"]);
	});
});
