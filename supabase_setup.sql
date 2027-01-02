
-- =====================================================
-- TVK BLOOD DONOR APP
-- TIRUCHENGODE CONSTITUENCY
-- COMPLETE SUPABASE DATABASE SETUP
-- =====================================================

create extension if not exists pgcrypto;

-- =====================================================
-- 1. BLOOD DONORS TABLE
-- =====================================================

create table if not exists public.blood_donors (
    id text primary key,
    name text not null,
    blood_group text not null,
    city text not null default '',
    role text not null default 'donor'
        check (role in ('donor', 'recipient')),
    available boolean not null default true,
    created_at timestamptz not null default now()
);

alter table public.blood_donors
add column if not exists district text not null default 'Namakkal';

alter table public.blood_donors
add column if not exists area text not null default '';

alter table public.blood_donors
add column if not exists whatsapp_consent boolean not null default false;

-- Existing records remain approved.
-- New registrations will be pending.

alter table public.blood_donors
add column if not exists status text not null default 'approved'
check (status in ('pending', 'approved', 'rejected'));

alter table public.blood_donors
alter column status set default 'pending';

create index if not exists idx_donors_blood_group
on public.blood_donors(blood_group);

create index if not exists idx_donors_district
on public.blood_donors(district);

create index if not exists idx_donors_city
on public.blood_donors(city);

create index if not exists idx_donors_status
on public.blood_donors(status);

-- =====================================================
-- 2. PRIVATE DONOR CONTACTS
-- =====================================================

create table if not exists public.donor_contacts (
    donor_id text primary key
        references public.blood_donors(id) on delete cascade,
    phone text not null
);

-- Phone numbers are not publicly readable.

-- =====================================================
-- 3. EMERGENCY BLOOD REQUESTS
-- =====================================================

create table if not exists public.blood_requests (
    id text primary key,
    patient_name text not null,
    blood_group text not null,
    hospital text not null,
    district text not null default 'Namakkal',
    area text not null,
    units integer not null check (units between 1 and 20),
    needed_by timestamptz,
    urgency text not null default 'Urgent'
        check (urgency in ('Critical', 'Urgent', 'Normal')),
    details text not null default '',
    contact_name text not null,
    status text not null default 'pending'
        check (status in ('pending', 'approved', 'rejected')),
    created_at timestamptz not null default now()
);

create index if not exists idx_requests_blood_group
on public.blood_requests(blood_group);

create index if not exists idx_requests_district
on public.blood_requests(district);

create index if not exists idx_requests_status
on public.blood_requests(status);

-- =====================================================
-- 4. PRIVATE REQUEST CONTACTS
-- =====================================================

create table if not exists public.request_contacts (
    request_id text primary key
        references public.blood_requests(id) on delete cascade,
    phone text not null
);

-- =====================================================
-- 5. ADMIN TABLE
-- =====================================================

create table if not exists public.app_admins (
    user_id uuid primary key
        references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);

-- =====================================================
-- 6. ADMIN AUTHENTICATION FUNCTION
-- =====================================================

create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.app_admins
        where user_id = auth.uid()
    );
$$;

-- =====================================================
-- 7. PENDING DONOR VALIDATION
-- =====================================================

create or replace function public.is_pending_donor(p_id text)
returns boolean
language sql
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.blood_donors
        where id = p_id
        and status = 'pending'
    );
$$;

-- =====================================================
-- 8. PENDING REQUEST VALIDATION
-- =====================================================

create or replace function public.is_pending_request(p_id text)
returns boolean
language sql
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.blood_requests
        where id = p_id
        and status = 'pending'
    );
$$;

revoke all on function public.is_pending_donor(text) from public;
revoke all on function public.is_pending_request(text) from public;

grant execute on function public.is_pending_donor(text)
to anon, authenticated;

grant execute on function public.is_pending_request(text)
to anon, authenticated;

-- =====================================================
-- 9. ENABLE ROW LEVEL SECURITY
-- =====================================================

alter table public.blood_donors enable row level security;
alter table public.donor_contacts enable row level security;
alter table public.blood_requests enable row level security;
alter table public.request_contacts enable row level security;
alter table public.app_admins enable row level security;

-- =====================================================
-- 10. DONOR SECURITY POLICIES
-- =====================================================

drop policy if exists "Public read donors"
on public.blood_donors;

drop policy if exists "Public insert donors"
on public.blood_donors;

drop policy if exists "Public approved donors"
on public.blood_donors;

drop policy if exists "Public submit donor"
on public.blood_donors;

drop policy if exists "Admin manage donors"
on public.blood_donors;

create policy "Public approved donors"
on public.blood_donors
for select
to anon, authenticated
using (status = 'approved');

