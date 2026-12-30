# Architecture Decision Log

```tree
Legend: ① must read
Architecture decision log: short dated records of what shapes the codebase, numbered in order, each one a context, a decision and its consequences
├── Foundations, 2026-10-01
│   ├── ADR-001 · Cloudflare-only runtime, two Workers joined by a Service Binding
│   ├── ADR-002 · `wrangler.jsonc` + `@cloudflare/vite-plugin` now, `cf` CLI later
│   ├── ADR-003 · pnpm strict catalog
│   ├── ADR-004 · TypeScript 7 (native compiler)
│   ├── ADR-005 · UUIDv7 text primary keys
│   ├── ADR-006 · Feature modules
│   ├── ADR-007 · Content in D1, media in R2
│   ├── ADR-008 · Drizzle ORM v1 (release candidate)
│   ├── ADR-009 · Paraglide compiled once, explicit locale on the server
│   ├── ADR-010 · ① Auth sessions in D1, throttling at the edge
│   ├── ADR-011 · Vitest 4 across the workspace
│   ├── ADR-012 · Cloudflare Flagship for feature flags
│   ├── ADR-013 · ① Workers Cache with cache tags (supersedes the KV response cache)
│   ├── ADR-014 · ① Web Worker: Hono in front of Astro, pages cached in the Worker's own cache
│   ├── ADR-015 · ① Hashed CSP owned by Astro
│   ├── ADR-016 · `astro-check` with a private TypeScript 6
│   ├── ADR-017 · Media pipeline with fingerprinted outputs
│   ├── ADR-018 · Admin is a client-side app with client Paraglide
│   ├── ADR-019 · ① Production on workers.dev with placeholder GitHub OAuth secrets
│   ├── ADR-020 · ① Auto-deploy with Workers Builds, one build per Worker
│   ├── ADR-021 · CI hygiene: Sherif, Knip, grouped Renovate
│   └── ADR-022 · The Paraglide config is force-tracked
├── Quality gates, 2026-10-02
│   ├── ADR-023 · End-to-end and accessibility checks against the production build
│   ├── ADR-024 · Lighthouse CI with honest budgets
│   ├── ADR-025 · ① size-limit budgets per client bundle
│   └── ADR-026 · ① Treat Workers Rate Limiting as best-effort
├── Email, 2026-10-02
│   └── ADR-027 · Owner notification only; no visitor auto-reply
├── Analysis on request, 2026-10-17
│   └── ADR-028 · Lighthouse and accessibility are analysis, not gates
├── From the first derived product, 2026-10-18
│   ├── ADR-029 · A motion switch on top of the system setting
│   └── ADR-030 · Site content as validated sections, edited in the admin
├── Instrument, 2026-10-18
│   └── ADR-031 · The Instrument skin
├── Blueprint, 2026-10-20
│   └── ADR-032 · The Blueprint skin
├── Blueprint refinements and the design atlas, 2026-10-27
│   ├── ADR-033 · Blueprint refinements: readable labels, arrivals and directed page changes
│   └── ADR-034 · The design atlas as a page and a source of truth
├── Security gates, 2026-11-12
│   └── ADR-035 · ① The API only behind the web Worker, and gates at the edge
├── Flows as tree docs, 2026-11-30
│   └── ADR-036 · Orkide's flows as tree docs
├── Every doc a tree doc, 2026-11-30
│   └── ADR-037 · Every doc is a tree doc, converted in place
├── Code and cross-references, 2026-12-02
│   ├── ADR-038 · Code highlighted on the server with highlight.js → packages/content/src/render.ts#renderDocument
│   └── ADR-039 · A post can reference one project → packages/db/src/schema/content.ts
├── The content model, 2026-12-02
│   ├── ADR-040 · Tables, callouts, collapsible sections, footnotes and videos, with Markdown both ways → packages/content/src/extensions.ts#contentExtensions
│   ├── ADR-041 · A post can be a part of a series → packages/db/src/schema/taxonomy.ts
│   └── ADR-042 · Content in and out as Markdown files → apps/api/scripts/content.ts
├── Access, 2026-12-02
│   ├── ADR-043 · ① The first owner from a one-time setup token → packages/auth/src/setup-owner.ts#setupOwner
│   └── ADR-044 · ① Draft preview through a signed, short-lived token → apps/api/src/shared/preview.ts#verifyPreview
├── Open source, 2026-12-02
│   └── ADR-045 · MIT, and a setup script for deriving without the workspace → scripts/derive.ts
├── Search and link previews, 2026-12-02
│   ├── ADR-046 · ① Search with D1's FTS5, kept by triggers, cached per query → packages/db/migrations/20261202015933_search/migration.sql
│   └── ADR-047 · ① Link previews drawn by the Images binding in a queue job → apps/api/src/modules/preview/preview.card.ts#drawCard
├── Big screens, 2026-12-02
│   └── ADR-048 · An opt-in zoom past 1440px, on for Orkide's own site → apps/web/src/shared/site.ts#scaleUp
├── The cf CLI, 2026-12-17
│   └── ADR-049 · ① `cloudflare.config.ts` per mode, deployed with `cf` (supersedes ADR-002) → apps/api/cloudflare.config.ts
├── A post's projects, 2026-12-25
│   └── ADR-050 · A post can reference several projects (extends ADR-039) → packages/db/src/schema/content.ts#postProject
└── Charts, 2026-12-30
    └── ADR-051 · Charts written as data, drawn as SVG on save, without a library ← see [[docs/flows/charts]] → packages/content/src/chart/render.ts#renderChart
```

Short, dated records of decisions that shape the codebase, numbered in order. Each entry: **context → decision → consequences**.

## ADR-001 · Cloudflare-only runtime, two Workers joined by a Service Binding

- **Context:** `*.workers.dev` is on the Public Suffix List, so two Workers there cannot share cookies.
- **Decision:** `apps/web` serves every request and forwards `/api/*` to `apps/api` through a Service Binding. The API remains independently deployable for the future React Native client.
- **Consequences:** one origin, no CORS for the browser, no extra network hop; CORS is configured only for non-browser clients.

## ADR-002 · `wrangler.jsonc` + `@cloudflare/vite-plugin` now, `cf` CLI later

- **Context:** the `cf` CLI (typed `cloudflare.config.ts`) entered open beta on 2026-09-28 without `tail`, `secret put`, rollback or documented monorepo support.
- **Decision:** stay on Wrangler config, build every Worker through the Vite plugin.
- **Consequences:** `cf migrate` converts Vite-based Workers automatically once `cf` is stable (tracked in the roadmap).
- **Superseded** on 2026-12-17 by ADR-049: cf 1.0 shipped, and the Vite plugin 2 and the Astro adapter 15 read only its config.

## ADR-003 · pnpm strict catalog

- **Decision:** every external dependency version is declared once in `pnpm-workspace.yaml` (`catalogMode: strict`); packages use `catalog:` and `workspace:*`.
- **Consequences:** no version drift between apps and packages; upgrades are one-line changes.

## ADR-004 · TypeScript 7

- **Decision:** `typescript@7` for typechecking and oxlint type-aware rules (tsgolint).
- **Consequences:** tooling that needs the legacy TypeScript JS API (e.g. `astro check`) may require a documented, isolated exception.

## ADR-005 · UUIDv7 text primary keys

- **Decision:** every table, including Better Auth's, uses UUIDv7 strings.
- **Consequences:** time-ordered inserts, no enumeration, IDs can be generated offline by clients.

## ADR-006 · Feature modules

- **Decision:** code is grouped by feature (`modules/<name>`), with shared code lifted to `shared/`, `core/` or a workspace package.

## ADR-007 · Content in D1, media in R2

- **Decision:** posts and projects are stored per locale in D1 (Tiptap JSON as source of truth, with rendered HTML and Markdown); media binaries live in R2 with metadata rows in D1.

