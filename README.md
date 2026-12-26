# TVK Blood Donor - Tiruchengode Constituency

Mobile-friendly vanilla HTML/CSS/JS application using your existing Supabase project.

## Features
- Approved donor directory with blood-group, district and area filters.
- Donor registration with WhatsApp consent; records remain pending until approved.
- Emergency blood requests with hospital, units, urgency and required-by date; requests remain pending until approved.
- Admin login using Supabase Auth; approve/reject registrations and requests.
- WhatsApp contact lookup through a Supabase RPC; donor phone numbers are stored separately from public donor records.

## Setup
1. Back up your Supabase project/database first.
2. Open Supabase Dashboard > SQL Editor and run `supabase_setup.sql`.
3. In Supabase Dashboard > Authentication > Users, create the admin account (email/password).
4. Copy that user's UUID. Run this SQL separately, replacing the placeholder:
   `insert into public.app_admins(user_id) values ('YOUR-AUTH-USER-UUID');`
5. Upload all files in this folder to your GitHub repository/static host (Acode workflow is supported).
6. Open the site, register a test donor, then sign in through Admin and approve it.

## Configuration
`app.js` contains the existing project URL and Supabase publishable key. A publishable key is intended for browser use; database safety depends on RLS. Never put a `service_role` or secret key in frontend code.

## Important security notes
- Do not disable RLS.
- Admin access is controlled by `app_admins`; creating an Auth user alone does not grant admin rights.
- Donor mobile numbers are in `donor_contacts`, not the public donor table. The WhatsApp RPC returns a number only for an approved donor who consented to contact sharing.
- Requester phone numbers are stored separately and are not exposed by the public request list. Admins can review them in the dashboard only if needed; this starter UI currently does not display them.
- Public forms can still receive spam. Before a large public launch, add CAPTCHA / rate limiting and a verified admin workflow.
- Do not rely on this app as a substitute for hospitals, licensed blood banks, or emergency services. Verify donor availability and eligibility directly.

## Files
- `index.html` - app screens and forms
- `style.css` - responsive red/white mobile design
- `app.js` - Supabase REST, directory, requests, WhatsApp and admin logic
- `supabase_setup.sql` - schema migration, RLS policies and RPC
- `donors.json` - small demo reference dataset (the live app uses Supabase)
