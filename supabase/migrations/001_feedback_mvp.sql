-- FeedbackHub v0.2.0: feedback collection and AI analysis
create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '我的团队',
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  public_slug text not null unique,
  public_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 160),
  description text not null check (char_length(description) between 5 and 10000),
  submitter_email text,
  source text not null default 'public_form',
  type text not null default 'other' check (type in ('bug', 'feature_request', 'question', 'other')),
  status text not null default 'new' check (status in ('new', 'reviewing', 'planned', 'in_progress', 'completed', 'closed')),
  priority text check (priority in ('low', 'medium', 'high', 'urgent')),
  ai_summary text,
  ai_suggestion text,
  ai_sentiment text,
  ai_impact text,
  ai_tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_public_slug_idx on public.projects(public_slug);
create index if not exists feedback_items_project_created_idx on public.feedback_items(project_id, created_at desc);
create index if not exists feedback_items_status_idx on public.feedback_items(status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists feedback_items_set_updated_at on public.feedback_items;
create trigger feedback_items_set_updated_at
before update on public.feedback_items
for each row execute function public.set_updated_at();

alter table public.workspaces enable row level security;
alter table public.projects enable row level security;
alter table public.feedback_items enable row level security;

drop policy if exists "owners can manage workspaces" on public.workspaces;
create policy "owners can manage workspaces" on public.workspaces
for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "owners can manage projects" on public.projects;
create policy "owners can manage projects" on public.projects
for all using (
  exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
) with check (
  exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
);

drop policy if exists "public can view enabled projects" on public.projects;
create policy "public can view enabled projects" on public.projects
for select using (public_enabled = true);

drop policy if exists "owners can manage feedback" on public.feedback_items;
create policy "owners can manage feedback" on public.feedback_items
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

drop policy if exists "public can submit feedback" on public.feedback_items;
create policy "public can submit feedback" on public.feedback_items
for insert with check (
  exists (select 1 from public.projects p where p.id = project_id and p.public_enabled = true)
);
