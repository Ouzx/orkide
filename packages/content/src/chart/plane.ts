import {
  formatNumber,
  level,
  limitText,
  marks,
  pileOf,
  round,
  scaleOf,
  shape,
  text,
} from "./draw.ts";
import type { Panel, Series } from "./draw.ts";

/** Drawn sizes, in pixels: `band` and `low` are more room for a band's name and values under 0. The scale's numbers take a share of the width, on the left. */
const PLANE = {
  band: 18,
  head: 16,
  height: 200,
  line: 16,
  low: 18,
} as const;
const GUTTER = 13;
/** About a letter's width at the axis's size, and the widths the names below are fitted to. */
const LETTER = 6.6;
const FITTED = { narrow: 240, wide: 400 } as const;
/** A line with more points than this gets marks on some of them only. */
const MAX_MARKS = 12;
/** Columns take this much of their row's place, and are at most this wide, in percent. */
const COLUMN = { fill: 0.72, most: 8 } as const;
/** The least width (percent) and height (pixels) a column needs to hold a shape. */
const ROOM = { height: 16, width: 4.5 } as const;
/** Up to this many rows each keep their name, on two or three lines if need be. */
const ALL_NAMED = 8;
const MAX_LINES = 3;

interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * The path from the first point on, straight or curved. The curve is monotone (Fritsch and Carlson):
 * it never swings past the measured points, so it shows no value that isn't there.
 */
