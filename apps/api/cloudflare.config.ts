import { bindings, defineConfig, exports, triggers } from "cf/config";

/**
 * The API Worker. cf refuses a deploy while a secret the config declares is unset on the Worker,
 * and keeps the ones it does not declare; the Vite plugin fills only declared secrets from
 * `.dev.vars`, and never overrides a text value. So production (the mode `vite build` records,
 * which `cf deploy --mode production` checks) declares only `BETTER_AUTH_SECRET`, without which
 * the API cannot start, so a first deploy can carry it with `--secrets-file`; the other secrets
 * are put with `cf workers secrets update` and typed by hand in `src/secrets.d.ts`. Every other
 * mode (`vite dev`, the local preview build, Vitest, cf's own commands) declares them all, along
 * with the values that differ locally. D1 migrations run through `scripts/d1.ts`, which reads the
 * database id below.
 */
export default defineConfig(({ mode }) => {
  const production = mode === "production";
  /** A production value that `.dev.vars` sets everywhere else. */
  const local = (value: string) =>
    production ? bindings.text<string>(value) : bindings.secret();

  return {
    worker: {
      name: "orkide-api",
      compatibilityDate: "2026-09-30",
      compatibilityFlags: ["nodejs_compat"],
      entrypoint: "src/index.ts",
      workersDev: false,
      previewUrls: false,
      // Run next to D1 rather than next to the visitor: most requests make several sequential queries.
      placement: { mode: "smart" },
      // Tiered, request-collapsing cache in front of the Worker. Responses opt in via Cache-Control.
      cache: { enabled: true },
      observability: {
        enabled: true,
        logs: { enabled: true, invocationLogs: true },
        traces: { enabled: true },
      },
      triggers: [
        // One trigger (the Workers Free plan allows five per account): every five minutes it publishes
        // posts and projects whose `scheduledAt` has passed, and at 00:15 UTC it also rolls yesterday's
        // Analytics Engine events into `daily_stat` (`src/scheduled.ts`).
        triggers.scheduled({ schedule: "*/5 * * * *" }),
        triggers.queue({
          name: "orkide-jobs",
          // Five: a link-preview job fetches the card's base and cover per locale (about 4 for two
          // locales), and a whole batch must stay under Workers Free's 50 subrequests (link-previews.md).
          maxBatchSize: 5,
          maxBatchTimeout: 5,
          maxRetries: 5,
          retryDelay: 30,
          deadLetterQueue: "orkide-jobs-dlq",
        }),
      ],
      env: {
        ENVIRONMENT: local("production"),
        LOG_LEVEL: local("info"),
        BETTER_AUTH_URL: local("https://orkide.ouzx.me"),
        ADMIN_EMAILS: bindings.text("oguzhankandakoglu@gmail.com"),
        CONTACT_INBOX_EMAIL: bindings.text("oguzhankandakoglu@gmail.com"),
        EMAIL_FROM: bindings.text("Orkide <onboarding@resend.dev>"),
        TURNSTILE_SITE_KEY: bindings.text("0x4AAAAAAFLfPVF6jH6xMnSu"),
        CLOUDFLARE_ACCOUNT_ID: bindings.text(
          "55e0c641ab2a26144df0acd1b4ce3371"
        ),
        BETTER_AUTH_SECRET: bindings.secret(),
        ...(production
          ? {}
          : {
              ANALYTICS_API_TOKEN: bindings.secret(),
              GITHUB_CLIENT_ID: bindings.secret(),
              GITHUB_CLIENT_SECRET: bindings.secret(),
              RESEND_API_KEY: bindings.secret(),
              SETUP_TOKEN: bindings.secret(),
              TURNSTILE_SECRET_KEY: bindings.secret(),
            }),

        DB: bindings.d1({
          name: "orkide",
          id: "a9cb3b69-25b4-45e2-bb64-1f3b0ec70c15",
        }),
        MEDIA: bindings.r2({ name: "orkide-media" }),
        IMAGES: bindings.images({}),
        ANALYTICS: bindings.analyticsEngineDataset({ name: "orkide_events" }),
        FLAGS: bindings.flagship({
          id: "0a703155-3c83-4c41-b221-450fb2357bbe",
        }),
        // General API traffic, keyed by client IP.
        RATE_LIMIT_API: bindings.rateLimit({
          namespace: "1001",
          simple: { limit: 120, period: 60 },
        }),
        // Abuse-prone endpoints (sign-in, contact form, uploads).
        RATE_LIMIT_STRICT: bindings.rateLimit({
          namespace: "1002",
          simple: { limit: 10, period: 60 },
        }),
        JOBS: bindings.queue({ name: "orkide-jobs" }),
        // Untyped (cf types only bindings to another Worker's definition): `live.routes.ts` names it.
        LIVE_VISITORS: bindings.durableObject({
          worker: "orkide-api",
          exportName: "LiveVisitors",
        }),
      },
      exports: {
        LiveVisitors: exports.durableObject({ storage: "sqlite" }),
      },
    },
  };
});
