import { describe, expect, it } from "vitest";
import { resolveMethodFamily } from "@/lib/brew-guide";
import { BREW_METHODS, isListedBrewMethod, normalizeBrewMethod } from "@/lib/brew-methods";

describe("brew method list", () => {
	it("turns stored slugs into the listed label", () => {
		expect(normalizeBrewMethod("pour_over")).toBe("Pour Over");
		expect(normalizeBrewMethod("cold-brew")).toBe("Cold Brew");
		expect(normalizeBrewMethod("espresso")).toBe("Espresso");
	});

	it("matches listed methods whatever the case and spacing", () => {
		expect(normalizeBrewMethod("  french   press ")).toBe("French Press");
		expect(normalizeBrewMethod("AEROPRESS")).toBe("AeroPress");
	});

	it("keeps a method that is not on the list as the author typed it", () => {
		expect(normalizeBrewMethod("  IKEA UPPFYLLD ")).toBe("IKEA UPPFYLLD");
		expect(isListedBrewMethod("IKEA UPPFYLLD")).toBe(false);
		expect(isListedBrewMethod("pour_over")).toBe(true);
	});

	it("gives every listed method its own suggested steps", () => {
		for (const method of BREW_METHODS) {
			expect(resolveMethodFamily(method), method).not.toBe("generic");
		}
	});

	it("keeps a qualifier written in another script", () => {
		expect(normalizeBrewMethod("V60 手冲")).toBe("V60 手冲");
		expect(isListedBrewMethod("V60 手冲")).toBe(false);
	});

	it("treats any dash as a separator, in the label and in the suggested steps", () => {
		expect(normalizeBrewMethod("Cold\u2013Brew")).toBe("Cold Brew");
		expect(resolveMethodFamily("Cold\u2013Brew")).toBe("cold_brew");
	});
});
