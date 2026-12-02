import { generateId } from "@orkide/db/columns";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { env } from "cloudflare:workers";
import { z } from "zod";

/** Never expires: the row only records that this token was spent. */
const SPENT_FOREVER = new Date(Date.UTC(9999, 0, 1));

const digest = async (text: string) =>
  new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  );

/** Compares two strings in constant time, through their fixed-length digests. */
const sameSecret = async (given: string, expected: string) => {
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  let difference = 0;
  for (const [index, byte] of a.entries()) {
    // oxlint-disable-next-line no-bitwise -- a constant-time comparison is bitwise by nature.
    difference |= byte ^ (b[index] ?? 0);
  }
  return difference === 0;
};

/**
 * Marks the token spent, in one statement so two requests can't both win, and only while no owner
 * exists and this token was never spent before. `true` when this request claimed it.
 */
const claim = async (token: string, email: string) => {
  const hash = Array.from(await digest(token), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
  const identifier = `setup-owner:${hash}`;
  const { meta } = await env.DB.prepare(
    `INSERT INTO verification (id, identifier, value, expires_at)
     SELECT ?1, ?2, ?3, ?4
     WHERE NOT EXISTS (SELECT 1 FROM verification WHERE identifier = ?2)
       AND NOT EXISTS (SELECT 1 FROM "user" WHERE role = 'owner')`
  )
    .bind(generateId(), identifier, email, SPENT_FOREVER.getTime())
    .run();
  return meta.changes === 1;
};

const bodySchema = z.object({
  email: z.email().max(254),
  token: z.string().min(1).max(512),
});

/**
 * First owner without an OAuth app (ADR-043): `POST /api/auth/setup/owner` with the `SETUP_TOKEN`
 * secret and an `ADMIN_EMAILS` address creates that owner and signs them in, once. Every refusal
 * looks the same, so a caller learns nothing about which check failed.
 */
export const setupOwner = (options: {
  readonly token: string | null;
  readonly adminEmails: ReadonlySet<string>;
}) =>
  ({
    endpoints: {
      setupOwner: createAuthEndpoint(
        "/setup/owner",
        { body: bodySchema, method: "POST" },
        async (ctx) => {
          const email = ctx.body.email.toLowerCase();
          const refuse = new APIError("FORBIDDEN", {
            message: "Setup is not available.",
          });
          if (
            !(
              options.token &&
              (await sameSecret(ctx.body.token, options.token)) &&
              options.adminEmails.has(email)
            ) ||
            (await ctx.context.internalAdapter.findUserByEmail(email)) ||
            !(await claim(options.token, email))
          ) {
            throw refuse;
          }
          // The token stands in for the provider's proof that the address is owned; the sign-up
          // hook then makes this user an owner, as it does for any allow-listed address.
          const user = await ctx.context.internalAdapter.createUser(
            { email, emailVerified: true, name: email.split("@")[0] ?? email },
            { method: "setup-token" }
          );
          const session = await ctx.context.internalAdapter.createSession(
            user.id
          );
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ status: true });
        }
      ),
    },
    id: "setup-owner",
  }) satisfies BetterAuthPlugin;
