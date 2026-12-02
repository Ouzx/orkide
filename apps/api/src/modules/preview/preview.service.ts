import { isVideo } from "@orkide/validators/media";
import { env } from "cloudflare:workers";

import { purge } from "../../core/cache.ts";
import { enqueue } from "../../core/jobs.ts";
import type { JobOf } from "../../core/jobs.ts";
import { mediaUrl } from "../../shared/documents.ts";
import { sha256Hex } from "../../shared/hash.ts";
import { drawCard } from "./preview.card.ts";
import type { Card, CardInput } from "./preview.card.ts";
import * as repository from "./preview.repository.ts";
import type { DocumentKind } from "./preview.repository.ts";

/** Stored previews are content-addressed, so they may be cached forever (as media are). */
const IMMUTABLE = "public, max-age=31536000, immutable";

/** Documents the sweep queues per kind and run: a backfill spreads over a few cron ticks. */
const SWEEP_LIMIT = 25;

const absolute = (path: string) => new URL(path, env.BETTER_AUTH_URL).href;

/** Fetches a site file the card is drawn from (its base, its images). */
const site = async (path: string) => {
  const response = await fetch(absolute(path));
  if (!(response.ok && response.body)) {
    throw new Error(`Link preview: ${path} answered ${response.status}`);
  }
  return response.body;
};

/** Renders a card to PNG with the Images binding: the base, then each layer over it, in order. */
const render = async (card: Card): Promise<Uint8Array<ArrayBuffer>> => {
  const [base, ...images] = await Promise.all([
    site(card.base),
    ...card.layers.map((layer) =>
      "image" in layer ? site(layer.image) : undefined
    ),
  ]);
  let drawn = env.IMAGES.input(base);
  for (const [index, layer] of card.layers.entries()) {
    const { bottom, left, right, top } = layer;
    const place = { bottom, left, right, top };
    const picture = images[index];
    if ("text" in layer) {
      drawn = drawn.draw(
        env.IMAGES.text(layer.text, {
          color: layer.color,
          font: { url: absolute(layer.font) },
          size: layer.size,
        }),
        place
      );
    } else if (picture) {
      drawn = drawn.draw(
        env.IMAGES.input(picture).transform({
          fit: "contain",
          height: layer.height,
          width: layer.width,
        }),
        { ...place, opacity: layer.opacity }
      );
    }
  }
  const result = await drawn.output({ format: "image/png" });
  return new Uint8Array(await result.response().arrayBuffer());
};

type Document = NonNullable<
  Awaited<ReturnType<typeof repository.findDocument>>
>;

const inputs = (kind: DocumentKind, document: Document): readonly CardInput[] =>
  document.translations.map((translation) => ({
    category:
      ("category" in document &&
        document.category?.translations.find(
          (each) => each.locale === translation.locale
        )?.name) ||
      null,
    date: document.publishedAt?.toISOString() ?? null,
    image:
      document.cover && !isVideo(document.cover)
        ? `${mediaUrl(document.cover.key)}?w=640`
        : null,
    kind,
    locale: translation.locale,
    readingTimeMinutes: translation.readingTimeMinutes,
    summary: translation.summary,
    title: translation.title,
  }));

/**
 * Job: draws the card of every translation of a published document whose card changed, stores it
 * in R2 by the digest of its bytes (as uploads are) and records it, then purges the document's tag
 * so pages pick it up. An unchanged card is skipped by its digest before anything is drawn.
 */
export const renderPreviews = async ({
  id,
  kind,
}: JobOf<"preview.render">): Promise<void> => {
  const document = await repository.findDocument(kind, id);
  if (document?.status !== "published") {
    return;
  }
  const stored = new Map(
    document.previews.map((preview) => [preview.locale, preview.hash])
  );
  const changed = await Promise.all(
    inputs(kind, document).map(async (input) => {
      const card = drawCard(input);
      const hash = await sha256Hex(JSON.stringify(card));
      if (stored.get(input.locale) === hash) {
        return false;
      }
      const bytes = await render(card);
      const digest = new Uint8Array(
        await crypto.subtle.digest("SHA-256", bytes)
      ).toHex();
      const key = `media/${digest}.png`;
      if (!(await env.MEDIA.head(key))) {
        await env.MEDIA.put(key, bytes, {
          httpMetadata: { cacheControl: IMMUTABLE, contentType: "image/png" },
        });
      }
      await repository.save(id, input.locale, { hash, key });
      return true;
    })
  );
  if (changed.includes(true)) {
    await purge(kind === "post" ? "posts" : "projects");
  }
};

/** Queues the preview of a document that was just saved; drafts have no page to preview. */
export const queuePreview = (
  kind: DocumentKind,
  id: string,
  status: string
): Promise<void> =>
  status === "published"
    ? enqueue({ id, kind, type: "preview.render" })
    : Promise.resolve();

/**
 * Cron: queues every published document that has a translation without a preview row — documents
 * published by the schedule, written by SQL (imports, backfills) or saved before previews existed.
 * Each claimed translation gets an empty row first, so a failing document is not queued again on
 * every tick; `db:previews` clears the rows to draw everything again.
 */
export const sweep = async (): Promise<number> => {
  const [posts, projects] = await Promise.all([
    repository.claimMissing("post", SWEEP_LIMIT),
    repository.claimMissing("project", SWEEP_LIMIT),
  ]);
  await enqueue(
    ...posts.map((id) => ({
      id,
      kind: "post" as const,
      type: "preview.render" as const,
    })),
    ...projects.map((id) => ({
      id,
      kind: "project" as const,
      type: "preview.render" as const,
    }))
  );
  return posts.length + projects.length;
};
