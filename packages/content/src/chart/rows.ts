import { escapeHtml } from "../extensions.ts";
import {
  anchorAt,
  formatNumber,
  formatShare,
  limitText,
  marks,
  pileOf,
  round,
  scaleOf,
  shape,
  text,
  upright,
  valuesOf,
} from "./draw.ts";
import type { Panel, Row } from "./draw.ts";

/** Drawn sizes, in pixels. */
const BAR = { gap: 2, group: 14, only: 20, pad: 6 } as const;
const DOTS = { apart: 13, height: 38, most: 26 } as const;
const METER = { height: 24, thick: 10 } as const;
const SPARK = { height: 44, pad: 8 } as const;
/** What stands for a row without a single value. */
const NONE = "–";
/** Dots closer than this share of the scale are set one above the other, so both show. */
const CLOSE = 5;
/** A stack's part narrower than this share of the scale has no room for its shape. */
const ROOM = 8;

/** Values written with more than this take a wider margin (`chart-long`). */
const MAX_DIGITS = 5;

/** What rows on one scale share: the scale, its grid behind the marks, the limit over them. */
interface Ground {
  readonly cap: string;
  readonly grid: string;
  readonly scale: ReturnType<typeof scaleOf>;
}

const bars = (panel: Panel, row: Row, { cap, scale }: Ground) => {
  const { at, zero } = scale;
  const { series } = panel;
  const many = series.length > 1;
  const thick = many ? BAR.group : BAR.only;
  const drawn: string[] = [];
  const words: string[] = [];
  for (const { series: each, text: written, value } of valuesOf(panel, row)) {
    const y = BAR.pad + series.indexOf(each) * (thick + BAR.gap);
    const middle = y + thick / 2;
    const end = at(value);
    const side = value < 0 ? -1 : 1;
    const s = each.index;
    drawn.push(
      `<rect class="chart-bar s${each.look + 1}" data-s="${s}" x="${Math.min(zero, end)}%" y="${y}" width="${round(Math.abs(end - zero))}%" height="${thick}" fill="currentColor"/>`
    );
    words.push(
      many ? shape(each, end, middle, { nudge: side * 12 }) : "",
      text(written, end, middle, {
        anchor: side < 0 ? "end" : "start",
        dx: side * (many ? 24 : 8),
        more: ` data-s="${s}"`,
      })
    );
  }
  const height =
    series.length * thick + (series.length - 1) * BAR.gap + BAR.pad * 2;
  return marks(
    height,
    drawn.join("") +
      upright("chart-base", zero) +
      cap +
      (words.length > 0
        ? words.join("")
        : text(NONE, zero, height / 2, { dx: 8 }))
  );
};

const pile = (panel: Panel, row: Row, { cap, grid, scale }: Ground) => {
  const { at } = scale;
  const { chart, locale, series } = panel;
  const middle = BAR.pad + BAR.only / 2;
  const parts = pileOf(panel, row);
  const drawn = parts.map(({ end, series: each, start }) => {
    const x = at(start);
    const width = round(at(end) - x);
    const gap = `<line class="chart-gap" x1="${x}%" x2="${x}%" y1="${BAR.pad}" y2="${BAR.pad + BAR.only}" stroke="Canvas" stroke-width="2"/>`;
    return width > 0
      ? `<rect class="chart-bar s${each.look + 1}" data-s="${each.index}" x="${x}%" y="${BAR.pad}" width="${width}%" height="${BAR.only}" fill="currentColor"/>${start > 0 ? gap : ""}${width >= ROOM ? `<g class="chart-inside">${shape(each, round(x + width / 2), middle, { fill: "Canvas" })}</g>` : ""}`
      : "";
  });
  const end = parts.at(-1)?.end ?? 0;
  const decimals = Math.max(
    ...series.map((each) => row.decimals[each.index] ?? 0)
  );
  const total =
    chart.stack === "share"
      ? ""
      : text(
          valuesOf(panel, row).length > 0
            ? formatNumber(end, locale, decimals)
            : NONE,
          at(end),
          middle,
          {
            dx: 8,
            more: " data-all",
          }
        );
  return marks(BAR.only + BAR.pad * 2, grid + drawn.join("") + cap + total);
};

const dots = (panel: Panel, row: Row, { cap, grid, scale }: Ground) => {
  const { at } = scale;
  const middle = DOTS.height / 2;
  const sorted = valuesOf(panel, row).toSorted((a, b) => a.value - b.value);
  const [low] = sorted;
  const high = sorted.at(-1);
  if (!(low && high)) {
    return marks(DOTS.height, grid + cap);
  }
  const groups: (typeof sorted)[] = [];
  for (const each of sorted) {
    const group = groups.at(-1);
    const last = group?.at(-1);
    if (group && last && at(each.value) - at(last.value) < CLOSE) {
      group.push(each);
    } else {
      groups.push([each]);
    }
  }
  const drawn = groups.flatMap((group) => {
    const apart = Math.min(DOTS.apart, DOTS.most / (group.length - 1 || 1));
    return group
      .toSorted((a, b) => a.series.index - b.series.index)
      .map((each, place) =>
        shape(
          each.series,
          at(each.value),
          round(middle + (place - (group.length - 1) / 2) * apart)
        )
      );
  });
  const same = low.value === high.value;
  const link = same
    ? ""
    : `<line class="chart-link" data-all x1="${at(low.value)}%" x2="${at(high.value)}%" y1="${middle}" y2="${middle}" stroke="currentColor" stroke-opacity=".45" stroke-width="2"/>`;
  const left = same
    ? ""
    : text(low.text, at(low.value), middle, {
        anchor: "end",
        dx: -14,
        more: ` data-s="${low.series.index}"`,
      });
  const right = text(high.text, at(high.value), middle, {
    dx: 14,
    more: same ? "" : ` data-s="${high.series.index}"`,
  });
  return marks(DOTS.height, grid + link + cap + drawn.join("") + left + right);
};

