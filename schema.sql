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

-- ================= PHASE 1: full data model =================

-- profiles: student + provider details
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists whatsapp text;
alter table public.profiles add column if not exists college text;
alter table public.profiles add column if not exists year_level text;
alter table public.profiles add column if not exists provider_kind text;
alter table public.profiles add column if not exists is_active boolean not null default true;

alter table public.profiles drop constraint if exists profiles_provider_kind_chk;
alter table public.profiles add constraint profiles_provider_kind_chk
  check (provider_kind is null or provider_kind in ('owner','broker','company'));

-- listings: residence type, beds, rooms, amenities, photos, admin-added
alter table public.listings add column if not exists residence_type text not null default 'students';
alter table public.listings add column if not exists beds_available integer not null default 1;
alter table public.listings add column if not exists rooms integer;
alter table public.listings add column if not exists amenities jsonb not null default '{}'::jsonb;
alter table public.listings add column if not exists other_amenities text;
alter table public.listings add column if not exists photos text[] not null default '{}';
alter table public.listings add column if not exists admin_added boolean not null default false;
alter table public.listings add column if not exists updated_at timestamptz not null default now();

alter table public.listings drop constraint if exists listings_residence_type_chk;
alter table public.listings add constraint listings_residence_type_chk
  check (residence_type in ('students','females','priority'));

-- provider contact data: separate table, never public
create table if not exists public.listing_contacts (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  contact_name text,
  phone text,
  whatsapp text,
  updated_at timestamptz not null default now()
);
alter table public.listing_contacts enable row level security;
grant select, insert, update on public.listing_contacts to authenticated;

drop policy if exists "owner manages own listing contact" on public.listing_contacts;
drop policy if exists "admin manages listing contacts" on public.listing_contacts;
create policy "owner manages own listing contact" on public.listing_contacts for all to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy "admin manages listing contacts" on public.listing_contacts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- interest requests: extend
alter table public.interest_requests add column if not exists beds_requested integer;
alter table public.interest_requests add column if not exists move_in text;
alter table public.interest_requests add column if not exists decided_at timestamptz;
alter table public.interest_requests add column if not exists decided_by uuid references auth.users(id);

-- approved student reads the provider contact through this function only
create or replace function public.get_listing_contact(p_listing_id uuid)
returns table (contact_name text, phone text, whatsapp text)
language sql stable security definer set search_path = public as $$
  select c.contact_name, c.phone, c.whatsapp
  from public.listing_contacts c
  where c.listing_id = p_listing_id
    and (
      public.is_admin()
      or exists (select 1 from public.listings l where l.id = p_listing_id and l.owner_id = auth.uid())
      or exists (select 1 from public.interest_requests r
                 where r.listing_id = p_listing_id and r.student_id = auth.uid() and r.status = 'accepted')
    );
$$;
grant execute on function public.get_listing_contact(uuid) to authenticated;

-- platform settings (admin-editable limits)
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.platform_settings enable row level security;
grant select on public.platform_settings to anon, authenticated;
grant insert, update on public.platform_settings to authenticated;
drop policy if exists "anyone reads settings" on public.platform_settings;
drop policy if exists "admin writes settings" on public.platform_settings;
create policy "anyone reads settings" on public.platform_settings for select using (true);
create policy "admin writes settings" on public.platform_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
insert into public.platform_settings (key, value) values
  ('max_listings_per_provider', '2'::jsonb),
  ('max_interest_requests_per_student', '1'::jsonb),
  ('default_max_price', '1500'::jsonb)
on conflict (key) do nothing;

-- notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link_view text,
  link_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
grant select, update on public.notifications to authenticated;
drop policy if exists "user reads own notifications" on public.notifications;
drop policy if exists "user updates own notifications" on public.notifications;
create policy "user reads own notifications" on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy "user updates own notifications" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- helper: notify all admins
create or replace function public.notify_admins(p_type text, p_title text, p_body text, p_view text, p_id uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link_view, link_id)
  select p.id, p_type, p_title, p_body, p_view, p_id from public.profiles p where p.role = 'admin';
