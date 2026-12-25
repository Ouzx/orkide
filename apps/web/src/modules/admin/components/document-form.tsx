import { SLUG_MAX_LENGTH, slugify } from "@orkide/content/slug";
import type { Locale } from "@orkide/i18n";
import { locales } from "@orkide/i18n";
import { m } from "@orkide/i18n/messages";
import { localizeHref } from "@orkide/i18n/runtime";
import { Badge } from "@orkide/ui/kit/badge";
import { Button } from "@orkide/ui/kit/button";
import { Checkbox } from "@orkide/ui/kit/checkbox";
import { Input } from "@orkide/ui/kit/input";
import { Label } from "@orkide/ui/kit/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@orkide/ui/kit/tabs";
import { Textarea } from "@orkide/ui/kit/textarea";
import type {
  DocumentTranslationInput,
  PostRecord,
} from "@orkide/validators/content";
import { TEXT_MAX } from "@orkide/validators/limits";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Eye, ImagePlus, Plus, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { toast } from "sonner";

import { problemOf, queries, translationFor } from "../api.ts";
import { useAdmin } from "../context.tsx";
import { RichTextEditor } from "../editor/rich-text-editor.tsx";
import { useMediaPicker } from "../media/media-picker.tsx";
import { isCover, isImage, toMedia } from "../media/media-utils.ts";
import { useKeptDraft } from "./kept-draft.tsx";
import { Panel } from "./page.tsx";
import { useStatusLabel } from "./status-badge.tsx";

type Status = PostRecord["status"];
type Translation = DocumentTranslationInput;

/** Shared editable state of a post or project (the fields both document kinds have). */
export interface DocumentDraft {
  readonly status: Status;
  readonly scheduledAt: string | null;
  readonly coverMediaId: string | null;
  readonly tagIds: readonly string[];
  readonly translations: readonly Translation[];
}

/** Field-level problems from the API, keyed by JSON path (`translations.0.slug`). */
export type FieldIssues = ReadonlyMap<string, string>;

/** Maps an API validation problem (RFC 9457 `issues`) to field paths. */
export const issuesFrom = (error: unknown): FieldIssues =>
  new Map(
    (problemOf(error)?.issues ?? []).map((issue) => [
      issue.path.join("."),
      issue.message,
    ])
  );

export const emptyDocument = (): RichTextDocumentValue => ({
  content: [{ type: "paragraph" }],
  type: "doc",
});

type RichTextDocumentValue = Translation["content"];

const emptyTranslation = (locale: Locale): Translation => ({
  content: emptyDocument(),
  locale,
  seoDescription: null,
  seoTitle: null,
  slug: "",
  summary: "",
  title: "",
});

/** A new document with one empty translation in `locale`. */
export const newDraft = (locale: Locale): DocumentDraft => ({
  coverMediaId: null,
  scheduledAt: null,
  status: "draft",
  tagIds: [],
  translations: [emptyTranslation(locale)],
});

