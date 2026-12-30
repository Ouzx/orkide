import { motionAllowed } from "@/shared/motion/motion.ts";

const textOf = (rows?: Iterable<HTMLTableRowElement>) =>
  [...(rows ?? [])].map((row) =>
    [...row.cells].map((cell) => cell.textContent)
  );

/** The values the pointed row or column names, read from the chart's own table. */
const dataOf = (figure: HTMLElement) => {
  const table = figure.querySelector<HTMLTableElement>(".chart-data table");
  const [head = []] = textOf(table?.tHead?.rows);
  return { names: head.slice(1), rows: textOf(table?.tBodies[0]?.rows) };
};

/**
 * Bands over a plane, one per row of the data, each reaching halfway to its neighbours: what a
 * pointer, a finger or the keyboard lands on, however thin the line.
 */
const bandsOf = (plane: HTMLElement) => {
  const places = (plane.dataset.x ?? "").split(" ").map(Number);
  const bands = document.createElement("div");
  bands.className = "chart-bands";
  bands.style.setProperty("--head", `${plane.dataset.head ?? 0}px`);
  bands.style.setProperty("--foot", `${plane.dataset.foot ?? 0}px`);
  bands.append(
    ...places.map((place, index) => {
      const from = index === 0 ? 0 : ((places[index - 1] ?? 0) + place) / 2;
      const to =
        index === places.length - 1
          ? 100
          : (place + (places[index + 1] ?? 100)) / 2;
      const band = document.createElement("div");
      band.className = "chart-band";
      band.dataset.i = String(index);
      band.style.flexGrow = String(to - from);
      band.style.setProperty(
        "--at",
        `${((place - from) / (to - from || 1)) * 100}%`
      );
      return band;
    })
  );
  return bands;
};

/** A chart below the fold draws itself in, once, as it comes into view; otherwise it just stands. */
const drawIn = (body: HTMLElement) => {
  if (!motionAllowed() || body.getBoundingClientRect().top < innerHeight) {
    return;
  }
  body.classList.add("is-waiting");
  const seen = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        seen.disconnect();
        body.classList.replace("is-waiting", "is-drawing");
        body.addEventListener(
          "transitionend",
          () => body.classList.remove("is-drawing"),
          { once: true }
        );
      }
    },
    { rootMargin: "0px 0px -15% 0px" }
  );
  seen.observe(body);
};

