import type { SupabaseClient } from "@supabase/supabase-js";
import type { BrewStepRow } from "@/lib/brew-guide";
import type { BrewSchemaInput } from "@/lib/validators";

export const BREW_STEP_COLUMNS = "position, kind, title, instruction, duration_seconds, water_grams";

export async function loadBrewSteps(supabase: SupabaseClient, brewId: string): Promise<BrewStepRow[]> {
	const { data, error } = await supabase
		.from("brew_steps")
		.select(BREW_STEP_COLUMNS)
		.eq("brew_id", brewId)
		.order("position", { ascending: true });
	// A missing table (migration not applied yet) falls back to generated steps.
	if (error) return [];
	return (data ?? []) as BrewStepRow[];
}

/** Replaces every stored step of a brew. Row level security limits this to the owner and moderators. */
export async function replaceBrewSteps(supabase: SupabaseClient, brewId: string, steps: BrewSchemaInput["steps"]) {
	const removed = await supabase.from("brew_steps").delete().eq("brew_id", brewId);
	if (removed.error) return removed.error;
	if (steps.length === 0) return null;

	const { error } = await supabase.from("brew_steps").insert(
		steps.map((step, position) => ({
			brew_id: brewId,
			position,
			kind: step.kind,
			title: step.title,
			instruction: step.instruction || null,
			duration_seconds: step.durationSeconds,
			water_grams: step.waterGrams ?? null,
		})),
	);
	return error;
}
