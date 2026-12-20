import { apiError, apiOk } from "@/lib/api";
import { getSessionContext } from "@/lib/auth";
import { normalizeRecommendedMethods } from "@/lib/brew-catalog";
import { BREW_IMAGE_BUCKET, toManagedBrewImagePath } from "@/lib/brew-images";
import { replaceBrewSteps } from "@/lib/brew-steps";
import { revalidatePublicCache } from "@/lib/cache-invalidation";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { sanitizeForStorage, validatePlainTextLength } from "@/lib/rich-text";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isMissingColumnError } from "@/lib/supabase-errors";
import type { Role } from "@/lib/types";
import { brewSchema } from "@/lib/validators";

const BREW_OPTIONAL_COLUMNS = ["image_url", "image_alt", "tags", "bean_process", "recommended_methods"] as const;
const BREW_GUIDE_COLUMNS = ["coffee_dose_grams", "water_grams", "yield_servings"] as const;

type BrewRecord = Record<string, unknown>;

async function getUserRoleById(
	supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
	userId: string,
): Promise<Role | null> {
	const { data, error } = await supabase.rpc("user_role", { user_id: userId });
	if (error) {
		return null;
	}
	if (data === "user" || data === "admin" || data === "superuser") {
		return data;
	}
	return null;
}

function normalizeTags(raw: unknown) {
	if (!Array.isArray(raw)) return [];
	const normalized: string[] = [];

	for (const item of raw) {
		if (typeof item !== "string") continue;
		const value = item.trim().toLowerCase();
		if (!value || normalized.includes(value)) continue;
		normalized.push(value);
	}

	return normalized.slice(0, 10);
}

const BREW_COLUMNS =
	"id, owner_id, name, brew_method, bean_process, coffee_beans, brand_roastery, water_type, water_ppm, temperature, temperature_unit, grind_size, grind_clicks, brew_time_seconds, coffee_dose_grams, water_grams, yield_servings, brewer_name, notes, status, image_url, image_alt, tags, recommended_methods, grind_reference_image_url, grind_reference_image_alt, created_at, updated_at";

