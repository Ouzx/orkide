import { describe, expect, it } from "vitest";

import {
  getJson,
  jsonRequest,
  ORIGIN,
  request,
  signInAs,
} from "../../../test/helpers.ts";

const paragraph = (text: string) => ({
  content: [{ content: [{ text, type: "text" }], type: "paragraph" }],
  type: "doc" as const,
});

const postInput = (overrides: Record<string, unknown> = {}) => ({
  status: "published",
  translations: [
    {
      content: paragraph("Edge-first engineering."),
      locale: "en",
      slug: "hello-edge",
      summary: "Why the edge.",
      title: "Hello, edge",
    },
    {
      content: paragraph("Uç noktada mühendislik."),
      locale: "tr",
      slug: "merhaba-uc",
      summary: "Neden uç nokta.",
      title: "Merhaba, uç",
    },
  ],
  ...overrides,
});

/** Creates a draft as `role`, then reads it back through the admin API. */
const createDraftAs = async (role: "editor" | "owner") => {
  const { cookie } = await signInAs(role);
  const created = await jsonRequest(
    "/api/admin/posts",
    "POST",
    postInput({
      status: "draft",
      translations: [
        {
          content: paragraph("Draft body"),
          locale: "en",
          slug: `draft-by-${role}`,
          summary: "S",
          title: `Draft by ${role}`,
        },
      ],
    }),
    { cookie }
  );
  const { id } = await created.json<{ id: string }>();
  const fetched = await request(`/api/admin/posts/${id}`, {
    headers: { cookie },
  });
  const { status } = await fetched.json<{ status: string }>();
  return { created: created.status, fetched: fetched.status, status };
};

const fetchPage = (path: string) =>
  getJson<{ items: { slug: string }[]; nextCursor: string | null }>(path);

describe("posts", () => {
  it("lets an editor publish and readers fetch it per locale", async () => {
    const { cookie } = await signInAs("editor");
    const created = await jsonRequest("/api/admin/posts", "POST", postInput(), {
      cookie,
    });

    expect(created.status).toBe(201);
    expect(created.headers.get("orkide-purge-tags")).toBe("posts");

    const list = await request("/api/posts?locale=tr");
    const page = await list.json<{
      items: { slug: string; alternates: unknown[] }[];
    }>();

    expect(page.items).toMatchObject([
      { alternates: [{ locale: "en" }, { locale: "tr" }], slug: "merhaba-uc" },
    ]);

    const detail = await request("/api/posts/hello-edge?locale=en");
    const body = await detail.json<{
      html: string;
      readingTimeMinutes: number;
    }>();

    expect({ ...body, status: detail.status }).toMatchObject({
      html: "<p>Edge-first engineering.</p>",
      readingTimeMinutes: 1,
      status: 200,
    });
  });

  it("does not serve drafts to readers", async () => {
    const { cookie } = await signInAs("editor");
    const created = await jsonRequest(
      "/api/admin/posts",
      "POST",
      postInput({ status: "draft" }),
      { cookie }
    );

    const response = await request("/api/posts/hello-edge?locale=en");

    // The draft must really exist — otherwise the 404 below would prove nothing.
    expect(created.status).toBe(201);
    expect(response.status).toBe(404);
  });

  it("lets editors and owners create drafts that exist in the admin API", async () => {
    // Regression: drafts used to assert an empty permission set, which denied every role.
    const editor = await createDraftAs("editor");
    const owner = await createDraftAs("owner");

    expect([editor, owner]).toStrictEqual([
      { created: 201, fetched: 200, status: "draft" },
      { created: 201, fetched: 200, status: "draft" },
    ]);
  });

  it("reports duplicate slugs as a conflict", async () => {
    const { cookie } = await signInAs("owner");
    await jsonRequest("/api/admin/posts", "POST", postInput(), { cookie });

    const duplicate = await jsonRequest(
      "/api/admin/posts",
      "POST",
      postInput(),
      { cookie }
    );

    expect(duplicate.status).toBe(409);
    await expect(duplicate.json()).resolves.toMatchObject({ code: "conflict" });
  });

  it("enforces RBAC on admin routes", async () => {
    const anonymous = await jsonRequest(
      "/api/admin/posts",
      "POST",
      postInput()
    );
    const { cookie } = await signInAs("viewer");
    const viewer = await jsonRequest("/api/admin/posts", "POST", postInput(), {
      cookie,
    });

    expect(anonymous.status).toBe(401);
    expect(viewer.status).toBe(403);
  });

  it("forbids viewers from updating or deleting posts", async () => {
    const { cookie } = await signInAs("viewer");
    const id = crypto.randomUUID();

    const update = await jsonRequest(
      `/api/admin/posts/${id}`,
      "PUT",
      postInput(),
      { cookie }
    );
    const remove = await request(`/api/admin/posts/${id}`, {
      headers: { cookie, origin: ORIGIN },
      method: "DELETE",
    });

    expect([update.status, remove.status]).toStrictEqual([403, 403]);
  });

  it("rejects unsafe links with field-level issues", async () => {
    const { cookie } = await signInAs("owner");
    const unsafeLink = {
      content: [
        {
          // oxlint-disable-next-line no-script-url -- the payload under test.
          marks: [{ attrs: { href: "javascript:alert(1)" }, type: "link" }],
          text: "x",
          type: "text",
        },
      ],
      type: "paragraph",
    };
    const input = postInput({
      translations: [
        {
          content: { content: [unsafeLink], type: "doc" },
          locale: "en",
          slug: "unsafe",
          summary: "S",
          title: "T",
        },
      ],
    });

    const response = await jsonRequest("/api/admin/posts", "POST", input, {
      cookie,
    });
    const problem = await response.json<{
      code: string;
      issues: { path: unknown[] }[];
    }>();

    expect(response.status).toBe(422);
    expect(problem.code).toBe("validation_failed");
    expect(problem.issues[0]?.path).toStrictEqual([
      "translations",
      0,
      "content",
      "content",
    ]);
  });

  it("rejects node types the editor cannot produce as a validation failure", async () => {
    const { cookie } = await signInAs("owner");
    const input = postInput({
      translations: [
        {
          content: {
            content: [
              { attrs: { src: "https://example.com" }, type: "iframe" },
            ],
            type: "doc",
          },
          locale: "en",
          slug: "unknown-node",
          summary: "S",
          title: "T",
        },
      ],
    });

    const response = await jsonRequest("/api/admin/posts", "POST", input, {
      cookie,
    });
    const problem = await response.json<{
      code: string;
      issues: { path: unknown[] }[];
    }>();

    expect(response.status).toBe(422);
    expect(problem.issues[0]?.path).toStrictEqual([
      "translations",
      0,
      "content",
    ]);
  });

  it("paginates with an opaque keyset cursor", async () => {
    const { cookie } = await signInAs("owner");
    for (const index of [1, 2, 3]) {
      // oxlint-disable-next-line no-await-in-loop -- sequential inserts give distinct publish times.
      await jsonRequest(
        "/api/admin/posts",
        "POST",
        postInput({
          translations: [
            {
              content: paragraph("Body"),
              locale: "en",
              slug: `post-${index}`,
              summary: "S",
              title: `Post ${index}`,
            },
          ],
        }),
        { cookie }
      );
    }

    const first = await fetchPage("/api/posts?locale=en&limit=2");
    const second = await fetchPage(
      `/api/posts?locale=en&limit=2&cursor=${first.nextCursor}`
    );

    expect(first.items.map((item) => item.slug)).toStrictEqual([
      "post-3",
      "post-2",
    ]);
    expect(second.items.map((item) => item.slug)).toStrictEqual(["post-1"]);
    expect(second.nextCursor).toBeNull();
  });
});

