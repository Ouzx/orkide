import { z } from "@hono/zod-openapi";
import type { Locale } from "@orkide/i18n";
import { isLocale } from "@orkide/i18n";
import { localeSchema } from "@orkide/validators/common";
import { env } from "cloudflare:workers";

import { ApiError } from "../core/errors.ts";

/** How long a preview link works after it is minted. */
export const PREVIEW_TTL_SECONDS = 10 * 60;

/** The header the web Worker forwards the token in, so it never sits in an API URL. */
export const PREVIEW_HEADER = "orkide-preview";

export type PreviewKind = "post" | "project";

export interface PreviewScope {
  readonly kind: PreviewKind;
  readonly id: string;
  readonly locale: Locale;
}

const encoder = new TextEncoder();
const base64url = (bytes: Uint8Array) =>
  bytes.toBase64({ alphabet: "base64url", omitPadding: true });

/** A key of its own, derived from the auth secret, so a preview signature means nothing elsewhere. */
const previewKey = async () => {
  const secret = await crypto.subtle.importKey(
    "raw",
    encoder.encode(env.BETTER_AUTH_SECRET),
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["sign"]
  );
  const derived = await crypto.subtle.sign(
    "HMAC",
    secret,
    encoder.encode("orkide:preview:v1")
  );
  return crypto.subtle.importKey(
    "raw",
    derived,
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["sign", "verify"]
  );
};

/**
 * A token that opens one document in one locale until it expires (ADR-044):
 * `base64url("kind.id.locale.expiresAt")` `.` `base64url(HMAC-SHA256)`.
 */
export const signPreview = async (
  { kind, id, locale }: PreviewScope,
  now = Date.now()
) => {
  const expiresAt = Math.floor(now / 1000) + PREVIEW_TTL_SECONDS;
  const payload = encoder.encode(`${kind}.${id}.${locale}.${expiresAt}`);
  const signature = await crypto.subtle.sign(
    "HMAC",
    await previewKey(),
    payload
  );
  return {
    expiresAt: new Date(expiresAt * 1000).toISOString(),
    token: `${base64url(payload)}.${base64url(new Uint8Array(signature))}`,
  };
};

const decode = (text: string) => {
  try {
    return Uint8Array.fromBase64(text, { alphabet: "base64url" });
  } catch {
    return null;
  }
};

/**
 * The document a token opens, if it is a `kind` token, its signature holds (checked in constant
 * time) and it has not expired. Any other token is a 404, like a document that does not exist.
 */
export const verifyPreview = async (
  token: string | undefined,
  kind: PreviewKind,
  now = Date.now()
): Promise<PreviewScope> => {
  const [payloadText = "", signatureText = "", extra] = (token ?? "").split(
    "."
  );
  const payload = decode(payloadText);
  const signature = decode(signatureText);
  const valid =
    extra === undefined &&
    payload &&
    signature &&
    (await crypto.subtle.verify(
      "HMAC",
      await previewKey(),
      signature,
      payload
    ));
  const [tokenKind, id = "", locale = "", expiresAt] = valid
    ? new TextDecoder().decode(payload).split(".")
    : [];
  if (
    tokenKind !== kind ||
    !isLocale(locale) ||
    Number(expiresAt) * 1000 <= now
  ) {
    throw new ApiError("not_found");
  }
  return { id, kind, locale };
};

/** Mints a token for a document saved with a translation in `locale`; anything else is a 404. */
export const mintPreview = (
  scope: PreviewScope,
  translations: readonly { readonly locale: Locale }[]
) => {
  if (!translations.some((each) => each.locale === scope.locale)) {
    throw new ApiError("not_found");
  }
  return signPreview(scope);
};

export const previewRequestSchema = z.object({ locale: localeSchema });
export const previewTokenSchema = z
  .object({ expiresAt: z.iso.datetime(), token: z.string() })
  .openapi("PreviewToken");
export const previewHeaders = z.object({
  [PREVIEW_HEADER]: z.string().max(512).optional(),
});
