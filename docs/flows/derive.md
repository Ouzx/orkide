# Deriving a product

```tree
Legend: ① must read
Deriving a product: a full-history clone that keeps Orkide as `upstream`, renamed onto its owner's own Cloudflare resources by one script, then kept current by merging Orkide's `main`
├── 1. Cloned → with the full history and Orkide as the `upstream` remote, push disabled, so later fixes merge → ./README.md
├── 2. ① Set up → `pnpm derive <name> --domain --email --account-id`, once, from the root; `--dry-run` prints every command and change and does nothing → scripts/derive.ts
│   ├── Asked → the name, the domain, the owner's email and the account id, as flags or at the prompt; each is validated before anything runs (the email can hold no quote, backslash or space, since it is written into a string in `cloudflare.config.ts`)
│   ├── Created → the D1 database, the R2 bucket, the queue and its dead-letter queue, the Flagship app, through cf in the API app; a failure stops before any file is written and names what was created
│   ├── Written → both Workers' names, the Service Binding, the resource names and ids, the origin, the owner's email and the Turnstile test key ← see [[docs/flows/ci-deploy]] → apps/api/cloudflare.config.ts
│   │   ├── The web Worker → its name, the custom domain, the workers.dev host, the API it binds to → apps/web/cloudflare.config.ts
│   │   ├── The public origin → apps/web/astro.config.ts
│   │   ├── The Analytics Engine dataset its queries read → apps/api/src/modules/stats/analytics.ts#DATASET
│   │   └── The preview's output folder, named after the API Worker → apps/api/package.json
│   └── Printed → what cf cannot do safely for you: the Turnstile widget, the secrets (only `BETTER_AUTH_SECRET` is required) and the first deploy, the first owner through `SETUP_TOKEN`, the custom domain, Analytics Engine, the rate-limit ids, Workers Builds
├── 3. Run locally ← see [[docs/flows/local-setup]]
├── 4. Kept current → fetch `upstream`, merge its `main` into an integration branch, run the checks, merge with a merge commit → ./README.md
└── 5. Licensed → MIT: the `LICENSE` file, and `license` in the root manifest → ./package.json
```

## Cloned

A shallow clone, an archive or GitHub's template button starts a new history, and then no fix from Orkide merges. Keep the folder layout and the `@orkide/*` package names for the same reason (ADR-045).

## Set up

`pnpm setup` is a built-in pnpm command, so the script is `pnpm derive`. It runs Node on the TypeScript file directly and has no dependencies. Every edit is a pattern on a known key (`bindings.d1({ id`, `bindings.worker({ worker`, `const site`) that must match, whatever line the formatter breaks it onto, so a file that has drifted stops the run before anything is written. Run it once: a second run would try to create the same resources and stop at the first.

The Turnstile widget is left to the person because cf prints its secret; until then both Workers use Turnstile's always-pass test site key. Feature flags need no setup: a flag missing from the Flagship app serves its fallback (`docs/flows/feature-flags.md`).

## Kept current

The README gives the short form. Conflicts resolve with the product's look and content winning and its resource names kept; an applied migration is never rewritten.
