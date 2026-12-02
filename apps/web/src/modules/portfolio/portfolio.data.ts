import type { Locale } from "@orkide/i18n";
import type { ClientRequestOptions } from "hono/client";

import { api, orNotFound, parseResponse } from "@/shared/lib/api.ts";

/** Every published project, featured and hand-ordered first (a portfolio stays small). */
export const listProjects = (locale: Locale) =>
  parseResponse(api.api.projects.$get({ query: { locale } }));

/**
 * `undefined` when no published project has this slug in this locale. With a `preview` token
 * (ADR-044) it is the project the token opens, at any status, and only if it is this slug and locale.
 */
export const getProject = async (
  slug: string,
  locale: Locale,
  options?: ClientRequestOptions,
  preview?: string | null
) => {
  if (preview) {
    const draft = await orNotFound(
      parseResponse(
        api.api.preview.projects.$get(
          { header: { "orkide-preview": preview } },
          options
        )
      )
    );
    return draft?.slug === slug && draft.locale === locale ? draft : undefined;
  }
  return orNotFound(
    parseResponse(
      api.api.projects[":slug"].$get(
        { param: { slug }, query: { locale } },
        options
      )
    )
  );
};
