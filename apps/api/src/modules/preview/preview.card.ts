import type { Locale } from "@orkide/i18n";
import { m } from "@orkide/i18n/messages";
import { tokens } from "@orkide/ui/tokens/tokens";

/**
 * The link-preview card: the 1200×630 image a post or project shows when it is shared (ADR-047).
 * This file is the one a product replaces to draw its own card from the same inputs; the job that
 * loads the inputs, renders the card with the Images binding and stores it stays as it is.
 *
 * A card is data, not pixels: a base image and the layers drawn over it, in order. Paths are on
 * the site (`apps/web/public`), so fonts and artwork are the site's own files, never fetched from a
 * third party. Whatever changes the returned card (code, inputs) draws a new image; a change to a
 * base or font file needs a new file name, since the card only holds its path.
 */
export interface CardInput {
  readonly kind: "post" | "project";
  readonly locale: Locale;
  readonly title: string;
  readonly summary: string;
  /** The post's category in this locale; `null` for projects and uncategorized posts. */
  readonly category: string | null;
  /** ISO publication date. */
  readonly date: string | null;
  readonly readingTimeMinutes: number;
  /** Root-relative URL of the document's own picture (its cover; a product may pass a logo). */
  readonly image: string | null;
}

/** Offsets in pixels from the card's edges; an axis without one is centred. */
interface Place {
  readonly top?: number;
  readonly left?: number;
  readonly right?: number;
  readonly bottom?: number;
}

export type Layer = Place &
  (
    | {
        readonly text: string;
        /** Root-relative path of a TrueType, OpenType or WOFF font. */
        readonly font: string;
        readonly size: number;
        readonly color: string;
      }
    | {
        /** Root-relative URL of an image, drawn at most `width` × `height` (aspect kept). */
        readonly image: string;
        readonly width: number;
        readonly height: number;
        readonly opacity?: number;
      }
  );

export interface Card {
  /** Root-relative path of a 1200×630 image the layers are drawn on. */
  readonly base: string;
  readonly layers: readonly Layer[];
}

const { blue } = tokens.color;

/** Drawn by `pnpm --filter @orkide/web brand`: the sheet, its frame, the stack and a title block. */
const BASE = "/media/og-card.png";
const LETTERING = "/fonts/archivo-condensed-800.ttf";
const MONO = "/fonts/chivo-mono-600.ttf";

/** Left edge of the text column and its width (the stack drawing fills the right). */
const LEFT = 84;
const COLUMN = 640;
/** The title block's rows and the left edges of its cells (see the brand script). */
const BLOCK_LABELS = 480;
const BLOCK_VALUES = 508;
const PROJECT_CELL = 162;
const DATE_CELL = 362;
const DRAWING_CELL = 562;

/**
 * Approximate advance of an uppercase glyph in the lettering font, in ems. Close enough to wrap a
 * title by: the column leaves room for the error.
 */
const advance = (char: string): number => {
  if (char === " ") {
    return 0.13;
  }
  if (".,:;'’!-/Iİ1".includes(char)) {
    return 0.27;
  }
  return "MW@%—".includes(char) ? 0.73 : 0.53;
};

const measure = (text: string, size: number) =>
  [...text].reduce((width, char) => width + advance(char) * size, 0);

/** Breaks `text` into lines of at most `width` pixels (a longer word gets a line of its own). */
const wrap = (text: string, size: number, width: number) => {
  const lines: string[] = [];
  for (const word of text.split(/\s+/u).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && measure(`${last} ${word}`, size) <= width) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else {
      lines.push(word);
    }
  }
  return lines;
};

/** Keeps the first `max` lines, ending the last with an ellipsis when some were cut. */
const clamp = (lines: string[], max: number, size: number, width: number) => {
  if (lines.length <= max) {
    return lines;
  }
  let end = lines[max - 1] ?? "";
  while (end.length > 0 && measure(`${end}…`, size) > width) {
    end = end.slice(0, -1).trimEnd();
  }
  return [...lines.slice(0, max - 1), `${end}…`];
};

/** Orkide's card: section, category and length; the title in large lettering; a title block. */
export const drawCard = (input: CardInput): Card => {
  const options = { locale: input.locale };
  const upper = (text: string) => text.toLocaleUpperCase(input.locale);
  const mono = (
    text: string,
    left: number,
    top: number,
    size: number,
    color: string
  ): Layer => ({ color, font: MONO, left, size, text: upper(text), top });

  // The run head: the section in redline, then the category and the length. Chivo Mono advances
  // 0.6 em per character, so each part starts a space after the one before it ends (a layer's own
  // leading space would be trimmed with the rest of its empty edges).
  const head = [
    input.kind === "post"
      ? m.blog_title({}, options)
      : m.portfolio_title({}, options),
    input.category,
    m.blog_reading_time(
      { minutes: input.readingTimeMinutes.toString() },
      options
    ),
  ]
    .filter((part): part is string => Boolean(part))
    .map((part, index) => (index === 0 ? part : `· ${part}`));
  let headLeft = LEFT;
  const runHead = head.map((part, index) => {
    const layer = mono(
      part,
      headLeft,
      92,
      22,
      index === 0 ? blue["mark-ink"] : blue["ink-2"]
    );
    headLeft += (part.length + 1) * 0.6 * 22;
    return layer;
  });

  // Three lines at the large size; a long title steps down and gets a fourth.
  const heading = upper(input.title);
  const large = wrap(heading, 76, COLUMN);
  const size = large.length <= 3 ? 76 : 60;
  const lines =
    size === 76 ? large : clamp(wrap(heading, size, COLUMN), 4, size, COLUMN);

  // The drawing number, as the site prints it: D-261201 is the detail sheet of 1 December 2026.
  const day = input.date?.slice(2, 10).replaceAll("-", "") ?? "000000";
  return {
    base: BASE,
    layers: [
      ...runHead,
      ...lines.map((text, index) => ({
        color: blue.ink,
        font: LETTERING,
        left: LEFT,
        size,
        text,
        top: 140 + index * Math.round(size * 0.95),
      })),
      mono(
        m.tb_project({}, options),
        PROJECT_CELL,
        BLOCK_LABELS,
        13,
        blue["ink-2"]
      ),
      mono(m.tb_date({}, options), DATE_CELL, BLOCK_LABELS, 13, blue["ink-2"]),
      mono(
        m.tb_drawing({}, options),
        DRAWING_CELL,
        BLOCK_LABELS,
        13,
        blue["ink-2"]
      ),
      ...(input.date
        ? [
            mono(
              new Intl.DateTimeFormat(input.locale, {
                dateStyle: "medium",
              }).format(new Date(input.date)),
              DATE_CELL,
              BLOCK_VALUES,
              22,
              blue.ink
            ),
          ]
        : []),
      mono(
        `${input.kind === "post" ? "D" : "P"}-${day}`,
        DRAWING_CELL,
        BLOCK_VALUES,
        22,
        blue["mark-ink"]
      ),
    ],
  };
};
