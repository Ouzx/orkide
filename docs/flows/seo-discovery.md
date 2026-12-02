# Search, feeds and agents

```tree
Discovery: the same published content is offered to search engines, feed readers and AI agents, in every language
├── 1. Tags on each page → title, canonical, `hreflang` alternates, Open Graph and structured data → apps/web/src/shared/seo/Seo.astro
│   ├── Structured data → one JSON-LD graph per page: the site, the owner, the post or project, breadcrumbs → apps/web/src/shared/seo/json-ld.ts#graph
│   ├── The owner → the one identity the schema, the feeds and the footer read → apps/web/src/shared/site.ts#owner
│   └── Link previews → a document's drawn card, else its cover, else the section's artwork, in `og:image` and `twitter:image` ← see [[docs/flows/link-previews]], [[docs/flows/brand-assets]]
├── 2. Sitemap → every page and document, each listing all its translations → apps/web/src/modules/discovery/sitemap.ts#buildSitemap
│   ├── The inventory → everything published, per language, following the cursor to the end → apps/web/src/modules/discovery/discovery.data.ts#inventory
│   └── The route → `apps/web/src/pages/sitemap.xml.ts`
├── 3. Feeds → the latest 20 posts, with full content, per language → apps/web/src/modules/discovery/feed.ts#buildFeed
│   ├── RSS → apps/web/src/pages/rss.xml.ts
│   ├── Atom → apps/web/src/pages/atom.xml.ts
│   └── JSON Feed → apps/web/src/pages/feed.json.ts
├── 4. Robots → every crawler is welcome, with Content Signals saying search, AI answers and AI training are allowed → apps/web/src/pages/robots.txt.ts
├── 5. For agents → Markdown versions of the content
│   ├── `llms.txt` → what the site is, then every document as a link to its Markdown, the base language first → apps/web/src/modules/discovery/llms.ts#buildLlmsTxt
│   ├── The route → apps/web/src/pages/llms.txt.ts
│   ├── `llms-full.txt` → every document's full Markdown → apps/web/src/pages/llms-full.txt.ts
│   └── A document's `.md` → `<url>.md`, or `Accept: text/markdown` on the page's URL, answers a self-contained Markdown file → apps/web/src/shared/lib/markdown.ts#markdownResponse
│       ├── Negotiated → the middleware rewrites the request when Markdown is preferred over HTML ← see [[docs/flows/web-request]] → apps/web/src/shared/lib/markdown.ts#markdownAlternate
│       └── Told apart → the slug param, with its `.md` suffix → apps/web/src/shared/lib/markdown.ts#parseDocumentParam
└── 6. Cached → each under the tags of the content it lists ← see [[docs/flows/http-cache]]
```

Whole files, for a change outside the symbols the nodes name:

- `apps/web/src/shared/seo/json-ld.ts`
- `apps/web/src/shared/site.ts`
- `apps/web/src/modules/discovery/sitemap.ts`
- `apps/web/src/modules/discovery/discovery.data.ts`
- `apps/web/src/modules/discovery/feed.ts`
- `apps/web/src/modules/discovery/llms.ts`
- `apps/web/src/shared/lib/markdown.ts`

## For agents

The Markdown response sends the canonical HTML URL in a `Link` header, `Vary: Accept` and `X-Robots-Tag: noindex`, so it never competes with the page in search. The documents' Markdown is derived on save ([[docs/flows/rich-text]]).

## Sitemap

Static pages are the home, blog, portfolio, contact and privacy; categories and tags are listed too, grouped by id so each URL lists its siblings.