## ADR-008 · Drizzle ORM v1

- **Context:** Drizzle v1 is at RC with a frozen API; it ships Relational Queries v2, built-in zod schema generation (`drizzle-orm/zod`) and per-migration folders. Migrating from 0.x later is costly.
- **Decision:** adopt `drizzle-orm@1.0.0-rc` / `drizzle-kit@1.0.0-rc` now.
- **Consequences:** the Better Auth CLI still emits RQB v1 relations, so `auth:generate` strips them and all relations live in `@orkide/db/relations`. Wrangler applies the folder layout through `migrations_pattern: "<dir>/*/migration.sql"`. Casing is set per table via `defineTable`.

## ADR-009 · Paraglide compiled once, explicit locale on the server

- **Decision:** `packages/i18n` owns messages and compiles them once (strategy: url → cookie → Accept-Language → base). The web Worker uses `paraglideMiddleware` with translated route segments; the API passes `{ locale }` explicitly to message functions instead of relying on global state.

## ADR-010 · Auth sessions in D1, throttling at the edge

- **Context:** KV is eventually consistent and has no atomic increment.
- **Decision:** no KV secondary storage for Better Auth; sessions in D1 behind a signed cookie cache, rate limiting through the Workers Rate Limiting binding. Sign-up is closed to `ADMIN_EMAILS`.

## ADR-011 · Vitest 4 across the workspace

- **Context:** `@cloudflare/vitest-plugin` (tests inside `workerd`) supports Vitest `^4.1` only.
- **Decision:** the catalog pins Vitest 4; runtime-faithful tests outweigh the newer major.
- **Consequences:** upgrade to Vitest 5 when the plugin supports it (roadmap).
- **Update 2026-11-12:** Vitest 5. `@cloudflare/vitest-plugin` supports it from 1.4; the catalog takes 1.4.6, the last release that pins the same Zod as the app. The plugin pins its own Wrangler and Miniflare for the test pool, so unit tests run on a newer `workerd` than `vite dev` and the e2e preview until the root Wrangler catches up.

## ADR-012 · Cloudflare Flagship for feature flags

- **Decision:** flags live in the `orkide` Flagship app; `apps/api/src/core/flags.ts` is the typed registry (key, fallback, visibility). Public flags are served by `GET /api/flags`; any route can be gated with `requireFlag()`.

## ADR-013 · Workers Cache with cache tags

- **Context:** Workers Cache is a tiered, request-collapsing cache in front of the Worker. It works on `workers.dev` and through service bindings, is keyed by path + query, and supports global purges by `Cache-Tag` from any handler.
- **Decision:** `cache.enabled` on the API. Every response is `private, no-store` by default; reader routes opt in with `shareable(tag)`, which only shares responses whose locale is explicit in the URL (cookies are not part of the cache key). Writes call `purge(tag)`.
- **Consequences:** no KV cache layer and no `CACHE` binding. Locally (Miniflare) there is no Workers Cache, so purging is a no-op there.

## ADR-014 · Web Worker: Hono in front of Astro, pages cached in the Worker's own cache

- **Context:** Workers Cache is scoped per Worker (and per entrypoint), so the API cannot purge pages cached by the web Worker. Pages are server-rendered from API data.
- **Decision:** `src/worker.ts` is a Hono app: `/api/*` goes to the API over the Service Binding, everything else through `astro/hono`. Pages opt into Astro route caching (`cacheCloudflare()`, `Cloudflare-CDN-Cache-Control` + `Cache-Tag`) for 5 minutes with a day of stale-while-revalidate. Admin writes pass through the forwarder, which reads the `orkide-purge-tags` header set by the API's `purge()` and purges its own tags. Scheduled publishing (cron, no request) is bounded by the 5-minute freshness — the cron's own cadence.
- **Consequences:** every page must be a pure function of its URL: theme and locale preferences stay client-side (pre-paint script, localStorage, cookie only for the unprefixed redirect), and unprefixed URLs redirect with `private, no-store`.

## ADR-015 · Hashed CSP owned by Astro

- **Decision:** `security.csp` emits the `Content-Security-Policy` header (script/style hashes per build); Hono's `secureHeaders` sets every other header and never CSP. The single hand-written inline script (pre-paint theme) is a constant whose hash is computed in `astro.config.ts`. No `define:vars` scripts, no inline `style` attributes, no server-rendered React `<form action>` (React inlines a replay script).
- **Consequences:** the Paraglide runtime and message catalog stay out of client bundles too — islands receive server-rendered strings as props.

## ADR-016 · `astro-check` with a private TypeScript 6

- **Context:** `astro check` needs the TypeScript JS API, absent from TypeScript 7.0; its successor (`@astrojs/ts-content-mapper`) requires 7.1 (nightly only).
- **Decision:** `.pnpmfile.cjs` gives `@astrojs/check` and `@astrojs/language-server` their own `typescript@6`; `apps/web` runs the standalone `astro-check` binary (the `astro check` wrapper refuses when the workspace TypeScript is 7). Everything else stays on TypeScript 7 (ADR-004).
- **Consequences:** remove the hook and switch to the content mapper once TypeScript 7.1 is stable (roadmap).

## ADR-017 · Media pipeline with fingerprinted outputs

- **Context:** hand-made art arrives as large PNG/MP4 originals; the site needs responsive AVIF/WebP, posters, icons and stable URLs for crawlers and email clients.
- **Decision:** originals stay out of git (`design/incoming/`); `scripts/media.ts` (sharp + ffmpeg) writes responsive variants and a typed manifest into `src/assets/media/` (imported as URLs, so Vite fingerprints them and they are served immutable), stable-URL files into `public/media/`, and icons into `public/`. Pages use `<Picture>`/`<MediaSlot>`; the hero keeps the artwork as its LCP image and layers WebGL pollen over it.
- **Consequences:** builds need no image processing at runtime (no Images binding transformations for site art); regenerating is one command.
- **Update 2026-10-18:** the Instrument skin draws its imagery in code; only the stable files and icons remain (ADR-031).

## ADR-018 · Admin is a client-side app with client Paraglide

- **Context:** the dashboard is private, interactive and never cached, so ADR-015's server-rendered-strings rule buys nothing there, while threading every string through props would bloat each admin component.
- **Decision:** `/admin/**` is one Astro page that checks the session on the server over the Service Binding, then mounts a `client:only` React app (TanStack Router + Query) that imports Paraglide messages directly. RBAC is enforced again by the API on every request. A 429 from `get-session` is retried quietly (backoff, `Retry-After` honoured, capped) and then shown as a translated message with a 429 status; only a real 401 or an absent session redirects to sign-in.
- **Consequences:** the admin bundle carries the message catalog (public pages still do not); the admin shell stays `private, no-store` and `noindex`.

## ADR-019 · Production on workers.dev with placeholder GitHub OAuth secrets

- **Context:** the production GitHub OAuth app is created by hand, but `@orkide/auth` validates `GITHUB_CLIENT_ID`/`GITHUB_CLIENT_SECRET` at module load, so a Worker without them does not boot. Resend's shared `onboarding@resend.dev` sender only delivers to the account owner, and Analytics Engine must be enabled once in the dashboard before a Worker can bind it.
- **Decision:** the first deploy ships both secrets as the literal `unset-see-morning-todo` so the Workers start and the public site works; sign-in stays impossible until real OAuth credentials replace them. `ANALYTICS_API_TOKEN` is a blank string (the stats code treats blank as "not provisioned"). Secrets are uploaded with `wrangler deploy --secrets-file` from a git-ignored file, never committed.
- **Consequences:** no production owner can sign in until the OAuth app exists; visitor auto-replies to addresses other than the owner's fail and end in the DLQ until a sending domain is verified (roadmap: custom domain).

