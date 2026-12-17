/**
 * Turns a fresh copy of Orkide into a product of your own on your Cloudflare account: renames the
 * Workers and their resources, creates what cf can create (D1, R2, the queue and its dead-letter
 * queue, the Flagship app), writes the new names and ids into the config, and prints the steps
 * left to do by hand. Run it once, from the repository root, after `pnpm install` and
 * `pnpm --filter @orkide/api exec cf auth login`:
 *
 *   pnpm derive <name> --domain <domain> --email <you@example.com> --account-id <id> [--workers-subdomain <sub>] [--dry-run]
 *
 * `--dry-run` prints every command and file change without running or writing anything.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    "account-id": { type: "string" },
    domain: { type: "string" },
    "dry-run": { type: "boolean" },
    email: { type: "string" },
    "workers-subdomain": { type: "string" },
  },
});
const dryRun = values["dry-run"] === true;

const fail = (reason: string): never => {
  process.stderr.write(`${reason}\n`);
  process.exit(1);
};

const ask = async (label: string, given: string | undefined) => {
  if (given) {
    return given.trim();
  }
  if (!process.stdin.isTTY) {
    return fail(
      `Missing ${label}. Pass it as a flag; see the usage in scripts/derive.ts.`
    );
  }
  const readline = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await readline.question(`${label}: `);
  readline.close();
  return answer.trim();
};

const name = await ask("Project name (kebab-case)", positionals[0]);
const domain = await ask("Public domain (example.com)", values.domain);
const email = await ask(
  "Owner email (admin sign-in, contact inbox)",
  values.email
);
const accountId = await ask(
  "Cloudflare account id (`pnpm --filter @orkide/api exec cf auth whoami`)",
  values["account-id"] ?? process.env.CLOUDFLARE_ACCOUNT_ID
);
const workersSubdomain = values["workers-subdomain"] ?? "";

// D1 and R2 names allow lowercase letters, digits and hyphens; keep the prefix short so
// `<name>-jobs-dlq` and the rest stay within every limit.
if (!/^[a-z][a-z0-9-]{1,40}[a-z0-9]$/u.test(name)) {
  fail(
    `"${name}" is not a kebab-case name (lowercase letters, digits, hyphens).`
  );
}
if (!/^[a-z0-9.-]+\.[a-z]{2,}$/u.test(domain)) {
  fail(`"${domain}" is not a domain name.`);
}
// It lands inside a string in cloudflare.config.ts, so quotes, backslashes and spaces are refused.
if (!/^[^\s"\\<>,@]+@[^\s"\\<>,@]+\.[^\s"\\<>,@]+$/u.test(email)) {
  fail(`"${email}" is not an email address.`);
}
if (!/^[0-9a-f]{32}$/u.test(accountId)) {
  fail(
    `"${accountId}" is not a Cloudflare account id (32 hexadecimal characters).`
  );
}

const root = path.resolve(import.meta.dirname, "..");
const api = path.join(root, "apps/api");
const snake = name.replaceAll("-", "_");
const names = {
  api: `${name}-api`,
  bucket: `${name}-media`,
  database: name,
  dataset: `${snake}_events`,
  dlq: `${name}-jobs-dlq`,
  queue: `${name}-jobs`,
  web: `${name}-web`,
};

/** Runs cf in the API app, or only prints the command on a dry run. */
const cf = (args: string[], placeholder: string) => {
  process.stdout.write(`$ (apps/api) pnpm exec cf ${args.join(" ")}\n`);
  if (dryRun) {
    return placeholder;
  }
  const output = execFileSync("pnpm", ["exec", "cf", ...args], {
    cwd: api,
    encoding: "utf-8",
    env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: accountId },
    stdio: ["ignore", "pipe", "inherit"],
  });
  process.stdout.write(output);
  return output;
};

const created: string[] = [];
const create = (args: string[], placeholder: string, label: string) => {
  try {
    const output = cf(args, placeholder);
    created.push(label);
    return output;
  } catch {
    return fail(
      `\nStopped: creating ${label} failed (see above). Created so far: ${created.join(", ") || "nothing"}. No file was changed; delete what was created or rename around it, then run again.`
    );
  }
};

process.stdout.write(
  `${dryRun ? "Dry run: nothing is created or written.\n" : ""}\n`
);
const databaseId =
  (
    JSON.parse(
      create(
        ["d1", "create", "--name", names.database],
        '{"uuid":"00000000-0000-0000-0000-000000000000"}',
        `the D1 database ${names.database}`
      )
    ) as { uuid?: string }
  ).uuid ?? fail("Could not read the database id from cf's output.");
