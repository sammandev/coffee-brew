import { z } from "zod";
import { BREW_STEP_KINDS, MAX_LOGGED_DOSE_GRAMS, MAX_LOGGED_WATER_GRAMS } from "@/lib/brew-guide";
import { normalizeBrewMethod } from "@/lib/brew-methods";
import { BREW_ISSUES } from "@/lib/brew-troubleshoot";
import { FORUM_REACTION_TYPES, FORUM_THREAD_SORT_VALUES } from "@/lib/constants";

export const brewStepSchema = z.object({
	kind: z.enum(BREW_STEP_KINDS).default("pour"),
	title: z.string().trim().min(1).max(80),
	instruction: z.string().trim().max(600).default(""),
	durationSeconds: z.number().int().min(0).max(86400),
	waterGrams: z.number().positive().max(20000).nullable().optional(),
});

export const brewSessionSchema = z.object({
	brewId: z.string().uuid(),
	// Scaled batches can exceed a recipe's own limits, so these follow the column capacity.
	coffeeDoseGrams: z.number().positive().max(MAX_LOGGED_DOSE_GRAMS).nullable().optional(),
	waterGrams: z.number().positive().max(MAX_LOGGED_WATER_GRAMS).nullable().optional(),
	durationSeconds: z.number().int().min(0).max(172800),
	rating: z.number().int().min(1).max(5).nullable().optional(),
	notes: z.string().trim().max(2000).optional(),
	issues: z.array(z.enum(BREW_ISSUES)).max(4).optional(),
});

export const brewSchema = z.object({
	name: z.string().trim().min(2).max(120),
	brewMethod: z.string().trim().min(2).max(80).transform(normalizeBrewMethod),
	beanProcess: z.string().trim().max(120).nullable().optional(),
	coffeeBeans: z.string().trim().min(2).max(120),
	brandRoastery: z.string().trim().min(2).max(120),
	waterType: z.string().trim().min(2).max(80),
	waterPpm: z.number().int().min(0).max(1000),
	temperature: z.number().min(0).max(120),
	temperatureUnit: z.enum(["C", "F"]).default("C"),
	grindSize: z.string().trim().min(1).max(80),
	grindClicks: z.number().int().min(0).max(200).nullable().optional(),
	brewTimeSeconds: z.number().int().min(10).max(86400),
	coffeeDoseGrams: z.number().positive().max(2000).nullable().optional(),
	waterGrams: z.number().positive().max(20000).nullable().optional(),
	yieldServings: z.number().int().min(1).max(50).nullable().optional(),
	steps: z.array(brewStepSchema).max(20).default([]),
	brewerName: z.string().trim().min(2).max(120).optional(),
	notes: z.string().trim().max(30000).optional(),
	imageUrl: z.string().trim().url().max(2000).nullable().optional(),
	imageAlt: z.string().trim().max(200).nullable().optional(),
	recommendedMethods: z
		.array(z.enum(["espresso", "cold_brew", "pour_over"]))
		.max(3)
		.default([]),
	tags: z.array(z.string().trim().min(1).max(32)).max(10).default([]),
	status: z.enum(["draft", "published", "hidden"]).default("draft"),
});

export const reviewSchema = z.object({
	acidity: z.number().int().min(1).max(5),
	sweetness: z.number().int().min(1).max(5),
	body: z.number().int().min(1).max(5),
	aroma: z.number().int().min(1).max(5),
	balance: z.number().int().min(1).max(5),
	star_rating: z.number().int().min(1).max(5),
	notes: z.string().trim().max(15000).optional(),
});

export const localizedConfigSchema = z.record(z.string(), z.unknown()).default({});

