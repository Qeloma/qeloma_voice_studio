-- QelomaLens Voice initial schema — Architecture §5.3.
-- Safe to re-run on a fresh project via `supabase db push`.

-- ---------------------------------------------------------------------------
-- users
-- One row per auth.users row, auto-created on signup. Holds display data
-- that's safe to read back to the client.
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;

create policy "users_select_own"
  on public.users for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "users_update_own"
  on public.users for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- SECURITY DEFINER is required to bypass RLS for the insert; it only ever
-- runs in trigger context, so it can't be called directly by anon/authenticated.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- documents — the user's saved document library (UI spec §3, "Document library")
-- ---------------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null,
  storage_path text not null,
  sha256 text not null,
  created_at timestamptz not null default now()
);

create index if not exists documents_user_id_idx on public.documents (user_id);

alter table public.documents enable row level security;

create policy "documents_own_rows"
  on public.documents for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Stamp user_id from the JWT server-side; clients never send it directly.
create or replace function public.set_user_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.user_id := auth.uid();
  return new;
end;
$$;

drop trigger if exists documents_set_user_id on public.documents;
create trigger documents_set_user_id
  before insert on public.documents
  for each row execute procedure public.set_user_id();

-- ---------------------------------------------------------------------------
-- sessions — one row per voice conversation (Architecture §3.2)
-- ---------------------------------------------------------------------------
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  document_id uuid references public.documents (id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists sessions_user_id_idx on public.sessions (user_id);

alter table public.sessions enable row level security;

create policy "sessions_own_rows"
  on public.sessions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop trigger if exists sessions_set_user_id on public.sessions;
create trigger sessions_set_user_id
  before insert on public.sessions
  for each row execute procedure public.set_user_id();

-- ---------------------------------------------------------------------------
-- turns — every grounded exchange, for History/replay (Architecture §4.4)
-- ---------------------------------------------------------------------------
create table if not exists public.turns (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  text text not null,
  capability text,
  source_method text check (source_method in ('ai', 'pattern-fallback', 'mock')),
  evidence jsonb,
  created_at timestamptz not null default now()
);

create index if not exists turns_session_id_idx on public.turns (session_id);

alter table public.turns enable row level security;

create policy "turns_own_rows"
  on public.turns for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop trigger if exists turns_set_user_id on public.turns;
create trigger turns_set_user_id
  before insert on public.turns
  for each row execute procedure public.set_user_id();

-- ---------------------------------------------------------------------------
-- Storage — private bucket for source documents, user-namespaced paths
-- (Architecture §5.3 "Storage"). Path convention: `${user_id}/${uuid}.txt`.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

create policy "documents_bucket_own_folder_select"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "documents_bucket_own_folder_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "documents_bucket_own_folder_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
