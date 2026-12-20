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
	// An empty list here would look like "no steps" to the edit form, which would then save over the real ones.
	if (error) throw new Error(`Could not load brew steps: ${error.message}`);
	return (data ?? []) as BrewStepRow[];
}

/** Replaces every stored step of a brew in one transaction. Row level security limits this to the owner and moderators. */
export async function replaceBrewSteps(supabase: SupabaseClient, brewId: string, steps: BrewSchemaInput["steps"]) {
	const { error } = await supabase.rpc("replace_brew_steps", {
		p_brew_id: brewId,
		p_steps: steps.map((step) => ({
			kind: step.kind,
			title: step.title,
			instruction: step.instruction,
			duration_seconds: step.durationSeconds,
			water_grams: step.waterGrams ?? null,
		})),
	});
	return error;
}
