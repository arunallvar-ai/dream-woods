# Deployment (Supabase + Vercel)

> These steps were written against the official CLIs/dashboards but **have not been executed in this repository's
> development environment** (no hosted Supabase/Vercel account was provisioned). The migrations and app were verified
> against a local Supabase-compatible stack — see docs/TESTING.md.

## 1. Supabase project
1. Create a project (choose a region close to your users). Note the **Project URL**, **anon/publishable key**, **service-role key** and the **database connection string**.
2. Apply the schema (pick one):
   - `supabase link --project-ref <ref>` then `supabase db push`, or
   - `DATABASE_URL='<direct connection string>' pnpm db:migrate` (refuses `--reset` on non-local hosts).
3. **Authentication → Providers → Email:** keep email/password on; **disable "Allow new users to sign up"** (the app has no signup screen; users are created by an administrator).
4. **Authentication → URL configuration:** Site URL = your production URL; add `https://<your-domain>/**` and your Vercel preview pattern to redirect URLs.
5. **Authentication → Password:** minimum length ≥ 10.
6. Create the first user: with the service-role key in your shell (not committed):
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<service key> \
   pnpm admin:create-user --email you@company.com --name "Your Name" --workspace "Dream Woods"
   ```
   The generated password is printed once.

## 2. Vercel
1. Import the repository; framework preset **Next.js**; package manager pnpm (detected from the lockfile). Node 22.
2. Environment variables (Production + Preview):

| Name | Value | Exposed to browser? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL | yes (public) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key | yes (public, protected by RLS) |
| `NEXT_PUBLIC_SITE_URL` | production URL | yes |

   **Do not** add `SUPABASE_SERVICE_ROLE_KEY` or `DATABASE_URL` to Vercel — the running app does not need them.
3. Deploy. Smoke test: open `/login`, sign in, add a client, record an income.

## 3. Operations
- Backups: enable Supabase daily backups (paid plans) or schedule `pg_dump`.
- Schema changes: add a new timestamped file in `supabase/migrations/`, run `pnpm check:migrations`, test locally, then `supabase db push`.
- Rotate keys by regenerating them in Supabase and updating Vercel variables.

## 4. Current hosted setup (created from this repository)
- Supabase project `dream-woods` (ref `gerynnknijqzchbhyvsa`, region ap-south-1). The four migrations were applied; all 13 tables have RLS.
- Vercel project `dream-woods` (team `arun-vercel1`), linked to `arunallvar-ai/dream-woods`; every push to `main` deploys to production. Env vars set: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Supabase advisor note: `is_workspace_member` is callable by signed-in users on purpose (every RLS policy uses it; it only answers for the caller).
- Still manual (not possible through the tools used): turn **off** "Allow new users to sign up" in Supabase Auth, set the Auth Site URL / redirect URLs to the Vercel domain, and create the first user.
