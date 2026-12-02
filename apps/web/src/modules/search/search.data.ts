import type { Locale } from "@orkide/i18n";
import type { ClientRequestOptions } from "hono/client";

import { api, parseResponse } from "@/shared/lib/api.ts";

/** One page of published posts and projects matching `q`. */
export const search = (
  q: string,
  locale: Locale,
  page: number,
  options?: ClientRequestOptions
) =>
  parseResponse(
    api.api.search.$get(
      { query: { locale, page: page.toString(), q } },
      options
    )
  );
