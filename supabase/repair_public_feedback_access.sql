-- Repair public access for the feedback link.
-- Run this in the same Supabase project used by .env.local.
alter table public.projects enable row level security;

drop policy if exists "public can view enabled projects" on public.projects;
create policy "public can view enabled projects" on public.projects
for select to anon, authenticated
using (public_enabled = true);

drop policy if exists "public can submit feedback" on public.feedback_items;
create policy "public can submit feedback" on public.feedback_items
for insert to anon, authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.public_enabled = true
  )
);
