# Product decisions, open questions and known limitations

## Decisions that need the owner's approval
These were not defined by the specification; each is implemented explicitly, kept configurable or documented rather than silently invented.

1. **Project status.** A `status` field (`active`, `on_hold`, `completed`, `cancelled`, default `active`) was added so the dashboard's *Active Projects* card has a meaning: it counts `active` projects. **Approved by the owner: Active Projects = status `active`.**
2. **Pending collection can be negative.** The formula is exactly `total − income`. When a client pays more than the project value the number is negative; the UI adds an *Over-collected* badge and amount instead of hiding it.
3. **Percentages are not capped** at 100 and show "—" when the project value is 0.
4. **Reports with a date filter.** Income/expense are limited to the dates; the project value is always the full current value, so percentages describe progress *within the period*. This is stated on the page.
5. **GST switches** in Settings (finalised value / additional work) only affect **new or edited** entries; existing records keep their stored rate and amount.
6. **Deleting a project type / vendor / GST rate that is in use** archives/disables it instead (history untouched). Unused ones are removed.
7. **Roles.** `owner`, `admin` and `member` exist in the schema; all three currently have the same data permissions inside their workspace. A permission matrix was not specified.
8. **Signup is closed.** An administrator creates users (`pnpm admin:create-user`).
9. **Light-theme muted text** was darkened from the spec's `#77847B` to `#5B695F`, and a few hero/expense tokens were darkened slightly, to meet WCAG AA contrast (enforced by an automated test).

## Known limitations
- **Hosted Supabase and Vercel were not exercised** — no account was provisioned in the build environment. Everything was verified on a local Supabase-compatible stack (real Postgres 16, GoTrue v2.200, PostgREST 14.1). Deployment steps are documented, not executed.
- The GitHub Actions workflow (`.github/workflows/ci.yml`) and `supabase/config.toml` were **written but never run**.
- Firefox and WebKit e2e projects are configured but were **not run** here (only Chromium is available in the build environment).
- No staff-invite UI, password-reset or profile screens; no notification bell; no PDF/CSV export; no file attachments (receipts).
- Single currency (INR). No multi-workspace switcher in the UI (a user belongs to one workspace).
- Audit logs are stored and protected but there is no in-app viewer yet.
- Charts: one chart (monthly income vs expenses). Per-category expense breakdown was not built.
- Recharts' SVG chart is verified by a render test (e2e) and a table view is provided for accessibility, but pixel-level chart rendering was not visually regression-tested.
