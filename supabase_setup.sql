create table if not exists public.blood_donors (
  id text primary key,
  name text not null,
  blood_group text not null,
  city text not null,
  role text not null check (role in ('donor', 'recipient')),
  available boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.blood_donors enable row level security;

drop policy if exists "Public read donors" on public.blood_donors;
create policy "Public read donors"
on public.blood_donors
for select
using (true);

drop policy if exists "Public insert donors" on public.blood_donors;
create policy "Public insert donors"
on public.blood_donors
for insert
with check (true);
