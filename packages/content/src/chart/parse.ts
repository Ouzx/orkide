/**
 * What a chart can be drawn as: bars across, columns up, lines, dots on a row, a donut of a whole's
 * parts, meters (each row's share of a goal) and sparks (a small line per row).
 */
export const CHART_TYPES = [
  "bars",
  "columns",
  "lines",
  "dots",
  "donut",
  "meters",
  "sparks",
] as const;
type ChartType = (typeof CHART_TYPES)[number];

/** As many series as a skin has colours and shapes that can be told apart (`series-1` to `-4`). */
const MAX_LOOKS = 4;

/** Every setting, and the types it means something for (all, when none are named). */
const SETTINGS: Readonly<Record<string, readonly ChartType[]>> = {
  area: ["lines"],
  band: ["columns", "lines"],
  dashed: ["columns", "lines"],
  description: CHART_TYPES,
  limit: ["bars", "columns", "lines", "dots"],
  line: ["columns"],
  note: CHART_TYPES,
  range: ["bars", "columns", "lines", "dots"],
  smooth: ["columns", "lines"],
  split: ["bars", "columns", "lines", "dots"],
  stack: ["bars", "columns", "lines"],
  title: CHART_TYPES,
  type: CHART_TYPES,
  x: ["lines"],
};

const NUMBER = /^-?\d+(?:\.\d+)?$/u;
const DATE = /^\d{4}-\d{2}(?:-\d{2})?$/u;
const RANGE = /^(?<from>-?\d+(?:\.\d+)?) to (?<to>-?\d+(?:\.\d+)?)$/u;
const LIMIT = /^(?<value>-?\d+(?:\.\d+)?) (?<name>.+)$/u;
const RULE = /^:?-+:?$/u;

/** A problem in a chart's source, with the line it is on: what an import or a save reports. */
const fail = (line: number, problem: string): never => {
  throw new Error(`Chart, line ${line}: ${problem}`);
};

/** The cells of a table line (`| a | b |`); `\|` is a bar inside a cell. */
const cellsOf = (line: string) =>
  line
    .trim()
    .replace(/^\|/u, "")
    .replace(/(?<!\\)\|$/u, "")
    .split(/(?<!\\)\|/u)
    .map((cell) => cell.trim().replaceAll("\\|", "|"));

const valueOf = (cell: string, line: number) => {
  if (cell === "" || cell === "-") {
    return null;
  }
  return NUMBER.test(cell)
    ? Number(cell)
    : fail(line, `"${cell}" is not a number (write 1284.5, or leave it empty)`);
};

const decimalsOf = (text: string) => text.split(".")[1]?.length ?? 0;

/** The `key: value` lines above the table. */
const settingsOf = (lines: readonly string[]) => {
  const settings = new Map<string, { line: number; value: string }>();
  for (const [index, text] of lines.entries()) {
    if (text.trim() === "") {
      continue;
    }
    const line = index + 1;
    const colon = text.indexOf(":");
    const key = text.slice(0, Math.max(colon, 0)).trim();
    const value = text.slice(colon + 1).trim();
    if (!Object.hasOwn(SETTINGS, key)) {
      const known = Object.keys(SETTINGS).join(", ");
      fail(line, `"${text.trim()}" is not a setting (${known})`);
    }
    if (settings.has(key)) {
      fail(line, `${key} is set twice`);
    }
    if (value === "") {
      fail(line, `${key} is empty`);
    }
    settings.set(key, { line, value });
  }
  return settings;
};