export const landingSectionSchema = z.object({
	section_type: z.enum(["hero", "feature_grid", "stats", "cta", "testimonial", "custom"]),
	title: z.string().trim().min(2).max(120),
	title_id: z.string().trim().max(120).nullable().optional(),
	subtitle: z.string().trim().max(240).nullable().optional(),
	subtitle_id: z.string().trim().max(240).nullable().optional(),
	body: z.string().trim().max(4000).nullable().optional(),
	body_id: z.string().trim().max(4000).nullable().optional(),
	config: localizedConfigSchema,
	config_id: localizedConfigSchema.optional(),
	order_index: z.number().int().min(0).max(999),
	is_visible: z.boolean().optional(),
	status: z.enum(["draft", "published", "hidden"]).default("published"),
});

export const faqItemSchema = z.object({
	question_en: z.string().trim().min(3).max(300),
	answer_en: z.string().trim().min(3).max(5000),
	question_id: z.string().trim().min(3).max(300),
	answer_id: z.string().trim().min(3).max(5000),
	order_index: z.number().int().min(0).max(999).default(0),
	is_visible: z.boolean().optional(),
	status: z.enum(["draft", "published", "hidden"]).default("published"),
});

export const forumThreadSchema = z.object({
	subforumId: z.string().uuid(),
	title: z.string().trim().min(4).max(180),
	content: z.string().trim().min(4).max(30000),
	tags: z.array(z.string().trim().min(1).max(32)).max(10).optional().default([]),
});

export const forumThreadUpdateSchema = z.object({
	title: z.string().trim().min(4).max(180).optional(),
	content: z.string().trim().min(4).max(30000).optional(),
	tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
	subforumId: z.string().uuid().optional(),
});

export const forumCommentSchema = z.object({
	content: z.string().trim().min(1).max(15000),
	parentCommentId: z.string().uuid().nullable().optional(),
});

export const forumThreadListQuerySchema = z.object({
	subforum: z.string().trim().min(1).max(120).optional(),
	q: z.string().trim().max(120).optional(),
	tag: z.string().trim().max(32).optional(),
	author: z.string().trim().max(120).optional(),
	from: z
		.string()
		.trim()
		.regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/)
		.optional(),
	to: z
		.string()
		.trim()
		.regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/)
		.optional(),
	sort: z.enum(FORUM_THREAD_SORT_VALUES).optional().default("latest"),
	page: z.coerce.number().int().min(1).max(2000).optional().default(1),
	perPage: z.coerce.number().int().min(1).max(50).optional().default(12),
});

export const forumPollCreateSchema = z.object({
	question: z.string().trim().min(4).max(240),
	options: z.array(z.string().trim().min(1).max(120)).min(2).max(10),
	closesAt: z.string().datetime().nullable().optional(),
});

export const forumPollVoteSchema = z.object({
	optionIndex: z.number().int().min(0).max(9),
});

export const forumReportCreateSchema = z.object({
	targetType: z.enum(["thread", "comment", "reply"]),
	targetId: z.string().uuid(),
	reason: z.string().trim().min(3).max(160),
	detail: z.string().trim().max(1000).optional(),
});

export const forumReportUpdateSchema = z.object({
	status: z.enum(["open", "resolved", "dismissed"]),
	resolutionNote: z.string().trim().max(1000).optional(),
	assigneeId: z.string().uuid().nullable().optional(),
});

export const forumDraftSchema = z.object({
	draftType: z.enum(["thread", "comment"]),
	subforumId: z.string().uuid().nullable().optional(),
	threadId: z.string().uuid().nullable().optional(),
	payload: z.record(z.string(), z.unknown()).default({}),
});

export const forumMentionSearchSchema = z.object({
	q: z.string().trim().min(1).max(40),
	limit: z.coerce.number().int().min(1).max(20).optional().default(8),
});

export const forumCategorySchema = z.object({
	id: z.string().uuid().optional(),
	slug: z
		.string()
		.trim()
		.min(2)
		.max(120)
		.regex(/^[a-z0-9-]+$/),
	name_en: z.string().trim().min(2).max(120),
	name_id: z.string().trim().min(2).max(120),
	description_en: z.string().trim().max(500).optional().nullable(),
	description_id: z.string().trim().max(500).optional().nullable(),
	order_index: z.number().int().min(0).max(999).default(0),
	is_visible: z.boolean().default(true),
});

