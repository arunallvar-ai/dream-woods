# Dream Woods

A production-grade web application for an interior-design company: clients, projects, finalised values and
additional work, GST, income and expense tracking, per-project financial summaries, reports and settings.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Radix/shadcn-style UI · Lucide ·
Motion · Supabase (Postgres, Auth, Row Level Security, SSR) · React Hook Form + Zod · Recharts · pnpm ·
Vitest + React Testing Library + Playwright (+ axe-core).

Navigation has exactly three sections — **Dashboard, Reports, Settings** — everything else is nested inside them.

## Quick start (local, no Docker)

Requirements: Node 22+, pnpm 10, PostgreSQL 15+ server binaries, Go 1.22+ (to build the local Auth server).

```bash
pnpm install
pnpm db:stack:setup     # one-time: downloads PostgREST, builds GoTrue (Supabase Auth)
pnpm db:stack:start     # Postgres :54322, Auth :54324, REST :54323, gateway :54321
pnpm db:migrate         # applies supabase/migrations/*
```

Create `.env.local` (names are in `.env.example`; local-only keys are printed by the commands below — never commit this file):

```bash
export LOCAL_JWT_SECRET=dream-woods-local-only-jwt-secret-0123456789
cat > .env.local <<ENV
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=$(node scripts/local-stack/jwt.mjs anon)
SUPABASE_SERVICE_ROLE_KEY=$(node scripts/local-stack/jwt.mjs service_role)
DATABASE_URL=postgres://postgres@127.0.0.1:54322/postgres
ENV
pnpm db:seed:dev        # optional demo data → demo@dreamwoods.test / DreamWoods-Demo-2026
pnpm dev                # http://localhost:3000
```

If you have Docker, `supabase start` (official CLI) is an equivalent alternative; the migrations are identical.

### Create a real user
Signup is closed. An administrator creates users:

```bash
pnpm admin:create-user --email owner@example.com --name "Owner Name" --workspace "Dream Woods"
# add a teammate to the same workspace:
pnpm admin:create-user --email teammate@example.com --workspace-id <uuid> --role member
```

## Scripts

| Script | Purpose |
|---|---|
| `pnpm dev` / `build` / `start` | Next.js dev server / production build / serve the build |
| `pnpm lint` · `pnpm typecheck` | ESLint · `tsc --noEmit` |
| `pnpm test` | unit + component tests |
| `pnpm test:unit` · `test:component` · `test:integration` | individual suites (integration needs the local stack; it starts it if needed) |
| `pnpm test:coverage` | unit + component with v8 coverage over `src/lib` |
| `pnpm test:e2e` | Playwright (needs `pnpm build`; starts `next start`; see docs/TESTING.md) |
| `pnpm db:migrate` · `db:reset:local` | apply migrations · drop & re-create the **local** DB only |
| `pnpm db:stack:setup/start/stop` | manage the local Supabase-compatible stack |
| `pnpm check:migrations` | static check: RLS enabled, `search_path` set, naming |
| `pnpm check:secrets` | fails on committed secrets / server-only variables in client code |
| `pnpm verify` | lint + typecheck + unit + component + migration & secret checks |

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database schema & security](docs/DATABASE.md)
- [Financial calculations](docs/FINANCIAL-CALCULATIONS.md)
- [Deployment (Supabase + Vercel)](docs/DEPLOYMENT.md)
- [Testing](docs/TESTING.md)
- [Product decisions, open questions and known limitations](docs/DECISIONS-AND-LIMITATIONS.md)