$$;

-- triggers: new listing -> notify admins
create or replace function public.on_listing_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_admins('listing_new', 'إعلان جديد بانتظار المراجعة', new.title, 'admin', new.id);
  return new;
end $$;
drop trigger if exists trg_listing_created on public.listings;
create trigger trg_listing_created after insert on public.listings
  for each row execute function public.on_listing_created();

-- triggers: new interest request -> notify admins + listing owner
create or replace function public.on_request_created() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_title text;
begin
  select owner_id, title into v_owner, v_title from public.listings where id = new.listing_id;
  perform public.notify_admins('request_new', 'طلب اهتمام جديد', v_title, 'admin', new.id);
  if v_owner is not null and v_owner <> new.student_id then
    insert into public.notifications (user_id, type, title, body, link_view, link_id)
    values (v_owner, 'request_new', 'طلب اهتمام على إعلانك', v_title, 'add', new.id);
  end if;
  return new;
end $$;
drop trigger if exists trg_request_created on public.interest_requests;
create trigger trg_request_created after insert on public.interest_requests
  for each row execute function public.on_request_created();

-- triggers: request status change -> notify student + owner
create or replace function public.on_request_status_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_title text;
begin
  if new.status = old.status then return new; end if;
  select owner_id, title into v_owner, v_title from public.listings where id = new.listing_id;
  insert into public.notifications (user_id, type, title, body, link_view, link_id)
  values (new.student_id, 'request_' || new.status,
          case new.status when 'accepted' then 'تمت الموافقة على طلب اهتمامك' else 'تم رفض طلب اهتمامك' end,
          v_title, 'listing', new.listing_id);
  if v_owner is not null and v_owner <> new.student_id then
    insert into public.notifications (user_id, type, title, body, link_view, link_id)
    values (v_owner, 'request_' || new.status,
            case new.status when 'accepted' then 'الإدارة وافقت على طلب اهتمام بإعلانك' else 'الإدارة رفضت طلب اهتمام بإعلانك' end,
            v_title, 'add', new.id);
  end if;
  return new;
end $$;
drop trigger if exists trg_request_status on public.interest_requests;
create trigger trg_request_status after update on public.interest_requests
  for each row execute function public.on_request_status_changed();

-- triggers: listing status change -> notify owner
create or replace function public.on_listing_status_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = old.status then return new; end if;
  insert into public.notifications (user_id, type, title, body, link_view, link_id)
  values (new.owner_id, 'listing_' || new.status,
          case new.status when 'approved' then 'تم اعتماد إعلانك' else 'تم رفض إعلانك' end,
          new.title, 'add', new.id);
  return new;
end $$;
drop trigger if exists trg_listing_status on public.listings;
create trigger trg_listing_status after update on public.listings
  for each row execute function public.on_listing_status_changed();

-- profiles: users may edit their own row; role/account_type are protected
grant update on public.profiles to authenticated;
drop policy if exists "user updates own profile" on public.profiles;
drop policy if exists "admin updates profiles" on public.profiles;
create policy "user updates own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "admin updates profiles" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    new.role := old.role;
    new.account_type := old.account_type;
  end if;
  return new;
end $$;
drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- owner listing management: pause/resume, edits go back to review
alter table public.listings drop constraint if exists listings_status_check;
alter table public.listings add constraint listings_status_check check (status in ('pending','approved','rejected','paused'));
drop policy if exists "owner updates own listing" on public.listings;
create policy "owner updates own listing" on public.listings for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create or replace function public.protect_listing_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    if new.status not in ('pending','paused') then
      new.status := old.status;
    end if;
    if new.title is distinct from old.title or new.details is distinct from old.details
       or new.price_egp is distinct from old.price_egp or new.photos is distinct from old.photos then
      new.status := 'pending';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_protect_listing_status on public.listings;
create trigger trg_protect_listing_status before update on public.listings
  for each row execute function public.protect_listing_status();
