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
│   ├── 2. ① GitHub OAuth app → optional; its two secrets are put with `wrangler secret put` ← see [[docs/flows/auth]]
│   ├── 3. ① `ANALYTICS_API_TOKEN` → an API token with Account Analytics: Read; stats and vitals are empty until then
│   └── 4. Email → nothing to do; only the owner notification is sent
├── ① First owner without GitHub → set `SETUP_TOKEN`, sign in once with it and add a passkey, then delete the secret (ADR-043) ← see [[docs/flows/auth]] → packages/auth/src/setup-owner.ts#setupOwner
├── Day to day
│   ├── ① Deploys → from `main` through Workers Builds, one build per Worker ← see [[docs/flows/ci-deploy]] → apps/api/package.json
│   ├── ① Remote migrations → the API's Workers Builds command runs them before every deploy; a manual `deploy` does not ← see [[docs/flows/database]] → apps/api/package.json
│   ├── ① Secrets → `wrangler secret put <NAME>` inside `apps/api`, never in git → apps/api/.dev.vars.example
│   ├── Turborepo Remote Cache in CI → the repo secret `TURBO_TOKEN` and the variable `TURBO_TEAM` → .github/workflows/ci.yml
│   ├── ① Save-time CPU → a save renders every translation (highlighting, Markdown); on Workers Free (10 ms per request) the first save in a fresh isolate may exceed it; check with `wrangler tail` after a deploy → packages/content/src/render.ts#renderDocument
│   ├── Re-rendering stored bodies → after a renderer change, derive every post's and project's HTML again from its JSON ← see [[docs/flows/rich-text]] → apps/api/scripts/rerender-documents.ts
│   ├── Content in and out as Markdown → `pnpm content:import <dir>` and `pnpm content:export <dir>`, local unless `--remote` (ADR-042) → apps/api/scripts/content.ts
│   │   ├── The format → one file per translation: front matter, then the body as Markdown
│   │   ├── The guard → `.content-state.json` in the folder keeps each translation's `updated_at` and each file's SHA-256; a translation saved since is not imported, a file edited since is not exported over (`--force` overrides)
│   │   └── Wrangler's answer → its `--json` output is read from the first line that opens an array or an object: with `--remote --file` upload progress comes first → apps/api/scripts/wrangler-json.ts#parseWranglerJson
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
2. **GitHub OAuth app** (done; optional since ADR-043, the first owner can come from a setup token instead): GitHub -> Settings -> Developer settings -> OAuth Apps -> New. Homepage `https://orkide.ouzx.me`, callback `https://orkide.ouzx.me/api/auth/callback/github` (update both whenever the public origin changes). Then:
   ```bash
   cd apps/api
   pnpm exec wrangler secret put GITHUB_CLIENT_ID
   pnpm exec wrangler secret put GITHUB_CLIENT_SECRET
   ```
   The first sign-in with an `ADMIN_EMAILS` address creates the `owner` account (sign-up is otherwise closed); add a passkey afterwards.
3. **`ANALYTICS_API_TOKEN`**: create an API token with _Account Analytics: Read_, then `pnpm exec wrangler secret put ANALYTICS_API_TOKEN` (stats and vitals are empty until then).
4. **Email**: nothing to do. Only the owner notification is sent, from `onboarding@resend.dev` to the Resend account owner (ADR-027). Verify a sending domain and change `EMAIL_FROM` only if visitor-facing mail is ever added back.

## First owner without GitHub

For a fresh deployment with no account yet (a new product, a new database), and no GitHub OAuth app. Needs `ADMIN_EMAILS` to hold the owner's address (in `wrangler.jsonc`).

1. Put a one-time secret, just before signing in. Generate a value of at least 32 characters (`openssl rand -base64 32`), keep it at hand (a password manager), and paste it at the prompt:
   ```bash
   cd apps/api
   pnpm exec wrangler secret put SETUP_TOKEN
   ```
   The API runs with the new secret within moments; no redeploy is needed.
2. Open `https://<domain>/en/admin/sign-in`, unfold **First sign-in**, enter the allow-listed email and the token, then register a passkey when the browser asks. A cancelled prompt lands on the Account page: add the passkey there before leaving.
3. Delete the secret: `pnpm exec wrangler secret delete SETUP_TOKEN`. The token no longer works anyway (it is spent, and an owner exists), but a secret nobody needs should not exist.