/** The table: a header that names the series, then a row per category. */
const tableOf = (lines: readonly string[], start: number) => {
  const [header = "", ...body] = lines;
  const [corner = "", ...names] = cellsOf(header);
  if (names.length === 0 || names.includes("")) {
    fail(start, "every column after the first needs a name");
  }
  if (new Set(names).size < names.length) {
    fail(start, "two columns have the same name");
  }
  const rows: {
    /** Decimals as typed, value by value: 94.0 stays 94.0, and 24 stays 24. */
    decimals: number[];
    label: string;
    values: (number | null)[];
  }[] = [];
  for (const [index, text] of body.entries()) {
    const line = start + index + 1;
    if (text.trim() === "") {
      continue;
    }
    if (!text.trim().startsWith("|")) {
      fail(line, "nothing may follow the table");
    }
    const [label = "", ...cells] = cellsOf(text);
    if (index === 0 && [label, ...cells].every((cell) => RULE.test(cell))) {
      continue;
    }
    if (label === "") {
      fail(line, "the row has no name");
    }
    if (cells.length !== names.length) {
      fail(line, `${cells.length} values for ${names.length} columns`);
    }
    rows.push({
      decimals: cells.map(decimalsOf),
      label,
      values: cells.map((cell) => valueOf(cell, line)),
    });
  }
  return { corner, names, rows };
};

type Table = ReturnType<typeof tableOf>;

/** Where a name sits along a scaled axis: a number, or a date's day. */
const placeOf = (label: string) => {
  if (NUMBER.test(label)) {
    return Number(label);
  }
  return DATE.test(label) ? Date.parse(label) : Number.NaN;
};

/** The values each row reaches: its own, or their sum where they stack. */
export const reachOf = (
  rows: Table["rows"],
  columns: readonly number[],
  stacked: boolean
) =>
  rows.flatMap((row) => {
    const values = columns
      .map((column) => row.values[column] ?? null)
      .filter((value) => value !== null);
    // Rounded past the float error, so 0.2 + 85.4 + 14.4 is 100.
    const sum = values.reduce((total, value) => total + value, 0);
    return stacked ? [Number(sum.toPrecision(12))] : values;
  });

/** What each type asks of its table, beyond a name and a value. */
const checkShape = (type: ChartType, { names, rows }: Table, line: number) => {
  const values = rows.flatMap((row) => row.values.filter((v) => v !== null));
  if (values.length === 0) {
    fail(line, "the table has no values");
  }
  if (type !== "sparks" && names.length > MAX_LOOKS) {
    fail(line, `at most ${MAX_LOOKS} series can be told apart`);
  }
  if (type === "lines" && rows.length < 2) {
    fail(line, "a line needs at least two rows");
  }
  if (type === "sparks" && names.length < 2) {
    fail(line, "sparks need at least two columns");
  }
  if (type === "donut") {
    if (names.length > 1) {
      fail(line, "a donut shows one column");
    }
    if (rows.length > MAX_LOOKS) {
      fail(line, `at most ${MAX_LOOKS} parts: add the small ones up in one`);
    }
    if (values.length < rows.length || Math.max(...values) <= 0) {
      fail(line, "a donut needs every value, and one above 0");
    }
  }
  if (type === "meters") {
    if (names.length > 2) {
      fail(line, "meters take a value and, if it is not 100, its goal");
    }
    if (
      names.length === 2 &&
      rows.some((row) => !(Number(row.values[1]) > 0))
    ) {
      fail(line, "every goal must be above 0");
    }
  }
  if ((type === "donut" || type === "meters") && values.some((v) => v < 0)) {
    fail(line, `${type} can't show negative values`);
  }
};

/** The settings, with what each reader below needs of them. */
const readerOf = (lines: readonly string[]) => {
  const settings = settingsOf(lines);
  const text = (key: string) => settings.get(key)?.value;
  const lineOf = (key: string) => settings.get(key)?.line ?? 1;
  return {
    has: (key: string) => settings.has(key),
    keys: () => [...settings.keys()],
    lineOf,
    needs: (key: string, why: string) =>
      text(key) ?? fail(1, `${key} is missing (${why})`),
    oneOf: <T extends string>(key: string, first: T, ...others: T[]) => {
      const choices = [first, ...others];
      return (
        choices.find((each) => each === (text(key) ?? first)) ??
        fail(lineOf(key), `${key} must be one of ${choices.join(", ")}`)
      );
    },
    text,
  };
};

type Reader = ReturnType<typeof readerOf>;

