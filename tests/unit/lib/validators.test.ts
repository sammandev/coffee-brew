import { brewSchema, brewSessionSchema, faqItemSchema, landingSectionSchema, reviewSchema } from "@/lib/validators";

describe("brewSchema", () => {
	it("accepts valid brew payload", () => {
		const result = brewSchema.safeParse({
			name: "Morning V60",
			brewMethod: "V60",
			coffeeBeans: "Ethiopia Heirloom",
			brandRoastery: "Sunrise Roastery",
			waterType: "Filtered",
			waterPpm: 120,
			temperature: 93,
			temperatureUnit: "C",
			grindSize: "Medium Fine",
			grindClicks: 18,
			brewTimeSeconds: 190,
			brewerName: "Sam",
			notes: "Juicy and floral",
			status: "published",
		});

		expect(result.success).toBe(true);
	});

	it("stores a slug or loosely typed method as its listed label", () => {
		const payload = {
			name: "Morning V60",
			coffeeBeans: "Ethiopia Heirloom",
			brandRoastery: "Sunrise Roastery",
			waterType: "Filtered",
			waterPpm: 120,
			temperature: 93,
			temperatureUnit: "C",
			grindSize: "Medium Fine",
			brewTimeSeconds: 190,
			brewerName: "Sam",
			status: "draft",
		};

		expect(brewSchema.parse({ ...payload, brewMethod: "pour_over" }).brewMethod).toBe("Pour Over");
		expect(brewSchema.parse({ ...payload, brewMethod: "french press" }).brewMethod).toBe("French Press");
		expect(brewSchema.parse({ ...payload, brewMethod: "Vietnamese Phin" }).brewMethod).toBe("Vietnamese Phin");
	});

	it("rejects out-of-range ppm", () => {
		const result = brewSchema.safeParse({
			name: "Bad Brew",
			brewMethod: "V60",
			coffeeBeans: "Beans",
			brandRoastery: "Roastery",
			waterType: "Tap",
			waterPpm: 3000,
			temperature: 93,
			temperatureUnit: "C",
			grindSize: "Medium",
			brewTimeSeconds: 100,
			brewerName: "Sam",
			status: "draft",
		});

		expect(result.success).toBe(false);
	});
});

describe("reviewSchema", () => {
	it("rejects score higher than 5", () => {
		const result = reviewSchema.safeParse({
			acidity: 6,
			sweetness: 4,
			body: 4,
			aroma: 4,
			balance: 4,
		});

		expect(result.success).toBe(false);
	});
});

describe("landingSectionSchema", () => {
	it("accepts bilingual localized fields", () => {
		const result = landingSectionSchema.safeParse({
			section_type: "feature_grid",
			title: "English Title",
			title_id: "Judul Indonesia",
			subtitle: "English subtitle",
			subtitle_id: "Subjudul Indonesia",
			body: "English body",
			body_id: "Konten Indonesia",
			config: { ctaText: "Explore" },
			config_id: { ctaText: "Lihat" },
			order_index: 0,
			is_visible: true,
		});

		expect(result.success).toBe(true);
	});
});

describe("faqItemSchema", () => {
	it("requires bilingual question and answer fields", () => {
		const pass = faqItemSchema.safeParse({
			question_en: "What is Coffee Brew?",
			answer_en: "A coffee platform.",
			question_id: "Apa itu Coffee Brew?",
			answer_id: "Platform kopi.",
			order_index: 0,
			is_visible: true,
		});

		const fail = faqItemSchema.safeParse({
			question_en: "Only English",
			answer_en: "Only English",
			order_index: 0,
			is_visible: true,
		});

		expect(pass.success).toBe(true);
		expect(fail.success).toBe(false);
	});
});

describe("guided brewing fields", () => {
	const base = {
		name: "Morning V60",
		brewMethod: "V60",
		coffeeBeans: "Ethiopia Heirloom",
		brandRoastery: "Sunrise Roastery",
		waterType: "Filtered",
		waterPpm: 120,
		temperature: 93,
		temperatureUnit: "C",
		grindSize: "Medium Fine",
		brewTimeSeconds: 190,
		status: "published",
	};

	it("keeps recipes without amounts or steps valid", () => {
		const result = brewSchema.safeParse(base);

		expect(result.success).toBe(true);
		expect(result.data?.steps).toEqual([]);
		expect(result.data?.coffeeDoseGrams).toBeUndefined();
	});

	it("accepts dose, water, servings and steps", () => {
		const result = brewSchema.safeParse({
			...base,
			coffeeDoseGrams: 15,
			waterGrams: 250,
			yieldServings: 1,
			steps: [
				{ kind: "bloom", title: "Bloom", instruction: "Wet the grounds", durationSeconds: 45, waterGrams: 45 },
				{ kind: "pour", title: "Pour", durationSeconds: 60, waterGrams: 205 },
			],
		});

		expect(result.success).toBe(true);
		expect(result.data?.steps[1].instruction).toBe("");
	});

	it("rejects an unknown step kind, an empty title and more than 20 steps", () => {
		const step = { kind: "pour", title: "Pour", durationSeconds: 10, waterGrams: null };

		expect(brewSchema.safeParse({ ...base, steps: [{ ...step, kind: "dance" }] }).success).toBe(false);
		expect(brewSchema.safeParse({ ...base, steps: [{ ...step, title: " " }] }).success).toBe(false);
		expect(brewSchema.safeParse({ ...base, steps: Array.from({ length: 21 }, () => step) }).success).toBe(false);
	});

	it("rejects a zero dose", () => {
		expect(brewSchema.safeParse({ ...base, coffeeDoseGrams: 0 }).success).toBe(false);
	});
});

describe("brewSessionSchema", () => {
	it("accepts a batch scaled beyond the recipe's own limits", () => {
		const result = brewSessionSchema.safeParse({
			brewId: "3f0e3c0a-5b1d-4b7e-9d53-6a1f0c2b7a11",
			coffeeDoseGrams: 4000,
			waterGrams: 60000,
			durationSeconds: 240,
		});
		expect(result.success).toBe(true);
	});

	it("accepts a finished brew with an optional rating", () => {
		const result = brewSessionSchema.safeParse({
			brewId: "3e0c8a2e-6f0e-4a57-9d3b-0f9f1e7f2a11",
			coffeeDoseGrams: 15,
			waterGrams: 250,
			durationSeconds: 185,
			rating: 4,
			notes: "Sweet",
		});

		expect(result.success).toBe(true);
	});

	it("accepts known issues and rejects unknown values or more than four", () => {
		const base = {
			brewId: "3e0c8a2e-6f0e-4a57-9d3b-0f9f1e7f2a11",
			durationSeconds: 185,
		};

		expect(brewSessionSchema.safeParse({ ...base, issues: ["sour", "weak"] }).success).toBe(true);
		expect(brewSessionSchema.safeParse({ ...base, issues: ["sweet"] }).success).toBe(false);
		expect(brewSessionSchema.safeParse({ ...base, issues: ["sour", "bitter", "weak", "strong", "sour"] }).success).toBe(
			false,
		);
	});

	it("rejects a rating above 5 and a missing brew id", () => {
		expect(
			brewSessionSchema.safeParse({ brewId: "3e0c8a2e-6f0e-4a57-9d3b-0f9f1e7f2a11", durationSeconds: 10, rating: 6 })
				.success,
		).toBe(false);
		expect(brewSessionSchema.safeParse({ durationSeconds: 10 }).success).toBe(false);
	});
});
