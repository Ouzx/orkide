/**
 * Photographs the live site for the README into `design/incoming/readme/`: each page below in both prints, at 1280×800 and
 * twice as dense (`<name>-<theme>.png`, 2560×1600). `pnpm --filter @orkide/web media` turns them into the README's pictures.
 * The theme is the visitor's stored choice ("light" or "dark" under the theme key), set before the page's own script reads it;
 * motion is reduced so each still shows the page at rest.
 *
 * Run: `pnpm --filter @orkide/web capture` (Playwright's Chromium, headless; needs the network). It photographs the origin in
 * `astro.config.ts`; `CAPTURE_URL=<origin>` photographs another, such as a preview. A product lists its own pages below.
 */
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

import { chromium } from "@playwright/test";

import { THEME_STORAGE_KEY } from "../src/shared/theme/theme.ts";

/** The pages the README shows, by the name its pictures take. */
const pages = [
  { name: "home", path: "/en" },
  { name: "post", path: "/en/blog/sample-post" },
  { name: "project", path: "/en/portfolio/sample-project" },
];

const out = path.resolve(
  import.meta.dirname,
  "../../../design/incoming/readme"
);
const config = await readFile(
  path.resolve(import.meta.dirname, "../astro.config.ts"),
  "utf-8"
);
const origin =
  process.env.CAPTURE_URL ??
  config.match(/const site = "(?<site>.+?)"/u)?.groups?.site;
if (!origin) {
  throw new Error(
    "No origin: set CAPTURE_URL, or `const site` in astro.config.ts"
  );
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
/** One page in one print, in a context of its own: the theme is stored before the page's script reads it. */
const photograph = async (
  page: (typeof pages)[number],
  theme: "light" | "dark"
) => {
  const context = await browser.newContext({
    // The site's hashed CSP would refuse the screenshot's stylesheet below; this browser alone skips it
    bypassCSP: true,
    colorScheme: theme,
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
    viewport: { height: 800, width: 1280 },
  });
  await context.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [THEME_STORAGE_KEY, theme] as const
  );
  const tab = await context.newPage();
  await tab.goto(new URL(page.path, origin).href, { waitUntil: "load" });
  await tab.evaluate(() => document.fonts.ready);
  // Lazy pictures and whatever eases in after load settle first; a page that keeps talking (a form's bot check) never idles
  await tab.waitForTimeout(1500);
  // No scrollbar, and no gutter kept for one: it would show as a strip down the right edge
  await tab.screenshot({
    path: path.join(out, `${page.name}-${theme}.png`),
    style:
      "* { scrollbar-width: none !important; scrollbar-gutter: auto !important; }",
  });
  await context.close();
};

await Promise.all(
  pages.flatMap((page) => [photograph(page, "light"), photograph(page, "dark")])
);
await browser.close();
process.stdout.write(
  `capture: ${pages.length} pages from ${origin}, light and dark\n`
);