const typeOf = (reader: Reader) => {
  const type =
    CHART_TYPES.find((each) => each === reader.text("type")) ??
    fail(
      reader.lineOf("type"),
      `type must be one of ${CHART_TYPES.join(", ")}`
    );
  for (const key of reader.keys()) {
    if (!SETTINGS[key]?.includes(type)) {
      fail(reader.lineOf(key), `${key} means nothing for ${type}`);
    }
  }
  return type;
};

/** The columns named in a setting (`line: Target`, or several with commas, which a name may hold). */
const namedIn = (reader: Reader, key: string, names: readonly string[]) => {
  const longest = names.toSorted((a, b) => b.length - a.length);
  const wanted = new Set<string>();
  let rest = reader.text(key) ?? "";
  while (rest) {
    const left = rest;
    const name =
      longest.find((each) => left === each || left.startsWith(`${each},`)) ??
      fail(
        reader.lineOf(key),
        `no column is called "${left.split(",")[0]?.trim()}"`
      );
    wanted.add(name);
    rest = left.slice(name.length + 1).trim();
  }
  return wanted;
};

const seriesOf = (reader: Reader, type: ChartType, { names }: Table) => {
  const asLine = namedIn(reader, "line", names);
  const dashed = namedIn(reader, "dashed", names);
  const series = names.map((name, index) => ({
    dashed: dashed.has(name),
    index,
    line: type === "lines" || asLine.has(name),
    name,
  }));
  if (type === "columns" && series.every(({ line }) => line)) {
    fail(reader.lineOf("line"), "one series at least must stay a column");
  }
  if (series.some((each) => each.dashed && !each.line)) {
    fail(reader.lineOf("dashed"), "only a line can be dashed");
  }
  return series;
};

type SeriesList = ReturnType<typeof seriesOf>;

const indexes = (series: SeriesList) => series.map(({ index }) => index);

/** How the series stack; a line over columns stands by itself. */
const stackOf = (
  reader: Reader,
  rows: Table["rows"],
  series: SeriesList,
  piled: SeriesList
) => {
  const stack = reader.oneOf("stack", "no", "yes", "share");
  const line = reader.lineOf("stack");
  if (
    stack !== "no" &&
    reachOf(rows, indexes(piled), false).some((value) => value < 0)
  ) {
    fail(line, "a stack can't hold negative values");
  }
  if (
    stack !== "no" &&
    series.every((each) => each.line) &&
    rows.some((row) => row.values.includes(null))
  ) {
    fail(line, "lines that stack need every value (write 0 for none)");
  }
  if (stack === "share") {
    if (piled.length < series.length) {
      fail(line, "shares leave no scale for a line");
    }
    if (reader.has("range") || reader.has("limit")) {
      fail(line, "shares always run from 0 to 100");
    }
    if (reachOf(rows, indexes(piled), true).includes(0)) {
      fail(line, "a row without values has no shares");
    }
  }
  return stack;
};

/** Whether each series gets a panel and a scale of its own. */
const splitOf = (reader: Reader, series: SeriesList) => {
  const split = reader.oneOf("split", "no", "yes") === "yes";
  if (!split) {
    return false;
  }
  if (series.length < 2 || reader.has("stack") || reader.has("line")) {
    fail(
      reader.lineOf("split"),
      "split needs two or more series of the same kind"
    );
  }
  for (const key of ["limit", "range"]) {
    if (reader.has(key)) {
      fail(reader.lineOf(key), "a split chart gives each panel its own scale");
    }
  }
  return true;
};

/** `limit: 100 Budget`: a value to hold the others against. */
const limitOf = (reader: Reader) => {
  const wanted = reader.text("limit");
  if (wanted === undefined) {
    return;
  }
  const { name = "", value = "" } = LIMIT.exec(wanted)?.groups ?? {};
  return value
    ? { decimals: decimalsOf(value), name, value: Number(value) }
    : fail(reader.lineOf("limit"), `limit must read like "100 Budget"`);
};

