# Publishing a post or a project

```tree
Legend: ① must read
Publishing: an admin saves a document in one or more languages, the API validates and renders it, writes it atomically and purges what readers have cached
├── 1. Edited → the admin's editor holds a draft: status, schedule, cover, category, tags, and one translation per language ← see [[docs/flows/admin]]
│   ├── Post → apps/web/src/modules/admin/posts/post-editor-page.tsx
│   ├── Project → also dates, links, featured and a position → apps/web/src/modules/admin/projects/project-editor-page.tsx
│   └── The form → shared by both → apps/web/src/modules/admin/components/document-form.tsx#newDraft
├── 2. Sent → `POST /api/admin/posts` to create, `PUT /api/admin/posts/{id}` to replace, the same for projects ← see [[docs/flows/api-request]]
│   ├── Guard → `create` or `update`, and `publish` too when the status is published or scheduled → apps/api/src/modules/post/post.routes.ts#postRoutes
│   └── The same rules for projects → apps/api/src/modules/project/project.routes.ts#projectRoutes
├── 3. Validated → one translation per locale at least, no locale twice, slugs and lengths in range, a schedule needs a date → packages/validators/src/content.ts#postInputSchema
├── 4. Prepared → the service derives what the client may not send
│   ├── Rendered → each translation's HTML, Markdown and reading time; a node the renderer rejects is a 422 ← see [[docs/flows/rich-text]] → apps/api/src/shared/documents.ts#renderTranslations
│   ├── Publication → publishing stamps `publishedAt` once and keeps it on re-save; scheduling keeps `scheduledAt`; other states clear the schedule → apps/api/src/shared/documents.ts#toPublication
│   └── Permission → publishing and scheduling are a separate permission from editing → apps/api/src/shared/documents.ts#isPublishing
├── 5. Written → the document, its translations and its tags in one D1 batch, which is one transaction → apps/api/src/modules/post/post.repository.ts#create
│   ├── Replace → an update rewrites the translations and tags in the same batch → apps/api/src/modules/post/post.repository.ts#update
│   ├── A taken slug → a UNIQUE violation answers `conflict` ← see [[docs/flows/errors]]
│   └── Projects → the same shape, with their own columns → apps/api/src/modules/project/project.repository.ts#create
├── 6. Purged → the service calls `purge("posts")` (or `"projects"`) after every write, so readers see it at once ← see [[docs/flows/http-cache]] → apps/api/src/modules/post/post.service.ts#create
│   └── Then queued → a published document's link preview is drawn by a job, never on the request ← see [[docs/flows/link-previews]] → apps/api/src/modules/preview/preview.service.ts#queuePreview
├── 7. Read back → the saved record returns, so the editor shows what the server stored → apps/api/src/modules/post/post.service.ts#getById
├── 8. Later → a scheduled document is published by the cron when its time comes ← see [[docs/flows/scheduled]] → apps/api/src/modules/post/post.service.ts#publishDue
├── 9. Deleted → the row goes, its translations and tag links cascade, the cache is purged → apps/api/src/modules/post/post.service.ts#remove
└── 10. ① Previewed → the editor's Preview opens the saved document's real page through a ten-minute token, never cached (ADR-044) ← see [[docs/security]]
    ├── The button → for a saved translation; it opens the tab first, then asks for the token → apps/web/src/modules/admin/components/document-form.tsx#openPreview
    ├── Minted → `POST /api/admin/posts/{id}/preview` with a locale, for those who may `update`; the same for projects → apps/api/src/modules/post/post.routes.ts#postRoutes
    ├── The token → one kind, one id, one locale and an expiry, signed with HMAC-SHA256 under a key derived from the auth secret → apps/api/src/shared/preview.ts#signPreview
    ├── Checked → a bad signature, another kind or an expired token is a 404 → apps/api/src/shared/preview.ts#verifyPreview
    ├── Read → `GET /api/preview/posts` with the token in a header, through the published page's own query by id, at any status ← see [[docs/flows/reading-content]] → apps/api/src/modules/post/post.service.ts#getDetail
    └── Shown → the public page itself, with `?preview=`; it skips `cachePage` and answers `private, no-store`, `noindex` ← see [[docs/flows/pages]] → apps/web/src/shared/lib/cache.ts#previewPage
```

Whole files, for a change outside the symbols the nodes name:

- `apps/web/src/modules/admin/components/document-form.tsx`
- `apps/api/src/modules/post/post.routes.ts`
- `apps/api/src/modules/project/project.routes.ts`
- `packages/validators/src/content.ts`
- `apps/api/src/shared/documents.ts`
- `apps/api/src/modules/post/post.repository.ts`
- `apps/api/src/modules/project/project.repository.ts`
- `apps/api/src/modules/post/post.service.ts`

## Validated

| Rule | Where |
| --- | --- |
| Each locale at most once, one at least | `uniqueLocales`, `.min(1)` on the translations |
| Title 140, summary 300, SEO title 70, SEO description 160 characters | `TEXT_MAX` in `packages/validators/src/limits.ts` |
| Slug: lowercase kebab-case, at most 96 | `slugSchema` |
| At most 20 tags | `tagIds` |
| Scheduled needs a date | `scheduleRefinement` |
| Project links must be https | `repositoryUrl`, `websiteUrl` |

## Written

D1 has no interactive transactions, so a write that spans tables is a `db.batch([...])`, D1's atomic unit. A document's statuses are `draft`, `scheduled`, `published` and `archived` (`packages/db/src/schema/content.ts`).

A project also keeps `featured`, `position`, `startedAt`, `completedAt` and two links. The portfolio is small and curated, so readers get one ordered list ([[docs/flows/reading-content]]).

## Previewed

A preview shows the last save. Saving a published document publishes it at once, so a preview is for drafts, scheduled and archived documents, and for a translation before its document is published. The page's slug and locale must match the token's, or it answers 404; the token itself carries the id, so it cannot open another document. Tests: `apps/api/test/preview.test.ts`.
