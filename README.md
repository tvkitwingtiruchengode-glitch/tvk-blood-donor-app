# TVK Blood Donor App (Supabase)

Single-folder web/mobile-ready bundle connected to Supabase Postgres REST API.

## Files
- `supabase_setup.sql` - Run once in Supabase SQL Editor to create `public.blood_donors` and RLS policies.
- `index.html`, `style.css`, `app.js`, `donors.json` - Frontend directory and submission form.

## Upload & Connect Steps
1. Open Supabase **SQL Editor**, paste `supabase_setup.sql`, and run it.
2. Copy **Project URL** and **anon / publishable key** from **Project Settings -> API**.
3. In `app.js`, set `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
4. Upload the folder to your Git repo / static host (or wrap in a mobile WebView/PWA).

After pasting all 6 files, run supabase_setup.sql in Supabase's SQL Editor, paste your Project URL and anon key into app.js, and push/upload the folder to GitHub.
