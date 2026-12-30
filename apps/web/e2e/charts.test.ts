import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { signInAsOwner } from "./session.ts";

// One chart of every type, imported from Markdown (apps/api/seed/content/charts.en.md).
const PATH = "/en/blog/every-chart";

const chartNamed = (page: Page, title: string) =>
  page.locator("figure.chart").filter({ hasText: title });

/** Opens the post once its charts answer to pointing. */
const open = async (page: Page) => {
  await page.goto(PATH);
  await expect(page.locator(".chart-tip")).toHaveCount(13);
};

test("a row's values show under a mouse and go with it", async ({ page }) => {
  await open(page);
  const chart = chartNamed(page, "Kettles that boil in time");
  const tip = chart.locator(".chart-tip");
  await chart.locator('.chart-row[data-i="1"]').hover();
  await expect(tip).toBeVisible();
  await expect(tip).toHaveText("A shared flat58 Before100 After");

  await chart.locator(".chart-title").hover();
  await expect(tip).toBeHidden();
});

test("the arrow keys walk the points, and Tab leaves the chart", async ({
  page,
}) => {
  await open(page);
  const chart = chartNamed(page, "Memory over a run");
  const tip = chart.locator(".chart-tip");
  const bands = chart.locator(".chart-band");
  await chart.getByRole("button", { name: "Jobs" }).focus();
  await page.keyboard.press("Tab");
  await expect(bands.first()).toBeFocused();
  await expect(bands.first()).toHaveAccessibleName(
    "Week 1: API 12,000, Web 9,000, Jobs 3,000"
  );
  await page.keyboard.press("ArrowRight");
  await expect(tip).toHaveText("Week 212,900 API11,800 Web3,100 Jobs");
  await page.keyboard.press("End");
  await expect(bands.last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await page.keyboard.press("Tab");
  await expect(chart.locator("summary")).toBeFocused();
});

test("the legend hides a series and never empties a chart", async ({
  page,
}) => {
  await open(page);
  const chart = chartNamed(page, "Kettles that boil in time");
  const before = chart.getByRole("button", { name: "Before" });
  const after = chart.getByRole("button", { name: "After" });
  const row = chart.locator('.chart-row[data-i="0"]');
  await before.click();
  await expect(before).toHaveAttribute("aria-pressed", "false");
  await expect(row.getByText("24", { exact: true })).toHaveCSS("opacity", "0");
  await row.hover();
  await expect(chart.locator(".chart-tip")).toHaveText("The office96 After");

  await after.click();
  await expect(before).toHaveAttribute("aria-pressed", "true");
  await expect(after).toHaveAttribute("aria-pressed", "true");
});

test("the text keeps its size, and every number stays on the page", async ({
  page,
}) => {
  await open(page);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll(".chart text")].flatMap((text) => {
      if (getComputedStyle(text).display === "none") {
        return [];
      }
      const { left, right } = text.getBoundingClientRect();
      return Number(getComputedStyle(text).fontSize.replace("px", "")) < 13 ||
        left < 0 ||
        right > document.documentElement.clientWidth
        ? [text.textContent]
        : [];
    })
  );
  expect(small).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
});

test("a chart further down draws in once, unless motion is off", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  const last = chartNamed(page, "The last seven days").locator(".chart-body");
  await expect(last).toHaveClass(/\bis-waiting\b/u);
  await last.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 400);
  await expect(last).toHaveClass("chart-body");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(page.locator(".is-waiting")).toHaveCount(0);
});

test.describe("with a finger", () => {
  test.use({ hasTouch: true });

  test("a tapped row keeps its values until another is tapped", async ({
    page,
  }) => {
    await open(page);
    const chart = chartNamed(page, "Time to first byte");
    const tip = chart.locator(".chart-tip");
    await chart.locator('.chart-row[data-i="0"]').tap();
    await expect(tip).toHaveText("/blog412 Cold96 Warm8 Cached");
    await chart.locator('.chart-row[data-i="2"]').tap();
    await expect(tip).toHaveText("/search640 Cold210 Warm0 Cached");
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the charts stand, and their tables open", async ({ page }) => {
    await page.goto(PATH);
    const chart = chartNamed(page, "Kettles that boil in time");
    await expect(
      chart.getByRole("img", { name: /^Seven kitchens before and after/u })
    ).toBeVisible();
    await expect(chart.locator(".chart-shape").nth(2)).toBeVisible();
    await chart.locator("summary").click();
    await expect(
      chart.getByRole("row", { name: "The office 24 96" })
    ).toBeVisible();
  });
});

test("the feed holds the drawing, the Markdown its source", async ({
  request,
}) => {
  const feed = await request.get("/en/rss.xml");
  expect(await feed.text()).toContain('<figure class="chart chart-dots">');
  const markdown = await request.get(`${PATH}.md`);
  expect(await markdown.text()).toContain("```chart\ntype: dots\n");
});

test("only a page with a chart loads the charts' code", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (/\/_astro\/chart\./u.test(request.url())) {
      asked.push(new URL(request.url()).pathname.split(".").at(-1) ?? "");
    }
  });
  await page.goto("/en/blog/edge-first-architecture");
  await page.waitForLoadState("load");
  expect(asked).toEqual([]);
  await open(page);
  expect(asked.toSorted()).toEqual(["css", "js"]);
});

test("the editor shows a chart's source, keeps it, and says what is wrong", async ({
  context,
  page,
  request,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "1440px",
    "The content is shared by every project: one run edits it."
  );

  const source = async () => {
    const response = await request.get(`${PATH}.md?${Date.now()}`);
    const text = await response.text();
    return text.split("\n---\n")[1];
  };
  const before = await source();

  await signInAsOwner(context);
  await page.goto("/en/admin/posts");
  await page.getByRole("link", { name: "Every chart a post can hold" }).click();
  const block = page.locator(".tiptap pre").first();
  await expect(block).toContainText("type: dots");
  const save = page.getByRole("button", { exact: true, name: "Save" });

  // Before the block's first word, a letter that makes it no setting.
  const toStart = async () => {
    await block.click({ position: { x: 20, y: 24 } });
    await page.keyboard.press("Home");
  };
  await toStart();
  await page.keyboard.type("x");
  await save.click();
  await expect(page.getByText(/Chart, line 1: /u)).toBeVisible();

  await toStart();
  await page.keyboard.press("Delete");
  await expect(block).toHaveText(/^type: dots/u);
  await save.click();
  await expect(page.getByText(/Chart, line 1: /u)).toBeHidden();
  await expect(page.getByText("Saved", { exact: false }).first()).toBeVisible();
  expect(await source()).toBe(before);
});