## ADR-020 · Auto-deploy with Workers Builds, one build per Worker

- **Context:** both Workers live in one repository and `web` reaches `api` through a Service Binding.
- **Decision:** Workers Builds (Cloudflare's Git integration) builds each Worker from `main` with watch paths (`apps/<app>/*`, `packages/*`, lockfile, workspace and turbo config; `*.md` and `docs/*` excluded). The API build also runs `d1 migrations apply --remote` before `wrangler deploy`. CI (GitHub Actions) only verifies; it holds no Cloudflare credentials.
- **Consequences:** a change to `packages/*` triggers both builds in parallel, so a breaking API change must stay backward compatible for the length of one deploy. Deploys are gated by Cloudflare's builds, not by CI; a failing CI run on `main` does not roll back a deploy.
- **Update 2026-12-17:** the deploy commands run each app's `deploy` script, `cf deploy --prebuilt --mode production`, and the migrations go through `cf d1 migrations apply` (ADR-049).

## ADR-021 · CI hygiene: Sherif, Knip, grouped Renovate

- **Context:** strict catalog mode already stops version drift on `pnpm add`; nothing stopped dead dependencies or hand-edited ranges.
- **Decision:** CI runs `ultracite check` (plus Prettier for `.astro`), Sherif, Knip, typecheck, tests and build. Knip checks files, dependencies, unlisted imports and binaries; unused-export reporting is off because Astro islands (default exports mounted through `client:*`) and tool entry points are not always followed. Renovate groups all `pnpm-workspace.yaml` bumps into one catalog PR and holds back the majors listed in the roadmap.
- **Consequences:** unused exports must be reviewed by hand (a Knip run with exports enabled lists candidates). Turborepo Remote Cache is wired through optional `TURBO_TOKEN` / `TURBO_TEAM`.
- **Update 2026-11-12:** Prettier is gone. Oxfmt 0.78 formats `.astro` files itself (`astro: true` in `oxfmt.config.ts`, Tailwind classes sorted as everywhere else), so `ultracite check`/`fix` cover them.

## ADR-022 · The Paraglide config is force-tracked

- **Context:** Paraglide only reads `paraglide.config.ts` from inside the inlang project directory, and inlang's own nested `.gitignore` ignores everything except `settings.json`. The config (URL patterns, route strategies, `emitTsDeclarations`) was therefore never committed: local builds worked, but every clean clone (CI, Workers Builds) compiled default strategies and served 404 for every page.
- **Decision:** `packages/i18n/project.inlang/paraglide.config.ts` is added with `git add -f`; tracked files ignore the nested ignore rule.
- **Consequences:** never delete it from the index; a clean-clone build (`pnpm i && pnpm turbo build`) is the check that nothing else is hiding behind an ignore rule.

## ADR-023 · End-to-end and accessibility checks against the production build

- **Context:** unit tests cannot see CSP violations, hydration failures, layout overflow or contrast problems, and the layouts are fluid from phone to 4K.
- **Decision:** Playwright (`apps/web/e2e`) drives the real build of both Workers locally (`vite preview` + `astro preview`, joined by the same Service Binding as in production) against a throwaway D1 database migrated and seeded by `pnpm e2e:prepare` (`apps/api/seed/e2e.sql`). One Chromium project per width (375, 768, 1440, 2560 px); every public page, the 404 and the admin sign-in run axe-core (WCAG 2.0 to 2.2 A/AA plus best practices) in light and dark, assert no horizontal scroll, and the key pages assert a clean console (which is where CSP violations surface). Violations are fixed, never suppressed.
- **Consequences:** `pnpm build` must precede `pnpm test:e2e`. CI runs the suite in its own job with a placeholder `.dev.vars` (`.github/actions/local-stack`). Since ADR-049 the API side is an `e2e`-mode build that its `preview` makes, because a production build takes its local values as text and declares only `BETTER_AUTH_SECRET`, so `.dev.vars` could not fill the rest. The API's per-IP rate limits are skipped when `ENVIRONMENT=development`, and for calls without `cf-connecting-ip` (the web Worker's server-side renders over the Service Binding, which would otherwise share one key and throttle every visitor together).

## ADR-024 · Lighthouse CI with honest budgets

- **Context:** the goal was 100 in all four categories on the home page, the blog index and a post, measured with Lighthouse's default mobile profile against the local build.
- **Decision:** `@lhci/cli` (`apps/web/lighthouserc.json`, 3 runs per URL, best run asserted) runs against `scripts/preview-stack.ts`, which adds a small compressing front (brotli/gzip, like the Cloudflare edge; Miniflare serves text uncompressed and would fail "enable text compression" for a reason production does not have). Stylesheets are inlined (`build.inlineStylesheets: "always"`; Astro hashes them into the CSP), which removed the render-blocking request. Accessibility and Best Practices must be 100. Performance must be at least 0.95 on the blog pages and 0.90 on the home page; SEO at least 0.92.
- **Why not 100:** SEO loses 8 points to one audit, `robots-txt`, which rejects the `Content-Signal` directive in `robots.txt` as unknown. That directive is the site's deliberate, explicit AI-usage policy (contentsignals.org), so it stays; Lighthouse's validator simply does not know it yet. Performance is capped by the simulated 4x CPU / slow-4G profile: the blog pages score 0.99 (FCP 1.3 s); the home page is 0.93 to 0.97 because its LCP is the hero poster inside a blurred, masked stack of layers on a throttled CPU.
- **Consequences:** raise the thresholds when either cause is removed (tracked in the roadmap). CI uploads the reports as an artifact.
- **Update 2026-10-17:** CI no longer runs Lighthouse; it is an analysis run on request (ADR-028).
- **Update 2026-10-02:** five-run medians on the home page are 98 (LCP 2.0 s, TBT about 125 ms). The run-to-run swing comes from Total Blocking Time, mostly the pollen layer's WebGL setup, which headless CI renders on the CPU. The hero no longer hydrates a React island to schedule that layer; a plain script does it, so the home page ships no framework runtime (6 instead of 10 scripts, 127 instead of 194 KiB of JavaScript). Loading the poster eagerly at high priority did not move LCP, which is dominated by render delay, so it stays lazy.

## ADR-025 · size-limit budgets per client bundle

- **Context:** the only guard was Vite's `chunkSizeWarningLimit`, which warns and does not fail.
- **Decision:** `apps/web/.size-limit.json` enforces brotli budgets on the built `_astro` assets: the lazy hero scene (Three.js) 115 kB, the React runtime 60 kB, the admin editor (Tiptap) 125 kB, the admin shell 55 kB, all JavaScript 480 kB. There is no CSS budget: the stylesheet is inlined into each document (ADR-024). Each sits about 5 to 10 % above today's size. `pnpm size` runs in CI after a build.
- **Consequences:** a dependency bump that grows a bundle fails the Bundle size job and must either be justified by raising the number in the same PR, or fixed.
- **Update 2026-10-18:** the hero-scene budget went with the scene; a budget for the skin's motion and front panel (8 kB) was added and all client JavaScript lowered to 380 kB (ADR-031).
- **Update 2026-12-02:** the admin editor's budget rose to 140 kB: the table extension and the four new blocks (ADR-040) brought it to 130 kB. It loads in the admin only.
- **Update 2026-12-17:** all client JavaScript rose to 400 kB. The dependency update took it from 373.8 to 380.6 kB, all of it in admin-only chunks: the editor grew 3.7 kB (Tiptap 3.35), and Base UI 1.9 with Vite 8.4 moved about 37 kB of the admin shell and auth client into two shared chunks. The public budgets went down (React runtime 56.1 kB, skin motion 9.0 kB).

## ADR-026 · Treat Workers Rate Limiting as best-effort

