import { apiError, apiOk } from "@/lib/api";
import { getSessionContext } from "@/lib/auth";
import { isLowRating, normalizeBrewIssues } from "@/lib/brew-troubleshoot";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { brewSessionSchema } from "@/lib/validators";

const SESSION_COLUMNS =
	"id, brew_id, brew_name, brew_method, coffee_dose_grams, water_grams, duration_seconds, rating, issues, notes, created_at";

export async function GET() {
	const session = await getSessionContext();
	if (!session) return apiError("Unauthorized", 401);

	const supabase = await createSupabaseServerClient();
	const { data, error } = await supabase
		.from("brew_sessions")
		.select(SESSION_COLUMNS)
		.eq("user_id", session.userId)
		.order("created_at", { ascending: false })
		.limit(50);

	if (error) return apiError("Could not load brew log", 500, error.message);
	return apiOk({ sessions: data ?? [] });
}

export async function POST(request: Request) {
	const session = await getSessionContext();
	if (!session) return apiError("Unauthorized", 401);
	if (session.status !== "active") return apiError("Account blocked or disabled", 403);

	const parsed = brewSessionSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return apiError("Invalid brew session payload", 400, parsed.error.message);

	const supabase = await createSupabaseServerClient();
	// Read through the caller's own access so a hidden or draft brew of someone else cannot be logged.
	const { data: brew } = await supabase
		.from("brews")
		.select("id, name, brew_method")
		.eq("id", parsed.data.brewId)
		.maybeSingle<{ id: string; name: string; brew_method: string }>();
	if (!brew) return apiError("Brew not found", 404);

	const { data, error } = await supabase
		.from("brew_sessions")
		.insert({
			user_id: session.userId,
			brew_id: brew.id,
			brew_name: brew.name,
			brew_method: brew.brew_method,
			coffee_dose_grams: parsed.data.coffeeDoseGrams ?? null,
			water_grams: parsed.data.waterGrams ?? null,
			duration_seconds: parsed.data.durationSeconds,
			rating: parsed.data.rating ?? null,
			issues: isLowRating(parsed.data.rating) ? normalizeBrewIssues(parsed.data.issues) : [],
			notes: parsed.data.notes || null,
		})
		.select(SESSION_COLUMNS)
		.single();

	if (error) return apiError("Could not save brew session", 500, error.message);
	return apiOk({ session: data }, 201);
}

export async function DELETE(request: Request) {
	const session = await getSessionContext();
	if (!session) return apiError("Unauthorized", 401);

	const id = new URL(request.url).searchParams.get("id");
	if (!id) return apiError("Missing brew session id", 400);

	const supabase = await createSupabaseServerClient();
	const { error } = await supabase.from("brew_sessions").delete().eq("id", id).eq("user_id", session.userId);
	if (error) return apiError("Could not delete brew session", 500, error.message);
	return apiOk({ ok: true });
}
