import { db } from "@orkide/db";
import { user } from "@orkide/db/schema";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { jsonRequest, request, signInAs } from "./helpers.ts";

const OWNER_EMAIL = "owner@orkide.test";

const setup = (body: { email: string; token: string }) =>
  jsonRequest("/api/auth/setup/owner", "POST", body);

/** What a refusal shows a caller, and how many users exist after it. */
const outcome = async (response: Response) => ({
  body: await response.json(),
  cacheControl: response.headers.get("cache-control"),
  cookie: response.headers.get("set-cookie"),
  status: response.status,
  users: await db.$count(user),
});

/** Every refusal is the same 403, whatever check failed, and creates nobody. */
const refused = (users: number) => ({
  body: expect.objectContaining({ message: "Setup is not available." }),
  cacheControl: expect.stringContaining("no-store"),
  cookie: null,
  status: 403,
  users,
});

describe("first owner setup", () => {
  it("creates the owner and signs them in with the right token", async () => {
    const response = await setup({
      email: "Owner@Orkide.test",
      token: env.SETUP_TOKEN,
    });

    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("orkide.session_token=");
    const created = await db.query.user.findFirst({
      where: { email: OWNER_EMAIL },
    });
    expect(created).toMatchObject({ emailVerified: true, role: "owner" });

    const session = await request("/api/auth/get-session", {
      headers: { cookie: cookie.split(";")[0] ?? "" },
    });
    await expect(session.json()).resolves.toMatchObject({
      user: { email: OWNER_EMAIL, role: "owner" },
    });
  });

  it("refuses a wrong token while no owner exists", async () => {
    const response = await setup({
      email: OWNER_EMAIL,
      token: `${env.SETUP_TOKEN}x`,
    });

    await expect(outcome(response)).resolves.toStrictEqual(refused(0));
  });

  it("refuses once an owner exists", async () => {
    await signInAs("owner");
    const response = await setup({
      email: OWNER_EMAIL,
      token: env.SETUP_TOKEN,
    });

    await expect(outcome(response)).resolves.toStrictEqual(refused(1));
  });

  it("refuses a token that was already used, even with no owner left", async () => {
    const first = await setup({ email: OWNER_EMAIL, token: env.SETUP_TOKEN });
    await db.delete(user).where(eq(user.email, OWNER_EMAIL));
    const second = await setup({ email: OWNER_EMAIL, token: env.SETUP_TOKEN });

    expect(first.status).toBe(200);
    await expect(outcome(second)).resolves.toStrictEqual(refused(0));
  });

  it("refuses an email that is not in ADMIN_EMAILS", async () => {
    const response = await setup({
      email: "someone@orkide.test",
      token: env.SETUP_TOKEN,
    });

    await expect(outcome(response)).resolves.toStrictEqual(refused(0));
  });
});
