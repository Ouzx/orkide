# A document's body

```tree
Rich text: a Tiptap document is the one source of truth, and everything readers see is derived from it by the same extension set the editor uses (packages/content)
├── 1. The shape → a ProseMirror document, checked on the wire for the types it may hold and for safe links → packages/db/src/rich-text.ts#richTextDocumentSchema
│   ├── Recursion → one lazy node reference, so the OpenAPI generator can name it instead of expanding it forever → packages/db/src/rich-text.ts#richTextNodeReference
│   └── Links → `http`, `https`, `mailto` or a relative URL; `javascript:` and `data:` are rejected → packages/validators/src/common.ts#safeRichTextDocumentSchema
├── 2. The extensions → StarterKit plus an image node backed by the media library, shared by the editor and every renderer → packages/content/src/extensions.ts#contentExtensions
│   ├── Why one set → editing with one and rendering with another would silently drop content
│   ├── Links → the editor and the validators apply the same rule → packages/content/src/extensions.ts#isSafeHref
│   └── Images → a media id, intrinsic size and alt, so a render can pick variants and avoid layout shift → packages/content/src/extensions.ts#MediaImage
├── 3. Edited → the admin's editor, a toolbar over the same extensions, with images chosen from the media library ← see [[docs/flows/admin]] → apps/web/src/modules/admin/editor/rich-text-editor.tsx
│   └── A code block's language → picked from a short list, stored on the block → packages/content/src/extensions.ts#CODE_LANGUAGES
├── 4. Rendered on save → HTML, Markdown and a reading time, pure and DOM-free ← see [[docs/flows/publishing]] → packages/content/src/render.ts#renderDocument
│   ├── Reading time → words per 220 per minute, rounded up, never below one → packages/content/src/render.ts#readingTime
│   ├── Code blocks → highlighted on the server as `hljs-*` classes, so no highlighter reaches the browser; an unknown language is a plain block (ADR-038) → packages/content/src/highlight.ts#renderCodeBlock
│   └── Re-rendered → when the renderer changes, stored bodies are derived again by a script ← see [[docs/operations]] → apps/api/scripts/rerender-documents.ts
└── 5. Slugs → a title becomes a URL slug, transliterating Turkish and other accented letters → packages/content/src/slug.ts#slugify
    ├── The rule → lowercase ASCII, digits and single dashes, at most 96 characters → packages/content/src/slug.ts#SLUG_PATTERN
    └── Used by → the validators, and the admin's forms while a title is typed ← see [[docs/flows/types-contract]]
```

Whole files, for a change outside the symbols the nodes name:

- `packages/db/src/rich-text.ts`
- `packages/validators/src/common.ts`
- `packages/content/src/extensions.ts`
- `packages/content/src/render.ts`
- `packages/content/src/highlight.ts`
- `packages/content/src/slug.ts`

## The shape

Content is stored as JSON (`content`), with `html` and `markdown` derived columns beside it ([[docs/flows/database]]). The wire schema accepts any node shape; the renderer knows the editor's node and mark types and throws on anything else, which the API turns into a 422.

## Rendered on save

`renderDocument` is platform-agnostic, so it runs in Workers, Node and browsers. The Markdown also feeds the `.md` alternate of every document page and `llms-full.txt` ([[docs/flows/seo-discovery]]).

## Code blocks

highlight.js with only the bundled grammars: TypeScript (also `tsx`), JavaScript (also `jsx`), JSON, Bash (also `shell`, `sh`), CSS, HTML (XML), SQL, Rust, Python, YAML, TOML (INI), diff and Markdown. A known block becomes `<pre><code class="language-<id>">` with tokens as `<span class="hljs-…">`; a skin colours them (the Blueprint's rules are in `globals.css`, under `.prose-orkide pre`). The Markdown keeps the fence and its language.

## Re-rendered

The HTML is stored, so a renderer change reaches old documents only when they are derived again: `pnpm --filter @orkide/api db:rerender --local` (or `--remote`) re-renders every translation of every post and project from its JSON, writes only the rows whose output changed and that were not saved again after it read them (`updated_at` unchanged, so an edit made meanwhile is never overwritten), and prints how many it wrote and skipped. Purge `posts` and `projects` afterwards.
