# Scheduled work

```tree
Scheduled work: one cron every five minutes publishes what has come due and queues the link previews still missing, and once a day rolls yesterday's page views into a table
├── 1. Fired → the single trigger, `*/5 * * * *`, because the free plan allows five per account and every product shares the one → apps/api/src/scheduled.ts#scheduled
├── 2. Posts and projects → every scheduled document whose time has passed becomes published, `publishedAt` taking the scheduled time ← see [[docs/flows/publishing]]
│   ├── Posts → apps/api/src/modules/post/post.service.ts#publishDue
│   ├── Projects → apps/api/src/modules/project/project.service.ts#publishDue
│   └── Purge → only when something was published ← see [[docs/flows/http-cache]]
├── 3. Link previews → published translations without a preview row are claimed and their documents queued, including what step 2 just published ← see [[docs/flows/link-previews]] → apps/api/src/modules/preview/preview.service.ts#sweep
├── 4. The roll-up → at 00:15 UTC the tick also aggregates yesterday's events ← see [[docs/flows/analytics]]
│   ├── The tick → apps/api/src/scheduled.ts#rollsUp
│   └── The work → apps/api/src/modules/stats/stats.service.ts#rollup
└── 5. Logged → how many posts, projects, previews and paths, with the cron expression ← see [[docs/flows/logging]]
```

Whole files, for a change outside the symbols the nodes name:

- `apps/api/src/scheduled.ts`
- `apps/api/src/modules/post/post.service.ts`
- `apps/api/src/modules/project/project.service.ts`
- `apps/api/src/modules/stats/stats.service.ts`
- `apps/api/src/modules/preview/preview.service.ts`

## Fired

The expression is mirrored from `triggers.scheduled` in `apps/api/cloudflare.config.ts` as `CRON`. The cron cannot purge the web Worker's cache, which is why pages stay fresh for only five minutes ([[docs/flows/http-cache]]).

## The roll-up

Idempotent: re-running a day overwrites its rows, so a missed or repeated run never double counts.
