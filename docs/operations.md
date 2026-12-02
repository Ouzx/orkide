# Operations

```tree
Legend: ① must read
Operations: how Orkide runs in production, what is still set up by hand, and the day-to-day commands
├── Production → apps/web/wrangler.jsonc
│   ├── The web Worker → the custom domain `orkide.ouzx.me` (`routes`) → apps/web/wrangler.jsonc
│   ├── Its workers.dev address → redirects to the custom domain (`WORKERS_DEV_HOST`) ← see [[docs/security]]
│   └── The API Worker → no public address, reached only through the Service Binding → apps/api/wrangler.jsonc
├── Local setup → `.dev.vars` from the example file, then `pnpm dev` ← see [[docs/flows/local-setup]]
├── Claude Code on the web → cloud sessions start from the workspace
├── Pending production setup
│   ├── 1. Analytics Engine → enabled; `/api/track` returns 204
│   ├── 2. ① GitHub OAuth app → needed to sign in; its two secrets are put with `wrangler secret put` ← see [[docs/flows/auth]]
│   ├── 3. ① `ANALYTICS_API_TOKEN` → an API token with Account Analytics: Read; stats and vitals are empty until then
│   └── 4. Email → nothing to do; only the owner notification is sent
├── Day to day
│   ├── ① Deploys → from `main` through Workers Builds, one build per Worker ← see [[docs/flows/ci-deploy]] → apps/api/package.json
│   ├── ① Remote migrations → the API's Workers Builds command runs them before every deploy; a manual `deploy` does not ← see [[docs/flows/database]] → apps/api/package.json
│   ├── ① Secrets → `wrangler secret put <NAME>` inside `apps/api`, never in git → apps/api/.dev.vars.example
│   ├── Turborepo Remote Cache in CI → the repo secret `TURBO_TOKEN` and the variable `TURBO_TEAM` → .github/workflows/ci.yml
│   ├── Re-rendering stored bodies → after a renderer change, derive every post's and project's HTML again from its JSON ← see [[docs/flows/rich-text]] → apps/api/scripts/rerender-documents.ts
│   ├── Drawing link previews again → after the card changes, forget every preview and let the cron draw them ← see [[docs/flows/link-previews]] → apps/api/package.json
│   └── ① Exporting the database → the search index is a virtual table, which the standard D1 export refuses ← see [[docs/flows/search]]
└── Rate limiting is approximate → the bindings are soft abuse damping, not a guarantee → apps/api/src/core/middleware/rate-limit.ts#rateLimit
```

## Production

Production is `https://orkide.ouzx.me`, a custom domain of the web Worker (`routes` in `apps/web/wrangler.jsonc`); its workers.dev address `https://orkide-web.ouzx.workers.dev` redirects there (`WORKERS_DEV_HOST`). The API Worker has no public address (no workers.dev, no preview URLs, ADR-035) and is reached only through the Service Binding: the browser only talks to web, and `/api/*` is forwarded. Decisions behind this setup: ADR-019 to ADR-021; the security gates in code and at the edge are in `security.md`.

## Claude Code on the web

Cloud sessions start from the `orkide-solutions` workspace; see its agent-setup doc.

## Pending production setup

1. **Analytics Engine**: enabled (done); `/api/track` returns 204.
2. **GitHub OAuth app** (done; needed to sign in): GitHub -> Settings -> Developer settings -> OAuth Apps -> New. Homepage `https://orkide.ouzx.me`, callback `https://orkide.ouzx.me/api/auth/callback/github` (update both whenever the public origin changes). Then:
   ```bash
   cd apps/api
   pnpm exec wrangler secret put GITHUB_CLIENT_ID
   pnpm exec wrangler secret put GITHUB_CLIENT_SECRET
   ```
   The first sign-in with an `ADMIN_EMAILS` address creates the `owner` account (sign-up is otherwise closed); add a passkey afterwards.
3. **`ANALYTICS_API_TOKEN`**: create an API token with _Account Analytics: Read_, then `pnpm exec wrangler secret put ANALYTICS_API_TOKEN` (stats and vitals are empty until then).
4. **Email**: nothing to do. Only the owner notification is sent, from `onboarding@resend.dev` to the Resend account owner (ADR-027). Verify a sending domain and change `EMAIL_FROM` only if visitor-facing mail is ever added back.

## Day to day

- Deploys happen from `main` through Workers Builds (one build per Worker, watch paths per app). Manual deploy: `pnpm turbo run build` then `pnpm --filter @orkide/<app> deploy`.
- Remote migrations: `pnpm --filter @orkide/api db:migrate:remote`. The API's build command in the Workers Builds dashboard runs it before every deploy (ADR-020); `package.json`'s `build` and `deploy` don't, so run it first before a manual deploy.
- Secrets: `wrangler secret put <NAME>` inside `apps/api`; values never go in git. Required: `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `ANALYTICS_API_TOKEN`.
- Turborepo Remote Cache in CI: set repo secret `TURBO_TOKEN` and variable `TURBO_TEAM`.

## Re-rendering stored bodies

Bodies are stored as HTML, so a renderer change (syntax highlighting, ADR-038) reaches existing documents only when they are derived again. After the change is deployed, from `apps/api` with production credentials: `pnpm db:rerender --remote`. It reads every translation, re-renders it locally from its JSON and writes back only the rows whose output changed, skipping any saved in the admin while it ran. Then purge the caches: save any post and any project in the admin (a post save purges `posts`, a project save `projects`, in both Workers). Try it on the local database first with `--local`.

## Drawing link previews again

A changed card (ADR-047) draws itself on a document's next save. To draw every card again at once, after the change is deployed and from `apps/api` with production credentials: `pnpm db:previews --remote`. It deletes every `link_preview` row; each cron tick then queues 25 posts and 25 projects until all are drawn again, and pages show the cover or the section artwork meanwhile. The same command with `--local` (the default) works on the local database; fire a tick by hand there ([[docs/flows/link-previews]]). After the first deploy nothing needs running: the cron finds every published document without a preview.

## Exporting the database

`wrangler d1 export` refuses a database with a virtual table, and the search index is one (ADR-046). Use D1 Time Travel to restore. For a SQL dump, either export with `--compatibility sqlite3_cli_only` (readable by the SQLite CLI, not importable into D1), or drop `search_index` and its six triggers, export, and apply the search migration's SQL again, which rebuilds the index from the translations.

## Rate limiting is approximate

The `RATE_LIMIT_*` bindings are Workers Rate Limiting: counters are local to one Cloudflare location, cached per isolate, permissive and eventually consistent (the docs say it is "intentionally designed to not be used as an accurate accounting system"). On 2026-10-02 bursts of 14 and 40 invalid POSTs to `/api/contact` on workers.dev, all served from FRA with `cf-connecting-ip` present and the limiter code deployed, returned 422 and never 429. Treat the binding as soft abuse damping, not a guarantee. Contact abuse is bounded by Turnstile; for a hard limit add a WAF rate-limiting rule once a custom domain exists (issue #10). Open question: why 40 sequential requests from one IP in one location did not trip a 10/60s limit.
