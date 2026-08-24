-- FeedbackHub v0.3.0: public roadmap
create table if not exists public.roadmap_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 160),
  description text not null default '' check (char_length(description) <= 5000),
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'completed')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists roadmap_items_project_status_idx on public.roadmap_items(project_id, status, sort_order);

drop trigger if exists roadmap_items_set_updated_at on public.roadmap_items;
create trigger roadmap_items_set_updated_at
before update on public.roadmap_items
for each row execute function public.set_updated_at();

alter table public.roadmap_items enable row level security;

drop policy if exists "owners can manage roadmap items" on public.roadmap_items;
create policy "owners can manage roadmap items" on public.roadmap_items
for all using (
  exists (
    select 1 from public.projects p
    join public.workspaces w on w.id = p.workspace_id
    where p.id = project_id and w.owner_id = auth.uid()
  )
) with check (
  exists (
    select 1 from public.projects p
    join public.workspaces w on w.id = p.workspace_id
    where p.id = project_id and w.owner_id = auth.uid()
  )
);

drop policy if exists "public can view roadmap for enabled projects" on public.roadmap_items;
create policy "public can view roadmap for enabled projects" on public.roadmap_items
for select using (
  exists (select 1 from public.projects p where p.id = project_id and p.public_enabled = true)
);
