-- ====================================================================
-- StudyDeck - complete database setup (one file).
--
-- HOW TO USE: Supabase Dashboard > SQL Editor > New query > paste this
-- whole file > Run. That is all.
--
-- Safe to run again: every statement is "if not exists" / "or replace" /
-- "drop ... if exists" first, so re-running updates functions and policies
-- without touching your data. (The editor may ask you to confirm because
-- the file contains DROP POLICY / DROP TRIGGER lines - that is expected.)
--
-- Contents: profiles, follows, study groups, decks, group decks, activity
-- feed; row-level security on every table; sign-up trigger; RPC functions.
-- ====================================================================

begin;


-- ------------- profiles -------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null default '' check (char_length(display_name) <= 40),
  avatar text not null default U&'\+01F98A#4' check (char_length(avatar) < 9),  -- default: fox emoji, color 4
  school text not null default '' check (char_length(school) <= 80),
  program text not null default '' check (char_length(program) <= 80),
  year_level text not null default '' check (char_length(year_level) <= 20),
  xp integer not null default 0 check (xp >= 0),
  coins integer not null default 100 check (coins >= 0),
  streak integer not null default 0 check (streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Custom profile photo (a small JPEG data URL). Added separately so that
-- databases created with an older version of this file get it too.
alter table public.profiles add column if not exists avatar_url text not null default ''
  check (char_length(avatar_url) <= 60000);

create index if not exists profiles_school_idx on public.profiles (lower(school));
create index if not exists profiles_xp_idx on public.profiles (xp desc);

alter table public.profiles enable row level security;
drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select using (true);
drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles for update
  to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Create the profile when a user signs up. Username comes from sign-up metadata;
-- an optional `ref` (inviter's username) gives both users 100 bonus coins.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wanted text := lower(coalesce(meta ->> 'username', ''));
  base text;
  shown text;
  inviter uuid;
begin
  -- Google sign-ups send no username: build one from the email, e.g. juan.dc@x -> juan_dc
  if wanted !~ '^[a-z0-9_]{3,20}$' then
    base := left(regexp_replace(lower(split_part(coalesce(new.email, ''), '@', 1)), '[^a-z0-9_]+', '_', 'g'), 14);
    base := trim(both '_' from base);
    if char_length(base) >= 3 then wanted := base; end if;
  end if;
  if wanted !~ '^[a-z0-9_]{3,20}$' or exists (select 1 from public.profiles where username = wanted) then
    wanted := case when wanted ~ '^[a-z0-9_]{3,14}$' then wanted || '_' else 'user_' end
      || substr(replace(new.id::text, '-', ''), 1, 5);
  end if;
  if exists (select 1 from public.profiles where username = wanted) then
    wanted := 'user_' || substr(replace(new.id::text, '-', ''), 1, 10);
  end if;
  shown := left(coalesce(nullif(trim(meta ->> 'display_name'), ''), nullif(trim(meta ->> 'full_name'), ''),
    nullif(trim(meta ->> 'name'), ''), wanted), 40);
  insert into public.profiles (id, username, display_name)
  values (new.id, wanted, shown);

  select id into inviter from public.profiles
  where username = lower(coalesce(new.raw_user_meta_data ->> 'ref', '')) and id <> new.id;
  if inviter is not null then
    update public.profiles set coins = coins + 100 where id in (inviter, new.id);
    insert into public.follows (follower, following) values (new.id, inviter), (inviter, new.id)
    on conflict do nothing;
  end if;
  return new;
end $$;

-- ------------- follows -------------
create table if not exists public.follows (
  follower uuid not null references public.profiles (id) on delete cascade,
  following uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, following),
  check (follower <> following)
);
create index if not exists follows_following_idx on public.follows (following);

alter table public.follows enable row level security;
drop policy if exists "follows are public" on public.follows;
create policy "follows are public" on public.follows for select using (true);
drop policy if exists "users follow as themselves" on public.follows;
create policy "users follow as themselves" on public.follows for insert
  to authenticated with check ((select auth.uid()) = follower);
drop policy if exists "users unfollow as themselves" on public.follows;
create policy "users unfollow as themselves" on public.follows for delete
  to authenticated using ((select auth.uid()) = follower);

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------- study groups -------------
create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  description text not null default '' check (char_length(description) <= 300),
  owner uuid not null references public.profiles (id) on delete cascade,
  join_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.study_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on public.group_members (user_id);

-- Membership check used by policies (security definer avoids recursive RLS).
create or replace function public.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = (select auth.uid()))
$$;

alter table public.study_groups enable row level security;
drop policy if exists "members see their groups" on public.study_groups;
create policy "members see their groups" on public.study_groups for select
  to authenticated using (public.is_group_member(id));
drop policy if exists "owners edit groups" on public.study_groups;
create policy "owners edit groups" on public.study_groups for update
  to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
drop policy if exists "owners delete groups" on public.study_groups;
create policy "owners delete groups" on public.study_groups for delete
  to authenticated using ((select auth.uid()) = owner);

alter table public.group_members enable row level security;
drop policy if exists "members see co-members" on public.group_members;
create policy "members see co-members" on public.group_members for select
  to authenticated using (public.is_group_member(group_id));
