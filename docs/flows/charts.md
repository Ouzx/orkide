# Charts in a post

```tree
A chart: data an author writes in a post or a project, drawn as SVG when the document is saved, whole without JavaScript
├── 1. Written → a fenced `chart` block: settings a line each, then the data as a Markdown table, so the source reads by itself too → packages/content/src/chart/parse.ts#parseChart
│   ├── The types → bars, columns, lines, dots, donut, meters, sparks → packages/content/src/chart/parse.ts#CHART_TYPES
│   ├── The settings → what each means, and the types it is for → packages/content/src/chart/parse.ts#SETTINGS
│   ├── In the admin → a code block in the language Chart: the editor shows its source and keeps it as typed ← see [[docs/flows/admin]] → packages/content/src/extensions.ts#CODE_LANGUAGES
│   └── A mistake → "Chart, line 7: …" stops the save (a 422 under the editor's body) or that file's import; a page never gets a broken chart → apps/api/src/shared/documents.ts#renderTranslations
├── 2. Drawn on save → a `<figure>` with its title, legend, marks and the data as a table, in the translation's language ← see [[docs/flows/rich-text]] → packages/content/src/chart/render.ts#renderChart
│   ├── Sizes → across in percent, down and every letter in pixels, so text never shrinks with the column → packages/content/src/chart/draw.ts
│   ├── Rows → bars, dots, meters and sparks, a name beside or above its marks → packages/content/src/chart/rows.ts#drawRows
│   ├── A plane → columns and lines on one scale, with a shaded stretch → packages/content/src/chart/plane.ts#drawPlane
│   ├── A ring → a donut, each part's value and share beside it → packages/content/src/chart/donut.ts#drawDonut
│   └── Colour and shape → four of each, so no series is told by colour alone → packages/content/src/chart/draw.ts#SHAPES
├── 3. On the page → only a page with a chart asks for the skin's `chart.css` and the script → apps/web/src/shared/components/DocumentArticle.astro
│   ├── The skin → the series' colours are tokens, `series-1` to `series-4`; a figure measures its own column → packages/ui/src/styles/chart.css
│   ├── Pointing → a row's or a column's values under a mouse, a finger or the keyboard; the legend lights a series and hides it when pressed → apps/web/src/shared/media/chart.ts#enhanceCharts
│   └── Drawing in → a chart below the fold draws once as it comes into view, never under reduced motion → apps/web/src/shared/media/chart.ts#drawIn
└── 4. Elsewhere → the feeds carry the figure, which reads in black by its shapes; the `.md` page and content export carry the source ← see [[docs/flows/seo-discovery]]
```

## Written

````markdown
```chart
type: columns
line: Goal
dashed: Goal
title: Requests in a week
note: Thousands a day.
description: Requests grow from 31 to 45 thousand a day and pass the goal on Wednesday.
band: Mon to Tue, Outage

| Day | Served | Goal |
| --- | -----: | ---: |
| Mon |     31 |   40 |
| Tue |     22 |   40 |
| Wed |     45 |   40 |
```
````

The first column names the rows, every other column is a series (four at most; sparks take any number). Values are plain numbers, shown with the decimals they are typed with; an empty cell or `-` is a missing value. `\|` is a bar inside a name. Lines that stack and donuts need every value. Under columns and lines, up to eight rows all keep their name, on up to three lines where the page is wide (a phone may skip some, the table has them all); names too long for that are refused, since bars have room for them. A longer series names every second row, or every third. `apps/api/seed/content/charts.en.md` holds one of each type.

| Type | For | Its table |
| --- | --- | --- |
| `bars` | comparing amounts, long names | bars across, each with its value |
| `columns` | amounts over time | columns up, a series or two of them as lines (`line:`) |
| `lines` | change over time | two rows or more |
| `dots` | before and after | a row's dots joined; two close to one value are set one above the other |
| `donut` | a whole's parts, when they differ clearly | one column, four rows at most |
| `meters` | how far along | a value out of 100, or a value and its goal |
| `sparks` | many measures at a glance | a row a measure, a column a moment, each row on a scale of its own |

## The settings

| Setting | Means |
| --- | --- |
| `type`, `title`, `description` | Needed. The description is what a screen reader says for the drawing: what a reader who can't see it should know. |
| `note` | A quieter line under the title: units, the source. |
| `range: 0 to 100` | The scale's ends, instead of round ones from the values. Bars and areas must hold 0. |
| `limit: 500 Budget` | A dashed line to hold the values against. |
| `stack: yes` or `share` | Series end to end, or as shares of 100 %. For bars, columns and lines. |
| `split: yes` | A panel and a scale for each series: two measures of different units. |
| `line: Goal`, `dashed: Goal` | Columns' series drawn as lines; lines drawn dashed (a goal, a forecast). Several with commas. |
| `band: Wed to Thu, Outage` | A stretch of rows shaded and named. For columns and lines. |
| `area: yes`, `smooth: yes` | A wash under the lines; curves that never pass the measured values. |
| `x: scale` | Lines spaced by their rows' numbers or dates (`2026-12-30`), not evenly. |

There is no second scale on one plane: where two lines cross would then be a choice of scales, not a fact. `split` shows the two instead.

## The skin

The class contract a skin styles: `chart` (with `chart-<type>` and `chart-stacked`), `chart-title`, `chart-note`, `chart-legend`, `chart-panel`, `chart-rows` › `chart-row` › `chart-label` and `chart-marks`, `chart-plane`, `chart-ring`, `chart-data`, and in the SVG `s1` to `s4` on every mark of a series. The script adds `chart-tip`, `chart-band` and the states `is-on`, `is-dim`, `is-off`, `is-waiting`, `is-drawing`.

A product brings its own `chart.css` and its own four `series` colours. Check them in every theme: every pair at ΔE 8 or more for red-green colour-blind readers (OKLab × 100, Machado 2009) and 15 or more otherwise, 3:1 on the sheet. The file stays out of the cascade layers, since it loads after the kit.
