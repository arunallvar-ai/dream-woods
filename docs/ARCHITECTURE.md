# Architecture

```
Browser ──► Next.js (App Router, RSC) ──► Supabase (Auth cookies + PostgREST) ──► Postgres (RLS)
              │  server components read data through services
              │  forms call server actions (Zod re-validation) ──► services ──► database
```

## Layers (`src/`)

| Layer | Path | Responsibility |
|---|---|---|
| Pure financial engine | `lib/financial/*` | BigInt paise arithmetic, GST, valuation, summary percentages. No I/O, 100% unit-tested. |
| Validation | `lib/validations/*` | Zod schemas shared by the browser form **and** the server action (the server always re-validates raw input). |
| Services | `services/*` | Database access. Take a Supabase client (`Db`), map Postgres errors to `ServiceError` with user-safe messages. |
| Server actions | `features/*/actions.ts` | `'use server'` entry points. Pattern: authenticate → `parseInput` (Zod) → service call → `revalidate` → `ActionResult`. |
| UI | `components/*` | `ui/` primitives, `shared/` building blocks, `finance/ projects/ clients/ settings/ reports/ dashboard/` features. |
| Routes | `app/(auth)/login`, `app/(application)/{dashboard,reports,settings}` | Thin server components composing the above. `proxy.ts` gates every route except `/login`. |

## Data flow rules
- **Money is integer paise (`bigint` in Postgres, `number` ≤ 10¹³ in JS, `BigInt` inside calculations).** Never floats.
- **GST is computed by the database** (generated column) and mirrored by the TypeScript engine for live previews; a parity test pins them together.
- **The browser never decides totals.** Totals/percentages come from the `project_financials` view and report RPCs.
- **The service-role key is never used by the running app** — only by admin scripts and tests. The app uses the signed-in user's JWT, so Row Level Security protects every query.
- Forms send the raw `form.getValues()`; the server parses with the same schema. Client validation is for UX only.
- Optimistic concurrency: each editable row has `row_version`; updates carry the version they were loaded with and fail with a friendly "changed by someone else" message on conflict.
- Idempotent creates: forms generate a `request_id`; a unique index makes a double-submit/retry a no-op.

## Auth & sessions
`@supabase/ssr` cookie sessions (httpOnly, set by server code). `src/proxy.ts` refreshes the session and redirects anonymous users to `/login?next=…`. `requireContext()` loads the user, workspace membership and settings; a signed-in user without a workspace sees `/no-access`.

## Theming
Design tokens are CSS variables in `app/globals.css` (light `:root`, dark `.dark`). A tiny inline head script applies the saved choice before first paint (no flash). The choice is stored in `localStorage` (`dw-theme`) and in `user_preferences` so it follows the user across devices. `prefers-reduced-motion` removes animation globally.

## Responsive strategy
Mobile-first. Below `md` (768px): fixed bottom navigation, bottom-sheet dialogs, stacked cards. From `md`: compact left rail, grid tables. Verified from 320px to 1440px by Playwright (see docs/TESTING.md).
