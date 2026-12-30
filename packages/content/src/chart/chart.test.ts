import { describe, expect, it } from "vitest";

import { fromMarkdown, renderDocument, toMarkdown } from "../render.ts";
import { parseChart } from "./parse.ts";
import { renderChart } from "./render.ts";

const HEAD = `title: Tea
description: What it shows.`;

/** A chart of a type with a table, and what else its head says. */
const chart = (type: string, table: string, more = "") =>
  `type: ${type}\n${HEAD}\n${more}\n\n${table}`;

const TWO = `| Room | Before | After |
| --- | ---: | ---: |
| Lab | 100 | 100 |
| Office | 24 | 96.5 |`;

const draw = (source: string) => renderChart(source, "en");

/** The attributes of every tag of a name whose class starts with `name`. */
const drawn = (html: string, name: string) =>
  [...html.matchAll(new RegExp(`<\\w+ class="${name}[^>]*>`, "gu"))].map(
    ([tag]) =>
      Object.fromEntries(
        [...tag.matchAll(/(?<key>[\w-]+)="(?<value>[^"]*)"/gu)].map(
          ({ groups }) => [groups?.key, groups?.value]
        )
      )
  );

describe(parseChart, () => {
  it("reads the settings and the table", () => {
    const parsed = parseChart(
      chart("dots", TWO, "note: Out of 100.\nrange: 0 to 120\nlimit: 90 Good")
    );

    expect(parsed).toMatchObject({
      corner: "Room",
      limit: { decimals: 0, name: "Good", value: 90 },
      note: "Out of 100.",
      range: { from: 0, to: 120 },
      title: "Tea",
      type: "dots",
    });
    expect(parsed.series.map(({ name }) => name)).toStrictEqual([
      "Before",
      "After",
    ]);
    expect(parsed.rows[1]).toStrictEqual({
      decimals: [0, 1],
      label: "Office",
      values: [24, 96.5],
    });
  });

  it("takes a table without a rule, empty values and a bar inside a name", () => {
    expect(
      parseChart(chart("bars", "| | A |\n| x \\| y | |\n| z | - |\n| w | 3 |"))
        .rows
    ).toMatchObject([
      { label: "x | y", values: [null] },
      { label: "z", values: [null] },
      { label: "w", values: [3] },
    ]);
  });

  it("finds a band by its rows' names, commas and all", () => {
    expect(
      parseChart(
        chart(
          "lines",
          "| Day | A |\n| Mon, early | 1 |\n| Tue | 2 |\n| Wed | 3 |",
          "band: Mon, early to Tue, Rain, then sun"
        )
      ).band
    ).toStrictEqual({ from: 0, name: "Rain, then sun", to: 1 });
  });

  it("spaces rows by their numbers or their dates", () => {
    expect(
      parseChart(
        chart(
          "lines",
          "| N | A |\n| 0 | 1 |\n| 25 | 2 |\n| 100 | 3 |",
          "x: scale"
        )
      ).places
    ).toStrictEqual([0, 25, 100]);
    expect(
      parseChart(
        chart(
          "lines",
          "| D | A |\n| 2026-01-01 | 1 |\n| 2026-01-02 | 2 |\n| 2026-01-05 | 3 |",
          "x: scale"
        )
      ).places
    ).toStrictEqual([0, 25, 100]);
  });

  it.each([
    ["no type", `${HEAD}\n\n${TWO}`, "line 1: type must be one of"],
    ["an unknown type", chart("pie", TWO), "line 1: type must be one of"],
    ["no title", `type: bars\ndescription: x\n${TWO}`, "title is missing"],
    [
      "no description",
      `type: bars\ntitle: x\n${TWO}`,
      "description is missing",
    ],
    ["an unknown setting", chart("bars", TWO, "colour: red"), "line 4"],
    ["a setting twice", chart("bars", TWO, "title: x"), "title is set twice"],
    ["an empty setting", chart("bars", TWO, "note:"), "note is empty"],
    [
      "a setting of another type",
      chart("bars", TWO, "smooth: yes"),
      "smooth means nothing for bars",
    ],
    ["no table", `type: bars\n${HEAD}`, "the data table is missing"],
    ["a table without rows", chart("bars", "| a | b |"), "has no values"],
    [
      "words for a number",
      chart("bars", "| a | b |\n| x | 1,284 |"),
      `line 7: "1,284" is not a number`,
    ],
    [
      "a short row",
      chart("bars", "| a | b | c |\n| x | 1 |"),
      "1 values for 2 columns",
    ],
    [
      "a nameless row",
      chart("bars", "| a | b |\n| | 1 |"),
      "the row has no name",
    ],
    ["a nameless column", chart("bars", "| a | |\n| x | 1 |"), "needs a name"],
    [
      "a column twice",
      chart("bars", "| a | b | b |\n| x | 1 | 2 |"),
      "the same name",
    ],
    [
      "text after the table",
      `${chart("bars", TWO)}\nmore`,
      "nothing may follow",
    ],
    [
      "five series",
      chart("bars", "| a | b | c | d | e | f |\n| x | 1 | 2 | 3 | 4 | 5 |"),
      "at most 4 series",
    ],
    [
      "a line of one point",
      chart("lines", "| a | b |\n| x | 1 |"),
      "at least two rows",
    ],
    [
      "a range that is none",
      chart("dots", TWO, "range: 0-100"),
      `range must read like "0 to 100"`,
    ],
    [
      "a value past the range",
      chart("dots", TWO, "range: 0 to 50"),
      "outside the range",
    ],
    [
      "bars off their base",
      chart("bars", TWO, "range: 10 to 100"),
      "bars and areas start at 0",
    ],
    [
      "a limit without a name",
      chart("bars", TWO, "limit: 100"),
      `limit must read like "100 Budget"`,
    ],
    [
      "a band of strangers",
      chart("columns", TWO, "band: Lab to Attic, x"),
      "band must read like",
    ],
    [
      "a line that is no column",
      chart("columns", TWO, "line: Never"),
      `no column is called "Never"`,
    ],
    [
      "only lines among columns",
      chart("columns", TWO, "line: Before, After"),
      "must stay a column",
    ],
    [
      "a dashed column",
      chart("columns", TWO, "dashed: After"),
      "only a line can be dashed",
    ],
    [
      "a negative stack",
      chart("bars", "| a | b |\n| x | -1 |", "stack: yes"),
      "negative values",
    ],
    [
      "shares of nothing",
      chart("bars", "| a | b |\n| x | 0 |", "stack: share"),
      "has no shares",
    ],
    [
      "shares with a limit",
      chart("bars", TWO, "stack: share\nlimit: 5 x"),
      "from 0 to 100",
    ],
    [
      "a split of one",
      chart("bars", "| a | b |\n| x | 1 |", "split: yes"),
      "two or more series",
    ],
    [
      "a split with a range",
      chart("bars", TWO, "split: yes\nrange: 0 to 100"),
      "its own scale",
    ],
    [
      "names on a scale",
      chart("lines", TWO, "x: scale"),
      "a scale needs rows named by",
    ],
    [
      "an odd choice",
      chart("bars", TWO, "stack: maybe"),
      "stack must be one of no, yes, share",
    ],
    ["a donut of two columns", chart("donut", TWO), "a donut shows one column"],
    [
      "a donut of nothing",
      chart("donut", "| a | b |\n| x | 0 |"),
      "one above 0",
    ],
    [
      "a goal of nothing",
      chart("meters", "| a | b | c |\n| x | 1 | 0 |"),
      "every goal",
    ],
    [
      "a spark of one column",
      chart("sparks", "| a | b |\n| x | 1 |"),
      "at least two columns",
    ],
    [
      "a donut with a part unknown",
      chart("donut", "| a | b |\n| x | 1 |\n| y | |"),
      "a donut needs every value",
    ],
    [
      "a gap in lines that stack",
      chart("lines", "| a | b |\n| x | 1 |\n| y | |", "stack: yes"),
      "need every value",
    ],
  ])("refuses %s, naming the line", (_, source, problem) => {
    expect(() => parseChart(source)).toThrow(/^Chart, line \d+: /u);
    expect(() => parseChart(source)).toThrow(problem);
  });
});

