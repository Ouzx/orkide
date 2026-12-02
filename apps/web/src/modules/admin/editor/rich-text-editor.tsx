import {
  CALLOUT_KINDS,
  CODE_LANGUAGES,
  contentExtensions,
  parseEmbedUrl,
} from "@orkide/content/extensions";
import type { CalloutKind } from "@orkide/content/extensions";
import { m } from "@orkide/i18n/messages";
import { Button } from "@orkide/ui/kit/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@orkide/ui/kit/dialog";
import { Input } from "@orkide/ui/kit/input";
import { Toggle } from "@orkide/ui/kit/toggle";
import type { DocumentTranslationInput } from "@orkide/validators/content";
import type { Media } from "@orkide/validators/media";
import { Placeholder } from "@tiptap/extensions";
import { Tiptap, useEditor, useTiptap, useTiptapState } from "@tiptap/react";
import type { Editor, JSONContent } from "@tiptap/react";
import {
  BetweenHorizontalEnd,
  BetweenVerticalEnd,
  Bold,
  Code,
  Code2,
  Columns3,
  Heading2,
  Heading3,
  Heading4,
  ImageIcon,
  Info,
  Italic,
  Link2,
  List,
  ListCollapse,
  ListOrdered,
  Quote,
  Redo2,
  Rows3,
  Strikethrough,
  Superscript,
  Table,
  Trash2,
  Undo2,
  Video,
} from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { ComponentType, FormEvent, ReactNode } from "react";

import { useAdmin } from "../context.tsx";

/** The editor's value: a translation's Tiptap document (derived from the validators). */
export type RichTextDocument = DocumentTranslationInput["content"];

const isDocument = (json: JSONContent): json is RichTextDocument =>
  json.type === "doc";

