import type { InferRequestType } from "@orkide/api-client";
import { m } from "@orkide/i18n/messages";
import { buttonVariants } from "@orkide/ui/kit/button";
import { Input } from "@orkide/ui/kit/input";
import { Label } from "@orkide/ui/kit/label";
import type { PostRecord } from "@orkide/validators/content";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { api, parseResponse, queries, translationFor } from "../api.ts";
import {
  DocumentForm,
  issuesFrom,
  newDraft,
} from "../components/document-form.tsx";
import type { FieldIssues } from "../components/document-form.tsx";
import { PageHeader } from "../components/page.tsx";
import { useAdmin } from "../context.tsx";

/** Request body for creating or updating a post (the wire type, inferred from the API). */
type PostPayload = InferRequestType<typeof api.api.admin.posts.$post>["json"];

const PostEditor = ({ post }: { readonly post: PostRecord | undefined }) => {
  const { can, locale, options } = useAdmin();
  const queryClient = useQueryClient();
  const canSave = can({ post: [post ? "update" : "create"] });
  const navigate = useNavigate();
  const { data: taxonomy } = useSuspenseQuery(queries.taxonomy());
  const { data: projects } = useSuspenseQuery(queries.projects());
  const [issues, setIssues] = useState<FieldIssues>(new Map());

  const save = useMutation({
    mutationFn: (json: PostPayload) =>
      post
        ? parseResponse(
            api.api.admin.posts[":id"].$put({ json, param: { id: post.id } })
          )
        : parseResponse(api.api.admin.posts.$post({ json })),
    onError: (error) => setIssues(issuesFrom(error)),
    onSuccess: async (saved) => {
      setIssues(new Map());
      toast.success(m.admin_saved({}, options));
      await queryClient.invalidateQueries({ queryKey: ["posts"] });
      if (!post) {
        await navigate({
          params: { id: saved.id },
          replace: true,
          to: "/posts/$id",
        });
      }
    },
  });

  const named = (
    translations: readonly { locale: typeof locale; name: string }[]
  ) => translationFor(translations, locale)?.name ?? "";

  return (
    <DocumentForm
      draftKey={`post:${post?.id ?? "new"}`}
      initial={
        post ?? {
          ...newDraft(locale),
          categoryId: null,
          projectId: null,
          seriesId: null,
          seriesPosition: null,
        }
      }
      canPublish={can({ post: ["publish"] })}
      canSave={canSave}
      issues={issues}
      saving={save.isPending}
      preview={
        post
          ? {
              mint: (previewLocale) =>
                parseResponse(
                  api.api.admin.posts[":id"].preview.$post({
                    json: { locale: previewLocale },
                    param: { id: post.id },
                  })
                ),
              section: "/blog",
            }
          : undefined
      }
      onSubmit={(draft) =>
        save.mutateAsync({
          ...draft,
          seriesPosition: draft.seriesId ? (draft.seriesPosition ?? 1) : null,
          tagIds: [...draft.tagIds],
          translations: [...draft.translations],
        })
      }
      renderSidebar={(draft, patch) => (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="post-category">
              {m.admin_field_category({}, options)}
            </Label>
            <select
              id="post-category"
              value={draft.categoryId ?? ""}
              onChange={(event) =>
                patch({ categoryId: event.currentTarget.value || null })
              }
              className="o-input"
            >
              <option value="">{m.admin_none({}, options)}</option>
              {taxonomy.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {named(category.translations)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="post-project">
              {m.admin_field_project({}, options)}
            </Label>
            <select
              id="post-project"
              value={draft.projectId ?? ""}
              onChange={(event) =>
                patch({ projectId: event.currentTarget.value || null })
              }
              className="o-input"
            >
              <option value="">{m.admin_none({}, options)}</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {translationFor(project.translations, locale)?.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="post-series">
                {m.admin_field_series({}, options)}
              </Label>
              <select
                id="post-series"
                value={draft.seriesId ?? ""}
                onChange={(event) =>
                  patch({ seriesId: event.currentTarget.value || null })
                }
                className="o-input"
              >
                <option value="">{m.admin_none({}, options)}</option>
                {taxonomy.series.map((series) => (
                  <option key={series.id} value={series.id}>
                    {translationFor(series.translations, locale)?.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="post-series-position">
                {m.admin_field_series_position({}, options)}
              </Label>
              <Input
                id="post-series-position"
                type="number"
                min={1}
                max={999}
                required
                disabled={!draft.seriesId}
                value={draft.seriesPosition ?? 1}
                onChange={(event) =>
                  patch({ seriesPosition: Number(event.currentTarget.value) })
                }
              />
            </div>
          </div>
        </>
      )}
    />
  );
};

const ExistingPost = ({ id }: { readonly id: string }) => {
  const { data } = useSuspenseQuery(queries.post(id));
  return <PostEditor key={data.id} post={data} />;
};

export const PostEditorPage = () => {
  const { options } = useAdmin();
  const { id } = useParams({ from: "/posts/$id" });
  const isNew = id === "new";
  return (
    <>
      <PageHeader
        title={
          isNew ? m.admin_post_new({}, options) : m.admin_post_edit({}, options)
        }
        actions={
          <Link to="/posts" className={buttonVariants({ variant: "ghost" })}>
            <ArrowLeft aria-hidden="true" />
            {m.admin_back({}, options)}
          </Link>
        }
      />
      {isNew ? <PostEditor post={undefined} /> : <ExistingPost id={id} />}
    </>
  );
};