- **Context:** production bursts above the configured 10/60s never produced a 429 (see `docs/operations.md`); Cloudflare documents the binding as per-location, per-isolate cached and permissive.
- **Decision:** keep the bindings as soft damping; rely on Turnstile for the contact form and plan a WAF rate-limiting rule on a custom domain for hard limits. Local tests still prove the limiter runs before validation.
- **Consequences:** do not promise strict throttling in product docs; revisit when the custom domain lands.

## ADR-027 · Owner notification only; no visitor auto-reply

- **Context:** production sends from `onboarding@resend.dev`, which Resend only delivers to the account owner, so the `contact.acknowledge-sender` job failed for every visitor and ended in the dead-letter queue. This is a template project that stays on `workers.dev`, so a verified sending domain is not planned.
- **Decision:** remove the visitor acknowledgement entirely (job type, enqueue, handler, email template, `email_contact_ack_*` messages) rather than hide it behind a flag. `contact.notify-owner` remains the only email.
- **Consequences:** visitors get no confirmation mail; the form's on-page success state is the only feedback. Re-adding it later means a verified domain, a new job type and a template. The custom domain (#10) is no longer a blocker for email.

## ADR-028 · Lighthouse and accessibility are analysis, not gates

- **Context:** the Lighthouse assertions (ADR-024) and the axe e2e suite failed CI on any score below threshold, and the rules asked for every change to be "accessible and fast". Agents treated a failing score as an instruction and optimised on their own, including changes visitors can see.
- **Decision:** CI no longer runs Lighthouse, and `pnpm test:e2e` skips the axe suite (`pnpm test:a11y` runs it). Both are analyses the agent may offer after building a feature and runs only when the user agrees. Every run is saved to `docs/analysis.md`; fixes need the user's go-ahead, and a fix that changes what visitors see needs approval for that change (AGENTS.md rule 18). `lighthouserc.json` keeps its thresholds as the reference the analysis reports against.
- **Consequences:** regressions in accessibility or speed are no longer caught automatically; they surface when an analysis is run. The size-limit budgets (ADR-025) still run in CI.

## ADR-029 · A motion switch on top of the system setting

- **Context:** the first product derived from Orkide added a site-level way to turn motion off, because visitors who find the motion distracting rarely know about the operating system's setting. Orkide has motion too (the pollen layer, the spotlight, scroll reveals).
- **Decision:** a "Reduce motion" switch in the footer stores `orkide-motion=off` in `localStorage`. The pre-paint head script (the theme script, already hashed into the CSP) sets `html.calm` before first paint. `html.calm` does what `prefers-reduced-motion: reduce` does: CSS animations and transitions stop, scroll reveals stay put, the pollen layer unmounts (and mounts again when motion returns, via `motionchange`), and the spotlight rests. The switch is hidden when the system already reduces motion. Scripts ask `motionAllowed()` (`shared/motion/motion.ts`).
- **Consequences:** pages stay identical for every visitor (the choice lives client-side, rule 16). New motion must check `motionAllowed()` or sit under the global rules in `globals.css`.

## ADR-030 · Site content as validated sections, edited in the admin

- **Context:** the home page's words were Paraglide messages, so changing them meant a deploy. Every product built on Orkide needs its owner to edit page copy, and per-section tables with their own endpoints and screens are a lot of code for a few fields each.
- **Decision:** each section is a JSON document per locale in `site_block`, validated by its Zod schema in `@orkide/validators/site`; types are inferred from the schemas and the shipped content lives in `@orkide/validators/site-defaults`. `GET /api/site` returns the edited sections, shared-cached under the `site` tag; saves and resets purge it. Pages call `loadSite(locale)` (`modules/home/site.server.ts`), which puts the saved sections over the shipped ones and falls back to them if the API is unreachable. The admin's **Site content** screen builds its forms from each section's JSON Schema (served by the API, so no Zod ships to the browser) and the API validates every save. Owners and editors edit; viewers read. Orkide ships one section, `hero`; interface chrome stays in Paraglide.
- **Consequences:** a stored section that no longer matches its schema is ignored and the shipped content shows until it is saved again. A new section means a schema in `site.ts`, its shipped content in `site-defaults.ts`, labels in `modules/admin/site/labels.ts` and the page reading it through `loadSite` (tagged `site`).

## ADR-031 · The Instrument skin