/** Creates a project as the owner, in English only, and returns its id. */
const createProject = async (
  cookie: string,
  status: string,
  { featured = false, slug = `plant-${status}` } = {}
) => {
  const response = await jsonRequest(
    "/api/admin/projects",
    "POST",
    {
      featured,
      status,
      translations: [
        {
          content: paragraph("A project."),
          locale: "en",
          slug,
          summary: "What it does.",
          title: `Plant (${status})`,
        },
      ],
    },
    { cookie }
  );
  const { id } = await response.json<{ id: string }>();
  return id;
};

/** Creates the sample post about `projectIds` and returns its record. */
const createPostAbout = async (cookie: string, projectIds: string[]) => {
  const response = await jsonRequest(
    "/api/admin/posts",
    "POST",
    postInput({ projectIds }),
    { cookie }
  );
  return response.json<{ id: string; projectIds: string[] }>();
};

describe("a post about projects", () => {
  it("carries each project's card and is listed under each", async () => {
    const { cookie } = await signInAs("owner");
    const plant = await createProject(cookie, "published");
    const pump = await createProject(cookie, "published", {
      featured: true,
      slug: "pump",
    });
    await createPostAbout(cookie, [plant, pump]);

    const detail = await request("/api/posts/hello-edge?locale=en");
    const aboutPlant = await fetchPage(
      "/api/posts?locale=en&project=plant-published"
    );
    const aboutPump = await fetchPage("/api/posts?locale=en&project=pump");
    // The projects are not translated into Turkish, so the Turkish post shows none.
    const inTurkish = await getJson<{ projects: unknown }>(
      "/api/posts/merhaba-uc?locale=tr"
    );

    expect(inTurkish.projects).toStrictEqual([]);
    expect(detail.headers.get("cache-tag")).toBe("posts,projects");
    // In the portfolio's order: the featured one first.
    await expect(detail.json()).resolves.toMatchObject({
      projects: [
        { slug: "pump" },
        {
          cover: null,
          slug: "plant-published",
          summary: "What it does.",
          title: "Plant (published)",
        },
      ],
    });
    expect(aboutPlant.items.map((item) => item.slug)).toStrictEqual([
      "hello-edge",
    ]);
    expect(aboutPump.items.map((item) => item.slug)).toStrictEqual([
      "hello-edge",
    ]);
  });

  it("hides a project readers cannot see, and loses only the one deleted", async () => {
    const { cookie } = await signInAs("owner");
    const draft = await createProject(cookie, "draft");
    const plant = await createProject(cookie, "published");
    const { id, projectIds } = await createPostAbout(cookie, [draft, plant]);

    const onDraft = await getJson<{ projects: { slug: string }[] }>(
      "/api/posts/hello-edge?locale=en"
    );
    const listed = await fetchPage("/api/posts?locale=en&project=plant-draft");
    await request(`/api/admin/projects/${draft}`, {
      headers: { cookie, origin: ORIGIN },
      method: "DELETE",
    });
    const record = await request(`/api/admin/posts/${id}`, {
      headers: { cookie },
    });

    expect(projectIds.toSorted()).toStrictEqual([draft, plant].toSorted());
    expect(onDraft.projects.map((project) => project.slug)).toStrictEqual([
      "plant-published",
    ]);
    expect(listed.items).toStrictEqual([]);
    await expect(record.json()).resolves.toMatchObject({ projectIds: [plant] });
  });

  it("changes its projects when it is saved again", async () => {
    const { cookie } = await signInAs("owner");
    const plant = await createProject(cookie, "published");
    const pump = await createProject(cookie, "published", { slug: "pump" });
    const { id } = await createPostAbout(cookie, [plant]);

    const saved = await jsonRequest(
      `/api/admin/posts/${id}`,
      "PUT",
      postInput({ projectIds: [pump] }),
      { cookie }
    );
    const emptied = await jsonRequest(
      `/api/admin/posts/${id}`,
      "PUT",
      postInput(),
      { cookie }
    );

    await expect(saved.json()).resolves.toMatchObject({ projectIds: [pump] });
    await expect(emptied.json()).resolves.toMatchObject({ projectIds: [] });
  });
});

