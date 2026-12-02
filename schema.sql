-- Sakany test schema (Supabase). Run whole file in the SQL editor; safe to re-run.

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 3 and 120),
  type text not null default 'شقة كاملة',
  area text not null,
  price_egp integer not null check (price_egp > 0),
  details text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.listings add column if not exists type text not null default 'شقة كاملة';
alter table public.listings enable row level security;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  account_type text not null default 'student' check (account_type in ('student','provider')),
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.listings to anon, authenticated;
grant insert, update, delete on public.listings to authenticated;
grant select on public.profiles to authenticated;

-- admin check (security definer so it bypasses profiles RLS)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- create a profile for every new signup (account_type comes from signup metadata)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, account_type)
  values (new.id, coalesce(new.raw_user_meta_data->>'account_type', 'student'));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- backfill profiles for users created before this trigger
insert into public.profiles (id, account_type)
select id, 'provider' from auth.users
on conflict (id) do nothing;

-- listings policies
drop policy if exists "public reads approved" on public.listings;
drop policy if exists "owner reads own" on public.listings;
drop policy if exists "admin reads all" on public.listings;
drop policy if exists "owner inserts pending" on public.listings;
drop policy if exists "owner deletes own" on public.listings;
drop policy if exists "admin updates" on public.listings;
drop policy if exists "admin deletes" on public.listings;

create policy "public reads approved" on public.listings for select
  using (status = 'approved');
create policy "owner reads own" on public.listings for select to authenticated
  using (owner_id = auth.uid());
create policy "admin reads all" on public.listings for select to authenticated
  using (public.is_admin());
create policy "owner inserts pending" on public.listings for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending');
create policy "admin updates" on public.listings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "owner deletes own" on public.listings for delete to authenticated
  using (owner_id = auth.uid());
create policy "admin deletes" on public.listings for delete to authenticated
  using (public.is_admin());

-- profiles policies
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- ============ interest requests (student taps "أنا مهتم" on a listing) ============
create table if not exists public.interest_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  note text,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  unique (listing_id, student_id)
);
alter table public.interest_requests enable row level security;
grant select, insert, update on public.interest_requests to authenticated;

drop policy if exists "student inserts own request" on public.interest_requests;
drop policy if exists "student reads own request" on public.interest_requests;
drop policy if exists "owner reads requests on own listings" on public.interest_requests;
drop policy if exists "admin reads all requests" on public.interest_requests;
drop policy if exists "owner updates requests on own listings" on public.interest_requests;
drop policy if exists "admin updates requests" on public.interest_requests;

create policy "student inserts own request" on public.interest_requests for insert to authenticated
  with check (student_id = auth.uid());
create policy "student reads own request" on public.interest_requests for select to authenticated
  using (student_id = auth.uid());
create policy "owner reads requests on own listings" on public.interest_requests for select to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy "admin reads all requests" on public.interest_requests for select to authenticated
  using (public.is_admin());
create policy "owner updates requests on own listings" on public.interest_requests for update to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy "admin updates requests" on public.interest_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