- **Context:** the first look (glass panels, an orchid-and-aurora palette, a Three.js pollen scene over hand-made art) was replaced by a new identity chosen from built prototypes (the Web Experiment Atlas, catalog entries SP-04, MO-05 and SN-01). Orkide is also the template every product derives from, so the look has to be swappable without touching page structure.
- **Decision:** the site is a hand-built device. The home hero is a front panel (an LED display that types the headline, knobs that turn through the latest posts and work, keycaps, a speaker grille, page lamps); listings and posts are pages of a manual (§ numbers, specs, a reading dial); projects are cartridges that tilt with a holographic glare; the footer is the back panel; the admin is service mode. Under the panel, a signal chain (`stack`, a second site-content section) walks one request from the edge to the last pixel and reads this page load's own timings in the visitor's browser, so the cached HTML stays the same for everyone. Two more sections describe the template itself: "Inside Orkide" (meters and the features that matter) and "Build on it" (clone, run, reskin); like the hero, all of them are site-content sections the owner edits. The skin lives in `packages/ui`: tokens in `src/tokens/tokens.json` (W3C Design Tokens, light and dark) built by `scripts/tokens.ts` into `tokens.css`, `tokens.ts` and a computed contrast table; the component classes in `styles/kit.css`, shared by Astro markup and the React kit (`src/kit`, Base UI behaviour under our styles); `packages/ui/src/motion/motion.ts`, `effects/*` and `styles/motion.css`; four fonts (Saira, Hanken Grotesk, Doto, Martian Mono) through the Astro Fonts API. shadcn is parked in `src/shadcn` (ignored by Knip) with its names aliased onto the skin. `packages/ui/DESIGN_SYSTEM.md` explains how a product replaces the skin.
- **Motion:** an enhancement over a designed resting state. The site-wide layer (tilt, magnetic keys, rising blocks) and the panel's typing, grille and lamps load after first contentful paint only when `motionAllowed()`; knobs work for everyone and snap instead of springing when motion is reduced. Reduced motion keeps every part in place, answers hover and press with colour, and cross-fades page changes. Sound (synthesized clicks and pentatonic notes, Web Audio) is off until the visitor switches it on in the header.
- **Consequences:** the Three.js pollen scene, its `hero-scene` flag, its size budget, the `three` dependency, the spotlight, the orchid mark and the responsive-picture part of ADR-017 (`Picture`, `MediaSlot`, the manifest, the videos) are removed; the media pipeline keeps the stable files and icons, and `pnpm --filter @orkide/web brand` draws their originals from the tokens. The `hero-scene` flag can be deleted from the Flagship dashboard. Every interface string is still a Paraglide message (the panel's labels are new messages); the hero's words stay admin-editable (ADR-030).
- **Update 2026-10-20:** replaced by the Blueprint skin (ADR-032).

## ADR-032 · The Blueprint skin

- **Context:** the Instrument skin (ADR-031) made the site a hand-built device. It was too particular for a template: a product deriving from Orkide had to strip the device before it could look like itself, and a product that kept its own design could no longer exchange changes with Orkide without conflicts in every page. Orkide needs a look that reads as a template and that products restyle through the skin alone.
- **Decision:** every page is a sheet of a drawing set on blueprint paper, in a frame with zones, a status line and a title block. The home page is the cover sheet (G-001): the stack as an exploded isometric with a parts list, Section A–A (the request's stages with this page load's own timings, ADR-031's `stack`), a schedule and general notes ("Inside Orkide"), the drawing index of posts, plates of projects (line art generated per project), the assembly steps for deriving a product (now ending in merging upstream) and a request-for-information teaser. The blog is the drawing index (G-002), the portfolio the plates (G-003), contact an RFI (G-004); posts and projects are detail sheets numbered from their date (`D-YYMMDD`, `P-YYMMDD`), errors are void sheets (X-404, X-500) and the admin is the drafting table (A-201). The blue print is the default, also without JavaScript; the white print is the visitor's choice (`.light` on `<html>`, stored as `orkide-theme=light`), exposed by a lamp sweeping across the sheet. The skin keeps ADR-031's structure in `packages/ui` (tokens built into `tokens.css`, `tokens.ts` and the contrast table; `kit.css`, now in `@layer components` so utilities win; the React kit on Base UI; motion and effects) with new values and three fonts: Archivo with its width axis, Chivo Mono, and Shantell Sans for redline notes. The hero's site-content schema gains the parts list (`parts`, nine rows) and `deriveCta`/`sourceCta`.
- **Motion:** at rest every drawing is complete; motion only draws it. The cover's first plot is CSS, so it starts with the first paint. The rest (`shared/motion/blueprint.ts` and the drawing's own motion) loads after first paint when `motionAllowed()`: a CAD cursor with object snap on fine pointers, magnetic buttons, sections that arrive, plates plotted by pen, counters, a revision cloud around the newest post, and the drawing's orbit, explode, packet and purge. Reduced motion finishes every animation at once, without delays.
- **Consequences:** sound, the knobs, tilt, the LED display and the meters are gone with their presets and messages. The theme is two prints instead of system, light and dark, so `prefers-color-scheme` no longer chooses it. A stored hero saved under the Instrument schema no longer validates, so the shipped hero shows until the owner saves the section again (ADR-030). A product that keeps its own skin merges the design commits with `git merge -s ours`, then the rest of `main`, so only the template's other changes arrive.

## ADR-033 · Blueprint refinements: readable labels, arrivals and directed page changes

- **Context:** using the kit for presentation sheets read across a room showed what the blue print lacks at a distance: the secondary ink was too faint for labels, the grid competed with the text, thin weights broke up, and sentences set in the secondary ink read as labels. The sheets' motion also had more life than the site's: lists arriving item by item, stamps landing, accents drawn in.
- **Decision:** tokens: `ink-2` #C4D7F2 on the blue print and #34547E on the white (7.1:1 on both, from 5.8 and 5.2), a fainter grid, display and condensed widths of 70 % and 76 %, mono tracking of 0.06–0.1 em, light and normal weights of 400 and 450. Sentences (leads, notes, stages, schedule labels, row summaries, plate and step text, empty states) are set in the main ink; `ink-2` is for labels. The kit gains `o-two`, `o-case`, `o-meters`, `o-anatomy` with `data-parts-set`, and a title accent (`<em>`). Motion: when a section scrolls in, its list parts arrive one after another and its badges land like stamps (never what is on screen at load, so first paint is unchanged); every sheet's header arrives at load with transforms only; plates lift like slips of paper, row numbers step forward, the brand mark redraws on hover, the status line flashes on a new section, Section A–A keeps a request travelling and the last derive command's cursor blinks. Page changes slide the other way when going back or up a level, and an opened post row or plate morphs its number and title into the detail sheet.
- **Consequences:** products on the Blueprint skin get the new values through `tokens.json`; one with its own skin merges as before (`-s ours` on the design commits). The `back` direction and the morphs need cross-document view transitions (Chromium, Safari 18.2+); other browsers change pages as before.

## ADR-034 · The design atlas as a page and a source of truth

- **Context:** the Web Experiment Atlas, the catalog of web techniques with live previews that each skin was chosen from (ADR-031), lived as a standalone page outside the repository, with its entry list copied into an agent skill. Adding a design, a reference or a pairing meant editing both by hand, nothing validated them, and nobody else could see it.
- **Decision:** the atlas is an Orkide page (`/atlas`, sheet G-005) and its catalog lives in the repository: one file per specimen in a specimens folder of the atlas module (plus an optional stylesheet), exporting its entry and its live preview. Entries are validated by `@orkide/validators/atlas`: permanent family-coded IDs, a fit rating, a runtime weight, pairings, references, a translated name and description, and an English prompt starter. A unit test checks every entry, file name and stylesheet prefix. Picks form a mix (the first is the hero) kept in the browser and in a `#mix=` link fragment, so the page stays one cached HTML for everyone; the tray copies the brief an agent builds from. the page's JSON endpoint serves the whole catalog to agents. Previews keep their own palettes inside drawn frames, load when their stage nears the screen, share the page's one animation loop and draw a still when motion is off. Prompts and the brief stay in English because they are written for agents; the words inside a preview are part of its artwork.
- **Consequences:** products receive the page with their next merge of `main`; one that doesn't want it removes the atlas page, its JSON endpoint and the two nav links. The workspace's `atlas-design` skill now edits these files instead of the standalone page. Every specimen is a small lazy chunk loaded only on `/atlas`; the page script has its own size budget, and the budget for all client JavaScript (ADR-025) rises from 380 to 400 kB to make room for the catalog to grow.
- **Update 2026-11-12:** removed. The page, its JSON endpoint, the catalog, its schema, messages and tests and the workspace skill are gone, with the `o-anatomy` parts set (ADR-033) that only the atlas used, and the client JavaScript budget is back to 380 kB.

## ADR-035 · The API only behind the web Worker, and gates at the edge

- **Context:** a security review found the zone's protection could be walked around. The API Worker answered on its own workers.dev address and on public preview URLs of every uploaded version (old versions and branch builds included, with production bindings), and the web Worker forwarded `/api/*` on its workers.dev address before redirecting. Neither address is in the custom domain's zone, so no WAF or rate-limiting rule applies there. The workers.dev redirect also resolved the path as a URL, so `//evil.example/x` sent visitors to another host.
- **Decision:** the API Worker has no workers.dev address and no preview URLs (`workers_dev: false`, `preview_urls: false`); the Service Binding is its only door. The web Worker keeps its workers.dev address for old links but no preview URLs, and redirects every request there first (301 for GET and HEAD, 308 otherwise), building the target on the public origin with `onSite()` so the path stays a path. At the edge, the zone runs Full (strict) TLS with 1.2 as the minimum, DNSSEC, CAA records for Cloudflare's certificate authorities, SPF `-all` and DMARC `p=reject` (the products send mail from their mail provider's domain), one custom rule that blocks exploit-path probes (PHP, WordPress, dotfiles, CGI) and the one free rate-limiting rule on the form and sign-in endpoints. The Workers' rate-limit bindings stay as the per-isolate first line (ADR-026). Bot Fight Mode stays off: no rule can skip it, and its injected script conflicts with the hashed CSP.
- **Consequences:** branch builds still upload versions, but without a reachable URL. A product that wants preview links protects them with Cloudflare Access instead. A product that later sends mail from its own domain updates SPF and DMARC before switching.

## ADR-036 · Orkide's flows as tree docs

