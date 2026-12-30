import { escapeHtml } from "../extensions.ts";
import { formatNumber, formatShare, round, shape, swatch } from "./draw.ts";
import type { Panel } from "./draw.ts";

/** A whole and its parts: a ring, the total in its middle, and each part's value and share beside it. */
export const drawDonut = ({ chart, locale }: Panel): string => {
  const decimals = Math.max(...chart.rows.map((row) => row.decimals[0] ?? 0));
  const parts = chart.rows.map(({ label, values }, index) => ({
    index,
    label,
    value: values[0] ?? 0,
  }));
  const total = parts.reduce((sum, { value }) => sum + value, 0);
  let turned = 0;
  const slices = parts.map(({ index, value }) => {
    const share = (value / total) * 100;
    const from = turned;
    turned += share;
    const angle = ((from + share / 2) / 100) * 2 * Math.PI;
    // A ring drawn as a dashed stroke: one dash as long as the share, turned to its start.
    const gap = share < 100 ? 0.6 : 0;
    return share > 0
      ? `<g data-i="${index}"><circle class="chart-slice s${index + 1}" r="66" pathLength="100" stroke-dasharray="${round(Math.max(share - gap, 0.2))} 100" stroke-dashoffset="${round(-from - gap / 2)}" transform="rotate(-90)" fill="none" stroke="currentColor" stroke-width="24"/>${share >= 6 ? `<g class="chart-inside" transform="translate(${round(Math.sin(angle) * 66)} ${round(-Math.cos(angle) * 66)})">${shape({ index, look: index }, 0, 0, { fill: "Canvas" })}</g>` : ""}</g>`
      : "";
  });
  const list = parts
    .map(
      ({ index, label, value }) =>
        `<div class="chart-part" data-i="${index}">${swatch(index)} <span class="chart-label">${escapeHtml(label)}</span> <b>${formatNumber(value, locale, decimals)}</b> <span class="chart-share">${formatShare((value / total) * 100, locale)}</span></div>`
    )
    .join("");
  return `<div class="chart-plot chart-ring"><svg class="chart-marks" width="160" height="160" viewBox="-80 -80 160 160" aria-hidden="true" focusable="false">${slices.join("")}<text class="chart-total" y=".35em" text-anchor="middle" font-size="24" fill="currentColor">${escapeHtml(formatNumber(total, locale, decimals))}</text></svg><div class="chart-parts">${list}</div></div>`;
};
