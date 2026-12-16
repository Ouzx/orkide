# Brand and static media

```tree
Brand assets: the favicon, link previews, email banner and README banner are drawn from the skin, the README's pictures photographed from the live site, then turned into the files the site serves at stable URLs
├── 1. Drawn → `pnpm --filter @orkide/web brand` renders originals into `design/incoming/` (git-ignored) with Playwright's Chromium → apps/web/scripts/brand.ts
│   ├── The mark → the orchid on a sheet of blueprint paper
│   ├── Link previews → a drawing sheet with its title block and the stack in isometric, drawn by the cover's own geometry ← see [[docs/flows/skin]] → apps/web/src/modules/home/axo.ts#resting
│   ├── The blank card → the same sheet without a title, its title block's cells left for each document's card to fill ← see [[docs/flows/link-previews]]
│   ├── The email header → a strip of the sheet
│   └── The README's banner → the same strip with the mark, the wordmark, the line and the stack, in both prints
├── 2. Photographed → `pnpm --filter @orkide/web capture` photographs the live site's pages in both prints for the README → apps/web/scripts/capture.ts
├── 3. Processed → `pnpm --filter @orkide/web media` turns originals into web-ready outputs, idempotently → apps/web/scripts/media.ts
│   ├── Stable URLs → link previews, the email banner and the portrait go to `public/media/`, where crawlers, email clients and structured data can reach them
│   ├── Icons → favicon, apple-touch icon and PWA icons go to `public/`
│   └── The README's pictures → `public/media/readme/` as WebP, which the README shows from the repository
├── 4. Served → by the web Worker as static assets, outside the locale routing ← see [[docs/flows/i18n]] → apps/web/wrangler.jsonc
├── 5. Used → the SEO tags and JSON-LD point at them, and the email layout loads its banner ← see [[docs/flows/seo-discovery]], [[docs/flows/jobs]]
└── 6. Replaced → a product with its own artwork drops originals into `design/incoming/` and runs the third step; a product lists its own pages in the capture script; the `add-media-asset` skill does it
```

Whole files, for a change outside the symbols the nodes name:

- `apps/web/src/modules/home/axo.ts`

## Photographed

The script photographs the origin in `astro.config.ts` (`CAPTURE_URL` names another) in Playwright's Chromium, headless: each page in its list at 1280×800, twice as dense, once with the stored theme `light` and once `dark`, with motion reduced and scrollbars hidden, so each picture is the page at rest, edge to edge. It waits for the page's load and a moment more, not for the network to idle: a contact form's bot check never does. Hiding the scrollbars takes a stylesheet the site's hashed CSP would refuse, so the capture's own browser skips the CSP. It needs the network and the site live. Run it after the look changes, then `media`; a product lists its own pages.

## Served

| File | What it is |
| --- | --- |
| `apps/web/public/favicon.svg`, `apps/web/public/favicon.ico` | the browser-tab icon |
| `apps/web/public/apple-touch-icon.png` | the home-screen icon |
| `apps/web/public/icon-192.png`, `apps/web/public/icon-512.png` | the PWA icons |
| `apps/web/public/manifest.webmanifest` | the web manifest |
| `apps/web/public/media/og-default.jpg`, `apps/web/public/media/og-blog.jpg`, `apps/web/public/media/og-portfolio.jpg` | link previews |
| `apps/web/public/media/email-header.jpg` | the email banner |
| `apps/web/public/media/og-card.png` | the blank card each document's link preview is drawn on |
| `apps/web/public/fonts/archivo-condensed-800.ttf`, `apps/web/public/fonts/chivo-mono-600.ttf` | the fonts the link-preview cards are lettered in |
| `apps/web/public/media/portrait.jpg` | the owner's portrait for structured data |
| `apps/web/public/media/readme/` | the README's banner and pictures of the site, light and dark |

## Drawn

Fonts come from Google Fonts, so the first step needs the network. A product with its own skin edits the markup in the script, or skips it.

The cards' fonts are static instances of the skin's own families (Archivo at width 66 and weight 800; Chivo Mono at weight 600), Latin and Latin Extended merged into one file each, made with fontTools from the files the site's build already downloads. Both are under the SIL Open Font License, named in each file. The Images binding fetches them from the site, never from Google.

## Processed

The prompts that produced hand-made artwork are in `docs/media-prompts.md`.