describe(renderChart, () => {
  it("says what it shows, and holds the data as a table", () => {
    const html = draw(chart("dots", TWO, "limit: 90 Good"));

    expect(html).toMatch(/^<figure class="chart chart-dots"><figcaption>/u);
    expect(html).toContain('role="img" aria-label="What it shows."');
    expect(html).toContain(
      '<thead><tr><th scope="col">Room</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>'
    );
    expect(html).toContain(
      '<tr><th scope="row">Office</th><td>24</td><td>96.5</td></tr>'
    );
    expect(html).toContain('<tfoot><tr><th scope="row">Good</th>');
  });

  it("holds the CSP: no style attributes, scripts or ids", () => {
    for (const type of ["bars", "columns", "lines", "dots", "sparks"]) {
      expect(draw(chart(type, TWO))).not.toMatch(/ style=|<script| id=/u);
    }
  });

  it("escapes what the author wrote", () => {
    const html = draw(
      `type: bars\ntitle: <b>\ndescription: "a" & <i>\n\n| <u> | <s> |\n| <q> | 1 |`
    );

    expect(html).not.toMatch(/<(?:b|i|u|s|q)>/u);
    expect(html).toContain('aria-label="&quot;a&quot; &amp; &lt;i&gt;"');
  });

  it("shows both of two dots on the same value, and names it once", () => {
    const [lab = ""] = draw(chart("dots", TWO)).split("Office</span>");
    const row = lab.slice(lab.indexOf("Lab</span>"));
    const places = [...row.matchAll(/<svg x="100%" y="(?<y>[\d.]+)"/gu)].map(
      ({ groups }) => groups?.y
    );

    expect(new Set(places).size).toBe(2);
    expect(row.match(/>100<\/text>/gu)).toHaveLength(1);
  });

  it.each([
    ["1000 to 2000", "lines", ["1K", "1.25K", "1.5K", "1.75K", "2K"]],
    [
      "10200 to 10300",
      "lines",
      ["10,200", "10,225", "10,250", "10,275", "10,300"],
    ],
    ["0 to 0.002", "dots", ["0", "0.0005", "0.001", "0.0015", "0.002"]],
  ])("writes every step of %s as it is", (range, type, ticks) => {
    const low = Number(range.split(" ")[0]);
    const html = draw(
      chart(
        type,
        `| a | b |\n| x | ${low} |\n| y | ${low} |`,
        `range: ${range}`
      )
    );
    const written = [
      ...html.matchAll(/class="chart-tick"[^>]*>(?<tick>[\d.,K]+)</gu),
    ].map(({ groups }) => groups?.tick);

    expect(written.toSorted()).toStrictEqual(ticks.toSorted());
  });

  it("takes shares that only add up past the float error", () => {
    expect(() =>
      draw(
        chart(
          "columns",
          "| a | b | c | d |\n| x | 0.2 | 85.4 | 14.4 |",
          "stack: yes\nrange: 0 to 100"
        )
      )
    ).not.toThrow();
  });

  it("marks a point that stands alone in a long series", () => {
    const rows = Array.from({ length: 30 }, (_, i) =>
      i === 6 || i === 8 ? `| r${i} | |` : `| r${i} | ${i} |`
    );

    expect(draw(chart("lines", `| a | b |\n${rows.join("\n")}`))).toContain(
      '<svg x="24.14%"'
    );
  });

  it("names each of a few columns, on lines of their own if need be", () => {
    const html = draw(
      chart(
        "columns",
        "| a | b |\n| Before the migration to Workers | 4 |\n| After the migration to Workers | 2 |"
      )
    );

    expect(html).toContain(">Before the</text>");
    expect(html).toContain(">After the</text>");
    expect(() =>
      draw(chart("columns", `| a | b |\n| ${"x".repeat(80)} | 4 |\n| y | 2 |`))
    ).toThrow("use type: bars");
  });

  it("shades half a row past a band's first and last on lines", () => {
    const [shade] = drawn(
      draw(
        chart(
          "lines",
          "| a | b |\n| 1 | 4 |\n| 2 | 5 |\n| 3 | 6 |",
          "band: 2 to 2, Out"
        )
      ),
      "chart-shade"
    );

    expect(shade).toMatchObject({ width: "50%", x: "25%" });
  });

  it("says when a row has no value, and leaves a gap in a spark", () => {
    const empty = "| a | b | c |\n| x | 1 | 2 |\n| y | | |";
    const [spark] = drawn(
      draw(chart("sparks", "| a | b | c | d |\n| x | 1 | | 5 |")),
      "chart-line"
    );

    expect(draw(chart("bars", empty, "stack: yes"))).toContain(">–</text>");
    expect(draw(chart("bars", empty))).toContain(">–</text>");
    expect(spark?.d?.match(/M/gu)).toHaveLength(2);
  });

  it("takes a column's name with a comma in a setting", () => {
    expect(
      parseChart(
        chart(
          "columns",
          "| a | b | Goal, EUR |\n| x | 1 | 2 |",
          "line: Goal, EUR"
        )
      ).series.map(({ line }) => line)
    ).toStrictEqual([false, true]);
  });

  it("keeps a meter's decimals", () => {
    expect(draw(chart("meters", "| a | b |\n| x | 99.6 |"))).toContain(
      ">99.6%</text>"
    );
  });

  it("draws bars from 0, to either side", () => {
    const bars = drawn(
      draw(chart("bars", "| a | b |\n| up | 5 |\n| down | -5 |")),
      "chart-bar"
    );

    expect(bars).toMatchObject([
      { width: "50%", x: "50%" },
      { width: "50%", x: "0%" },
    ]);
  });

  it("gives the panels of a split chart a scale each and one look", () => {
    const html = draw(
      chart("bars", "| a | b | c |\n| x | 100 | 4 |", "split: yes")
    );

    expect(drawn(html, "chart-bar")).toMatchObject([
      { class: "chart-bar s1", width: "100%" },
      { class: "chart-bar s1", width: "100%" },
    ]);
    expect(html).not.toContain("chart-legend");
  });

  it("stacks values end to end, with their total, or as shares of a whole", () => {
    const table = "| a | b | c |\n| x | 30 | 10 |\n| y | 5 | 15 |";
    const sums = draw(chart("bars", table, "stack: yes"));
    const shares = draw(chart("bars", table, "stack: share"));

    expect(drawn(sums, "chart-bar")).toMatchObject([
      { width: "75%", x: "0%" },
      { width: "25%", x: "75%" },
      { width: "12.5%", x: "0%" },
      { width: "37.5%", x: "12.5%" },
    ]);
    expect(sums).toContain(">40</text>");
    expect(drawn(shares, "chart-bar")[2]).toMatchObject({ width: "25%" });
    expect(shares).toContain(">75%</text>");
  });

  it("draws columns with a line on the same scale", () => {
    const html = draw(
      chart(
        "columns",
        "| a | Done | Goal |\n| x | 5 | 10 |\n| y | 10 | 10 |",
        "line: Goal\ndashed: Goal"
      )
    );

    expect(drawn(html, "chart-bar").map(({ height }) => height)).toStrictEqual([
      "100",
      "200",
    ]);
    expect(drawn(html, "chart-line")).toMatchObject([
      { d: "M25 0L75 0", "stroke-dasharray": "7 5" },
    ]);
  });

  it("breaks a line where a value is missing", () => {
    const [line] = drawn(
      draw(
        chart("lines", "| a | b |\n| 1 | 4 |\n| 2 | |\n| 3 | 0 |\n| 4 | 4 |")
      ),
      "chart-line"
    );

    expect(line?.d?.match(/M/gu)).toHaveLength(2);
  });

  it("curves a line without passing the values", () => {
    const [line] = drawn(
      draw(
        chart(
          "lines",
          "| a | b |\n| 1 | 0 |\n| 2 | 100 |\n| 3 | 100 |\n| 4 | 0 |",
          "smooth: yes"
        )
      ),
      "chart-line"
    );
    const numbers = (line?.d?.match(/-?[\d.]+/gu) ?? []).map(Number);

    expect(line?.d).toContain("C");
    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...numbers)).toBeLessThanOrEqual(100);
  });

  it("turns a donut's slices one after the other", () => {
    const html = draw(chart("donut", "| a | b |\n| x | 75 |\n| y | 25 |"));

    expect(drawn(html, "chart-slice")).toMatchObject([
      { "stroke-dasharray": "74.4 100", "stroke-dashoffset": "-0.3" },
      { "stroke-dasharray": "24.4 100", "stroke-dashoffset": "-75.3" },
    ]);
    expect(html).toContain(">100</text>");
  });

  it("fills a meter up to its goal, even without a value", () => {
    const html = draw(
      chart(
        "meters",
        "| a | b | c |\n| x | 6 | 8 |\n| y | 9 | 3 |\n| z | | 3 |"
      )
    );

    expect(drawn(html, "chart-bar").map(({ width }) => width)).toStrictEqual([
      "75%",
      "100%",
      "0%",
    ]);
    expect(html).toContain(">– / 3</text>");
  });

  it("writes numbers and words in the document's language", () => {
    const html = renderChart(chart("dots", TWO), "tr");

    expect(html).toContain("<td>96,5</td>");
    expect(html).toContain("<summary>Tablo olarak veriler</summary>");
  });
});