create policy "Public submit donor"
on public.blood_donors
for insert
to anon, authenticated
with check (
    status = 'approved'
    and role = 'donor'
);

create policy "Admin manage donors"
on public.blood_donors
for all
to authenticated
using (public.is_app_admin())
with check (public.is_app_admin());

-- =====================================================
-- 11. DONOR CONTACT SECURITY
-- =====================================================

drop policy if exists "Public submit donor contact"
on public.donor_contacts;

drop policy if exists "Admin read donor contacts"
on public.donor_contacts;

create policy "Public submit donor contact"
on public.donor_contacts
for insert
to anon, authenticated
with check (
    exists (
        select 1
        from public.blood_donors d
        where d.id = donor_contacts.donor_id
          and d.status = 'approved'
          and d.created_at > now() - interval '5 minutes'
    )
);

create policy "Admin read donor contacts"
on public.donor_contacts
for select
to authenticated
using (public.is_app_admin());

-- =====================================================
-- 12. EMERGENCY REQUEST SECURITY
-- =====================================================

drop policy if exists "Public read approved requests"
on public.blood_requests;

drop policy if exists "Public submit requests"
on public.blood_requests;

drop policy if exists "Admin manage requests"
on public.blood_requests;

create policy "Public read approved requests"
on public.blood_requests
for select
to anon, authenticated
using (status = 'approved');

create policy "Public submit requests"
on public.blood_requests
for insert
to anon, authenticated
with check (status = 'approved');

create policy "Admin manage requests"
on public.blood_requests
for all
to authenticated
using (public.is_app_admin())
with check (public.is_app_admin());

-- =====================================================
-- 13. REQUEST CONTACT SECURITY
-- =====================================================

drop policy if exists "Public submit request contact"
on public.request_contacts;

drop policy if exists "Admin read request contacts"
on public.request_contacts;

create policy "Public submit request contact"
on public.request_contacts
for insert
to anon, authenticated
with check (
    exists (
        select 1
        from public.blood_requests r
        where r.id = request_contacts.request_id
          and r.status = 'approved'
          and r.created_at > now() - interval '5 minutes'
    )
);

create policy "Admin read request contacts"
on public.request_contacts
for select
to authenticated
using (public.is_app_admin());

-- =====================================================
-- 14. ADMIN ACCESS SECURITY
-- =====================================================

drop policy if exists "Admins can read own admin row"
on public.app_admins;

create policy "Admins can read own admin row"
on public.app_admins
for select
to authenticated
using (user_id = auth.uid());

-- =====================================================
-- 15. WHATSAPP CONTACT FUNCTION
-- =====================================================

create or replace function public.get_donor_whatsapp(
    p_donor_id text
)
returns text
language sql
security definer
set search_path = public
as $$
    select c.phone
    from public.donor_contacts c
    join public.blood_donors d
        on d.id = c.donor_id
    where d.id = p_donor_id
      and d.status = 'approved'
      and d.whatsapp_consent = true
    limit 1;
$$;

revoke all on function public.get_donor_whatsapp(text)
from public;

grant execute on function public.get_donor_whatsapp(text)
to anon, authenticated;

-- =====================================================
-- 16. DATABASE PERMISSIONS
-- =====================================================

grant usage on schema public to anon, authenticated;

grant select, insert
on public.blood_donors
to anon, authenticated;

grant select, insert
on public.blood_requests
to anon, authenticated;

grant insert
on public.donor_contacts,
   public.request_contacts
to anon, authenticated;

grant select, insert, update, delete
on public.blood_donors,
   public.blood_requests
to authenticated;

grant select
on public.donor_contacts,
   public.request_contacts,
   public.app_admins
to authenticated;

-- =====================================================
-- 17. PUSH NOTIFICATION TOKENS (FCM)
-- =====================================================

create schema if not exists extensions;
create extension if not exists pg_net with schema extensions;

create table if not exists public.push_tokens (
    token text primary key,
    platform text not null default 'web'
        check (platform in ('web', 'android')),
    created_at timestamptz not null default now()
);

alter table public.push_tokens enable row level security;

drop policy if exists "Public register push token"
on public.push_tokens;

create policy "Public register push token"
on public.push_tokens
for insert
to anon, authenticated
with check (
    length(token) between 20 and 4096
    and platform in ('web', 'android')
);

revoke all on public.push_tokens from anon, authenticated;
grant insert on public.push_tokens to anon, authenticated;

-- =====================================================
-- DATABASE SETUP COMPLETE
-- =====================================================
-- New donors: PENDING
-- New requests: PENDING
-- Public directory: APPROVED DONORS ONLY
-- Admin: AUTHENTICATED ADMIN ONLY
-- Phone numbers: PRIVATE
-- =====================================================
