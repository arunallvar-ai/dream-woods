# Testing

| Suite | Command | Environment | What it proves |
|---|---|---|---|
| Unit | `pnpm test:unit` | Node | Money/GST/valuation/summary maths, formatters, Maps URL checker, Zod schemas, WCAG contrast of the design tokens |
| Component | `pnpm test:component` | jsdom + React Testing Library | Forms (validation, dependent selects, server errors, double-submit guard), GST control, confirm dialogs, theme selector, navigation, financial summary edge cases |
| Integration | `pnpm test:integration` | **Real** Postgres + Auth + PostgREST | RLS tenant isolation, forged-JWT rejection, immutability triggers, generated GST columns, void/soft-delete rules, services layer |
| End-to-end | `pnpm build && pnpm test:e2e` | Chromium (Firefox/WebKit with `E2E_ALL_BROWSERS=1`) against `next start` + the real stack | Business workflows with exact figures, auth/route protection, theme persistence, 320–1440px overflow in light & dark, mobile touch flow, axe accessibility, keyboard/focus, reduced motion |

## The local stack
No Docker is needed. `pnpm db:stack:setup` fetches PostgREST and builds Supabase Auth (GoTrue); `pnpm db:stack:start` runs Postgres, GoTrue, PostgREST and a tiny gateway so the URL layout matches Supabase (`/auth/v1`, `/rest/v1`). Every integration/e2e test creates its **own** user + workspace, so tests never share data. The keys used are local-only and derived from a throw-away secret.

## Playwright notes
- `PW_CHROMIUM_PATH=/path/to/chromium` lets you use a pre-installed Chromium instead of `playwright install`.
- Projects: `chromium-desktop` (workflows, auth), `chromium-responsive` (7 widths × 16 screens × 2 themes, nav, dialogs, axe), `chromium-mobile` (Pixel 5 touch emulation). `firefox-desktop`, `webkit-desktop`, `webkit-mobile` are added with `E2E_ALL_BROWSERS=1`.
- Reports: `playwright-report/` (HTML), screenshots of failures in `test-results/`.

## Mutation sanity check
The integration suite was verified to have teeth: with RLS temporarily disabled on `clients`, 4 isolation tests failed; RLS was then restored.