create(
  ["r2", "buckets", "create", "--name", names.bucket],
  "",
  `the R2 bucket ${names.bucket}`
);
create(
  ["queues", "create", "--queue-name", names.queue],
  "",
  `the queue ${names.queue}`
);
create(
  ["queues", "create", "--queue-name", names.dlq],
  "",
  `the queue ${names.dlq}`
);
const flagsAppId = (
  JSON.parse(
    create(
      ["flagship", "apps", "create", "--name", name],
      '{"id":"00000000-0000-0000-0000-000000000000"}',
      `the Flagship app ${name}`
    )
  ) as { id: string }
).id;

// Turnstile's always-pass test site key, until the product has its own widget (printed below).
const turnstileTestSiteKey = "1x00000000000000000000AA";
const workersDevHost = workersSubdomain
  ? `${names.web}.${workersSubdomain}.workers.dev`
  : "";

/** Each file's edits: a pattern that must match once (or every time, with the `g` flag) and its replacement. */
const edits: Record<string, [RegExp, string][]> = {
  "apps/api/cloudflare.config.ts": [
    [/(?<=\bname: )"[^"]*-api"/u, `"${names.api}"`],
    [/(?<=BETTER_AUTH_URL: local\(\s*)"[^"]*"/u, `"https://${domain}"`],
    [/(?<=ADMIN_EMAILS: bindings\.text\(\s*)"[^"]*"/u, `"${email}"`],
    [/(?<=CONTACT_INBOX_EMAIL: bindings\.text\(\s*)"[^"]*"/u, `"${email}"`],
    [/(?<=EMAIL_FROM: bindings\.text\(\s*")[^"<]*</u, `${name} <`],
    [
      /(?<=TURNSTILE_SITE_KEY: bindings\.text\(\s*)"[^"]*"/u,
      `"${turnstileTestSiteKey}"`,
    ],
    [
      /(?<=CLOUDFLARE_ACCOUNT_ID: bindings\.text\(\s*)"[^"]*"/u,
      `"${accountId}"`,
    ],
    [/(?<=bindings\.d1\(\{[^)]*?\bname: )"[^"]*"/u, `"${names.database}"`],
    [/(?<=bindings\.d1\(\{[^)]*?\bid: )"[^"]*"/u, `"${databaseId}"`],
    [/(?<=bindings\.r2\(\{[^)]*?\bname: )"[^"]*"/u, `"${names.bucket}"`],
    [
      /(?<=bindings\.analyticsEngineDataset\(\{[^)]*?\bname: )"[^"]*"/u,
      `"${names.dataset}"`,
    ],
    [/(?<=bindings\.flagship\(\{[^)]*?\bid: )"[^"]*"/u, `"${flagsAppId}"`],
    [/(?<=\.queue\(\{[^)]*?\bname: )"[^"]*"/gu, `"${names.queue}"`],
    [/(?<=deadLetterQueue: )"[^"]*"/u, `"${names.dlq}"`],
    [
      /(?<=bindings\.durableObject\(\{[^)]*?\bworker: )"[^"]*"/u,
      `"${names.api}"`,
    ],
  ],
  "apps/api/src/modules/stats/analytics.ts": [
    [
      /export const DATASET = "[^"]*";/u,
      `export const DATASET = "${names.dataset}";`,
    ],
  ],
  "apps/web/astro.config.ts": [
    [/const site = "[^"]*";/u, `const site = "https://${domain}";`],
  ],
  "apps/web/cloudflare.config.ts": [
    [/(?<=\bname: )"[^"]*-web"/u, `"${names.web}"`],
    [/(?<=domains: \[\s*)"[^"]*"/u, `"${domain}"`],
    [
      /(?<=TURNSTILE_SITE_KEY: bindings\.text\(\s*)"[^"]*"/u,
      `"${turnstileTestSiteKey}"`,
    ],
    [
      /(?<=WORKERS_DEV_HOST: bindings\.text\(\s*)"[^"]*"/u,
      `"${workersDevHost}"`,
    ],
    [/(?<=bindings\.worker\(\{[^)]*?\bworker: )"[^"]*"/u, `"${names.api}"`],
  ],
  "packages/email/src/templates/contact-notification.tsx": [
    [/siteUrl: "https:\/\/[^"]*"/u, `siteUrl: "https://${domain}"`],
  ],
};

// Every edit is applied in memory first, so a file that no longer matches stops the run before any write.
const changes = Object.entries(edits).map(([file, replacements]) => {
  const before = readFileSync(path.join(root, file), "utf-8");
  let after = before;
  for (const [pattern, replacement] of replacements) {
    if (!pattern.test(after)) {
      fail(
        `${file} has nothing matching ${pattern}: has it changed since Orkide?`
      );
    }
    pattern.lastIndex = 0;
    // A replacer function, so a `$` in a value is written as it is.
    after = after.replace(pattern, () => replacement);
  }
  return { after, before, file };
});

process.stdout.write("\n");
for (const { after, before, file } of changes) {
  const oldLines = before.split("\n");
  const diff = after
    .split("\n")
    .flatMap((line, index) =>
      line === oldLines[index]
        ? []
        : [`  - ${oldLines[index]?.trim()}`, `  + ${line.trim()}`]
    );
  process.stdout.write(
    `${dryRun ? "Would change" : "Changed"} ${file}\n${diff.join("\n")}\n`
  );
  if (!dryRun) {
    writeFileSync(path.join(root, file), after);
  }
}

process.stdout.write(`
Left to do by hand (\`pnpm exec cf\` runs in apps/api, \`pnpm --filter\` at the root):

1. Turnstile (the contact form's bot check). Both cloudflare.config.ts files use the always-pass
   test site key until then. Create a widget for your domain:
     pnpm exec cf turnstile widgets create --name ${name} --domains ${domain} --widget-mode managed
   Put its site key in TURNSTILE_SITE_KEY in apps/api/cloudflare.config.ts and
   apps/web/cloudflare.config.ts, and its secret in the API Worker (step 3). Never commit the secret.

2. Feature flags (optional). The Flagship app exists and is bound as FLAGS. Flags missing from it
   serve their fallback (on, apps/api/src/core/flags.ts). To get a switch for one, add a boolean
   flag on by default (contact-form, live-visitors) to the app in the dashboard (Flagship) or with
   \`pnpm exec cf flagship apps flags create ${flagsAppId}\`.

3. Secrets. The API refuses to start without BETTER_AUTH_SECRET (Better Auth checks it at boot);
   the rest switch a feature on:
     BETTER_AUTH_SECRET    32+ random characters: openssl rand -base64 32
     GITHUB_CLIENT_ID      optional: GitHub sign-in, through an OAuth app with homepage
     GITHUB_CLIENT_SECRET    https://${domain} and callback https://${domain}/api/auth/callback/github
     TURNSTILE_SECRET_KEY  the widget's secret (step 1)
     RESEND_API_KEY        Resend, for the contact notification (a placeholder until you have one)
     ANALYTICS_API_TOKEN   an API token with Account Analytics: Read, for the admin's stats
   For the first deploy, write BETTER_AUTH_SECRET=<value> to a file outside the repository (a
   deploy uploads only the secrets the config declares, and production declares only this one):
     pnpm --filter @orkide/api db:migrate:remote
     pnpm build
     pnpm --filter @orkide/api run deploy --secrets-file <that file>     # then delete the file
     pnpm --filter @orkide/web run deploy
   The others, and later changes: pnpm exec cf workers secrets update <NAME> --type secret_text
   (it asks for the value). The first owner, without GitHub: put SETUP_TOKEN the same way (32+
   characters), sign in once at https://${domain}/en/admin/sign-in under "First sign-in" with
   ${email} and that token, add a passkey, then pnpm exec cf workers secrets delete SETUP_TOKEN
   (docs/operations.md).

4. Custom domain. ${domain} must be a zone on this Cloudflare account; deploying the web Worker
   attaches it (domains in apps/web/cloudflare.config.ts). ${
     workersSubdomain
       ? `Its workers.dev address ${workersDevHost} redirects there.`
       : `Set WORKERS_DEV_HOST in apps/web/cloudflare.config.ts to ${names.web}.<your workers.dev subdomain>.workers.dev\n   so that address redirects to the domain (empty means no redirect).`
   }

5. Analytics Engine. The dataset ${names.dataset} is created by the first event; enable Analytics
   Engine once per account in the dashboard (Workers & Pages, Analytics Engine) if it is not yet.

6. Rate limits. The namespace ids in apps/api/cloudflare.config.ts (1001, 1002) are per account: if this
   account already runs another Orkide-based product, give this one its own pair.

7. Deploys from git. Connect the repository to both Workers in Workers Builds; the API's build
   command runs the remote migrations first (docs/flows/ci-deploy.md).

8. Locally: copy apps/api/.dev.vars.example to apps/api/.dev.vars, fill it in
   (docs/flows/local-setup.md), then pnpm --filter @orkide/api db:migrate:local and pnpm dev.
   Your own name, links and words: apps/web/src/shared/site.ts, the admin's Site content, and the
   brand files (docs/flows/brand-assets.md).
`);