interface ToolbarState {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly strike: boolean;
  readonly code: boolean;
  readonly h2: boolean;
  readonly h3: boolean;
  readonly h4: boolean;
  readonly bulletList: boolean;
  readonly orderedList: boolean;
  readonly blockquote: boolean;
  readonly codeBlock: boolean;
  /** The current code block's language, `""` for plain text. */
  readonly codeLanguage: string;
  readonly link: boolean;
  readonly table: boolean;
  readonly callout: boolean;
  readonly calloutKind: string;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

const selectState = ({ editor }: { editor: Editor }): ToolbarState => ({
  blockquote: editor.isActive("blockquote"),
  bold: editor.isActive("bold"),
  bulletList: editor.isActive("bulletList"),
  callout: editor.isActive("callout"),
  calloutKind: String(editor.getAttributes("callout").kind ?? "note"),
  canRedo: editor.can().redo(),
  canUndo: editor.can().undo(),
  code: editor.isActive("code"),
  codeBlock: editor.isActive("codeBlock"),
  codeLanguage: String(editor.getAttributes("codeBlock").language ?? ""),
  h2: editor.isActive("heading", { level: 2 }),
  h3: editor.isActive("heading", { level: 3 }),
  h4: editor.isActive("heading", { level: 4 }),
  italic: editor.isActive("italic"),
  link: editor.isActive("link"),
  orderedList: editor.isActive("orderedList"),
  strike: editor.isActive("strike"),
  table: editor.isActive("table"),
});

const ToolButton = ({
  icon: Icon,
  label,
  pressed,
  onPress,
  disabled = false,
}: {
  readonly icon: ComponentType<{ className?: string }>;
  readonly label: string;
  readonly pressed?: boolean;
  readonly onPress: () => void;
  readonly disabled?: boolean;
}) => (
  <Toggle
    size="sm"
    aria-label={label}
    title={label}
    pressed={pressed ?? false}
    onPressedChange={onPress}
    disabled={disabled}
  >
    <Icon className="size-4" />
  </Toggle>
);

const LinkDialog = ({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) => {
  const { editor } = useTiptap();
  const { options } = useAdmin();
  const id = useId();
  const current = editor.getAttributes("link").href as string | undefined;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const href = String(
      new FormData(event.currentTarget).get("href") ?? ""
    ).trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    (href ? chain.setLink({ href }) : chain.unsetLink()).run();
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={m.admin_close({}, options)}>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{m.admin_editor_link({}, options)}</DialogTitle>
          </DialogHeader>
          <label htmlFor={id} className="sr-only">
            {m.admin_editor_link_prompt({}, options)}
          </label>
          <Input
            id={id}
            name="href"
            type="url"
            defaultValue={current ?? ""}
            placeholder="https://"
            autoFocus
          />
          <p className="text-xs text-muted-foreground">
            {m.admin_editor_link_prompt({}, options)}
          </p>
          <DialogFooter>
            <Button type="submit">{m.admin_save({}, options)}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/** A small form in a dialog that inserts something at the cursor, staying open on an error. */
const InsertDialog = ({
  title,
  open,
  onOpenChange,
  onInsert,
  children,
}: {
  readonly title: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Inserts, or returns why it cannot. */
  readonly onInsert: (form: FormData) => string | null;
  readonly children: ReactNode;
}) => {
  const { options } = useAdmin();
  const [error, setError] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = onInsert(new FormData(event.currentTarget));
    setError(problem);
    if (!problem) {
      onOpenChange(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={m.admin_close({}, options)}>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          {children}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit">{m.admin_editor_insert({}, options)}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/** A labelled text field of an insert dialog. */
const DialogField = ({
  name,
  label,
  type = "text",
}: {
  readonly name: string;
  readonly label: string;
  readonly type?: "text" | "url";
}) => {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="o-label">
        {label}
      </label>
      <Input id={id} name={name} type={type} required />
    </div>
  );
};

const Toolbar = ({
  onRequestImage,
}: {
  readonly onRequestImage?: () => Promise<Media | undefined>;
}) => {
  const { editor } = useTiptap();
  const { options } = useAdmin();
  const state = useTiptapState(selectState);
  const [linkOpen, setLinkOpen] = useState(false);
  const [footnoteOpen, setFootnoteOpen] = useState(false);
  const [embedOpen, setEmbedOpen] = useState(false);
  const run = () => editor.chain().focus();
  const calloutLabels: Record<CalloutKind, string> = {
    note: m.admin_editor_callout_note({}, options),
    warning: m.admin_editor_callout_warning({}, options),
  };

  const insertImage = async () => {
    const media = await onRequestImage?.();
    if (!media) {
      return;
    }
    run()
      .insertContent({
        attrs: {
          alt: media.alt,
          height: media.height,
          mediaId: media.id,
          src: `${media.url}?w=1280`,
          width: media.width,
        },
        type: "image",
      })
      .run();
  };

  return (
    <div
      role="toolbar"
      aria-label={m.admin_editor_toolbar({}, options)}
      className="sticky top-14 z-10 flex flex-wrap items-center gap-0.5 border-b border-line-2 bg-paper-2 p-1.5 lg:top-0"
    >
      <ToolButton
        icon={Bold}
        label={m.admin_editor_bold({}, options)}
        pressed={state.bold}
        onPress={() => run().toggleBold().run()}
      />
      <ToolButton
        icon={Italic}
        label={m.admin_editor_italic({}, options)}
        pressed={state.italic}
        onPress={() => run().toggleItalic().run()}
      />
      <ToolButton
        icon={Strikethrough}
        label={m.admin_editor_strike({}, options)}
        pressed={state.strike}
        onPress={() => run().toggleStrike().run()}
      />
      <ToolButton
        icon={Code}
        label={m.admin_editor_code({}, options)}
        pressed={state.code}
        onPress={() => run().toggleCode().run()}
      />
      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
      <ToolButton
        icon={Heading2}
        label={m.admin_editor_heading({ level: "2" }, options)}
        pressed={state.h2}
        onPress={() => run().toggleHeading({ level: 2 }).run()}
      />
      <ToolButton
        icon={Heading3}
        label={m.admin_editor_heading({ level: "3" }, options)}
        pressed={state.h3}
        onPress={() => run().toggleHeading({ level: 3 }).run()}
      />
      <ToolButton
        icon={Heading4}
        label={m.admin_editor_heading({ level: "4" }, options)}
        pressed={state.h4}
        onPress={() => run().toggleHeading({ level: 4 }).run()}
      />
      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
      <ToolButton
        icon={List}
        label={m.admin_editor_bullet_list({}, options)}
        pressed={state.bulletList}
        onPress={() => run().toggleBulletList().run()}
      />
      <ToolButton
        icon={ListOrdered}
        label={m.admin_editor_ordered_list({}, options)}
        pressed={state.orderedList}
        onPress={() => run().toggleOrderedList().run()}
      />
      <ToolButton
        icon={Quote}
        label={m.admin_editor_quote({}, options)}
        pressed={state.blockquote}
        onPress={() => run().toggleBlockquote().run()}
      />
      <ToolButton
        icon={Code2}
        label={m.admin_editor_code_block({}, options)}
        pressed={state.codeBlock}
        onPress={() => run().toggleCodeBlock().run()}
      />
      {state.codeBlock ? (
        <select
          aria-label={m.admin_editor_code_language({}, options)}
          value={state.codeLanguage}
          onChange={(event) =>
            run()
              .updateAttributes("codeBlock", {
                language: event.currentTarget.value || null,
              })
              .run()
          }
          className="o-input min-h-8 w-auto py-1 text-xs"
        >
          <option value="">{m.admin_editor_plain_text({}, options)}</option>
          {Object.entries(CODE_LANGUAGES).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      ) : null}
      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
      <ToolButton
        icon={Link2}
        label={m.admin_editor_link({}, options)}
        pressed={state.link}
        onPress={() => setLinkOpen(true)}
      />
      <ToolButton
        icon={Superscript}
        label={m.admin_editor_footnote({}, options)}
        onPress={() => setFootnoteOpen(true)}
      />
      {onRequestImage ? (
        <ToolButton
          icon={ImageIcon}
          label={m.admin_editor_image({}, options)}
          onPress={insertImage}
        />
      ) : null}
      <ToolButton
        icon={Video}
        label={m.admin_editor_embed({}, options)}
        onPress={() => setEmbedOpen(true)}
      />
      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
      <ToolButton
        icon={Info}
        label={m.admin_editor_callout({}, options)}
        pressed={state.callout}
        onPress={() => run().toggleWrap("callout", { kind: "note" }).run()}
      />
      {state.callout ? (
        <select
          aria-label={m.admin_editor_callout_kind({}, options)}
          value={state.calloutKind}
          onChange={(event) =>
            run()
              .updateAttributes("callout", { kind: event.currentTarget.value })
              .run()
          }
          className="o-input min-h-8 w-auto py-1 text-xs"
        >
          {CALLOUT_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {calloutLabels[kind]}
            </option>
          ))}
        </select>
      ) : null}
      <ToolButton
        icon={ListCollapse}
        label={m.admin_editor_details({}, options)}
        onPress={() =>
          run()
            .insertContent({
              content: [{ type: "detailsSummary" }, { type: "paragraph" }],
              type: "details",
            })
            .run()
        }
      />
      <ToolButton
        icon={Table}
        label={m.admin_editor_table({}, options)}
        pressed={state.table}
        disabled={state.table}
        onPress={() =>
          run().insertTable({ cols: 3, rows: 3, withHeaderRow: true }).run()
        }
      />
      {state.table ? (
        <>
          <ToolButton
            icon={BetweenHorizontalEnd}
            label={m.admin_editor_table_row({}, options)}
            onPress={() => run().addRowAfter().run()}
          />
          <ToolButton
            icon={BetweenVerticalEnd}
            label={m.admin_editor_table_column({}, options)}
            onPress={() => run().addColumnAfter().run()}
          />
          <ToolButton
            icon={Rows3}
            label={m.admin_editor_table_delete_row({}, options)}
            onPress={() => run().deleteRow().run()}
          />
          <ToolButton
            icon={Columns3}
            label={m.admin_editor_table_delete_column({}, options)}
            onPress={() => run().deleteColumn().run()}
          />
          <ToolButton
            icon={Trash2}
            label={m.admin_editor_table_delete({}, options)}
            onPress={() => run().deleteTable().run()}
          />
        </>
      ) : null}
      <span className="ml-auto flex">
        <ToolButton
          icon={Undo2}
          label={m.admin_editor_undo({}, options)}
          disabled={!state.canUndo}
          onPress={() => run().undo().run()}
        />
        <ToolButton
          icon={Redo2}
          label={m.admin_editor_redo({}, options)}
          disabled={!state.canRedo}
          onPress={() => run().redo().run()}
        />
      </span>
      <LinkDialog open={linkOpen} onOpenChange={setLinkOpen} />
      <InsertDialog
        title={m.admin_editor_footnote({}, options)}
        open={footnoteOpen}
        onOpenChange={setFootnoteOpen}
        onInsert={(form) => {
          const text = String(form.get("text") ?? "").trim();
          run().insertContent({ attrs: { text }, type: "footnote" }).run();
          return null;
        }}
      >
        <DialogField
          name="text"
          label={m.admin_editor_footnote_prompt({}, options)}
        />
      </InsertDialog>
      <InsertDialog
        title={m.admin_editor_embed({}, options)}
        open={embedOpen}
        onOpenChange={setEmbedOpen}
        onInsert={(form) => {
          const source = parseEmbedUrl(String(form.get("url") ?? ""));
          if (!source) {
            return m.admin_editor_embed_invalid({}, options);
          }
          const title = String(form.get("title") ?? "").trim();
          run()
            .insertContent({ attrs: { ...source, title }, type: "embed" })
            .run();
          return null;
        }}
      >
        <DialogField
          name="url"
          type="url"
          label={m.admin_editor_embed_url({}, options)}
        />
        <DialogField
          name="title"
          label={m.admin_editor_embed_title({}, options)}
        />
      </InsertDialog>
    </div>
  );
};

/**
 * Rich-text editor (Tiptap, Composable API: the toolbar reads the editor from context).
 * It uses the exact `contentExtensions` the server renders with, so whatever the editor can
 * produce, the site can publish — and nothing else.
 */
export const RichTextEditor = ({
  value,
  onChange,
  onRequestImage,
  labelledBy,
  editable = true,
}: {
  readonly value: RichTextDocument;
  readonly onChange: (document: RichTextDocument) => void;
  readonly onRequestImage?: () => Promise<Media | undefined>;
  readonly labelledBy?: string;
  /** Read-only when false: no toolbar, no edits (the user lacks write permission). */
  readonly editable?: boolean;
}) => {
  const { options } = useAdmin();
  const editor = useEditor({
    content: value,
    editable,
    editorProps: {
      attributes: {
        "aria-labelledby": labelledBy ?? "",
        "aria-multiline": "true",
        "aria-readonly": String(!editable),
        class: "prose-orkide min-h-80 px-6 py-5 outline-none",
        role: "textbox",
      },
    },
    extensions: [
      ...contentExtensions,
      Placeholder.configure({
        placeholder: m.admin_editor_placeholder({}, options),
      }),
    ],
    // The hashed CSP (ADR-015) refuses Tiptap's injected <style>, so its rules never applied.
    injectCSS: false,
    onUpdate: ({ editor: current }) => {
      const json = current.getJSON();
      if (isDocument(json)) {
        onChange(json);
      }
    },
  });

  // `useEditor` re-applies options on re-render but deliberately keeps the editor's current
  // `editable` state, so changes to the prop must be pushed explicitly (without an update event).
  useEffect(() => {
    if (editor.isEditable !== editable) {
      editor.setEditable(editable, false);
    }
  }, [editor, editable]);

  return (
    <div className="o-card focus-within:ring-2 focus-within:ring-focus">
      <Tiptap editor={editor}>
        {editable ? <Toolbar onRequestImage={onRequestImage} /> : null}
        <Tiptap.Content />
      </Tiptap>
    </div>
  );
};
