import type { Design, Values } from "./model";
let serial = 0;
const ns = "http://www.w3.org/2000/svg";
// The source is stored once. Build only local references at render time.
export function tracePaint(
  root: Element,
  d: Design,
  page: number,
  values: Values,
  vector: boolean,
) {
  const source = root.querySelector("image");
  if (!source || !d.fields.some((f) => f.page === page && f.traced)) return;
  const key = "source" + ++serial;
  source.id = key;
  if (vector) source.remove();
  const defs = root.ownerDocument.createElementNS(ns, "defs");
  root.prepend(defs);
  const [, , w, h] = root.getAttribute("viewBox")!.split(" ").map(Number);
  const mask = root.ownerDocument.createElementNS(ns, "mask");
  mask.id = key + "cut";
  mask.innerHTML = '<rect width="100%" height="100%" fill="white"/>';
  for (const f of d.fields) {
    if (!f.traced || f.page !== page || !f.fill || f.ignore) continue;
    const node = root.querySelector('[data-id="' + f.id + '"]');
    if (!node) continue;
    const row = values[f.id],
      id = key + "_" + f.id;
    const fill = row?.fill ?? f.fill;
    const cut =
      !vector &&
      (row?.pose || row?.object === "Hide" || row?.opacity !== undefined);
    if (cut) {
      const hole = root.ownerDocument.createElementNS(ns, "path");
      hole.setAttribute("d", node.getAttribute("d") ?? "");
      hole.setAttribute("fill-rule", "evenodd");
      hole.setAttribute("fill", "black");
      mask.append(hole);
    }
    if (!vector && !cut && !row?.fill && !row?.gradient) continue;
    node.setAttribute("fill-opacity", "1");
    if (row?.gradient) {
      const { end, startAt, endAt } = row.gradient;
      const gradient = root.ownerDocument.createElementNS(ns, "linearGradient");
      gradient.id = id;
      if (f.group && f.traceSpan) {
        const spans = d.fields
          .filter(
            (x) =>
              x.group === f.group &&
              x.page === page &&
              !x.ignore &&
              x.traceSpan &&
              values[x.id]?.gradient,
          )
          .map((x) => x.traceSpan!);
        gradient.setAttribute("gradientUnits", "userSpaceOnUse");
        gradient.setAttribute(
          "x1",
          String(Math.min(...spans.map((s) => s[0]))),
        );
        gradient.setAttribute(
          "x2",
          String(Math.max(...spans.map((s) => s[1]))),
        );
      }
      for (const [color, offset] of [
        [fill, startAt],
        [end, endAt],
      ] as const) {
        const stop = root.ownerDocument.createElementNS(ns, "stop");
        stop.setAttribute("offset", offset + "%");
        stop.setAttribute("stop-color", color);
        gradient.append(stop);
      }
      defs.append(gradient);
      if (!vector) node.setAttribute("fill-opacity", "0.82");
    } else if (vector || (f.repair && !f.repair.shade && row.fill)) continue;
    else {
      const rgb = (hex: string) =>
        [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const [r, g, b] = rgb(row?.fill ? (f.traceReference ?? f.fill) : f.fill),
        light = 0.25 * r + 0.55 * g + 0.2 * b;
      const matrix = rgb(fill)
        .flatMap((v) => [0.25, 0.55, 0.2, 0, v - light])
        .concat([0, 0, 0, 1, 0]);
      const pattern = root.ownerDocument.createElementNS(ns, "pattern");
      pattern.id = id;
      pattern.setAttribute("patternUnits", "userSpaceOnUse");
      pattern.setAttribute("width", String(w));
      pattern.setAttribute("height", String(h));
      pattern.innerHTML =
        '<filter id="' +
        id +
        'relief" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="' +
        matrix.join(" ") +
        '"/></filter><use href="#' +
        key +
        '" filter="url(#' +
        id +
        'relief)"/>';
      defs.append(pattern);
    }
    node.setAttribute("fill", "url(#" + id + ")");
  }
  if (mask.children.length > 1) {
    defs.append(mask);
    const base = root.ownerDocument.createElementNS(ns, "use");
    base.setAttribute("href", "#" + key);
    base.setAttribute("mask", "url(#" + mask.id + ")");
    source.before(base);
    defs.append(source);
  }
}