describe("a chart in a document", () => {
  const source = `\`\`\`chart\n${chart("dots", TWO)}\n\`\`\``;

  it("comes back from Markdown as it was written", () => {
    const document = fromMarkdown(`Before.\n\n${source}\n\nAfter.`);

    expect(toMarkdown(document)).toBe(`Before.\n\n${source}\n\nAfter.`);
    expect(fromMarkdown(toMarkdown(document))).toStrictEqual(document);
  });

  it("is a figure in the HTML and its source in the Markdown", () => {
    const { html, markdown } = renderDocument(fromMarkdown(source));

    expect(html).toContain('<figure class="chart chart-dots">');
    expect(markdown).toBe(source);
  });

  it("takes no time to read", () => {
    const rows = Array.from({ length: 400 }, (_, i) => `| row ${i} | ${i} |`);
    const long = chart("bars", `| a | b |\n${rows.join("\n")}`);
    const { readingTimeMinutes } = renderDocument(
      fromMarkdown(`Before.\n\n\`\`\`chart\n${long}\n\`\`\`\n\nAfter.`)
    );

    expect(readingTimeMinutes).toBe(1);
  });

  it("stops a document whose chart has a mistake", () => {
    expect(() =>
      renderDocument(fromMarkdown("```chart\ntype: pie\n```"))
    ).toThrow("Chart, line 1");
  });
});