/** `range: 0 to 100`: the scale's ends, instead of the ones the values ask for. */
const rangeOf = (reader: Reader, reach: readonly number[], filled: boolean) => {
  const wanted = reader.text("range");
  if (wanted === undefined) {
    return;
  }
  const line = reader.lineOf("range");
  const match = RANGE.exec(wanted)?.groups;
  const from = Number(match?.from);
  const to = Number(match?.to);
  if (!(match && from < to)) {
    fail(line, `range must read like "0 to 100"`);
  }
  if (filled && (from > 0 || to < 0)) {
    fail(line, "bars and areas start at 0, so the range must hold it");
  }
  if (reach.some((value) => value < from || value > to)) {
    fail(line, "a value is outside the range");
  }
  return { from, to };
};

/** `band: Wed to Thu, Outage`: a stretch of rows with a name. */
const bandOf = (reader: Reader, rows: Table["rows"]) => {
  const wanted = reader.text("band");
  if (wanted === undefined) {
    return;
  }
  // By the rows' own names, which may hold a comma or a "to" themselves.
  for (const [from, first] of rows.entries()) {
    for (const [offset, last] of rows.slice(from).entries()) {
      const head = `${first.label} to ${last.label}, `;
      if (wanted.startsWith(head)) {
        return { from, name: wanted.slice(head.length), to: from + offset };
      }
    }
  }
  return fail(
    reader.lineOf("band"),
    `band must read like "${rows[0]?.label} to ${rows.at(-1)?.label}, Its name", with two rows' names in order`
  );
};

/** Where each row sits when `x: scale` spaces them by their numbers or dates, in percent. */
const placesOf = (reader: Reader, rows: Table["rows"]) => {
  if (reader.oneOf("x", "names", "scale") === "names") {
    return;
  }
  const values = rows.map((row) => placeOf(row.label));
  const [low = 0] = values;
  const high = values.at(-1) ?? 0;
  // A NaN fails the comparison too.
  if (!values.every((v, i) => i === 0 || v > (values[i - 1] ?? v))) {
    fail(
      reader.lineOf("x"),
      "a scale needs rows named by growing numbers or by dates (2026-12-30)"
    );
  }
  return values.map((value) => ((value - low) / (high - low)) * 100);
};

/**
 * A `chart` code block's text as a chart: `key: value` lines, then the data as a Markdown table, so
 * the source reads well by itself (a post's Markdown version shows it as it is). Throws on the first
 * mistake, naming its line, so a broken chart never reaches a page. How to write one:
 * docs/flows/charts.md.
 */
export const parseChart = (source: string) => {
  const lines = source.split(/\r?\n/u);
  const found = lines.findIndex((line) => line.trim().startsWith("|"));
  const start = found === -1 ? lines.length : found;
  const reader = readerOf(lines.slice(0, start));
  const type = typeOf(reader);
  const title = reader.needs("title", "what the chart shows");
  const description = reader.needs(
    "description",
    "what a reader who can't see it should know"
  );
  if (found === -1) {
    fail(lines.length, "the data table is missing");
  }
  const table = tableOf(lines.slice(start), start + 1);
  const { corner, rows } = table;
  checkShape(type, table, start + 1);

  const series = seriesOf(reader, type, table);
  const piled = series.filter((each) => type === "lines" || !each.line);
  const stack = stackOf(reader, rows, series, piled);
  const area = reader.oneOf("area", "no", "yes") === "yes";
  const limit = limitOf(reader);
  const alone = type === "lines" ? [] : series.filter((each) => each.line);
  const reach = [
    ...reachOf(rows, indexes(piled), stack === "yes"),
    ...reachOf(rows, indexes(alone), false),
    ...(limit ? [limit.value] : []),
  ];
  const filled =
    type === "bars" || type === "columns" || area || stack !== "no";
  return {
    area,
    band: bandOf(reader, rows),
    corner,
    description,
    limit,
    note: reader.text("note"),
    places: placesOf(reader, rows),
    range: rangeOf(reader, reach, filled),
    rows,
    series,
    smooth: reader.oneOf("smooth", "no", "yes") === "yes",
    split: splitOf(reader, series),
    stack,
    title,
    type,
  };
};

export type Chart = ReturnType<typeof parseChart>;
