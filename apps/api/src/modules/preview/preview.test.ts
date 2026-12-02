import { db } from "@orkide/db";
import { linkPreview } from "@orkide/db/schema";
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getJson, jsonRequest, signInAs } from "../../../test/helpers.ts";
import { drawCard } from "./preview.card.ts";
import { renderPreviews, sweep } from "./preview.service.ts";

/** A 1×1 PNG: the local Images binding resizes and encodes, but does not draw layers. */
const PIXEL = Uint8Array.fromBase64(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
);

/** A fresh response per call: a body can be read only once. */
const pixel = () => Promise.resolve(new Response(PIXEL));

const paragraph = (text: string) => ({
  content: [{ content: [{ text, type: "text" }], type: "paragraph" }],
  type: "doc" as const,
});

const post = (status: string, title: string) => ({
  status,
  translations: [
    {
      content: paragraph("Body"),
      locale: "en",
      slug: "card",
      summary: "S",
      title,
    },
    {
      content: paragraph("Gövde"),
      locale: "tr",
      slug: "kart",
      summary: "Ö",
      title: `${title} (tr)`,
    },
  ],
});

const save = async (method: string, path: string, body: unknown) => {
  const { cookie } = await signInAs("owner");
  const response = await jsonRequest(path, method, body, { cookie });
  const { id } = await response.json<{ id: string }>();
  return id;
};

/** Serves the card's base image and records what the renderer fetched. */
const siteFiles = () => vi.spyOn(globalThis, "fetch").mockImplementation(pixel);

const rows = () => db.select().from(linkPreview).orderBy(linkPreview.locale);

describe("link previews", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("draws a card per translation, stores it by its bytes and shows it on the page", async () => {
    const fetched = siteFiles();
    const id = await save(
      "POST",
      "/api/admin/posts",
      post("published", "Hello")
    );

    await renderPreviews({ id, kind: "post", type: "preview.render" });

    expect(fetched).toHaveBeenCalledWith(
      "http://localhost:4321/media/og-card.png"
    );
    const [en, tr] = await rows();
    expect([en?.locale, tr?.locale]).toStrictEqual(["en", "tr"]);
    expect(en?.key).toMatch(/^media\/[0-9a-f]{64}\.png$/u);
    await expect(env.MEDIA.head(en?.key ?? "")).resolves.not.toBeNull();
    const detail = await getJson<{ preview: string }>(
      "/api/posts/card?locale=en"
    );
    expect(detail.preview).toBe(
      `/api/media/${en?.key?.slice("media/".length)}`
    );
  });

  it("draws again only when the card changes", async () => {
    const fetched = siteFiles();
    const id = await save(
      "POST",
      "/api/admin/posts",
      post("published", "Hello")
    );
    await renderPreviews({ id, kind: "post", type: "preview.render" });
    fetched.mockClear();

    await renderPreviews({ id, kind: "post", type: "preview.render" });
    expect(fetched).not.toHaveBeenCalled();

    await save("PUT", `/api/admin/posts/${id}`, post("published", "Renamed"));
    await renderPreviews({ id, kind: "post", type: "preview.render" });
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it("draws nothing for a draft", async () => {
    const fetched = siteFiles();
    const id = await save("POST", "/api/admin/posts", post("draft", "Hello"));

    await renderPreviews({ id, kind: "post", type: "preview.render" });

    expect(fetched).not.toHaveBeenCalled();
    await expect(rows()).resolves.toStrictEqual([]);
  });

  it("queues published documents without a preview once, from the cron", async () => {
    const send = vi.spyOn(env.JOBS, "sendBatch");
    await save("POST", "/api/admin/posts", post("published", "Hello"));
    await save("POST", "/api/admin/projects", {
      ...post("published", "Tool"),
      translations: post("published", "Tool").translations.map((t) => ({
        ...t,
        slug: `p-${t.slug}`,
      })),
    });
    await db.delete(linkPreview);
    send.mockClear();

    await expect(sweep()).resolves.toBe(2);
    expect(send).toHaveBeenCalledOnce();
    await expect(rows()).resolves.toHaveLength(4);
    await expect(sweep()).resolves.toBe(0);
  });

  it("wraps a long title, clamps it and keeps Turkish capitals", () => {
    const card = drawCard({
      category: null,
      date: null,
      image: null,
      kind: "post",
      locale: "tr",
      readingTimeMinutes: 3,
      summary: "",
      title: "istanbul ".repeat(30),
    });
    const title = card.layers.filter(
      (layer) => "font" in layer && layer.font.includes("archivo")
    );

    expect(title).toHaveLength(4);
    expect(title.at(-1)).toMatchObject({ text: expect.stringMatching(/…$/u) });
    expect(title[0]).toMatchObject({
      text: expect.stringMatching(/^İSTANBUL/u),
    });
  });
});
