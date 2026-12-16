# Media

```tree
Media: the files the site serves outside its pages, drawn from the Blueprint skin's tokens and turned into stable URLs and icons
├── The pipeline
│   ├── `brand` → `pnpm --filter @orkide/web brand` draws the originals into `design/incoming/` → apps/web/scripts/brand.ts
│   ├── `capture` → `pnpm --filter @orkide/web capture` photographs the live site for the README into `design/incoming/readme/` → apps/web/scripts/capture.ts
│   ├── `media` → `pnpm --filter @orkide/web media` turns them into the served files → apps/web/scripts/media.ts
│   └── The `add-media-asset` skill describes adding one ← see [[docs/flows/brand-assets]]
└── The assets
    ├── `favicon` → the browser tab → apps/web/public/favicon.svg
    ├── `app-icon` → the Apple touch icon and the installable app icons → apps/web/public/apple-touch-icon.png
    ├── `og-default` → the link preview of every page without its own → apps/web/public/media/og-default.jpg
    ├── `og-blog` → the link preview of the blog → apps/web/public/media/og-blog.jpg
    ├── `og-portfolio` → the link preview of the portfolio → apps/web/public/media/og-portfolio.jpg
    ├── `og-card` → the blank card each post's and project's link preview is drawn on → apps/web/public/media/og-card.png
    ├── `email-header` → the transactional email banner → apps/web/public/media/email-header.jpg
    ├── `portrait` → JSON-LD `Person.image` → apps/web/public/media/portrait.jpg
    ├── `readme/banner-<theme>` → the README's banner → apps/web/public/media/readme/banner-dark.webp, apps/web/public/media/readme/banner-light.webp
    └── `readme/<page>-<theme>` → the README's pictures of the site → apps/web/public/media/readme/home-dark.webp, apps/web/public/media/readme/home-light.webp, apps/web/public/media/readme/post-dark.webp, apps/web/public/media/readme/post-light.webp, apps/web/public/media/readme/project-dark.webp, apps/web/public/media/readme/project-light.webp
```

The Blueprint skin (ADR-032) draws its imagery in code: the cover's isometric, the plates, the section icons and the stamps are SVG drawn by components, so the site ships no hand-made pictures or videos. Files exist only for what must live outside a page: the browser and app icons, link previews, the email header, the owner's portrait and the README's pictures.

## The pipeline

**Pipeline:** `pnpm --filter @orkide/web brand` draws the brand originals from the skin's tokens into `design/incoming/` (git-ignored; Playwright's Chromium, fonts from Google Fonts). `pnpm --filter @orkide/web capture` photographs the live site (the origin in `astro.config.ts`, or `CAPTURE_URL`) for the README: each page in its list, in both prints, with motion reduced. `pnpm --filter @orkide/web media` (scripts/media.ts) turns `design/incoming/` into the served files. The `add-media-asset` skill describes adding one.

## The assets

| id | size | drawn as | used for |
| --- | --- | --- | --- |
| `favicon` | SVG + 1024×1024 PNG | the orchid mark on a blue tile inside a sheet border, drawn bold enough for 16 px | browser tab (`favicon.svg`, `favicon.ico`) |
| `app-icon` | 1024×1024 | the orchid mark on its construction circle, on blueprint paper inside a frame | Apple touch icon, installable app icons |
| `og-default` | 1200×630 | a sheet: "G-001 · Cover sheet", the tagline as its title, the stack in isometric, a title block | link preview of every page without its own |
| `og-blog` | 1200×630 | the same sheet as "G-002 · Drawing index", titled "Writing" | link preview of the blog |
| `og-portfolio` | 1200×630 | the same sheet as "G-003 · Plates", titled "Work" | link preview of the portfolio |
| `og-card` | 1200×630 PNG | the sheet with the stack and an empty title block (the mark, the wordmark); the API letters each card over it | base of every document's drawn link preview |
| `email-header` | 1200×300 | a strip of the sheet: the mark, the wordmark, "G-001 · Cover sheet" | transactional email banner |
| `portrait` | 512×512 | a photo of the owner (hand-made, not drawn) | JSON-LD `Person.image` |
| `readme/banner-<theme>` | 2560×640, `dark` and `light` | a strip of the sheet in the blue print (`dark`) and the white print (`light`): "G-000 · Read me", the mark, the wordmark, the line, the stack cut by the edge | the README's banner (in `apps/web/public/media/readme/`, 1760 wide) |
| `readme/<page>-<theme>` | 2560×1600, `dark` and `light` | the live site at 1280×800, twice as dense, photographed by `capture`: `home`, `post`, `project` | the README's pictures (in `apps/web/public/media/readme/`, 1760 wide) |

A product with its own skin edits `scripts/brand.ts`, or drops its own originals with these ids into `design/incoming/` and runs `media`.
