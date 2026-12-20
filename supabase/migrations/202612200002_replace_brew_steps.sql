-- Replaces a brew's steps in one transaction, so a failed insert cannot leave the recipe without its old steps.
-- Runs with the caller's rights: row level security on brew_steps still decides who may write.
create or replace function public.replace_brew_steps(p_brew_id uuid, p_steps jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  delete from public.brew_steps where brew_id = p_brew_id;

  insert into public.brew_steps (brew_id, position, kind, title, instruction, duration_seconds, water_grams)
  select
    p_brew_id,
    (item.ordinality - 1)::integer,
    item.value->>'kind',
    item.value->>'title',
    nullif(item.value->>'instruction', ''),
    (item.value->>'duration_seconds')::integer,
    (item.value->>'water_grams')::numeric
  from jsonb_array_elements(coalesce(p_steps, '[]'::jsonb)) with ordinality as item(value, ordinality);
end;
$$;

revoke all on function public.replace_brew_steps(uuid, jsonb) from public, anon;
grant execute on function public.replace_brew_steps(uuid, jsonb) to authenticated, service_role;
