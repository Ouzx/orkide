import { db } from "@orkide/db";
import {
  linkPreview,
  post,
  postTranslation,
  project,
  projectTranslation,
} from "@orkide/db/schema";
import type { Locale } from "@orkide/i18n";
import { and, eq, notExists, sql } from "drizzle-orm";

export type DocumentKind = "post" | "project";

const translation = { columns: { content: false, html: false } } as const;

/** A document with what its cards are drawn from: every translation, its category and cover. */
export const findDocument = async (kind: DocumentKind, id: string) => {
  const [document, previews] = await db.batch([
    kind === "post"
      ? db.query.post.findFirst({
          where: { id },
          with: {
            category: { with: { translations: true } },
            cover: true,
            translations: translation,
          },
        })
      : db.query.project.findFirst({
          where: { id },
          with: { cover: true, translations: translation },
        }),
    db.query.linkPreview.findMany({ where: { documentId: id } }),
  ]);
  return document && { ...document, previews };
};

export const save = (
  documentId: string,
  locale: Locale,
  values: { readonly hash: string; readonly key: string }
) =>
  db
    .insert(linkPreview)
    .values({ documentId, locale, ...values })
    .onConflictDoUpdate({
      set: { ...values, updatedAt: new Date() },
      target: [linkPreview.documentId, linkPreview.locale],
    });

/**
 * Claims up to `limit` published translations of one kind that have no preview row yet: each gets
 * an empty row (queued, not drawn), and the ids of their documents are returned to be queued once.
 */
export const claimMissing = async (kind: DocumentKind, limit: number) => {
  const [document, child, documentId] =
    kind === "post"
      ? [post, postTranslation, postTranslation.postId]
      : [project, projectTranslation, projectTranslation.projectId];
  const missing = db
    .select({ documentId, locale: child.locale })
    .from(child)
    .innerJoin(document, eq(document.id, documentId))
    .where(
      and(
        eq(document.status, "published"),
        notExists(
          db
            .select({ one: sql`1` })
            .from(linkPreview)
            .where(
              and(
                eq(linkPreview.documentId, documentId),
                eq(linkPreview.locale, child.locale)
              )
            )
        )
      )
    )
    .limit(limit);
  const claimed = await db
    .insert(linkPreview)
    .select(missing)
    .returning({ documentId: linkPreview.documentId });
  return [...new Set(claimed.map((row) => row.documentId))];
};