drop policy if exists "members leave groups" on public.group_members;
create policy "members leave groups" on public.group_members for delete
  to authenticated using ((select auth.uid()) = user_id and role <> 'owner');

create or replace function public.create_group(p_name text, p_description text default '')
returns public.study_groups language plpgsql security definer set search_path = '' as $$
declare g public.study_groups;
begin
  if (select auth.uid()) is null then raise exception 'Sign in first'; end if;
  insert into public.study_groups (name, description, owner)
  values (p_name, coalesce(p_description, ''), (select auth.uid())) returning * into g;
  insert into public.group_members (group_id, user_id, role) values (g.id, (select auth.uid()), 'owner');
  return g;
end $$;

create or replace function public.join_group(p_code text)
returns public.study_groups language plpgsql security definer set search_path = '' as $$
declare g public.study_groups;
begin
  if (select auth.uid()) is null then raise exception 'Sign in first'; end if;
  select * into g from public.study_groups where join_code = upper(trim(p_code));
  if g.id is null then raise exception 'No group has that code'; end if;
  insert into public.group_members (group_id, user_id) values (g.id, (select auth.uid())) on conflict do nothing;
  return g;
end $$;

-- ------------- decks -------------
create table if not exists public.decks (
  id uuid primary key,
  owner uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  subject text not null default '',
  description text not null default '',
  is_public boolean not null default false,
  cards jsonb not null default '[]' check (jsonb_typeof(cards) = 'array'),
  quiz jsonb not null default '[]' check (jsonb_typeof(quiz) = 'array'),
  card_count integer generated always as (jsonb_array_length(cards)) stored,
  copies integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists decks_owner_idx on public.decks (owner);
create index if not exists decks_public_idx on public.decks (updated_at desc) where is_public;

create table if not exists public.group_decks (
  group_id uuid not null references public.study_groups (id) on delete cascade,
  deck_id uuid not null references public.decks (id) on delete cascade,
  shared_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, deck_id)
);
create index if not exists group_decks_deck_idx on public.group_decks (deck_id);

alter table public.decks enable row level security;
drop policy if exists "read public, own, or group decks" on public.decks;
create policy "read public, own, or group decks" on public.decks for select using (
  is_public
  or owner = (select auth.uid())
  or exists (select 1 from public.group_decks gd where gd.deck_id = decks.id and public.is_group_member(gd.group_id))
);
drop policy if exists "owners insert decks" on public.decks;
create policy "owners insert decks" on public.decks for insert to authenticated with check ((select auth.uid()) = owner);
drop policy if exists "owners update decks" on public.decks;
create policy "owners update decks" on public.decks for update to authenticated
  using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
drop policy if exists "owners delete decks" on public.decks;
create policy "owners delete decks" on public.decks for delete to authenticated using ((select auth.uid()) = owner);

alter table public.group_decks enable row level security;
drop policy if exists "members see group decks" on public.group_decks;
create policy "members see group decks" on public.group_decks for select to authenticated using (public.is_group_member(group_id));
drop policy if exists "members share own decks" on public.group_decks;
create policy "members share own decks" on public.group_decks for insert to authenticated with check (
  shared_by = (select auth.uid()) and public.is_group_member(group_id)
  and exists (select 1 from public.decks d where d.id = deck_id and d.owner = (select auth.uid()))
);
drop policy if exists "sharers unshare" on public.group_decks;
create policy "sharers unshare" on public.group_decks for delete to authenticated using (shared_by = (select auth.uid()));

-- Counts a copy of a public deck (callers cannot edit other users' rows directly).
create or replace function public.count_deck_copy(p_deck uuid)
returns void language sql security definer set search_path = '' as $$
  update public.decks set copies = copies + 1 where id = p_deck and is_public
$$;

-- ------------- activity feed -------------
create table if not exists public.activities (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('deck_published', 'level_up', 'streak', 'joined', 'group_created')),
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists activities_user_idx on public.activities (user_id, created_at desc);

alter table public.activities enable row level security;
drop policy if exists "activity is visible to signed-in users" on public.activities;
create policy "activity is visible to signed-in users" on public.activities for select to authenticated using (true);
drop policy if exists "users post own activity" on public.activities;
create policy "users post own activity" on public.activities for insert to authenticated with check ((select auth.uid()) = user_id);

-- Functions are called only through the API by signed-in users.
revoke execute on function public.create_group(text, text), public.join_group(text), public.count_deck_copy(uuid) from public, anon;
grant execute on function public.create_group(text, text), public.join_group(text), public.count_deck_copy(uuid) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- API access. Row-level security above decides which rows each user sees;
-- these grants only let the API roles reach the tables at all (new Supabase
-- projects may not grant them automatically).
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.follows, public.decks, public.group_decks,
  public.study_groups, public.group_members, public.activities to anon, authenticated;
grant update on public.profiles to authenticated;
grant insert, delete on public.follows, public.group_decks to authenticated;
grant insert, update, delete on public.decks to authenticated;
grant update, delete on public.study_groups to authenticated;
grant delete on public.group_members to authenticated;
grant insert on public.activities to authenticated;

commit;

-- Done. Next: copy your Project URL and anon/publishable key from
-- Project Settings > API into the .env file (see README).
