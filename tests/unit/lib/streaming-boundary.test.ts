import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("root streaming boundary", () => {
	// A root loading file makes Next.js send the 200 status before the page runs,
	// so notFound() on a missing brew, post, thread or profile can no longer return 404.
	it("has no root loading file", () => {
		expect(existsSync(resolve(process.cwd(), "src/app/loading.tsx"))).toBe(false);
	});
});
