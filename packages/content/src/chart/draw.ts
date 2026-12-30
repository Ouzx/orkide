import { escapeHtml } from "../extensions.ts";
import { reachOf } from "./parse.ts";
import type { Chart } from "./parse.ts";

/**
 * What every form of chart is drawn with. Everything across is a percentage of the plot; everything
 * down, and every letter, is in CSS pixels, so a chart fits any column and its text never shrinks.
 */

/** Each series has a shape as well as a colour: circle, square, triangle, diamond. */
export const SHAPES = [
  "M-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0z",
  "M-5.5-5.5h11v11h-11z",
  "M0-7L7 5.5H-7z",
  "M0-7.5L7.5 0L0 7.5L-7.5 0z",
] as const;

/** A series and the colour and shape it wears (0 to 3). */
export type Series = Chart["series"][number] & { readonly look: number };

/** What one panel draws: the chart, some or all of its series, and the reader's language. */
export interface Panel {
  readonly chart: Chart;
  readonly locale: string;
  readonly series: readonly Series[];
}

export type Row = Chart["rows"][number];

export const attribute = (text: string) =>
  escapeHtml(text).replaceAll('"', "&quot;");

export const round = (value: number) => Math.round(value * 100) / 100;

/** Number formats by what they were asked for: making one costs far more CPU than using it. */
const formats = new Map<string, Intl.NumberFormat>();

const format = (
  value: number,
  locale: string,
  options: Intl.NumberFormatOptions
) => {
  const key = `${locale} ${JSON.stringify(options)}`;
  const kept = formats.get(key) ?? new Intl.NumberFormat(locale, options);
  formats.set(key, kept);
  return kept.format(value);
};

export const formatNumber = (value: number, locale: string, decimals: number) =>
  format(value, locale, {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  });

export const formatShare = (percent: number, locale: string, decimals = 0) =>
  format(percent / 100, locale, {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
    style: "percent",
  });

/** Round steps (1, 2, 2.5 or 5 of a power of ten) over the values, 0 included, or over the range. */
export const scaleOf = ({ chart, locale, series }: Panel, compact = 10_000) => {
  const share = chart.stack === "share";
  const range = share ? { from: 0, to: 100 } : chart.range;
  const own = (line: boolean) =>
    series.flatMap((each) => (each.line === line ? [each.index] : []));
  const stacked = chart.stack === "yes";
  const values = [
    ...reachOf(chart.rows, own(false), stacked),
    ...reachOf(chart.rows, own(true), stacked && chart.type === "lines"),
    ...(chart.limit ? [chart.limit.value] : []),
  ];
  const low = range?.from ?? Math.min(0, ...values);
  const high = range?.to ?? Math.max(0, ...values);
  const raw = (high - low || 1) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step =
    ([1, 2, 2.5, 5].find((each) => each * power >= raw * 0.999) ?? 10) * power;
  const from = range?.from ?? Math.floor(low / step) * step;
  const to =
    range?.to ?? (Math.ceil(high / step) * step || (low < 0 ? 0 : step));
  const first = Math.ceil(from / step);
  const steps = Array.from(
    { length: Math.floor(to / step + 1e-9) - first + 1 },
    (_, index) => Number(((first + index) * step).toPrecision(12))
  );
  // 12K instead of 12,000, but only where that is every number whole.
  const short =
    Math.max(Math.abs(from), Math.abs(to)) >= compact &&
    steps.every((value) => Number(value.toPrecision(3)) === value);
  const write = (value: number) =>
    share
      ? formatShare(value, locale)
      : format(
          value,
          locale,
          short
            ? { maximumSignificantDigits: 3, notation: "compact" }
            : { maximumFractionDigits: 12 }
        );
  return {
    /** Where a value sits across (or up) the plot, in percent. */
    at: (value: number) => round(((value - from) / (to - from)) * 100),
    from,
    ticks: steps.map((value) => ({ text: write(value), value })),
    /** The baseline's place: 0, or the end of the range nearest to it. */
    zero: round(((Math.min(Math.max(0, from), to) - from) / (to - from)) * 100),
  };
};

/** Each series' value in a row, gaps left out, with its text. */
export const valuesOf = ({ locale, series }: Panel, row: Row) =>
  series.flatMap((each) => {
    const value = row.values[each.index] ?? null;
    return value === null
      ? []
      : [
          {
            series: each,
            text: formatNumber(value, locale, row.decimals[each.index] ?? 0),
            value,
          },
        ];
  });

/** A row's stacked values as the stretch each covers, in values or in shares of 100. */
export const pileOf = ({ chart, series }: Panel, row: Row) => {
  const values = series.map((each) => row.values[each.index] ?? 0);
  const total = values.reduce((sum, value) => sum + value, 0);
  const scale = chart.stack === "share" ? 100 / total : 1;
  let end = 0;
  return series.map((each, index) => {
    const start = end;
    end = Number((end + (values[index] ?? 0) * scale).toPrecision(12));
    return { end, series: each, start };
  });
};

/** A series' shape at a place in the plot; its middle is the value. */
export const shape = (
  { index, look }: Pick<Series, "index" | "look">,
  x: number,
  y: number,
  { fill = "currentColor", nudge = 0 } = {}
) =>
  `<svg x="${x}%" y="${y}" overflow="visible" data-s="${index}"><path class="chart-shape s${look + 1}" d="${SHAPES[look]}" fill="${fill}"${nudge ? ` transform="translate(${nudge})"` : ""}/></svg>`;

/** A shape by itself, for a legend. */
export const swatch = (look: number) =>
  `<svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true" focusable="false"><path class="chart-shape s${look + 1}" d="${SHAPES[look]}" fill="currentColor"/></svg>`;

/** Text in the plot, centred on its line; `more` is further attributes. */
export const text = (
  words: string,
  x: number,
  y: number,
  { anchor = "start", dx = 0, name = "chart-value", more = "" } = {}
) =>
  `<text class="${name}" x="${x}%" y="${y}" dx="${dx}" dy=".35em" text-anchor="${anchor}" font-size="14" fill="currentColor"${more}>${escapeHtml(words)}</text>`;

/** The end of a text that keeps it inside the plot. */
export const anchorAt = (x: number) => {
  if (x < 15) {
    return "start";
  }
  return x > 85 ? "end" : "middle";
};

export const limitText = ({ chart: { limit }, locale }: Panel) =>
  limit
    ? `${limit.name} ${formatNumber(limit.value, locale, limit.decimals)}`
    : "";

/** A rule across the plot's height, or its width. */
export const upright = (name: string, x: number) =>
  `<line class="${name}" x1="${x}%" x2="${x}%" y1="0" y2="100%" stroke="currentColor" stroke-opacity=".25"/>`;
export const level = (name: string, y: number) =>
  `<line class="${name}" x1="0" x2="100%" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".25"/>`;

export const marks = (height: number, inside: string) =>
  `<svg class="chart-marks" width="100%" height="${height}" overflow="visible" aria-hidden="true" focusable="false">${inside}</svg>`;