/** `datetime-local` value (local time) ⇄ ISO-8601. */
export const toLocalInput = (iso: string | null): string => {
  if (!iso) {
    return "";
  }
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export const fromLocalInput = (value: string): string | null =>
  value ? new Date(value).toISOString() : null;

export const FieldError = ({
  message,
}: {
  readonly message: string | undefined;
}) =>
  message ? (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;

/** Picks any number of things by their boxes; nothing when there is nothing to pick from. */
export const CheckList = ({
  legend,
  choices,
  picked,
  disabled,
  onChange,
}: {
  readonly legend: string;
  readonly choices: readonly { readonly id: string; readonly name: string }[];
  readonly picked: readonly string[];
  readonly disabled: boolean;
  readonly onChange: (picked: string[]) => void;
}) => {
  const checked = new Set(picked);
  return choices.length > 0 ? (
    <fieldset className="space-y-2">
      <legend className="o-label mb-1">{legend}</legend>
      {choices.map(({ id, name }) => (
        <label key={id} className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={checked.has(id)}
            disabled={disabled}
            onCheckedChange={(next) =>
              onChange(
                next ? [...picked, id] : picked.filter((each) => each !== id)
              )
            }
          />
          {name}
        </label>
      ))}
    </fieldset>
  ) : null;
};

const TranslationFields = ({
  translation,
  index,
  issues,
  onChange,
  pickImage,
  editable,
}: {
  readonly translation: Translation;
  readonly index: number;
  readonly issues: FieldIssues;
  readonly onChange: (next: Translation) => void;
  readonly pickImage: () => Promise<ReturnType<typeof toMedia> | undefined>;
  readonly editable: boolean;
}) => {
  const { options } = useAdmin();
  const id = useId();
  // The slug follows the title until it is edited by hand.
  const slugEdited = useRef(translation.slug !== "");
  const issue = (field: string) => issues.get(`translations.${index}.${field}`);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-title`}>
          {m.admin_field_title({}, options)}
        </Label>
        <Input
          id={`${id}-title`}
          value={translation.title}
          required
          maxLength={TEXT_MAX.title}
          className="h-11"
          aria-invalid={issue("title") ? true : undefined}
          onChange={(event) => {
            const title = event.currentTarget.value;
            onChange({
              ...translation,
              slug: slugEdited.current ? translation.slug : slugify(title),
              title,
            });
          }}
        />
        <FieldError message={issue("title")} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-slug`}>{m.admin_field_slug({}, options)}</Label>
        <Input
          id={`${id}-slug`}
          value={translation.slug}
          required
          maxLength={SLUG_MAX_LENGTH}
          aria-invalid={issue("slug") ? true : undefined}
          onChange={(event) => {
            slugEdited.current = true;
            onChange({ ...translation, slug: event.currentTarget.value });
          }}
        />
        <FieldError message={issue("slug")} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-summary`}>
          {m.admin_field_summary({}, options)}
        </Label>
        <Textarea
          id={`${id}-summary`}
          value={translation.summary}
          required
          maxLength={TEXT_MAX.summary}
          rows={3}
          aria-invalid={issue("summary") ? true : undefined}
          onChange={(event) =>
            onChange({ ...translation, summary: event.currentTarget.value })
          }
        />
        <FieldError message={issue("summary")} />
      </div>
      <div className="space-y-1.5">
        <p id={`${id}-content`} className="o-label m-0">
          {m.admin_field_content({}, options)}
        </p>
        <RichTextEditor
          labelledBy={`${id}-content`}
          editable={editable}
          value={translation.content}
          onChange={(content) => onChange({ ...translation, content })}
          onRequestImage={pickImage}
        />
        <FieldError message={issue("content")} />
      </div>
      <fieldset className="o-card space-y-4 p-5">
        <legend className="o-label px-1">
          {m.admin_section_seo({}, options)}
        </legend>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-seo-title`}>
            {m.admin_field_seo_title({}, options)}
          </Label>
          <Input
            id={`${id}-seo-title`}
            value={translation.seoTitle ?? ""}
            maxLength={TEXT_MAX.seoTitle}
            placeholder={translation.title}
            onChange={(event) =>
              onChange({
                ...translation,
                seoTitle: event.currentTarget.value || null,
              })
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-seo-description`}>
            {m.admin_field_seo_description({}, options)}
          </Label>
          <Textarea
            id={`${id}-seo-description`}
            value={translation.seoDescription ?? ""}
            maxLength={TEXT_MAX.seoDescription}
            rows={2}
            placeholder={translation.summary}
            onChange={(event) =>
              onChange({
                ...translation,
                seoDescription: event.currentTarget.value || null,
              })
            }
          />
        </div>
      </fieldset>
    </div>
  );
};

const languageName = (locale: Locale) =>
  ({
    en: () => m.locale_name_en({}, { locale: "en" }),
    tr: () => m.locale_name_tr({}, { locale: "tr" }),
  })[locale]();

/** How the editor opens a saved document's public page through a preview token (ADR-044). */
export interface DocumentPreview {
  /** The public section the document lives under, e.g. `/blog`. */
  readonly section: string;
  readonly mint: (locale: Locale) => Promise<{ readonly token: string }>;
}

/**
 * Opens the saved translation's public page in a new tab. The tab opens inside the click, before
 * the token request, so the browser doesn't treat it as a pop-up.
 */
const openPreview = async (
  { section, mint }: DocumentPreview,
  translation: Translation,
  failed: string
) => {
  const tab = globalThis.open("", "_blank");
  if (tab) {
    tab.opener = null;
  }
  try {
    const { token } = await mint(translation.locale);
    const path = localizeHref(`${section}/${translation.slug}`, {
      locale: translation.locale,
    });
    if (tab) {
      tab.location.href = `${path}?preview=${encodeURIComponent(token)}`;
    }
  } catch {
    tab?.close();
    toast.error(failed);
  }
};

/** Opens the tab's saved translation; nothing for an unsaved document or translation. */
const PreviewButton = ({
  preview,
  saved,
}: {
  readonly preview: DocumentPreview | undefined;
  readonly saved: Translation | undefined;
}) => {
  const { options } = useAdmin();
  return preview && saved ? (
    <Button
      type="button"
      variant="outline"
      className="w-full"
      onClick={() =>
        openPreview(preview, saved, m.admin_preview_failed({}, options))
      }
    >
      <Eye aria-hidden="true" />
      {m.admin_preview({}, options)}
    </Button>
  ) : null;
};

/** The document's translations, one tab per language, each added or removed on its own. */
const TranslationTabs = ({
  translations,
  onChange,
  issues,
  canSave,
  revision,
  pick,
  tab,
  onTabChange,
}: {
  readonly translations: readonly Translation[];
  readonly onChange: (translations: readonly Translation[]) => void;
  readonly issues: FieldIssues;
  readonly canSave: boolean;
  /** Bumped when a kept draft is restored: the editors take their content once. */
  readonly revision: number;
  readonly pick: ReturnType<typeof useMediaPicker>[1];
  readonly tab: Locale;
  readonly onTabChange: (tab: Locale) => void;
}) => {
  const { options } = useAdmin();
  const setTranslation = (next: Translation) =>
    onChange(
      translations.map((each) => (each.locale === next.locale ? next : each))
    );
  const pickImage = async () => {
    const record = await pick(isImage);
    return record ? toMedia(record, tab) : undefined;
  };
  return (
    <Tabs value={tab} onValueChange={(value) => onTabChange(value as Locale)}>
      <TabsList>
        {locales.map((each) => (
          <TabsTrigger key={each} value={each}>
            {languageName(each)}
          </TabsTrigger>
        ))}
      </TabsList>
      {locales.map((each) => {
        const index = translations.findIndex((t) => t.locale === each);
        const translation = translations[index];
        return (
          <TabsContent key={each} value={each}>
            {/* A disabled fieldset disables every native control inside it; the tabs stay outside. */}
            <fieldset disabled={!canSave} className="min-w-0 pt-5">
              {translation ? (
                <>
                  <TranslationFields
                    key={revision}
                    translation={translation}
                    index={index}
                    issues={issues}
                    onChange={setTranslation}
                    pickImage={pickImage}
                    editable={canSave}
                  />
                  {canSave && translations.length > 1 ? (
                    <Button
                      type="button"
                      variant="destructive"
                      className="mt-4"
                      onClick={() =>
                        onChange(translations.filter((t) => t.locale !== each))
                      }
                    >
                      <X aria-hidden="true" />
                      {m.admin_translation_remove(
                        { language: languageName(each) },
                        options
                      )}
                    </Button>
                  ) : null}
                </>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={() =>
                    onChange([...translations, emptyTranslation(each)])
                  }
                >
                  <Plus aria-hidden="true" />
                  {m.admin_translation_add(
                    { language: languageName(each) },
                    options
                  )}
                </Button>
              )}
            </fieldset>
          </TabsContent>
        );
      })}
    </Tabs>
  );
};

/**
 * Editor for a post or project. Owns the whole draft: translations, status, schedule, tags and
 * cover, plus the kind-specific fields the page renders in the sidebar (`renderSidebar`) and turns into
 * an API payload. Unsaved work is guarded and kept in this browser under `draftKey`.
 */
export const DocumentForm = <D extends DocumentDraft>({
  draftKey,
  initial,
  canPublish,
  canSave,
  issues,
  saving,
  renderSidebar,
  preview,
  onSubmit,
}: {
  /** Where unsaved work is kept, unique per document (`post:<id>`, `post:new`). */
  readonly draftKey: string;
  readonly initial: D;
  readonly canPublish: boolean;
  /** Whether the user may write this document; when false the form is a read-only view. */
  readonly canSave: boolean;
  readonly issues: FieldIssues;
  readonly saving: boolean;
  readonly renderSidebar?: (
    draft: D,
    patch: (next: Partial<D>) => void
  ) => ReactNode;
  /** Offered for the saved translations of a saved document; it shows the last save. */
  readonly preview?: DocumentPreview;
  /** Saves the draft; resolves once it is stored. */
  readonly onSubmit: (draft: D) => Promise<unknown>;
}) => {
  const { locale, options } = useAdmin();
  const statusLabel = useStatusLabel();
  const [draft, setDraft] = useState<D>(initial);
  const [saved, setSaved] = useState<D>(initial);
  const [tab, setTab] = useState<Locale>(
    initial.translations.some((each) => each.locale === locale)
      ? locale
      : (initial.translations[0]?.locale ?? locale)
  );
  // A restored draft remounts the editors, which take their content once.
  const [revision, setRevision] = useState(0);
  const kept = useKeptDraft({
    key: draftKey,
    onRestore: (value) => {
      // A copy kept before the form gained a field takes that field from the document.
      setDraft({ ...initial, ...value });
      setRevision((current) => current + 1);
    },
    saved,
    value: draft,
  });
  const [pickerDialog, pick] = useMediaPicker();
  const { data: library } = useQuery(queries.media());
  const { data: taxonomy } = useSuspenseQuery(queries.taxonomy());
  const tags = taxonomy.tags.map((tag) => ({
    id: tag.id,
    name: translationFor(tag.translations, locale)?.name ?? "",
  }));
  const coverRecord = library?.find(
    (record) => record.id === draft.coverMediaId
  );

  const patch = (next: Partial<DocumentDraft>) =>
    setDraft((current) => ({ ...current, ...next }));
  const patchFields = (next: Partial<D>) =>
    setDraft((current) => ({ ...current, ...next }));

  const setTranslations = (translations: readonly Translation[]) =>
    patch({ translations });

  const statuses: readonly Status[] = canPublish
    ? ["draft", "published", "scheduled", "archived"]
    : ["draft", "archived"];

  const statusOptions = statuses.includes(draft.status)
    ? statuses
    : [draft.status, ...statuses];

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave) {
      return;
    }
    const submitted = draft;
    if (await kept.whileSaving(() => onSubmit(submitted))) {
      setSaved(submitted);
    }
  };

  return (
    <>
      {kept.ui}
      <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <TranslationTabs
          translations={draft.translations}
          onChange={setTranslations}
          issues={issues}
          canSave={canSave}
          revision={revision}
          pick={pick}
          tab={tab}
          onTabChange={setTab}
        />

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <fieldset disabled={!canSave} className="min-w-0 space-y-6">
            <Panel title={m.admin_section_publishing({}, options)}>
              {canSave ? null : (
                <Badge variant="outline" className="w-fit">
                  {m.admin_read_only({}, options)}
                </Badge>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="document-status">
                  {m.admin_status({}, options)}
                </Label>
                <select
                  id="document-status"
                  value={draft.status}
                  onChange={(event) =>
                    patch({ status: event.currentTarget.value as Status })
                  }
                  className="o-input"
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
              </div>
              {draft.status === "scheduled" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="document-scheduled-at">
                    {m.admin_field_scheduled_at({}, options)}
                  </Label>
                  <Input
                    id="document-scheduled-at"
                    type="datetime-local"
                    required
                    value={toLocalInput(draft.scheduledAt)}
                    onChange={(event) =>
                      patch({
                        scheduledAt: fromLocalInput(event.currentTarget.value),
                      })
                    }
                  />
                  <FieldError message={issues.get("scheduledAt")} />
                </div>
              ) : null}
              {canSave ? (
                <>
                  <Button type="submit" className="w-full" disabled={saving}>
                    {saving
                      ? m.admin_saving({}, options)
                      : m.admin_save({}, options)}
                  </Button>
                  <PreviewButton
                    preview={preview}
                    saved={saved.translations.find(
                      (each) => each.locale === tab
                    )}
                  />
                </>
              ) : null}
            </Panel>

            <Panel title={m.admin_field_cover({}, options)}>
              {draft.coverMediaId ? (
                <div className="space-y-2">
                  {coverRecord && isImage(coverRecord) ? (
                    <img
                      src={`${coverRecord.url}?w=640`}
                      alt=""
                      className="aspect-video w-full rounded-xl border object-cover"
                    />
                  ) : null}
                  {coverRecord && !isImage(coverRecord) ? (
                    <video
                      src={coverRecord.url}
                      muted
                      preload="metadata"
                      className="aspect-video w-full rounded-xl border bg-muted object-contain"
                    />
                  ) : null}
                  {canSave ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => patch({ coverMediaId: null })}
                    >
                      <X aria-hidden="true" />
                      {m.admin_remove({}, options)}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {canSave ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={async () => {
                    const record = await pick(isCover);
                    if (record) {
                      patch({ coverMediaId: record.id });
                    }
                  }}
                >
                  <ImagePlus aria-hidden="true" />
                  {m.admin_choose_media({}, options)}
                </Button>
              ) : null}
            </Panel>

            <Panel title={m.admin_section_organization({}, options)}>
              {renderSidebar?.(draft, patchFields)}
              <CheckList
                legend={m.admin_field_tags({}, options)}
                choices={tags}
                picked={draft.tagIds}
                disabled={!canSave}
                onChange={(tagIds) => patch({ tagIds })}
              />
            </Panel>
          </fieldset>
        </aside>
        {pickerDialog}
      </form>
    </>
  );
};
