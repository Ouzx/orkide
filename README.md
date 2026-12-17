<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/media/readme/banner-dark.webp">
    <img alt="Orkide" src="apps/web/public/media/readme/banner-light.webp">
  </picture>
</h1>

<p align="center">
  <b>Every product starts from these drawings.</b><br>
  Pages and an API on one origin, sign-in with roles, an admin, a blog, a portfolio and feeds,<br>
  already built and tested on Cloudflare Workers. Derive your product, give it your own look, keep merging the fixes.
</p>

<p align="center">
  <a href="https://github.com/Ouzx/orkide/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Ouzx/orkide/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/Ouzx/orkide?color=1a7f37"></a>
</p>

<p align="center">
  <a href="https://orkide.ouzx.me">Live demo</a> ·
  <a href="#derive-a-product">Derive a product</a> ·
  <a href="#merge-the-templates-fixes">Merge the fixes</a> ·
  <a href="docs/index.md">Docs</a> ·
  <a href="https://ouzx.me">Built on it</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/media/readme/home-dark.webp">
  <img alt="Orkide's home page in its Blueprint look: a cover sheet titled Every product starts from these drawings, beside the stack drawn in isometric, Astro web on Hono API" src="apps/web/public/media/readme/home-light.webp">
</picture>

Orkide is an open-source template for web products on Cloudflare Workers. Pages and an API on one origin, sign-in with roles, an admin, a blog, a portfolio and feeds are already built and tested. You derive your product from it, give it your own look, and keep merging the template's fixes. It is for developers who want a typed, tested starting point on Workers and would rather own the code than depend on a hosted CMS. Free under the MIT license.

## What you get

| Part | Built with |
| --- | --- |
| Runtime | Cloudflare Workers: an API Worker and a web Worker, joined by a Service Binding so the browser talks to one origin |
| API | Hono with OpenAPI routes, RFC 9457 errors, a typed client |
| Web | Astro with React islands, Tailwind CSS, a UI kit with design tokens |
| Data | D1 with Drizzle; Zod types derived from the tables |
| Media | R2, resized through Cloudflare Images |
| Background work | Queues with a dead-letter queue, one cron trigger |
| Caching | Workers Cache, purged by tag on every write |
| Sign-in | Better Auth: GitHub OAuth and passkeys, roles `owner`, `editor`, `viewer` |
| Content | Posts and projects in a rich-text editor (Tiptap), categories and tags, RSS, Atom and JSON feeds, sitemap |
| Analytics | Analytics Engine, with no visitor address stored; a live visitor count on a Durable Object |
| Feature flags | Flagship |
| Contact form | Turnstile, email through Resend |
| Languages | Paraglide JS, English and Turkish, translated URLs |
| Tooling | pnpm workspaces, Turborepo, TypeScript, Vitest, Playwright, Ultracite (oxlint and oxfmt), Lefthook |

## The look

