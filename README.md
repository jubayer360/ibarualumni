# IBA RU Alumni Directory

Alumni directory for the Institute of Business Administration, University of Rajshahi.
React + Vite on Vercel, Supabase (Postgres, Storage, Auth for admins) as the backend.

## Run locally

Prerequisite: Node.js 20+.

```bash
npm install
npm run dev
```

The app ships with the project's public Supabase URL and publishable key
(`src/lib/supabase.ts`), so no env file is needed. To point at another project,
copy `.env.example` to `.env.local` and set the `VITE_SUPABASE_*` values.
Never put a service-role or secret key in a `VITE_` variable.

## Checks

```bash
npm run lint
npm run build
```

## Database

`supabase/migrations/` is the source of truth; apply files in order.
`supabase/schema.sql` is a clean-install snapshot of the same result.
`supabase/seed.sql` holds reference data (program, batches, industries).

How members sign in: a member signs up with a roster student ID and a
Bangladesh mobile number, and logs in with both. All writes go through
`SECURITY DEFINER` RPCs that check the pair; tables have no public write
policies. New signups stay `pending_review` until an admin approves them at
`/superadmin`.

Profile URLs: every roster student gets a random 4-character public ID
(`public_uid`, a-z and 0-9) when an admin adds them, and their profile is at
`/profile/<public_uid>`. Student IDs are part of the member login and never
appear in a URL. Roster names are listed in the directory right away; a name
gets the verified badge and the member's details once their profile is approved.

Guidebook: `/guidebook` lists internship and campus ambassador programmes
from `guidebook_programmes`, plus the playbook and research queue from
`guidebook_settings` (migration `043`). Both are public read, admin write.
A programme's `company_id` links it to a directory company, so its page and
the company page show each other; who works there stays members-only.

## Deploy

Vercel builds with `npm run build` and serves `dist/`. `vercel.json` sends
`/profile/<public_uid>` to `api/profile.js`, which returns `index.html` with
that person's Open Graph tags (name, short bio, photo) for link previews, and
rewrites every other path to `index.html` so deep links work.