export const forumSubforumSchema = z.object({
	id: z.string().uuid().optional(),
	category_id: z.string().uuid(),
	slug: z
		.string()
		.trim()
		.min(2)
		.max(120)
		.regex(/^[a-z0-9-]+$/),
	name_en: z.string().trim().min(2).max(120),
	name_id: z.string().trim().min(2).max(120),
	description_en: z.string().trim().max(500).optional().nullable(),
	description_id: z.string().trim().max(500).optional().nullable(),
	order_index: z.number().int().min(0).max(999).default(0),
	is_visible: z.boolean().default(true),
});

export const badgeDefinitionSchema = z.object({
	id: z.string().uuid().optional(),
	badge_key: z
		.string()
		.trim()
		.min(2)
		.max(40)
		.regex(/^[a-z0-9_-]+$/),
	label_en: z.string().trim().min(2).max(80),
	label_id: z.string().trim().min(2).max(80),
	min_points: z.number().int().min(0).max(100000),
	color_hex: z
		.string()
		.trim()
		.regex(/^#[0-9a-fA-F]{6}$/)
		.optional()
		.nullable(),
	is_active: z.boolean().default(true),
});

export const forumReactionSchema = z
	.object({
		targetType: z.enum(["thread", "comment"]),
		targetId: z.string().uuid(),
		reaction: z.enum(FORUM_REACTION_TYPES),
	})
	.strict();

export const moderationSchema = z.object({
	targetType: z.enum(["brew", "thread", "comment"]),
	targetId: z.string().uuid(),
	hide: z.boolean(),
	reason: z.string().trim().min(2).max(300).optional(),
});

export const newsletterSubscribeSchema = z.object({
	email: z.string().email(),
	consent: z.literal(true),
	source: z.string().trim().max(100).default("app"),
});

export const newsletterUnsubscribeSchema = z.object({
	email: z.string().email(),
});

export const rbacUpdateSchema = z.object({
	role: z.enum(["user", "admin", "superuser"]),
	permissions: z.array(
		z.object({
			resource: z.enum(["landing", "brews", "catalog", "forum", "reviews", "users", "rbac"]),
			action: z.enum(["create", "read", "update", "delete", "moderate", "manage_permissions", "manage_users"]),
		}),
	),
});

export const userActionSchema = z.object({
	reason: z.string().trim().max(300).optional(),
});

export const superuserCreateUserSchema = z
	.object({
		email: z.string().trim().email(),
		password: z.string().min(8).max(128),
		displayName: z.string().trim().min(2).max(120).optional(),
		role: z.enum(["user", "admin"]),
		emailConfirmed: z.boolean().optional().default(true),
	})
	.strict();

export const superuserUpdateUserRoleSchema = z
	.object({
		role: z.enum(["user", "admin"]),
	})
	.strict();

export const blogPostSchema = z.object({
	slug: z
		.string()
		.trim()
		.min(3)
		.max(140)
		.regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, or hyphens"),
	title_en: z.string().trim().min(3).max(180),
	title_id: z.string().trim().min(3).max(180),
	excerpt_en: z.string().trim().min(3).max(6000),
	excerpt_id: z.string().trim().min(3).max(6000),
	body_en: z.string().trim().min(10).max(180000),
	body_id: z.string().trim().min(10).max(180000),
	hero_image_url: z.string().trim().url(),
	hero_image_alt_en: z.string().trim().min(2).max(200),
	hero_image_alt_id: z.string().trim().min(2).max(200),
	tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
	reading_time_minutes: z.number().int().min(1).max(240).default(3),
	status: z.enum(["draft", "published", "hidden"]).default("draft"),
	published_at: z.string().datetime().nullable().optional(),
});

export const blogReactionSchema = z
	.object({
		postId: z.string().uuid(),
		reaction: z.enum(FORUM_REACTION_TYPES),
	})
	.strict();

export const siteSettingsSchema = z.object({
	app_name: z.string().trim().min(2).max(80),
	tab_title: z.string().trim().min(2).max(80),
	home_title_en: z.string().trim().max(180).nullable().optional(),
	home_title_id: z.string().trim().max(180).nullable().optional(),
	home_subtitle_en: z.string().trim().max(600).nullable().optional(),
	home_subtitle_id: z.string().trim().max(600).nullable().optional(),
	navbar_links: z
		.array(
			z.object({
				href: z.string().trim().regex(/^\//),
				label_en: z.string().trim().min(1).max(80),
				label_id: z.string().trim().min(1).max(80),
				is_visible: z.boolean(),
			}),
		)
		.max(20),
	footer_tagline_en: z.string().trim().min(2).max(240),
	footer_tagline_id: z.string().trim().min(2).max(240),
	footer_description_en: z.string().trim().min(2).max(400),
	footer_description_id: z.string().trim().min(2).max(400),
	footer_links: z
		.array(
			z.object({
				group: z.enum(["sitemap", "community", "support"]),
				href: z.string().trim().regex(/^\//),
				label_en: z.string().trim().min(1).max(80),
				label_id: z.string().trim().min(1).max(80),
				is_visible: z.boolean(),
			}),
		)
		.max(40),
	enable_google_login: z.boolean(),
	enable_magic_link_login: z.boolean(),
	enable_signup: z.boolean(),
	tab_icon_url: z.string().trim().url().max(2000).nullable().optional(),
	tab_icon_storage_path: z.string().trim().max(400).nullable().optional(),
});

export const profileDisplayNameSchema = z.object({
	display_name: z.string().trim().min(2).max(120),
});

export const profilePreferencesSchema = z
	.object({
		display_name: z.string().trim().min(2).max(120).optional(),
		mention_handle: z
			.string()
			.trim()
			.min(3)
			.max(32)
			.regex(/^[a-z0-9_]+$/)
			.optional(),
		is_profile_private: z.boolean().optional(),
		show_online_status: z.boolean().optional(),
		dm_privacy: z.enum(["everyone", "verified_only", "nobody"]).optional(),
	})
	.strict();

export const profileAccountDeleteSchema = z
	.object({
		confirmEmail: z.string().trim().email(),
		reason: z.string().trim().max(500).optional(),
	})
	.strict();

export const dmConversationStartSchema = z
	.object({
		recipientId: z.string().uuid(),
	})
	.strict();

export const dmConversationListQuerySchema = z
	.object({
		view: z.enum(["active", "archived"]).optional().default("active"),
		q: z.string().trim().max(120).optional(),
		limit: z.coerce.number().int().min(1).max(50).optional().default(20),
		cursor: z.string().datetime().optional(),
	})
	.strict();

export const dmMessageListQuerySchema = z
	.object({
		limit: z.coerce.number().int().min(1).max(100).optional().default(40),
		cursor: z.string().datetime().optional(),
	})
	.strict();

export const dmMessageCreateSchema = z
	.object({
		body_html: z.string().trim().max(120000).optional(),
		attachment_urls: z.array(z.string().trim().url().max(2000)).max(8).optional().default([]),
	})
	.strict()
	.refine((value) => {
		const hasBody = typeof value.body_html === "string" && value.body_html.trim().length > 0;
		const hasAttachments = value.attachment_urls.length > 0;
		return hasBody || hasAttachments;
	}, "Message requires text or at least one attachment.");

export const dmMessageUpdateSchema = z
	.object({
		body_html: z.string().trim().min(1).max(120000),
	})
	.strict();

export const dmReportCreateSchema = z
	.object({
		conversationId: z.string().uuid(),
		messageId: z.string().uuid(),
		reason: z.string().trim().min(3).max(180),
		detail: z.string().trim().max(1200).optional(),
	})
	.strict();

export const dmReportUpdateSchema = z
	.object({
		status: z.enum(["open", "resolved", "dismissed"]),
		resolutionNote: z.string().trim().max(1200).optional(),
	})
	.strict();

export type BrewSchemaInput = z.infer<typeof brewSchema>;
export type ReviewSchemaInput = z.infer<typeof reviewSchema>;
