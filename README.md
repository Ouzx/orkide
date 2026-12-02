# Orkide

An open-source template for web products on Cloudflare Workers. Pages and an API on one origin, sign-in with roles, an admin, a blog, a portfolio and feeds are already built and tested. You derive your product from it, give it your own look, and keep merging the template's fixes.

It is for developers who want a typed, tested starting point on Workers and would rather own the code than depend on a hosted CMS.

Live demo: [orkide.ouzx.me](https://orkide.ouzx.me). Products built on it are listed at [ouzx.me](https://ouzx.me).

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

## Derive a product

You need Node 24, pnpm and a Cloudflare account. Clone with the full history, so the template's later fixes still merge:

```bash
git clone --origin upstream https://github.com/Ouzx/orkide.git my-app
cd my-app
git remote set-url --push upstream DISABLED
git remote add origin <your repository>
git push -u origin main
pnpm install
pnpm --filter @orkide/api exec wrangler login
```

Then run the setup once, from the repository root:

```bash
pnpm derive my-app --domain example.com --email you@example.com --account-id <id> --dry-run
pnpm derive my-app --domain example.com --email you@example.com --account-id <id>
```

The first command prints every command and file change without doing anything. The second renames both Workers and their resources in `apps/*/wrangler.jsonc`, creates the D1 database, the R2 bucket, the queue and its dead-letter queue and the Flagship app, and writes their ids into the config. It then prints what is left by hand: the Turnstile widget, the secrets and what each is for, the custom domain, and the first deploy. The account id is in `pnpm --filter @orkide/api exec wrangler whoami`.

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

## Docs

Every doc is a tree doc: a tree of the process with each node pointing at its code, then a section per node. Start at [docs/index.md](docs/index.md); the flows are in [docs/flows](docs/flows/index.md), the decisions in [docs/decisions.md](docs/decisions.md) and production notes in [docs/operations.md](docs/operations.md).

## License

[MIT](LICENSE).
