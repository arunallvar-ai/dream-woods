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
- Signup is closed (`disable_signup = true`, verified through the Auth settings endpoint). The first owner was created directly in the database; further users: `pnpm admin:create-user`.
- Still manual: set the Auth **Site URL** and **Redirect URLs** (Authentication → URL Configuration) to the Vercel domain, e.g. `https://<your-domain>/**`.

## 5. Passwordless sign-in (email link / code)
The login page signs people in with a one-time **email link** (or the numeric code in the same email). A password form remains under "Use a password instead". Accounts are never created from the login page (`shouldCreateUser: false`); an unknown email gets the same neutral message as a known one.

Supabase settings it relies on:
1. **URL Configuration**: Site URL = the production domain; Redirect URLs include `https://<your-domain>/auth/callback` (and `http://localhost:3000/auth/callback` for local use). Without this, links point at the wrong place.
2. **Email → Magic Link template** (Authentication → Emails). The default template works only when the link is opened in the *same browser* that asked for it (PKCE). For a link that works from any device, and to show the code, use:
   ```html
   <h2>Sign in to Dream Woods</h2>
   <p><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=magiclink">Sign in</a></p>
   <p>Or enter this code on the sign-in page: <strong>{{ .Token }}</strong></p>
   ```
3. **SMTP**: Supabase's built-in sender is for testing and is limited to a handful of emails per hour. Configure a custom SMTP provider (Authentication → SMTP) for real use.

How it is tested: unit tests (redirect-target and origin handling, schemas), component tests (every form state, with the server actions mocked) and Playwright tests that use a real one-time token from the auth server for the link route (valid, reused, invalid, off-site `next`) and for the code form (wrong and right code). Not covered automatically: the actual delivery of the email (needs an SMTP server) — verify it once by hand after configuring SMTP.
