import { describe, expect, it } from "vitest";
import { type EditableBrewStep, toStepPayload } from "@/components/forms/brew-steps-editor";

function row(patch: Partial<EditableBrewStep>): EditableBrewStep {
	return { key: "k", kind: "pour", title: "", instruction: "", durationSeconds: "", waterGrams: "", ...patch };
}

describe("toStepPayload", () => {
	it("keeps a pour that has only water and timing, named after its type", () => {
		expect(toStepPayload([row({ durationSeconds: "30", waterGrams: "60" })])).toEqual([
			{ kind: "pour", title: "Pour", instruction: "", durationSeconds: 30, waterGrams: 60 },
		]);
	});

	it("drops rows left completely blank", () => {
		expect(toStepPayload([row({}), row({ title: " Bloom " })])).toHaveLength(1);
	});
});