/** Creates a series as the owner, in English only, and returns its id. */
const createSeries = async (cookie: string) => {
  const response = await jsonRequest(
    "/api/admin/taxonomy/series",
    "POST",
    { translations: [{ locale: "en", slug: "edge-in-parts", title: "Edge" }] },
    { cookie }
  );
  const { id } = await response.json<{ id: string }>();
  return id;
};

/** Creates a part of `seriesId` in English. */
const createPart = (
  cookie: string,
  seriesId: string,
  slug: string,
  seriesPosition: number,
  status = "published"
) =>
  jsonRequest(
    "/api/admin/posts",
    "POST",
    postInput({
      seriesId,
      seriesPosition,
      status,
      translations: [
        {
          content: paragraph("Part."),
          locale: "en",
          slug,
          summary: "S",
          title: `Part ${slug}`,
        },
      ],
    }),
    { cookie }
  );

describe("a post in a series", () => {
  it("knows its place among the published parts in its language", async () => {
    const { cookie } = await signInAs("owner");
    const series = await createSeries(cookie);
    await createPart(cookie, series, "third", 30);
    await createPart(cookie, series, "first", 10);
    await createPart(cookie, series, "draft", 20, "draft");

    const detail = await getJson<{ series: unknown }>(
      "/api/posts/third?locale=en"
    );

    expect(detail.series).toStrictEqual({
      parts: [
        { position: 1, slug: "first", title: "Part first" },
        { position: 2, slug: "third", title: "Part third" },
      ],
      position: 2,
      slug: "edge-in-parts",
      title: "Edge",
      total: 2,
    });
  });

  it("is outside any series once the series is deleted", async () => {
    const { cookie } = await signInAs("owner");
    const series = await createSeries(cookie);
    const created = await createPart(cookie, series, "only", 1);
    const { id } = await created.json<{ id: string }>();

    const removed = await request(`/api/admin/taxonomy/series/${series}`, {
      headers: { cookie, origin: ORIGIN },
      method: "DELETE",
    });
    const detail = await getJson<{ series: unknown }>(
      "/api/posts/only?locale=en"
    );
    const record = await request(`/api/admin/posts/${id}`, {
      headers: { cookie },
    });

    expect(removed.headers.get("orkide-purge-tags")).toBe(
      "taxonomy,posts,projects"
    );
    expect(detail.series).toBeNull();
    await expect(record.json()).resolves.toMatchObject({ seriesId: null });
  });
});
