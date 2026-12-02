create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 3 and 120),
  area text not null,
  price_egp integer not null check (price_egp > 0),
  details text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.listings enable row level security;
grant usage on schema public to anon, authenticated;
grant select on public.listings to anon, authenticated;
grant insert, delete on public.listings to authenticated;
create policy "public reads approved" on public.listings for select using (status = 'approved');
create policy "owner reads own" on public.listings for select to authenticated using (owner_id = auth.uid());
create policy "owner inserts pending" on public.listings for insert to authenticated with check (owner_id = auth.uid() and status = 'pending');
create policy "owner deletes own" on public.listings for delete to authenticated using (owner_id = auth.uid());