const course = (points: readonly Point[], smooth: boolean) => {
  if (!smooth) {
    return points
      .slice(1)
      .map(({ x, y }) => `L${x} ${y}`)
      .join("");
  }
  const slope = points.slice(1).map((point, index) => {
    const from = points[index] ?? point;
    return (point.y - from.y) / (point.x - from.x || 1);
  });
  const tangent = points.map((_, index) => {
    const before = slope[index - 1] ?? slope[index] ?? 0;
    const after = slope[index] ?? before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return points
    .slice(1)
    .map((point, index) => {
      const from = points[index] ?? point;
      const third = (point.x - from.x) / 3;
      const out = round(from.y + (tangent[index] ?? 0) * third);
      const into = round(point.y - (tangent[index + 1] ?? 0) * third);
      return `C${round(from.x + third)} ${out} ${round(point.x - third)} ${into} ${point.x} ${point.y}`;
    })
    .join("");
};

const start = (point: Point | undefined) => `${point?.x ?? 0} ${point?.y ?? 0}`;

const sizeOf = (lines: readonly string[]) =>
  Math.max(0, ...lines.map((line) => line.length)) * LETTER;

/** A name on as many lines as its place needs; a word is never broken. */
const wrap = (name: string, width: number) => {
  const lines: string[] = [];
  for (const word of name.split(" ")) {
    const line = [...lines.slice(-1), word].join(" ");
    if (lines.length > 0 && line.length * LETTER <= width) {
      lines[lines.length - 1] = line;
    } else {
      lines.push(word);
    }
  }
  return lines;
};

/**
 * The names under the plane at a width: all of them, wrapped, where that fits; or every second,
 * third… of a long series.
 */
const fitted = (
  { chart: { rows } }: Panel,
  places: readonly number[],
  width: number
) => {
  const fits = (names: readonly string[][], step: number) => {
    let edge = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < names.length; index += step) {
      const size = sizeOf(names[index] ?? []);
      const middle = ((places[index] ?? 0) / 100) * width;
      const left = Math.min(Math.max(middle - size / 2, 0), width - size);
      if (left < edge) {
        return false;
      }
      edge = left + size + 5;
    }
    return true;
  };
  if (rows.length <= ALL_NAMED) {
    const slot = width / rows.length - 5;
    const names = rows.map(({ label }) => wrap(label, slot));
    if (names.every((lines) => lines.length <= MAX_LINES) && fits(names, 1)) {
      return { all: true, names, step: 1 };
    }
  }
  const names = rows.map(({ label }) => [label]);
  let step = 1;
  while (step < rows.length && !fits(names, step)) {
    step += 1;
  }
  return { all: step === 1, names, step };
};

/** A chart that stands on its baseline: columns, lines, or both on one scale. */
export const drawPlane = (panel: Panel): string => {
  const { chart, locale, series } = panel;
  const { band, limit, rows, smooth, stack } = chart;
  const scale = scaleOf(panel, 1000);
  const { at } = scale;
  const head = PLANE.head + (band ? PLANE.band : 0);
  const bottom = head + PLANE.height;
  const down = (value: number) =>
    round(head + (1 - at(value) / 100) * PLANE.height);
  const base = round(head + (1 - scale.zero / 100) * PLANE.height);
  const slot = 100 / rows.length;
  const standing = chart.type === "columns";
  const places = rows.map((_, index) =>
    round(
      standing
        ? (index + 0.5) * slot
        : (chart.places?.[index] ?? (index / (rows.length - 1)) * 100)
    )
  );
  const placeOf = (index: number) => places[index] ?? 0;

  const between = (one: number, other: number) =>
    (placeOf(one) + (places[other] ?? placeOf(one))) / 2;
  /* The stretch of rows a band shades, half a row past its first and last on a plane of lines. */
  const shade = () => {
    if (!band) {
      return "";
    }
    const from = standing
      ? band.from * slot
      : between(band.from, band.from - 1);
    const to = standing ? (band.to + 1) * slot : between(band.to, band.to + 1);
    const middle = round((from + to) / 2);
    let anchor = "middle";
    if (middle < 25 || middle > 75) {
      anchor = middle < 25 ? "start" : "end";
    }
    const edge = { end: to, middle, start: from }[anchor] ?? middle;
    return `<rect class="chart-shade" x="${round(from)}%" y="${head}" width="${round(to - from)}%" height="${PLANE.height}" fill="currentColor" fill-opacity=".1"/>${text(band.name, round(edge), 6, { anchor, name: "chart-tick" })}`;
  };

  const levels = scale.ticks
    .map(
      ({ text: words, value }) =>
        level(value === 0 ? "chart-base" : "chart-grid", down(value)) +
        text(words, 0, down(value), {
          anchor: "end",
          dx: -8,
          name: "chart-tick",
        })
    )
    .join("");

  const stackOf = (among: readonly Series[]) =>
    rows.map((row) => pileOf({ ...panel, series: among }, row));

  const columns = series.filter((each) => !each.line);
  const piles = stack !== "no" && standing ? stackOf(columns) : undefined;
  const wide = round(
    Math.min(
      (slot * COLUMN.fill) / (piles ? 1 : columns.length || 1),
      COLUMN.most
    )
  );
  const column = (each: Series, x: number, from: number, to: number) =>
    `<rect class="chart-bar s${each.look + 1}" data-s="${each.index}" x="${round(x)}%" y="${Math.min(from, to)}" width="${wide}%" height="${round(Math.abs(from - to))}" fill="currentColor"/>`;
  // A single series of columns carries its values where they fit a phone.
  const valued =
    series.length === 1 &&
    rows.every(
      (row) =>
        sizeOf([
          formatNumber(row.values[0] ?? 0, locale, row.decimals[0] ?? 0),
        ]) <=
        (slot / 100) * FITTED.narrow
    );
  const drawColumns = rows.map((row, index) => {
    if (piles) {
      const x = placeOf(index) - wide / 2;
      return (piles[index] ?? [])
        .map(({ end, series: each, start: begin }) => {
          const from = down(begin);
          const to = down(end);
          const gap =
            begin > 0
              ? `<line class="chart-gap" x1="${round(x)}%" x2="${round(x + wide)}%" y1="${from}" y2="${from}" stroke="Canvas" stroke-width="2"/>`
              : "";
          const mark =
            wide >= ROOM.width && from - to >= ROOM.height
              ? `<g class="chart-inside">${shape(each, placeOf(index), round((from + to) / 2), { fill: "Canvas" })}</g>`
              : "";
          return from > to ? column(each, x, from, to) + gap + mark : "";
        })
        .join("");
    }
    return columns
      .map((each, place) => {
        const value = row.values[each.index] ?? null;
        if (value === null) {
          return "";
        }
        const x = placeOf(index) + (place - columns.length / 2) * wide;
        const middle = round(x + wide / 2);
        const tip = down(value) + (value < 0 ? 11 : -11);

        const mark = valued
          ? text(
              formatNumber(value, locale, row.decimals[each.index] ?? 0),
              middle,
              tip,
              {
                anchor: "middle",
              }
            )
          : "";
        const key =
          series.length > 1 && wide >= ROOM.width
            ? shape(each, middle, tip)
            : "";
        return `${column(each, x, base, down(value))}${mark}${key}`;
      })
      .join("");
  });

  const up = (value: number) => round(100 - at(value));
  const rising = series.filter((each) => each.line);
  const heaps = stack !== "no" && !standing ? stackOf(rising) : undefined;
  const drawn = rising.map((each, order) => {
    const look = `s${each.look + 1}`;
    // The line's unbroken stretches: a missing value leaves a gap.
    const runs: Point[][] = [[]];
    for (const [index, row] of rows.entries()) {
      const value = heaps
        ? heaps[index]?.[order]?.end
        : (row.values[each.index] ?? undefined);
      if (value === undefined) {
        runs.push([]);
      } else {
        runs.at(-1)?.push({ x: placeOf(index), y: up(value) });
      }
    }
    const lines = runs.filter((run) => run.length > 0);
    const path = lines
      .map((run) => `M${start(run[0])}${course(run, smooth)}`)
      .join("");
    const under = (run: readonly Point[]) => {
      const floor = run.map(({ x }, index) => ({
        x,
        y: heaps
          ? up(heaps[index]?.[order]?.start ?? 0)
          : round(100 - scale.zero),
      }));
      const back = floor.toReversed();
      return `M${start(run[0])}${course(run, smooth)}L${start(back[0])}${course(back, smooth)}Z`;
    };
    const area =
      heaps || chart.area
        ? `<path class="${heaps ? "chart-heap" : "chart-area"} ${look}" data-s="${each.index}" d="${lines.map(under).join("")}" fill="currentColor" fill-opacity="${heaps ? ".5" : ".1"}"/>`
        : "";
    const every = Math.ceil(rows.length / MAX_MARKS);
    const points = lines
      .flatMap((run) =>
        run.map(({ x, y }, index) => {
          // On some points only in a long series, but always on one that stands alone.
          const row = places.indexOf(x);
          return row % every === 0 ||
            row === rows.length - 1 ||
            (index === 0 && run.length === 1)
            ? shape(each, x, round(head + (y / 100) * PLANE.height))
            : "";
        })
      )
      .join("");
    const dash = each.dashed ? ' stroke-dasharray="7 5"' : "";
    return {
      line: `${area}<path class="chart-line ${look}" data-s="${each.index}" d="${path}" fill="none" stroke="currentColor" stroke-width="2"${dash} vector-effect="non-scaling-stroke"/>`,
      points,
    };
  });
  const stretch = `<svg y="${head}" width="100%" height="${PLANE.height}" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible">${drawn.map(({ line }) => line).join("")}</svg>`;

  const cap = limit
    ? level("chart-limit", down(limit.value)) +
      text(limitText(panel), 100, down(limit.value) - 10, {
        anchor: "end",
        name: "chart-tick",
      })
    : "";

  // As many names as fit a phone; the rest come in where there is room (`chart-wide`).
  const phone = fitted(panel, places, FITTED.narrow);
  const desk = fitted(panel, places, FITTED.wide);
  if (!desk.all && rows.length <= ALL_NAMED) {
    throw new Error(
      `Chart: the rows' names don't fit side by side: shorten them, or use type: bars`
    );
  }
  const under = bottom + (scale.from < 0 ? PLANE.low : 0) + PLANE.line;
  const nameAt = (index: number, lines: readonly string[], only: string) => {
    let anchor = "middle";
    const x = placeOf(index);
    if (!standing && (x === 0 || x === 100)) {
      anchor = x === 0 ? "start" : "end";
    }
    return lines
      .map((line, order) =>
        text(line, x, under + order * PLANE.line, {
          anchor,
          more: only === " chart-wide" ? ' display="none"' : "",
          name: `chart-tick${only}`,
        })
      )
      .join("");
  };
  const names = rows
    .map((_, index) => {
      const small = index % phone.step === 0 ? (phone.names[index] ?? []) : [];
      const large = index % desk.step === 0 ? (desk.names[index] ?? []) : [];
      return small.join("\n") === large.join("\n")
        ? nameAt(index, small, "")
        : nameAt(index, small, " chart-narrow") +
            nameAt(index, large, " chart-wide");
    })
    .join("");
  const deepest = Math.max(
    ...[...phone.names, ...desk.names].map((lines) => lines.length)
  );
  const foot = under - bottom + (deepest - 1) * PLANE.line + 10;

  const kind = standing ? "chart-standing" : "chart-running";
  return `<div class="chart-plot chart-plane ${kind}" data-x="${places.join(" ")}" data-foot="${foot}" data-head="${head}">${marks(
    bottom + foot,
    `<svg x="${GUTTER}%" width="${100 - GUTTER}%" overflow="visible">${shade()}${levels}${drawColumns.join("")}${rising.length > 0 ? stretch : ""}${drawn.map(({ points }) => points).join("")}${cap}${names}</svg>`
  )}</div>`;
};