- **Context:** the code explained itself file by file, but nothing said how a request, a publication or a deploy moves through it. A change was reviewed as a diff, and the reader had to rebuild the process around it from the source. Products derive from Orkide and merge its `main`, so they inherit those same blind spots: a review tool that asks which documented flow a change touches found nothing to say about any of Orkide's code.
- **Decision:** every process a person would name is a tree doc under `docs/flows/`: a Markdown file whose first block is a plain-text tree (box characters, readable in a terminal, a diff or an email) and whose `##` sections hold the words a node needs. Each node points at its code by file and symbol, and every source file is named by some node, by whole file where a symbol does not reach it (the doc's own list of whole files). A rule several flows follow, such as errors, the cache, privacy or the derived types, is its own doc, linked instead of copied. `docs/index.md` is the root tree and `docs/flows/index.md` groups the docs by area, so the root of a product's own tree can attach Orkide's with one node. The formatter leaves them as written, as it would rewrite the trees. Orkide's older docs (`operations.md`, `security.md`, `roadmap.md`, this log) are not flows and stay as they are.
- **Rules:** a change reads the flows that name its files first, updates their nodes and sections in the same commit, and has its flows reviewed before it is committed (`CLAUDE.md`). The review flags a change no node explains, a node with no code behind it, a stale reference, a section that names no node and a doc the root cannot reach. Generated code (the Better Auth tables, the migrations) is named where it matters but never hand-edited; the Paraglide output and the Wrangler types are not committed; only `.node-version` has no reference syntax that can name it.
- **Consequences:** a product derived from Orkide gets the flows with its next merge of `main`, and keeps its own under its own root: its `docs/index.md` adds a node that attaches `docs/flows/index`. A flow Orkide changes arrives as a merge. A reviewer meets a change as the flow it changes, not as a list of files. The docs are a cost: a change that moves a symbol or a file updates the node that names it.
- **Update 2026-11-30:** the older docs it leaves alone were converted by ADR-037.

## ADR-037 · Every doc is a tree doc, converted in place

- **Context:** ADR-036 made the flows tree docs and left the records and references (this log, `operations.md`, `security.md`, `analysis.md`, `roadmap.md`, `deslop.md`, `media-prompts.md`, the UI kit's two docs) as plain Markdown. A reader or an agent had two kinds of doc to open, and the review tool, which reads trees, could neither reach those docs from the root nor tell which of their parts mattered most.
- **Decision:** every doc of the repository is a tree doc, converted in place (same path, same title, every fact, table and code block kept): a tree under the title whose nodes are the doc's parts, then the old text split into `##` sections headed with the nodes' labels. A node that talks about code or config points at it. `docs/index.md` attaches all of them, the flows through `docs/flows/index` and the records and references through a node of their own, so the root reaches every doc. A new ADR is a node and a section here; a new process or record gets a tree doc, or a node and a section in the right one. What a careless change makes costly (sign-in and roles, the database, visitors' personal data, uploads, the security gates, the caches, CI and deploy, secrets and migrations) is marked must-read with `①`, in the flows, in these docs and in the root.
- **Consequences:** Oxfmt ignores `docs/**` and the UI kit's two docs, since it rewrites trees and breaks their tables. The contrast table that `pnpm --filter @orkide/ui tokens` writes into `packages/ui/DESIGN_SYSTEM.md` keeps its markers inside its section. A product derived from Orkide converts its own docs the same way and attaches them under its own root. `CLAUDE.md` tells agents to read the docs that name a file before changing it, update them in the same change and run `treefy review` before committing.

## ADR-038 · Code highlighted on the server with highlight.js

- **Context:** code blocks in posts and projects were plain monospace. Bodies are rendered to HTML on save and served from the edge cache, the CSP is hashed (no inline `style`), and the API Worker's bundle should stay small. Shiki gives the most faithful colours but bundles TextMate grammars of hundreds of kilobytes each and a regex engine, and its themes emit inline styles unless a transformer rewrites them.
- **Decision:** `renderDocument` maps the code block to highlight.js's core with only thirteen grammars registered (TypeScript, JavaScript, JSON, Bash, CSS, XML/HTML, SQL, Rust, Python, YAML, INI/TOML, diff, Markdown; their aliases such as `tsx`, `jsx`, `sh`, `shell`, `html`, `toml`, `yml` resolve too). It emits `hljs-*` classes, never styles. A missing or unknown language gives a plain escaped block. The editor offers the same list (`CODE_LANGUAGES`, kept apart from the grammars so the admin bundle does not load them) and stores the choice on the block. Astro has no grammar here and is left out.
- **Consequences:** no highlighter code reaches the browser; a skin styles `.hljs-*` in CSS (the Blueprint maps them onto existing tokens, so both prints follow). Tokenising is coarser than TextMate's. Stored HTML predates the change, so existing documents are re-rendered once with `db:rerender` (`operations.md`). Adding a language is a grammar import, an entry in `CODE_LANGUAGES` and a re-render.

## ADR-039 · A post can reference one project

- **Context:** a post often writes about one of the portfolio's projects, and the two pages could not link to each other except by hand in the body.
- **Decision:** `post.project_id` is a nullable reference to `project`, set to null when the project is deleted. The post's detail carries the project's card (`project`: slug, title, summary, cover) only when that project is published in the same language. The posts about a project come from the existing list endpoint with `?project=<slug>`, so they share its pagination and its cache, and only a published project matches. Caching stays coarse: a response is tagged with the data it shows, so a post's API response and page carry `projects` as well as `posts`, and a project's page carries `posts`. Any post write, cron publication or deletion therefore purges every project page, and any project write every post page, whatever the old or new reference.
- **Consequences:** no per-document tags were needed, and a reference that changes purges both the old and the new project's page. The cost is broader purges, cheap at a portfolio's size. The admin's post editor has a project picker (none by default). One project per post; several would need a join table.
- **Superseded in part** on 2026-12-25 by ADR-050: a post references any number of projects, through that join table. The caching stands.

## ADR-040 · Tables, callouts, collapsible sections, footnotes and videos, with Markdown both ways

- **Context:** documents could hold headings, lists, quotes, code and images. Long technical posts also need tables, notes and warnings set apart, asides a reader can fold away, sources and a video now and then. Bodies are rendered on save under a hashed CSP (no inline styles, no frames but Turnstile), and the stored Markdown feeds the `.md` alternates and `llms-full.txt`. Tiptap's static Markdown renderer was a sketch: it escaped nothing, flattened nested lists and could not be read back.
- **Decision:** five blocks join the one extension set: Tiptap's table (no resizing), and four nodes of our own: a callout (`note` or `warning`), a collapsible section (a plain-text summary, then blocks), an inline footnote (plain text) and a video embed. An embed stores a host (`youtube` or `vimeo`) and an id that matches the host's pattern, never a URL; the player address is built from them (`youtube-nocookie.com`, Vimeo with `dnt=1`), the validators reject anything else, and `frame-src` names exactly those two players. The iframe is sandboxed (scripts, its own origin, presentation, pop-ups), lazy and titled. The HTML render maps tables and cells (no widths or alignment, since those are inline styles), numbers footnotes in reading order and lists them at the end, and turns the section into a native `<details>`. Markdown is now written and read by `@tiptap/markdown`, from each extension's own rules: tables as GFM, callouts as GitHub's alerts, sections as `<details>` HTML, footnotes as Pandoc's `^[note]`, videos as an image of the video's page. Reading a document's Markdown back gives the same document, which the content import relies on (ADR-042).
- **Consequences:** the Markdown of existing documents changes (escaping, nested lists, blank lines between blocks), so every body is re-rendered once with `db:rerender` and `posts` and `projects` are purged. A skin styles the class contract in `docs/flows/rich-text.md`. Footnotes hold plain text, a summary holds no marks, and a table cell's alignment is kept in the JSON and the Markdown but not shown. Another video host is an entry in `EMBED_PROVIDERS` and one in `frame-src`.

## ADR-041 · A post can be a part of a series

- **Context:** a tutorial or a long story runs over several posts, and a reader on one part had no way to see the others or where they stand.
- **Decision:** a `series` is a taxonomy term (managed beside categories and tags, under the same permissions) with a title and a slug per language. `post.series_id` is a nullable reference, set to null when the series is deleted, and `post.series_position` orders the parts (1 is the first; gaps are fine). A post's detail carries `series: { slug, title, position, total, parts: [{ slug, title, position }] }`: only the parts published in the request's language, in position order (then publication date), numbered from 1, so a draft or an untranslated part leaves no hole; `null` when the post has no series or the series has no title in that language. The post page shows it in the side column as a list of the parts, with the one being read marked. Caching stays coarse (ADR-039): every part's response and page carry `posts`, which every post write, cron publication or deletion purges, so a part that changes reaches all the others; a series write purges `taxonomy`, `posts` and `projects`.
- **Consequences:** no per-series tags or queries were needed. The series' slug is served for a future series page; none is built. A post belongs to one series at most. Two parts may share a position; the earlier publication comes first.

## ADR-042 · Content in and out as Markdown files

- **Context:** writing long posts in an editor of one's own, moving content between a local database and production, and keeping a backup all asked for the same thing: content as plain files. The admin was the only way in, and nothing came out but the `.md` alternates, which lose the document's fields.
- **Decision:** `pnpm content:import <dir>` and `pnpm content:export <dir>` (`apps/api/scripts/content.ts`, run through Wrangler like `db:rerender`, local unless `--remote`) read and write one Markdown file per translation: front matter with the document's fields (references by slug, in the file's language) and the body as Markdown, read and written by the same extensions as the editor (ADR-040). Import validates each document with the API's own input schemas and renders it with `renderDocument`, so a file can hold nothing the admin could not; it is a draft unless it says otherwise. It is idempotent by slug and language. It never overwrites a translation saved after the last import or export: a `.content-state.json` beside the files keeps the `updated_at` each translation had then, per database, and every write is guarded on it in SQL. Export writes every field, so its files import back to the same documents.
- **Consequences:** no migration or API change was needed: the script writes rows as the API would, through one SQL file. It does not purge caches (a deployed site needs a save of any post and any project, as after a re-render). Front matter is a flat subset of YAML (no nesting, no multi-line values), parsed without a dependency. A post imported this way has no author. Deleting is left to the admin.

## ADR-043 · The first owner from a one-time setup token

- **Context:** sign-up is closed to `ADMIN_EMAILS`, and the only way to create the first account was GitHub OAuth, so a fresh deployment (a newly derived product, a new domain) had no way into its admin until an OAuth app and its two secrets existed. A passkey could only be added by someone already signed in.
- **Decision:** GitHub becomes optional (`GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` may be absent) and a Better Auth endpoint, `POST /api/auth/setup/owner`, takes `{ email, token }` in the body. It creates the user and signs them in only when `SETUP_TOKEN` is set, the token matches it (compared in constant time, through SHA-256 digests), the email is in `ADMIN_EMAILS`, no user has that email, and one SQL statement manages to record the token's hash in `verification` while no owner exists and that hash was never recorded. The closed sign-up hook then makes the user an owner, as for any allow-listed address; the token stands in for the provider's proof that the email is owned. The sign-in screen offers it under a collapsed "First sign-in", and asks for a passkey right after. Every refusal is the same 403 with the same words. It sits under `/api/auth/*`, so the strict rate limit applies; the token travels in a POST body and is never logged.
- **Consequences:** no migration: Better Auth's `verification` table holds the spent marker. A token works once, and never again once any owner exists, even if that owner is later deleted; a new token is needed to bootstrap again. Someone who learns the token before the owner uses it can become the owner only with an allow-listed address, so the owner sets it just before signing in and deletes it right after (`operations.md`). Better Auth's body validation still answers malformed requests with its own 400, which says nothing about the setup's state.

## ADR-044 · Draft preview through a signed, short-lived token

- **Context:** editors could not see a draft, a scheduled or an archived document as readers will, and the reader pages are edge-cached by URL, so anything served from them must never land in that cache.
- **Decision:** `POST /api/admin/{posts,projects}/{id}/preview` (the `update` permission: editors and owners) mints a token for one document and one locale it is saved in: `base64url("kind.id.locale.expiresAt")` `.` `base64url(HMAC-SHA256)`, ten minutes long, signed with a key derived from `BETTER_AUTH_SECRET` (an HMAC of a fixed label), so no new secret and no table. The editor's Preview button opens the real page, `/<locale>/blog/<slug>?preview=<token>`. The page asks `GET /api/preview/{posts,projects}` with the token in a header; the API checks the signature in constant time (`crypto.subtle.verify`), the kind and the expiry, and reads by id at any status through the same repository and service functions as the published page (`findDetail`, `getDetail`). The page keeps its own code path and only swaps `cachePage` for `previewPage`: `private, no-store` and `noindex`; the API answer is `private, no-store` and `noindex` too.
- **Consequences:** Workers Cache keys include the query string and the response says `no-store`, so a preview never stands in for, or replaces, the published page. A token opens only its document in its locale: a changed id or locale breaks the signature, and a page whose slug or locale differs from the token's answers 404. The token is in the page URL, so it can appear in the web Worker's logs and in same-origin `Referer` headers for its ten minutes; it reads one document and changes nothing. A preview shows the last save: in this model a save of a published document publishes it, so there is no separate "unpublished edit" of a published document to preview.

## ADR-045 · MIT, and a setup script for deriving without the workspace

- **Context:** the repository is public, but it had no licence, so nobody could legally use it, and deriving a product took steps written down only in the owner's private workspace: renaming two Workers and seven resources by hand across five files, creating each resource, and knowing which settings still pointed at Orkide's own (the origin, the admin email, the Turnstile key, the account id).
- **Decision:** the code is MIT (`LICENSE`, `"license"` in the root manifest; the packages are private and unpublished, so they carry none). `pnpm derive` (`scripts/derive.ts`; `pnpm setup` is taken by pnpm itself) creates the resources Wrangler can create, writes their names and ids, sets the origin, the owner's email and Turnstile's test key, and prints the rest with the exact commands. It has a `--dry-run`. It uses only Node's standard library and the Wrangler the workspace already installs. The Turnstile widget and the secrets stay manual: the widget's creation prints its secret, and secrets should go from the person straight into Cloudflare. The README tells a stranger how to clone with history, derive and merge.
- **Consequences:** a derived product keeps Orkide's layout and package names, as before. The script's patterns follow the config's keys, so a renamed key in `wrangler.jsonc` must be renamed in the script too (it stops on a pattern that no longer matches). The script is run once, at the start; it does not reconcile a product that already has resources.

## ADR-046 · Search with D1's FTS5, kept by triggers, cached per query

- **Context:** readers needed to search posts and projects in their language. D1 ships SQLite's FTS5; Drizzle cannot model a virtual table. Translations are written by the services (as a delete and an insert on every save), by the scheduling cron, by SQL imports and by the re-render script.
- **Decision:** one FTS5 table over every translation's title, summary and Markdown body, created in a custom migration (`db:generate --custom`, hand-written SQL in a generated folder) and kept in step by `AFTER INSERT/UPDATE/DELETE` triggers on both translation tables, not by the services' batches: a trigger cannot be forgotten by a new writer. Drafts are indexed and filtered by status at query time, so publishing touches no index. `GET /api/search` quotes each word (the last as a prefix) so no FTS5 syntax reaches the database, ranks title over summary over body with `bm25`, and returns snippets as text-and-match segments, never markup. The response and the `/search` page are cached per URL under `posts` and `projects`, like a listing's cursor: a query is part of a pure URL, and misses are bounded by the visitor's API rate limit.
- **Consequences:** the standard `wrangler d1 export` refuses a database with a virtual table ([[docs/operations]] says what to do instead). Tests empty every table but the index's shadow tables. A product's own writers keep the index for free; a product with a third searchable kind adds its triggers and a join.

## ADR-047 · Link previews drawn by the Images binding in a queue job

- **Context:** pages shared fixed section artwork. A card per post and project must not slow saving, and the account is on the Workers Free plan: 10 ms of CPU per invocation, queue consumers included. Satori with resvg-wasm (or any WebAssembly rasterizer) would add megabytes to the API Worker and needs far more than 10 ms to draw 1200×630; the 64 MiB size limit allows it, the CPU limit does not. Browser Rendering costs ten minutes a day on the Free plan. The Images binding, already bound for media variants, draws image overlays and, since September 2026, text in a given font.
- **Decision:** a `preview.render` job draws the card of each translation of a published document with the Images binding: the work happens in Cloudflare's image service and the Worker only waits, so no renderer is bundled (the API Worker grew from 6405.99 KiB to 6427.75 KiB uncompressed, 1446.71 to 1453.57 KiB gzip). The card is data (a base image and text or image layers) returned by one file, `preview.card.ts`, which a product replaces; its fonts and base are the site's own files, fetched by URL. The PNG is stored in R2 under `media/`, named by the SHA-256 of its bytes like an upload, and served by the media route; a `link_preview` row per translation records it with the digest of the card's data, so an unchanged card is never drawn again. Saves queue the job; the cron queues what is missing, which is also the backfill.
- **Consequences:** Miniflare's Images binding draws no layers, so a local card is the blank base; the real lettering is seen only after deploy. Positions are set in pixels and titles wrap by approximate glyph widths. The web Worker's page cache shows a new card within five minutes, as after the cron. Superseded cards stay in R2, unlinked.

## ADR-048 · An opt-in zoom past 1440px, on for Orkide's own site

- **Context:** on a 27-inch 2K screen the sheet reads small: the skin is drawn in pixels for 1440px and only gets wider past it. treefy's site solved the same thing by setting every length in rem and growing the root font size with the window (`clamp(1rem, 0.4857rem + 0.5714vw, 1.6rem)`: 1 at 1440px, 1.4 at 2560px, at most 1.6). Orkide's skin has about 700 pixel lengths, so a root font size would grow the type and leave the frame, rules and spacing behind. Products derived from Orkide have their own skins and must not change when they merge.
- **Decision:** the same curve, applied with CSS `zoom` on the root, which scales pixel lengths as the browser's own zoom does: `html.o-scale` takes `1 + (width − 1440) / 2800` in steps of 160px from 1600px (`zoom` takes no viewport units), up to 1.6 (`globals.css`). The class is set by `BaseLayout` from one switch, `scaleUp` in `apps/web/src/shared/site.ts`, which is true only when the site's origin is `https://orkide.ouzx.me`; a product sets it to `true` to opt in. Scripts that place an element at the pointer divide by the root's zoom (`view.zoom` in `shared/motion/frame.ts`), since pointer and box coordinates are in screen pixels and CSS lengths are not. The admin keeps its own size: its popovers position themselves from box coordinates.
- **Consequences:** a product that merges gets the CSS and the switch, off. Media queries still read the real width, so a zoomed 2560px window lays out as a 1828px one with its 2560px rules. Firefox supports `zoom` from version 126; older browsers show the page at its normal size.

## ADR-049 · `cloudflare.config.ts` per mode, deployed with `cf`

- **Context:** `cf` 1.0 shipped on 2026-12-08, and the Cloudflare Vite plugin 2 and the Astro adapter 15 read only its `cloudflare.config.ts`. The plugin fills `.dev.vars` values only into bindings the config declares with `bindings.secret()`, and never overrides a text value. `cf deploy` refuses while a declared secret is unset on the Worker and keeps the ones the config leaves out. A preview serves the config recorded in the build output, not the config file.
- **Decision:** each Worker has a typed `cloudflare.config.ts` (the `wrangler.jsonc` files are gone) and builds through the Vite plugin 2 or the Astro adapter 15. The API's config is a function of the mode. In `production`, the mode `vite build` records, its local values are text and its only declared secret is `BETTER_AUTH_SECRET`, which the API cannot start without and a first deploy can carry with `--secrets-file`. Every other mode (`vite dev`, Vitest, cf's own commands, the `e2e` build) declares every secret and takes `ENVIRONMENT`, `LOG_LEVEL` and `BETTER_AUTH_URL` from `.dev.vars` too. The API's `preview` rebuilds it in the `e2e` mode. Both apps deploy with `cf deploy --prebuilt --mode production`, which refuses a build recorded in any other mode, so the `e2e` build a local preview leaves in `.cloudflare/output` cannot ship. D1 migrations and SQL go through `apps/api/scripts/d1.ts` (`cf d1 migrations apply`, `cf d1 raw --batch`).
- **Consequences:** the other secrets are typed by hand (`apps/api/src/secrets.d.ts`) and put with `cf workers secrets update`. A deploy without `--mode` skips the mode check, so every deploy goes through the apps' `deploy` script, the Workers Builds deploy commands included. cf takes SQL only as one argument, so `d1.ts` sends statements in batches under Linux's 128 KiB limit for one, each batch its own transaction, and refuses a single statement over it. The entrypoint stays a path, because `d1.ts` imports the config in Node, which refuses cf's typed-entrypoint import: the Worker's own `exports` are untyped, and the tests cast `exports.default`. Local state moved from `.wrangler/state` to `.cloudflare/state`, in the same layout. cf has no `tail` and no D1 export: `cf observability tail` and a one-off Wrangler cover them ([[docs/operations]]). The Durable Object is declared through `exports` instead of Wrangler's migrations; the first deploy checks that it keeps its storage (roadmap #9).

## ADR-050 · A post can reference several projects

- **Context:** a post can be about more than one project (a template and the site derived from it), and ADR-039 gave it room for one.
- **Decision:** the references are rows of `post_project`, the same shape as `post_tag`, deleted with either side. A post's detail carries `projects`, the published ones in the request's language, in the order the portfolio lists them, so no order is stored or edited. The admin picks them with the same checkboxes as tags (`CheckList`), and a Markdown file names them as `projects: ["a", "b"]`; `project: a`, from files exported before, still reads.
- **Decision, the old column stays:** a second migration copies each `post.project_id` into the new table, and nothing reads or writes the column after that. Dropping it would make SQLite rebuild `post`, as the column is a foreign key, and dropping the old `post` on the way cascades to its translations.
- **Consequences:** the API's `project` and `projectId` are gone, so a client of its own must move to `projects` and `projectIds`. A push deploys the two Workers minutes apart: until the API is live, the new page shows no projects.

## ADR-051 · Charts written as data, drawn as SVG on save, without a library

- **Context:** posts showed charts as pictures: text too small on a phone, colours of no print, no values to point at, nothing for a screen reader but an alt text. Pages are HTML from the edge under a hashed CSP without inline styles, and must read without JavaScript, in feeds and as Markdown.
- **Decision:** a chart is a fenced `chart` block: `key: value` lines and a Markdown table, readable as it stands and validated with the line of the first mistake. `renderDocument` draws it like any other block, as HTML with SVG in it. Everything across is a percentage and every letter is in pixels, so one drawing fits a phone and a wide column. Series are told apart by shape as well as colour; the four colours are tokens, checked in every pair for colour-blind readers and for contrast in both prints. The data is always there as a table. A script of about 4 kB adds pointing, the legend's switches and the drawing in; it and the styles are loaded by pages with a chart only.
- **Turned down, a charting library:** the ones that draw in the browser (Recharts, ApexCharts, Chart.js) leave nothing without JavaScript or in a feed, and set inline styles. D3's scales and shapes would run on the server, but what is needed of them is a rounding step, a monotone curve and a dashed circle.
- **Turned down in the format:** JSON (nobody reads it in a post's Markdown), a second scale on one plane, and more than four series, which no palette here keeps apart in every pair.
- **Consequences:** the HTML of a chart is stored, 5 to 15 kB each, and drawing one takes about 0.2 ms of CPU (number formats are kept, which was most of it), so saving stays within the Free plan. A change to the drawing needs `db:rerender`, and a change to the skin does not. Existing documents render as before, unless one already holds a code block named `chart`, which now has to be a chart. A product that merges brings its own `series` tokens and `chart.css`. An uneven number of values is drawn evenly unless `x: scale` says otherwise.