/** A row's share of its goal: the second column, or 100. */
const meter = (panel: Panel, row: Row) => {
  const [value = null, goal = null] = row.values;
  const [first = 0, second = 0] = row.decimals;
  const share = ((value ?? 0) / (goal ?? 100)) * 100;
  const middle = METER.height / 2;
  const y = middle - METER.thick / 2;
  const track = (name: string, width: number, opacity: string) =>
    `<rect class="${name}" y="${y}" width="${width}%" height="${METER.thick}" fill="currentColor"${opacity}/>`;
  const own = value === null ? NONE : formatNumber(value, panel.locale, first);
  // Against 100, a value is a percentage; against a goal of its own, both are named.
  const words =
    goal === null && value !== null
      ? formatShare(share, panel.locale, first)
      : `${own}${goal === null ? "" : ` / ${formatNumber(goal, panel.locale, second)}`}`;
  return marks(
    METER.height,
    `${track("chart-track", 100, ' fill-opacity=".15"')}${track("chart-bar s1", round(Math.min(share, 100)), "")}${text(words, 100, middle, { dx: 10 })}`
  );
};

/** A small line on a scale of its own, over the row's values, that ends in the last of them. */
const spark = (panel: Panel, row: Row) => {
  const values = valuesOf(panel, row);
  const numbers = values.map(({ value }) => value);
  const low = Math.min(...numbers);
  const spread = Math.max(...numbers) - low;
  const inner = SPARK.height - SPARK.pad * 2;
  const last = values.at(-1);
  const steps = panel.series.length - 1;
  const points = values.map(({ series: { index }, value }) => ({
    x: round((index / steps) * 100),
    y: round(spread === 0 ? 50 : 100 - ((value - low) / spread) * 100),
  }));
  const end = points.at(-1);
  if (!(last && end)) {
    return marks(SPARK.height, text(NONE, 0, SPARK.height / 2));
  }
  const y = SPARK.pad + (end.y / 100) * inner;
  // A missing moment leaves a gap: the next point starts a line of its own.
  const d = points
    .map((point, index) => {
      const before = values[index - 1]?.series.index;
      const joined = before === (values[index]?.series.index ?? 0) - 1;
      // `h0` makes a point that stands alone a dot.
      return joined ? `L${point.x} ${point.y}` : `M${point.x} ${point.y}h0`;
    })
    .join("");
  return marks(
    SPARK.height,
    `<svg y="${SPARK.pad}" width="100%" height="${inner}" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible"><path class="chart-line s1" d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>${shape({ index: 0, look: 0 }, end.x, round(y))}${text(last.text, end.x, round(y), { dx: 14 })}`
  );
};

/** A line of numbers or words over or under the rows. */
const axisLine = (inside: string) =>
  `<div class="chart-row chart-axis"><span class="chart-label"></span>${marks(24, inside)}</div>`;

/** A chart whose rows lie one under the other: bars, dots, meters or sparks. */
export const drawRows = (panel: Panel): string => {
  const { chart } = panel;
  const { limit, type } = chart;
  const scale = scaleOf(panel);
  const cap = limit ? upright("chart-limit", scale.at(limit.value)) : "";
  const grid = scale.ticks
    .map(({ value }) =>
      upright(value === 0 ? "chart-base" : "chart-grid", scale.at(value))
    )
    .join("");
  const ground = { cap, grid, scale };
  const draw = (row: Row) => {
    if (type === "meters") {
      return meter(panel, row);
    }
    if (type === "sparks") {
      return spark(panel, row);
    }
    if (type === "dots") {
      return dots(panel, row, ground);
    }
    return chart.stack === "no"
      ? bars(panel, row, ground)
      : pile(panel, row, ground);
  };
  const body = chart.rows
    .map(
      (row, index) =>
        `<div class="chart-row" data-i="${index}"><span class="chart-label">${escapeHtml(row.label)}</span>${draw(row)}</div>`
    )
    .join("");
  const top = limit
    ? axisLine(
        text(limitText(panel), scale.at(limit.value), 12, {
          anchor: anchorAt(scale.at(limit.value)),
          name: "chart-tick",
        })
      )
    : "";
  // Bars, meters and sparks carry their values, so they need no axis.
  const axis =
    type === "dots" || chart.stack !== "no"
      ? axisLine(
          scale.ticks
            .map(({ text: words, value }) =>
              text(words, scale.at(value), 12, {
                anchor: "middle",
                name: "chart-tick",
              })
            )
            .join("")
        )
      : "";
  const signed = scale.from < 0 && type !== "sparks" ? " chart-signed" : "";
  // Values of many digits need more room past the marks' ends.
  const longest = Math.max(
    ...chart.rows.flatMap((row) =>
      valuesOf(panel, row).map((each) => each.text.length)
    )
  );
  const long = longest > MAX_DIGITS && type !== "sparks" ? " chart-long" : "";
  return `<div class="chart-plot chart-rows${signed}${long}">${top}${body}${axis}</div>`;
};
