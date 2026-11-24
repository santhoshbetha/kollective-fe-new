# Project: Kollective — microblogging platform (Mastodon-like + custom features, standalone/no federation protocol)

## Architecture
- Monorepo: `kollective-elixir/` (backend, Elixir/Phoenix 1.8.1) + `kollective-fe/` (frontend, React SPA), no LiveView.
- Frontend talks to Phoenix over an HTTP JSON API. Auth is **Bearer token-based** using server-side session tokens (`Authorization: Bearer <token>`), persisted client-side in Zustand (`useAuthStore` via `localStorage`). No JWT; no session cookies.
- Frontend: React 19.2.6, Vite, TanStack Query for ALL server state, JSX only (NO TypeScript), shadcn/ui + Tailwind CSS. No Redux.
- Storage: Postgres on **Aiven (remote, no Docker)** via `DATABASE_URL` env var. Media uploads go to **Cloudflare R2** (S3-compatible), endpoint `https://47701ef2e87f29505064cb21fd2513ed.r2.cloudflarestorage.com`, bucket `kollective`; credentials only via env vars (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) — NEVER hardcode or commit.
- **Mnesia** (node-local, in-memory) is used for moderation tickets and secure chat messaging. Data does NOT survive a node restart unless persisted to disc. Do not write E2E tests that assume Mnesia data survives restarts, and never put Mnesia concerns in SQL seeds.
- Multi-node: the app is standalone today but will later connect decentralized servers via **libcluster**. Do not hardcode node names or single-node assumptions.

## Commands
| Task | Command |
|---|---|
| Backend server (dev) | `cd kollective-elixir && mix phx.server` (port 4000) |
| Frontend dev | `cd kollective-fe && npm run dev` (port 5173) |
| Backend unit/integration tests | `cd kollective-elixir && mix test` |
| Frontend unit tests | `cd kollective-fe && npm test` |
| E2E tests | `cd kollective-fe/e2e && npx playwright test` (or `cd kollective-fe && npm run test:e2e`) |
| E2E first-time setup | Create `kollective_e2e` database in Aiven, then `cd kollective-elixir && MIX_ENV=e2e mix ecto.setup` |
| Reset E2E data | `cd kollective-elixir && MIX_ENV=e2e mix ecto.reset` (also clears and re-runs seeds) |
| Dev DB reset | `cd kollective-elixir && mix ecto.reset` |

## Environments & env vars
- Backend expects env vars: `DATABASE_URL`, `SECRET_KEY_BASE`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, plus any Mnesia/cluster config. Values live in local `.env` files (gitignored) — never in code, tests, or this file.
- `MIX_ENV=e2e` (config in `kollective-elixir/config/e2e.exs`) points at the dedicated `kollective_e2e` Aiven database. E2E tests must NEVER run against dev or prod data.

## Critical conventions
- Ports: Phoenix 4000 (dev) / 4002 (e2e), Vite 5173. Vite dev proxy sends `/api` (and `/socket` if used) to the backend. The proxy target is controlled by `VITE_API_ORIGIN` (defaults to `http://localhost:4000`; e2e sets `http://localhost:4002`).
- **Auth & Headers**: Authenticated requests from React send the `Authorization: Bearer <token>` header (and `X-Active-Account-Id` for active context). Because authentication relies on explicit Bearer tokens in headers rather than ambient cookies, CSRF protection / tokens (`X-CSRF-Token`) are neither used nor required.
- Backend: contexts over fat controllers; changesets for all input; no logic in controllers.
- Migrations must be reversible (`change/0`). Run `mix ecto.migrate` after creating one.
- Frontend: functional components + hooks only; all server state through TanStack Query (`useQuery`/`useMutation`) — no raw `fetch` in components.
- Styling: Tailwind + shadcn/ui primitives; reuse existing shadcn components before writing custom markup.
- R2 in tests: E2E media tests use a separate test prefix/bucket configured via env, never the production bucket paths.

## Testing rules
- Layers: ExUnit (`kollective-elixir/test`) for backend logic/API, Vitest (`kollective-fe/src`) for frontend logic, Playwright (`e2e/`) for user flows.
- Every bug fix must add a regression test at the layer where the bug lived.
- After ANY change: run the affected `mix test`, `npm test`, and/or `npx playwright test` and report exact results.
- E2E users (SQL seeds only): `alice@example.com` / `bob@example.com`, password `Password123!`. Chat/moderation fixtures are created inside specs via the UI, not seeds (they live in Mnesia).
- Playwright runs with `workers: 1` (shared seeded DB, serial execution).

## E2E specifics (Playwright)
- `kollective-fe/e2e/playwright.config.js` boots BOTH servers automatically via `webServer` (e2e backend on 4002 + Vite on 5173 with `VITE_API_ORIGIN=http://localhost:4002`).
- Pre-authenticated storage states: `kollective-fe/e2e/.auth/alice.json`, `kollective-fe/e2e/.auth/bob.json` (built by `kollective-fe/e2e/auth.setup.js`). Use `test.use({ storageState: '.auth/bob.json' })` and the `bob`/`alice` projects.
- **Multi-User State Isolation**: When simulating multi-user flows (e.g., interactions between Alice and Bob):
  1. Avoid global shared state leaks. Isolate user sessions completely by initializing distinct browser contexts for each user (`browser.newContext({ storageState })`) rather than logging out and re-logging in on a single page.
  2. Authenticate each user session cleanly—either by filling out the app's actual login form fields (as in `e2e/auth.setup.js`) or by injecting valid session storage / storageState values directly into that user's specific browser context before navigating.
- Realtime: Phoenix channels deliver timeline/notification updates — wait for visible UI changes (`expect(...).toBeVisible()`), not sleeps; allow socket connect time after login.
- Mnesia caveat: if a spec needs a clean Mnesia state (chat/moderation), restart the backend (`--force` on webServer or manual restart) rather than assuming a DB reset clears it.
- Keep specs independent: global setup resets the SQL data (`MIX_ENV=e2e mix ecto.reset`) before the run.

## What "done" means
- `mix test` passes, `npm test` passes, `npx playwright test` passes (when applicable), servers boot cleanly, no new browser console warnings.
- Summarize: files changed, commands run + results, open questions.

## Git workflow
- Work on a branch `agent/<short-feature-name>`. Commit logical units with clear messages — do NOT push.
