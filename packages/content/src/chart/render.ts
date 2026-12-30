import type { Locale } from "@orkide/i18n";
import { m } from "@orkide/i18n/messages";

import { escapeHtml } from "../extensions.ts";
import { drawDonut } from "./donut.ts";
import { attribute, formatNumber, swatch } from "./draw.ts";
import type { Panel } from "./draw.ts";
import { parseChart } from "./parse.ts";
import type { Chart } from "./parse.ts";
import { drawPlane } from "./plane.ts";
import { drawRows } from "./rows.ts";

const drawPanel = (panel: Panel) => {
  const { type } = panel.chart;
  if (type === "donut") {
    return drawDonut(panel);
  }
  return type === "columns" || type === "lines"
    ? drawPlane(panel)
    : drawRows(panel);
};

/** The data as a table, folded under the chart; its foot names the limit and the shaded stretch. */
const tableOf = (chart: Chart, locale: Locale) => {
  const { band, limit, rows, series } = chart;
  const head = [chart.corner, ...series.map(({ name }) => name)]
    .map((name) =>
      name ? `<th scope="col">${escapeHtml(name)}</th>` : "<td></td>"
    )
    .join("");
  const body = rows
    .map(({ decimals, label, values }) => {
      const cells = values.map((value, index) =>
        value === null
          ? "<td>–</td>"
          : `<td>${formatNumber(value, locale, decimals[index] ?? 0)}</td>`
      );
      return `<tr><th scope="row">${escapeHtml(label)}</th>${cells.join("")}</tr>`;
    })
    .join("");
  const extra = [
    limit && {
      name: limit.name,
      text: formatNumber(limit.value, locale, limit.decimals),
    },
    band && {
      name: band.name,
      text: `${rows[band.from]?.label} – ${rows[band.to]?.label}`,
    },
  ]
    .filter((each) => each !== undefined)
    .map(
      ({ name, text }) =>
        `<tr><th scope="row">${escapeHtml(name)}</th><td colspan="${series.length}">${escapeHtml(text)}</td></tr>`
    )
    .join("");
  const foot = extra && `<tfoot>${extra}</tfoot>`;
  return `<details class="chart-data"><summary>${escapeHtml(m.chart_table({}, { locale }))}</summary><div class="table-scroll" tabindex="0"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div></details>`;
};

/**
 * A `chart` code block as a figure: its title, a legend, the marks as SVG and the data as a table.
 * All of it is in the HTML, so it reads without JavaScript and in a feed, where `currentColor` and
 * the shapes stand in for the skin's CSS; the web app's `shared/media/chart.ts` only adds the
 * pointing. Throws when the source has a mistake ({@link parseChart}).
 */
export const renderChart = (source: string, locale: Locale): string => {
  const chart = parseChart(source);
  // The panels of a split chart hold one series each and are named, so they share the first look.
  const series = chart.series.map((each) => ({
    ...each,
    look: chart.split ? 0 : each.index,
  }));
  const note = chart.note
    ? ` <span class="chart-note">${escapeHtml(chart.note)}</span>`
    : "";
  const plain =
    chart.split ||
    series.length === 1 ||
    chart.type === "meters" ||
    chart.type === "sparks";
  const keys = series.map(
    ({ index, look, name }) =>
      `<li data-s="${index}">${swatch(look)} <span>${escapeHtml(name)}</span></li>`
  );
  const legend = plain ? "" : `<ul class="chart-legend">${keys.join("")}</ul>`;
  const panels = chart.split
    ? series
        .map(
          (each) =>
            `<p class="chart-panel">${escapeHtml(each.name)}</p>${drawPanel({ chart, locale, series: [each] })}`
        )
        .join("")
    : drawPanel({ chart, locale, series });
  return `<figure class="chart chart-${chart.type}${chart.stack === "no" ? "" : " chart-stacked"}"><figcaption><strong class="chart-title">${escapeHtml(chart.title)}</strong>${note}</figcaption>${legend}<div class="chart-body" role="img" aria-label="${attribute(chart.description)}">${panels}</div>${tableOf(chart, locale)}</figure>`;
};
