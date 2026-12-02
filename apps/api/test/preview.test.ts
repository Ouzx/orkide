import { describe, expect, it } from "vitest";

import { PREVIEW_TTL_SECONDS, signPreview } from "../src/shared/preview.ts";
import { jsonRequest, request, signInAs } from "./helpers.ts";

const paragraph = (text: string) => ({
  content: [{ content: [{ text, type: "text" }], type: "paragraph" }],
  type: "doc" as const,
});

const translation = (slug: string) => ({
  content: paragraph("Not yet."),
  locale: "en",
  slug,
  summary: "S",
  title: `Draft ${slug}`,
});

/** Creates a draft post (or project) as an editor and returns its id and the editor's cookie. */
const draft = async (kind: "posts" | "projects", slug: string) => {
  const { cookie } = await signInAs("editor");
  const response = await jsonRequest(
    `/api/admin/${kind}`,
    "POST",
    { status: "draft", translations: [translation(slug)] },
    { cookie }
  );
  const { id } = await response.json<{ id: string }>();
  return { cookie, id };
};

const mint = (
  kind: "posts" | "projects",
  id: string,
  cookie: string,
  locale = "en"
) =>
  jsonRequest(
    `/api/admin/${kind}/${id}/preview`,
    "POST",
    { locale },
    { cookie }
  );

const open = (kind: "posts" | "projects", token: string) =>
  request(`/api/preview/${kind}`, { headers: { "orkide-preview": token } });

/** The status of opening `token` on the `kind` preview route. */
const openStatus = async (kind: "posts" | "projects", token: string) => {
  const response = await open(kind, token);
  return response.status;
};

/** The status of minting, and the token when it worked. */
const minted = async (
  kind: "posts" | "projects",
  id: string,
  cookie: string,
  locale = "en"
) => {
  const response = await mint(kind, id, cookie, locale);
  if (response.status !== 200) {
    return { status: response.status, token: "" };
  }
  const { token } = await response.json<{ token: string }>();
  return { status: response.status, token };
};

/** Swaps one field of a token's payload, keeping the old signature. */
const tamper = (token: string, index: number, value: string) => {
  const [payload = "", signature] = token.split(".");
  const fields = new TextDecoder()
    .decode(Uint8Array.fromBase64(payload, { alphabet: "base64url" }))
    .split(".");
  fields[index] = value;
  const forged = new TextEncoder()
    .encode(fields.join("."))
    .toBase64({ alphabet: "base64url", omitPadding: true });
  return `${forged}.${signature}`;
};

describe("draft preview", () => {
  it("opens a draft through a token, never cached and never indexed", async () => {
    const { cookie, id } = await draft("posts", "secret-draft");
    const { token } = await minted("posts", id, cookie);
    const response = await open("posts", token);
    const published = await request("/api/posts/secret-draft?locale=en");

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    await expect(response.json()).resolves.toMatchObject({
      publishedAt: null,
      slug: "secret-draft",
    });
    // The public route still knows nothing about the draft.
    expect(published.status).toBe(404);
  });

  it("expires a token within the preview lifetime", async () => {
    const { cookie, id } = await draft("posts", "short-lived");
    const response = await mint("posts", id, cookie);
    const { expiresAt } = await response.json<{ expiresAt: string }>();

    expect(Date.parse(expiresAt) - Date.now()).toBeLessThanOrEqual(
      PREVIEW_TTL_SECONDS * 1000
    );
  });

  it("opens projects the same way, and a project token is not a post token", async () => {
    const { cookie, id } = await draft("projects", "secret-project");
    const { token } = await minted("projects", id, cookie);

    await expect(openStatus("projects", token)).resolves.toBe(200);
    await expect(openStatus("posts", token)).resolves.toBe(404);
  });

  it("lets only editors and owners mint a token", async () => {
    const { cookie, id } = await draft("posts", "guarded");
    const viewer = await signInAs("viewer");
    const owner = await signInAs("owner");

    const statuses = await Promise.all(
      [viewer.cookie, "", owner.cookie, cookie].map(async (each) => {
        const { status } = await minted("posts", id, each);
        return status;
      })
    );

    expect(statuses).toStrictEqual([403, 401, 200, 200]);
  });

  it("refuses a locale the document has not been saved in", async () => {
    const { cookie, id } = await draft("posts", "english-only");

    await expect(minted("posts", id, cookie, "tr")).resolves.toMatchObject({
      status: 404,
    });
  });

  it("keeps a token to its document and locale", async () => {
    const first = await draft("posts", "first");
    const second = await draft("posts", "second");
    const { token } = await minted("posts", first.id, first.cookie);

    const statuses = await Promise.all(
      [
        token,
        tamper(token, 1, second.id),
        tamper(token, 2, "tr"),
        `${token}x`,
        "",
      ].map((each) => openStatus("posts", each))
    );

    expect(statuses).toStrictEqual([200, 404, 404, 404, 404]);
  });

  it("expires", async () => {
    const { id } = await draft("posts", "stale");
    const { token } = await signPreview(
      { id, kind: "post", locale: "en" },
      Date.now() - (PREVIEW_TTL_SECONDS + 1) * 1000
    );

    await expect(openStatus("posts", token)).resolves.toBe(404);
  });
});
