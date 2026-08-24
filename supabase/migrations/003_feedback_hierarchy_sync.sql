-- FeedbackHub v0.4.0: feedback hierarchy, duplicate review, and roadmap sync

create table if not exists public.feedback_groups (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 160),
  description text not null default '' check (char_length(description) <= 5000),
  status text not null default 'reviewing' check (status in ('new', 'reviewing', 'planned', 'in_progress', 'completed', 'closed')),
  priority text check (priority in ('low', 'medium', 'high', 'urgent')),
  ai_tags text[] not null default '{}',
  roadmap_item_id uuid references public.roadmap_items(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.feedback_items
  add column if not exists group_id uuid references public.feedback_groups(id) on delete set null;

alter table public.feedback_items
  add column if not exists duplicate_candidate_id uuid references public.feedback_items(id) on delete set null;

alter table public.feedback_items
  add column if not exists duplicate_confidence numeric(5,4);

alter table public.feedback_items
  add column if not exists duplicate_decision text;

alter table public.feedback_items
  add column if not exists roadmap_item_id uuid references public.roadmap_items(id) on delete set null;

alter table public.feedback_items
  drop constraint if exists feedback_items_duplicate_confidence_check;
alter table public.feedback_items
  add constraint feedback_items_duplicate_confidence_check
  check (duplicate_confidence is null or (duplicate_confidence >= 0 and duplicate_confidence <= 1));

alter table public.feedback_items
  drop constraint if exists feedback_items_duplicate_decision_check;
alter table public.feedback_items
  add constraint feedback_items_duplicate_decision_check
  check (duplicate_decision in ('pending', 'merged_to_group', 'merged_new_group', 'independent'));

create index if not exists feedback_groups_project_status_idx
  on public.feedback_groups(project_id, status, created_at desc);
create index if not exists feedback_items_group_idx
  on public.feedback_items(group_id, created_at desc);
create index if not exists feedback_items_duplicate_candidate_idx
  on public.feedback_items(duplicate_candidate_id)
  where duplicate_candidate_id is not null;
create index if not exists feedback_items_roadmap_item_idx
  on public.feedback_items(roadmap_item_id)
  where roadmap_item_id is not null;

create or replace function public.protect_public_feedback_hierarchy()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), 'anon') = 'anon' then
    new.group_id = null;
    new.duplicate_candidate_id = null;
    new.duplicate_confidence = null;
    new.duplicate_decision = 'pending';
    new.roadmap_item_id = null;
  end if;
  return new;
end;
$$;

drop trigger if exists feedback_items_protect_public_hierarchy on public.feedback_items;
create trigger feedback_items_protect_public_hierarchy
before insert or update of group_id, duplicate_candidate_id, duplicate_confidence, duplicate_decision, roadmap_item_id on public.feedback_items
for each row execute function public.protect_public_feedback_hierarchy();

drop trigger if exists feedback_groups_set_updated_at on public.feedback_groups;
create trigger feedback_groups_set_updated_at
before update on public.feedback_groups
for each row execute function public.set_updated_at();

alter table public.feedback_groups enable row level security;

drop policy if exists "owners can manage feedback groups" on public.feedback_groups;
create policy "owners can manage feedback groups" on public.feedback_groups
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

-- Existing feedback rows remain independent until an owner explicitly processes them.
update public.feedback_items
set duplicate_decision = 'independent'
where duplicate_decision is null;

alter table public.feedback_items
  alter column duplicate_decision set default 'pending';
alter table public.feedback_items
  alter column duplicate_decision set not null;
