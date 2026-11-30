# The site's own words

```tree
Site content: the home page's copy is a set of sections the owner edits, saved per language over the text the site ships (ADR-030)
├── 1. Shipped → each section's default text, per language, in code ← see [[docs/flows/types-contract]] → packages/validators/src/site-defaults.ts#siteDefaults
├── 2. Described → one schema per section is both the validator and, as JSON Schema, the admin's form → packages/validators/src/site.ts#siteSchemas
│   ├── Keys → hero, stack, inside and derive, in the order the site shows them → packages/validators/src/site.ts#siteKeys
│   └── A product adds its own sections here, with their defaults and admin labels
├── 3. Edited → the admin picks a language and a section, edits a form built from the schema, and saves it whole ← see [[docs/flows/admin]]
│   ├── The page → apps/web/src/modules/admin/site/site-page.tsx#SitePage
│   ├── The form → built from the JSON Schema with no Zod in the browser: objects, lists, fixed-length lists, text, numbers, switches, choices → apps/web/src/modules/admin/site/schema-form.tsx#blankOf
│   └── Labels → every section and field name, translated → apps/web/src/modules/admin/site/labels.ts
├── 4. Saved → `PUT /api/admin/site/{key}`, guarded by the `site` update permission; reading and resetting are routed beside it → apps/api/src/modules/site/site.routes.ts#siteRoutes
│   ├── Validated → the body is checked by that section's schema, stored, and `site` is purged ← see [[docs/flows/http-cache]] → apps/api/src/modules/site/site.service.ts#save
│   ├── The row → one per language and key, replaced on conflict → apps/api/src/modules/site/site.repository.ts#saveBlock
│   ├── The table → packages/db/src/schema/content.ts#siteBlock
│   └── Reset → deleting the row brings the shipped text back → apps/api/src/modules/site/site.service.ts#reset
├── 5. Read for editing → every section's saved or shipped content, when it was saved, and its schema → apps/api/src/modules/site/site.service.ts#readForEditing
├── 6. Read for pages → only the sections that were saved; a row that no longer matches its schema is skipped, so an old shape never breaks a page → apps/api/src/modules/site/site.service.ts#read
├── 7. Merged → the page checks each saved section again and falls back to the shipped one; an unreachable API leaves the shipped text → apps/web/src/modules/home/site.server.ts#loadSite
└── 8. Shown → the home page hands each section to its component, and is cached under `site` ← see [[docs/flows/pages]]
    ├── Cover → the title, buttons and parts list beside the drawing → apps/web/src/modules/home/Hero.astro
    ├── Stack → the request's five stages → apps/web/src/modules/home/Stack.astro
    │   └── Their symbols → edge, worker, D1, browser, pixel → apps/web/src/modules/home/StageIcon.astro
    ├── Inside → readings and features → apps/web/src/modules/home/Inside.astro
    └── Derive → the steps to start a product → apps/web/src/modules/home/Derive.astro
```

Whole files, for a change outside the symbols the nodes name:

- `packages/validators/src/site-defaults.ts`
- `packages/validators/src/site.ts`
- `apps/web/src/modules/admin/site/site-page.tsx`
- `apps/web/src/modules/admin/site/schema-form.tsx`
- `apps/api/src/modules/site/site.routes.ts`
- `apps/api/src/modules/site/site.service.ts`
- `apps/api/src/modules/site/site.repository.ts`
- `packages/db/src/schema/content.ts`
- `apps/web/src/modules/home/site.server.ts`

## Shipped

The text lives in the validators package, not in Paraglide: interface chrome stays in messages ([[docs/flows/i18n]]), but copy the owner may change is content. A stored section that no longer validates (an older shape) shows the shipped text until it is saved again.

## Edited

Saving needs the `site` `update` permission; owners and editors have it, viewers can read.