A refusal is always the same "Setup is not available". Check, in order: the secret is set, the email is in `ADMIN_EMAILS`, no account exists for it, and no owner exists yet.

## Day to day

- Deploys happen from `main` through Workers Builds (one build per Worker, watch paths per app). Manual deploy: `pnpm turbo run build` then `pnpm --filter @orkide/<app> deploy`.
- Remote migrations: `pnpm --filter @orkide/api db:migrate:remote`. The API's build command in the Workers Builds dashboard runs it before every deploy (ADR-020); `package.json`'s `build` and `deploy` don't, so run it first before a manual deploy.
- Secrets: `wrangler secret put <NAME>` inside `apps/api`; values never go in git. Required: `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `ANALYTICS_API_TOKEN`. Optional: `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` (GitHub sign-in), and `SETUP_TOKEN` only for the first sign-in.
- Turborepo Remote Cache in CI: set repo secret `TURBO_TOKEN` and variable `TURBO_TEAM`.

## Save-time CPU

A save renders each translation on the request (`renderDocument`: the HTML with highlight.js, the Markdown with `@tiptap/markdown`). Measured 2026-12-02 in Node 24 on one efficiency core of the development laptop (i9-13900HX), for the sample post in two languages with four more code blocks (TypeScript, Bash, JSON, SQL; 2.8 kB of Markdown in English), five fresh processes each:

| | Before | With the schema kept |
| --- | --- | --- |
| First render in a fresh process (English) | 40–48 ms | 44–54 ms |
| Then the Turkish one | 6.8–7.7 ms | 5.2–6.3 ms |
| Both, warm (median of 60) | 6.5–7.9 ms | 5.2–6.9 ms |
| Both, warm (90th percentile) | 10.8–12.2 ms | 9.4–11.5 ms |

The first render pays for compiling code once: a post without code took 13 ms, and the first TypeScript block 15 ms more (its grammar is compiled on first use; Bash and JSON cost about 1.3 ms). Keeping the ProseMirror schema between renders (`renderDocument` used to rebuild it per document) took about a fifth off the warm cost and nothing off the first. The edge's cores and V8 inside workerd are not this laptop, so these are an estimate: on Workers Free (10 ms of CPU per request) a warm two-language save of a code-heavy post sits near the limit, and the first save after an isolate starts likely exceeds it (error 1102, the save fails and can be repeated). Workers Paid (30 s by default) removes the question.

After a deploy, measure it on the edge: from `apps/api`, run `pnpm exec wrangler tail --format json --method PUT --method POST`, save a two-language post with code in the admin, and read the `PUT /api/admin/posts/<id>` event: its `outcome` (`exceededCpu` is the limit) and its `cpuTime`. The same request's CPU time is in the dashboard too (the API Worker, Observability, its invocation), since observability is on. Save it twice: the first save in a while shows the cold cost, the second the warm one. Record the numbers in `docs/analysis.md`.

## Re-rendering stored bodies

Bodies are stored as HTML, so a renderer change (syntax highlighting, ADR-038; focusable code blocks; the video facade) reaches existing documents only when they are derived again. After the change is deployed, from `apps/api` with production credentials: `pnpm db:rerender --remote`. It reads every translation, re-renders it locally from its JSON and writes back only the rows whose output changed, skipping any saved in the admin while it ran. Then purge the caches: save any post and any project in the admin (a post save purges `posts`, a project save `projects`, in both Workers). Try it on the local database first with `--local`.

## Content in and out as Markdown

Posts and projects can be written as Markdown files and imported, and the database exported back to the same files, which doubles as a backup. From the repository root (a relative folder is taken from where the command is typed): `pnpm content:import <dir>` or `pnpm content:export <dir>`, against the local database, or with `--remote` against production (then purge `posts` and `projects` as above). Import reads every `*.md` under the folder, validates each document with the API's own input schemas, renders it with `renderDocument` and writes it in one file of SQL through Wrangler. It prints a line per file: written (`✓`), skipped (`-`) or invalid (`✗`, with the reasons). Export writes a posts folder and a projects folder, each file named by its slug and language (my-post.en.md).

## The format

```markdown
---
type: "post"
id: "0193…"
locale: "en"
slug: "my-post"
title: "My post"
summary: "One or two sentences."
seoTitle: null
seoDescription: null
status: "draft"
publishedAt: "2026-12-02T00:00:00.000Z"
scheduledAt: null
cover: "<media id>"
tags: ["sample", "cloudflare-workers"]
category: "engineering"
project: "sample-project"
series: "building-orkide"
seriesPosition: 2
---
The body, as Markdown (ADR-040: tables, `> [!NOTE]`, `<details>`, `^[footnote]`, a video as `![title](https://www.youtube.com/watch?v=…)`).
```

`type`, `locale`, `slug`, `title` and `summary` are required. Each value is JSON or bare text (`title: My post`); export writes JSON, which YAML reads too. `category`, `tags`, `project` and `series` are slugs in the file's language and must exist; `cover` is a media id; an image whose address is the media route (`/api/media/<file>`) gets its media id and size back. A project takes `featured`, `position`, `websiteUrl`, `repositoryUrl`, `startedAt` and `completedAt` instead of `category`, `project` and `series`. `status` is `draft` unless the file says otherwise; a published document keeps its first publication date unless `publishedAt` names one. Files that share an `id` are the translations of one document; without one, a file whose slug is already stored in its language updates that document, and any other starts a new one. The document's own fields come from its files, each slug resolved in its own language; a field none of them names is cleared.

## The guard

Import is idempotent by slug and language, and never overwrites a translation saved after the last import or export to that database. `.content-state.json`, beside the files, keeps per database (`local`, `remote`) the `updated_at` each translation had when it was last imported or exported; a stored translation is written only if it still has it, and every write repeats the check in SQL, so an admin save made while the import runs wins too. A stored translation the folder has never seen is skipped (export first to take it over). A new translation of a stored document adds itself without touching the document's own fields. Import never deletes: a translation without a file stays as it is. A `publishedAt` that is not a date fails its document, as any invalid field does.

Export keeps the other direction safe: the state also holds the SHA-256 of each file as the last export wrote it or the last import read it, and a file on disk that differs from both that and the new text is skipped with a warning, so an edit not yet imported is never lost; `pnpm content:export <dir> --force` overwrites it. A document whose table merges cells (`colspan`, `rowspan`) is left out of the export with a `✗` line: a Markdown table cannot merge cells, so importing it back would split them. Its `.md` alternate shows the cells split.

## Wrangler's answer

Import, export and `db:rerender` read what `wrangler d1 execute --json` prints. Locally that is only the JSON; with `--remote --file`, Wrangler first writes its upload progress to the same output (`├ Checking if file needs uploading`, `│ 🌀 Uploading complete.`), so `parseWranglerJson` starts at the first line that opens an array or an object. A plain `JSON.parse` failed there after the SQL had already run, so a remote import wrote its rows but not `.content-state.json`, and a second run skipped every file as never imported from that folder. Output with no JSON at all still throws.

## Drawing link previews again

A changed card (ADR-047) draws itself on a document's next save. To draw every card again at once, after the change is deployed and from `apps/api` with production credentials: `pnpm db:previews --remote`. It deletes every `link_preview` row; each cron tick then queues 25 posts and 25 projects until all are drawn again, and pages show the cover or the section artwork meanwhile. The same command with `--local` (the default) works on the local database; fire a tick by hand there ([[docs/flows/link-previews]]). After the first deploy nothing needs running: the cron finds every published document without a preview.

## Exporting the database

`wrangler d1 export` refuses a database with a virtual table, and the search index is one (ADR-046). Use D1 Time Travel to restore. For a SQL dump, either export with `--compatibility sqlite3_cli_only` (readable by the SQLite CLI, not importable into D1), or drop `search_index` and its six triggers, export, and apply the search migration's SQL again, which rebuilds the index from the translations.

## Rate limiting is approximate

The `RATE_LIMIT_*` bindings are Workers Rate Limiting: counters are local to one Cloudflare location, cached per isolate, permissive and eventually consistent (the docs say it is "intentionally designed to not be used as an accurate accounting system"). On 2026-10-02 bursts of 14 and 40 invalid POSTs to `/api/contact` on workers.dev, all served from FRA with `cf-connecting-ip` present and the limiter code deployed, returned 422 and never 429. Treat the binding as soft abuse damping, not a guarantee. Contact abuse is bounded by Turnstile; for a hard limit add a WAF rate-limiting rule once a custom domain exists (issue #10). Open question: why 40 sequential requests from one IP in one location did not trip a 10/60s limit.