Orkide wears the Blueprint skin: every page is a sheet of a drawing set, in a blue print or a white one, with its motion behind one switch. The look is a skin over the same code: tokens and kit classes in `packages/ui`, the pages in `apps/web`. A product swaps it for its own, as [ouzx.me](https://ouzx.me) does with a house you tour.

### A post

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/media/readme/post-dark.webp">
  <img alt="A post drawn as a detail sheet: its drawing number and revision in a title block, the title and summary, and a drawing of what a post holds" src="apps/web/public/media/readme/post-light.webp">
</picture>

### A project

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/media/readme/project-dark.webp">
  <img alt="A portfolio project as a detail sheet: its title, dates, links to the site and the source, and a plate drawing of a truss bridge" src="apps/web/public/media/readme/project-light.webp">
</picture>

## Derive a product

You need Node 24, pnpm and a Cloudflare account. Clone with the full history, so the template's later fixes still merge:

```bash
git clone --origin upstream https://github.com/Ouzx/orkide.git my-app
cd my-app
git remote set-url --push upstream DISABLED
git remote add origin <your repository>
git push -u origin main
pnpm install
pnpm --filter @orkide/api exec cf auth login
```

Then run the setup once, from the repository root:

```bash
pnpm derive my-app --domain example.com --email you@example.com --account-id <id> --dry-run
pnpm derive my-app --domain example.com --email you@example.com --account-id <id>
```

The first command prints every command and file change without doing anything. The second renames both Workers and their resources in `apps/*/cloudflare.config.ts`, creates the D1 database, the R2 bucket, the queue and its dead-letter queue and the Flagship app, and writes their ids into the config. It then prints what is left by hand: the Turnstile widget, the secrets and what each is for, the custom domain, and the first deploy. The account id is in `pnpm --filter @orkide/api exec cf auth whoami`.

Keep the folder layout and the `@orkide/*` package names: renaming them turns every later merge into conflicts.

## Merge the template's fixes

```bash
git fetch upstream
git switch -c sync-upstream main
git merge upstream/main
```

Resolve conflicts with your look and your content winning, keep your resource names and ids, and never edit a migration you already applied. Then run `pnpm check`, `pnpm typecheck`, `pnpm test` and `pnpm build`, apply new migrations, and merge the branch into `main` with a merge commit. Merge often: each file that drifts costs a conflict.

## Run it locally

```bash
cp apps/api/.dev.vars.example apps/api/.dev.vars   # fill it in; see docs/flows/local-setup.md
pnpm --filter @orkide/api db:migrate:local
pnpm dev
```

## Questions

| Question | Answer |
| --- | --- |
| Is it a hosted CMS? | No. It's the code: an admin edits posts, projects and the home page's words, but you own the repository and deploy it to your own Cloudflare account |
| Can my product look nothing like this? | Yes. The look is a skin in `packages/ui` and the pages; derive, then redraw it. Merges from Orkide keep your look where you resolve them that way |
| Does it track visitors? | No. The print and motion choices stay in the browser's local storage, a language picked from the switcher is kept in a cookie read only for that, page views are counted without cookies or a stored address, and only editors who sign in get session cookies. The `/privacy` page says so, and nothing needs a cookie banner |
| Which languages? | English and Turkish, with translated URLs. Adding another is a list of messages and a few locale maps the compiler points to |
| Which Cloudflare plan? | Orkide's own site runs on Workers Free: one cron trigger, queue batches kept under the free plan's subrequest limit, link-preview cards drawn within its CPU time. Workers Paid lifts the CPU limit, as [Limits](#limits) says |
| How do I keep getting fixes? | Merge `upstream/main` into a branch, as [above](#merge-the-templates-fixes) |

## Docs

Every doc is a tree doc: a tree of the process with each node pointing at its code, then a section per node.

- [docs/index.md](docs/index.md): the root tree, which reaches every other doc.
- [docs/flows](docs/flows/index.md): one flow per process, from a request through the cache to D1, to deploys and syncing products.
- [docs/decisions.md](docs/decisions.md): the decisions, as an ADR log.
- [docs/operations.md](docs/operations.md): production notes and runbooks.
- [CLAUDE.md](CLAUDE.md): where agents working on Orkide start.

## Develop

```bash
pnpm install
pnpm check
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

`pnpm test:e2e` runs Playwright at 375, 768, 1440 and 2560 px after `pnpm build` and `pnpm e2e:prepare`. Commits follow Conventional Commits, and the `pre-push` hook runs typecheck and the tests.

The pictures in this README are the live site, photographed headless with `pnpm --filter @orkide/web capture`; the banner is drawn by `pnpm --filter @orkide/web brand`, and `pnpm --filter @orkide/web media` encodes both ([docs/media-prompts.md](docs/media-prompts.md)).

## Limits

- Workers Free gives a request 10 ms of CPU: the first save of a code-heavy post in a fresh isolate can exceed it, and the save fails until you repeat it. Workers Paid removes the question ([docs/operations.md](docs/operations.md)).
- The free plan allows five cron triggers per account, so Orkide uses one, every five minutes, for all its jobs.
- Merges stay cheap only while you keep the folder layout and the `@orkide/*` names.

## License

MIT, in [LICENSE](LICENSE).
