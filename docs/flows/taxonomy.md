# Categories and tags

```tree
Taxonomy: categories (one per document, nestable), tags (many) and series (ordered runs of posts), each translated; categories and tags filter the blog, all three are managed in the admin
├── 1. Managed → the admin lists every term with all its translations; a name and a slug per language, the slug following the name until edited ← see [[docs/flows/admin]] → apps/web/src/modules/admin/taxonomy/taxonomy-page.tsx
├── 2. Saved → create, replace and delete, each guarded by its permission ← see [[docs/flows/api-request]] → apps/api/src/modules/taxonomy/taxonomy.routes.ts#taxonomyRoutes
│   ├── Validated → names, slugs and unique locales; a category may have a parent and a position → packages/validators/src/taxonomy.ts#categoryInputSchema
│   ├── Written → the term and its translations in one batch → apps/api/src/modules/taxonomy/taxonomy.repository.ts#createCategory
│   ├── A tag → apps/api/src/modules/taxonomy/taxonomy.repository.ts#createTag
│   ├── A series → a title and a slug per language; a post picks one and its part number in the post editor (ADR-041) → apps/api/src/modules/taxonomy/taxonomy.repository.ts#createSeries
│   └── Purged → terms are embedded in post and project payloads, so a change purges `taxonomy`, `posts` and `projects` ← see [[docs/flows/http-cache]] → apps/api/src/modules/taxonomy/taxonomy.service.ts
├── 3. Listed → `GET /api/taxonomy`, in the asked language, with each term's slug in every language → apps/api/src/modules/taxonomy/taxonomy.service.ts#listPublic
├── 4. Filtering → a blog page for one category or one tag, found by its localized slug ← see [[docs/flows/pages]]
│   ├── Find → apps/web/src/modules/blog/blog.data.ts#findTerm
│   ├── Category page → `apps/web/src/pages/blog/category/[slug].astro`
│   ├── Tag page → `apps/web/src/pages/blog/tag/[slug].astro`
│   ├── Category bar → apps/web/src/modules/blog/CategoryNav.astro
│   └── Tag list → apps/web/src/modules/blog/TagList.astro
└── 5. Stored → category, tag and series tables, each with a translation table unique per language and slug ← see [[docs/flows/database]] → packages/db/src/schema/taxonomy.ts
```

Whole files, for a change outside the symbols the nodes name:

- `apps/api/src/modules/taxonomy/taxonomy.routes.ts`
- `packages/validators/src/taxonomy.ts`
- `apps/api/src/modules/taxonomy/taxonomy.repository.ts`
- `apps/api/src/modules/taxonomy/taxonomy.service.ts`
- `apps/web/src/modules/blog/blog.data.ts`

## Stored

A category's parent is a self-reference (`parentId`); deleting a term deletes its translations and its links to documents, never the documents.