async function updateAndLoadBrew(
	supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
	id: string,
	patch: BrewRecord,
	current: BrewRecord,
) {
	const updateResult = await supabase.from("brews").update(patch).eq("id", id);
	if (updateResult.error) {
		return { brew: null as BrewRecord | null, error: updateResult.error };
	}

	const refreshed = await supabase.from("brews").select(BREW_COLUMNS).eq("id", id).maybeSingle();
	if (refreshed.error) {
		return {
			brew: {
				...current,
				...patch,
			},
			error: null,
		};
	}

	return {
		brew:
			refreshed.data ??
			({
				...current,
				...patch,
			} as BrewRecord),
		error: null,
	};
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	const supabase = await createSupabaseServerClient();
	const session = await getSessionContext();

	const { data: brew, error } = await supabase.from("brews").select(BREW_COLUMNS).eq("id", id).maybeSingle();

	if (error || !brew) {
		return apiError("Brew not found", 404);
	}

	if (brew.status !== "published") {
		if (!session) {
			return apiError("Unauthorized", 401);
		}

		const isOwner = brew.owner_id === session.userId;
		const isAdmin = session.role === "admin" || session.role === "superuser";

		if (!isOwner && !isAdmin) {
			return apiError("Forbidden", 403);
		}
	}

	return apiOk({ brew });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	const supabase = await createSupabaseServerClient();
	const session = await getSessionContext();

	if (!session) {
		return apiError("Unauthorized", 401);
	}

	const body = await request.json().catch(() => null);
	if (!body || typeof body !== "object") {
		return apiError("Invalid brew payload", 400);
	}
	const payload = body as Record<string, unknown>;

	const { data: current } = await supabase.from("brews").select(BREW_COLUMNS).eq("id", id).maybeSingle();

	if (!current) {
		return apiError("Brew not found", 404);
	}

	const isOwner = current.owner_id === session.userId;
	if (!isOwner) {
		if (session.role === "admin") {
			const ownerRole = await getUserRoleById(supabase, current.owner_id);
			if (!ownerRole) {
				return apiError("Forbidden", 403, "Unable to verify brew owner role.");
			}
			if (ownerRole === "superuser") {
				return apiError("Forbidden", 403, "Admin cannot moderate superuser brews.");
			}
		} else if (session.role !== "superuser") {
			return apiError("Forbidden", 403);
		}
	}

	const normalizedBody = (() => {
		const notes = typeof payload.notes === "string" ? payload.notes : "";
		const imageUrl = typeof payload.imageUrl === "string" ? payload.imageUrl.trim() : "";
		const imageAlt = typeof payload.imageAlt === "string" ? payload.imageAlt.trim() : "";
		const beanProcess = typeof payload.beanProcess === "string" ? payload.beanProcess.trim() : "";
		const tags = normalizeTags(payload.tags);
		const recommendedMethods = normalizeRecommendedMethods(payload.recommendedMethods);
		return {
			...payload,
			notes: sanitizeForStorage(notes),
			imageUrl: imageUrl.length > 0 ? imageUrl : null,
			imageAlt: imageAlt.length > 0 ? imageAlt : null,
			beanProcess: beanProcess.length > 0 ? beanProcess : null,
			recommendedMethods,
			tags,
		};
	})();
	const parsed = brewSchema.safeParse(normalizedBody);

	if (!parsed.success) {
		return apiError("Invalid brew payload", 400, parsed.error.message);
	}

	if (!validatePlainTextLength(parsed.data.notes ?? "", { allowEmpty: true, max: 5000 })) {
		return apiError("Invalid brew payload", 400, "Notes must be 5000 characters or fewer.");
	}

	if (parsed.data.imageAlt && !parsed.data.imageUrl) {
		return apiError("Invalid brew payload", 400, "Image alt text requires an image URL.");
	}

	const previousImageUrl = typeof current.image_url === "string" ? current.image_url : null;
	const nextImageUrl = parsed.data.imageUrl ?? null;
	const { data: ownerProfile } = await supabase
		.from("profiles")
		.select("display_name, email")
		.eq("id", current.owner_id)
		.maybeSingle<{ display_name: string | null; email: string | null }>();
	const brewerName =
		ownerProfile?.display_name?.trim() ||
		ownerProfile?.email ||
		(typeof current.brewer_name === "string" ? current.brewer_name : "Unknown");

	const updatePayload = {
		name: parsed.data.name,
		brew_method: parsed.data.brewMethod,
		bean_process: parsed.data.beanProcess ?? null,
		coffee_beans: parsed.data.coffeeBeans,
		brand_roastery: parsed.data.brandRoastery,
		water_type: parsed.data.waterType,
		water_ppm: parsed.data.waterPpm,
		temperature: parsed.data.temperature,
		temperature_unit: parsed.data.temperatureUnit,
		grind_size: parsed.data.grindSize,
		grind_clicks: parsed.data.grindClicks ?? null,
		brew_time_seconds: parsed.data.brewTimeSeconds,
		coffee_dose_grams: parsed.data.coffeeDoseGrams ?? null,
		water_grams: parsed.data.waterGrams ?? null,
		yield_servings: parsed.data.yieldServings ?? null,
		brewer_name: brewerName,
		notes: parsed.data.notes ?? null,
		status: parsed.data.status,
		recommended_methods: parsed.data.recommendedMethods ?? [],
	};

	let imageColumnsApplied = true;
	let { brew: data, error } = await updateAndLoadBrew(
		supabase,
		id,
		{
			...updatePayload,
			image_url: nextImageUrl,
			image_alt: parsed.data.imageAlt ?? null,
			tags: parsed.data.tags ?? [],
		},
		current as BrewRecord,
	);

	if (error && isMissingColumnError(error, [...BREW_OPTIONAL_COLUMNS, ...BREW_GUIDE_COLUMNS])) {
		const missingImageColumns = isMissingColumnError(error, ["image_url", "image_alt"]);
		const missingTagsColumn = isMissingColumnError(error, ["tags"]);
		const missingBeanProcessColumn = isMissingColumnError(error, ["bean_process"]);
		const missingRecommendedMethodsColumn = isMissingColumnError(error, ["recommended_methods"]);
		imageColumnsApplied = !missingImageColumns;

		console.warn("[brews:update] optional columns missing, retrying update with compatibility payload");
		const compatibilityPayload: Record<string, unknown> = {
			...updatePayload,
			...(missingImageColumns
				? {}
				: {
						image_url: nextImageUrl,
						image_alt: parsed.data.imageAlt ?? null,
					}),
			...(missingTagsColumn ? {} : { tags: parsed.data.tags ?? [] }),
		};
		if (missingBeanProcessColumn) delete compatibilityPayload.bean_process;
		if (missingRecommendedMethodsColumn) delete compatibilityPayload.recommended_methods;
		if (isMissingColumnError(error, [...BREW_GUIDE_COLUMNS])) {
			for (const column of BREW_GUIDE_COLUMNS) delete compatibilityPayload[column];
		}
		({ brew: data, error } = await updateAndLoadBrew(supabase, id, compatibilityPayload, current as BrewRecord));
	}

	if (error) {
		return apiError("Could not update brew", 500, error.message);
	}

	// Clients that do not send steps (older forms, status-only moderation) keep the stored ones.
	if (Array.isArray(payload.steps)) {
		const stepsError = await replaceBrewSteps(supabase, id, parsed.data.steps);
		if (stepsError) {
			return apiError("Brew saved, but its steps could not be saved", 500, stepsError.message);
		}
	}

	if (imageColumnsApplied) {
		const removedPaths: string[] = [];
		if (previousImageUrl && previousImageUrl !== nextImageUrl) {
			const previousPath = toManagedBrewImagePath(previousImageUrl);
			if (previousPath) removedPaths.push(previousPath);
		}

		if (removedPaths.length > 0) {
			await createSupabaseAdminClient().storage.from(BREW_IMAGE_BUCKET).remove(removedPaths);
		}
	}

	revalidatePublicCache([CACHE_TAGS.BREWS, CACHE_TAGS.BREW_DETAIL, CACHE_TAGS.LANDING]);
	return apiOk({ brew: data });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	const supabase = await createSupabaseServerClient();
	const session = await getSessionContext();

	if (!session) {
		return apiError("Unauthorized", 401);
	}

	const { data: current } = await supabase.from("brews").select(BREW_COLUMNS).eq("id", id).maybeSingle();

	if (!current) {
		return apiError("Brew not found", 404);
	}

	const isOwner = current.owner_id === session.userId;
	if (!isOwner) {
		if (session.role === "superuser") {
			// allow
		} else if (session.role === "admin") {
			const ownerRole = await getUserRoleById(supabase, current.owner_id);
			if (!ownerRole) {
				return apiError("Forbidden", 403, "Unable to verify brew owner role.");
			}
			if (ownerRole === "superuser") {
				return apiError("Forbidden", 403, "Admin cannot moderate superuser brews.");
			}
		} else {
			return apiError("Forbidden", 403);
		}
	}

	const { error } = await supabase.from("brews").delete().eq("id", id);

	if (error) {
		return apiError("Could not delete brew", 500, error.message);
	}

	const removedPaths = [toManagedBrewImagePath(typeof current.image_url === "string" ? current.image_url : null)].filter(
		(value): value is string => Boolean(value),
	);
	if (removedPaths.length > 0) {
		await createSupabaseAdminClient().storage.from(BREW_IMAGE_BUCKET).remove(removedPaths);
	}

	return apiOk({ success: true });
}