const enhance = (figure: HTMLElement) => {
  const body = figure.querySelector<HTMLElement>(".chart-body");
  if (!body) {
    return;
  }
  const { names, rows } = dataOf(figure);
  const keys = [...figure.querySelectorAll<HTMLElement>(".chart-legend li")];

  for (const plane of body.querySelectorAll<HTMLElement>(".chart-plane")) {
    plane.append(bandsOf(plane));
  }

  const items = [...body.querySelectorAll<HTMLElement>("div[data-i]")];
  const slices = [...body.querySelectorAll<SVGElement>("g[data-i]")];
  const valuesOf = (item: HTMLElement) => rows[Number(item.dataset.i)] ?? [];
  const tip = document.createElement("div");
  tip.className = "chart-tip";
  tip.hidden = true;
  // Focus reads the item's own label; the tip is for the eye.
  tip.setAttribute("aria-hidden", "true");
  figure.append(tip);

  // One stop for the Tab key; the arrows move inside.
  body.setAttribute("role", "group");
  for (const [index, item] of items.entries()) {
    const [label, ...values] = valuesOf(item);
    item.tabIndex = index === 0 ? 0 : -1;
    item.setAttribute("role", "img");
    item.setAttribute(
      "aria-label",
      `${label}: ${values.map((value, column) => `${names[column]} ${value}`).join(", ")}`
    );
  }

  drawIn(body);

  const off = new Set<number>();
  let on: HTMLElement | undefined;

  const show = (item?: HTMLElement) => {
    if (item === on) {
      return;
    }
    on?.classList.remove("is-on");
    on = item;
    // A donut's parts say their values themselves; the ring dims to the one pointed at.
    for (const slice of slices) {
      slice.classList.toggle(
        "is-dim",
        item !== undefined && slice.dataset.i !== item.dataset.i
      );
    }
    tip.hidden = !item || slices.length > 0;
    item?.classList.add("is-on");
    if (!item || tip.hidden) {
      return;
    }
    const [label = "", ...values] = valuesOf(item);
    const title = document.createElement("p");
    title.textContent = label;
    tip.replaceChildren(
      title,
      ...values.flatMap((value, column) => {
        if (off.has(column)) {
          return [];
        }
        const line = document.createElement("p");
        const strong = document.createElement("b");
        strong.textContent = value;
        const key = keys[column]?.querySelector("svg")?.cloneNode(true);
        line.append(...(key ? [key] : []), strong, ` ${names[column]}`);
        return [line];
      })
    );
    tip.classList.toggle("is-many", values.length > 5);
    // Offsets, not boxes from the window: they hold under the page's zoom.
    let left = 0;
    let top = 0;
    for (
      let node: Element | null = item;
      node instanceof HTMLElement && node !== figure;
      node = node.offsetParent
    ) {
      left += node.offsetLeft;
      top += node.offsetTop;
    }
    const middle = left + item.offsetWidth / 2 - tip.offsetWidth / 2;
    const most = figure.clientWidth - tip.offsetWidth;
    tip.style.left = `${Math.max(0, Math.min(middle, most))}px`;
    tip.style.top = `${top - tip.offsetHeight - 6}px`;
  };

  const itemAt = (target: EventTarget | null) => {
    const mark =
      target instanceof Element
        ? target.closest<HTMLElement | SVGElement>("[data-i]")
        : null;
    // A donut's slice stands for its part in the list.
    return mark instanceof HTMLElement
      ? mark
      : items.find((item) => item.dataset.i === mark?.dataset.i);
  };
  body.addEventListener("pointerover", (event) => show(itemAt(event.target)));
  body.addEventListener("pointerleave", (event) => {
    // A finger lifted leaves too: what it tapped stays until it taps elsewhere.
    if (event.pointerType === "mouse") {
      show();
    }
  });
  body.addEventListener("focusin", (event) => {
    const item = itemAt(event.target);
    for (const each of items) {
      each.tabIndex = each === item ? 0 : -1;
    }
    show(item);
  });
  body.addEventListener("focusout", () => show());
  body.addEventListener("keydown", (event) => {
    // Alt+Left is the browser's Back.
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = {
      ArrowDown: at + 1,
      ArrowLeft: at - 1,
      ArrowRight: at + 1,
      ArrowUp: at - 1,
      End: items.length - 1,
      Home: 0,
    }[event.key];
    if (event.key === "Escape") {
      show();
    } else if (to !== undefined) {
      event.preventDefault();
      items[to]?.focus();
    }
  });

  const paint = (hot?: number) => {
    for (const mark of body.querySelectorAll<SVGElement>("[data-s]")) {
      const series = Number(mark.dataset.s);
      mark.classList.toggle("is-off", off.has(series));
      mark.classList.toggle("is-dim", hot !== undefined && hot !== series);
    }
    // What stands for every series (a total, the line between dots) goes when one is hidden.
    for (const mark of body.querySelectorAll("[data-all]")) {
      mark.classList.toggle("is-off", off.size > 0);
    }
  };
  for (const [index, key] of keys.entries()) {
    const button = document.createElement("button");
    button.type = "button";
    button.append(...key.childNodes);
    button.setAttribute("aria-pressed", "true");
    key.append(button);
    const light = () => paint(off.has(index) ? undefined : index);
    button.addEventListener("pointerenter", light);
    button.addEventListener("focus", light);
    button.addEventListener("pointerleave", () => paint());
    button.addEventListener("blur", () => paint());
    button.addEventListener("click", () => {
      if (!off.delete(index)) {
        off.add(index);
      }
      // Hiding the last one brings them all back, so a chart is never empty.
      if (off.size === keys.length) {
        off.clear();
      }
      for (const [each, { firstElementChild }] of keys.entries()) {
        firstElementChild?.setAttribute("aria-pressed", String(!off.has(each)));
      }
      paint();
    });
  }
};

/**
 * Adds pointing to the charts under `root`: a row's or a column's values on hover, touch and focus
 * (arrow keys move along), and a legend whose entries light a series and hide it when pressed. The
 * charts read whole without it (`renderChart` in @orkide/content). It listens on the charts' own
 * elements only, so it needs no clean-up when a page leaves.
 */
export const enhanceCharts = (root: HTMLElement): void => {
  for (const figure of root.querySelectorAll<HTMLElement>("figure.chart")) {
    enhance(figure);
  }
};
