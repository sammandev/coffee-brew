alter table public.brew_sessions add column if not exists issues text[] not null default '{}'::text[];
alter table public.brew_sessions drop constraint if exists brew_sessions_issues_check;
alter table public.brew_sessions add constraint brew_sessions_issues_check
  check (issues <@ array['sour','bitter','weak','strong']::text[]);
