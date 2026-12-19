import { material } from "./finishes";
import { finishNames, type Design, type Values } from "./model";
export const defaultStrength = 40;
const ns = "http://www.w3.org/2000/svg";
// Average luminance and deviation of the nine embedded samples, in sRGB.
// Centering relief around the original ink avoids a beige cast on paper.
const tones = [
  [0.726, 0.08],
  [0.884, 0.057],
  [0.704, 0.069],
  [0.721, 0.052],
  [0.744, 0.131],
  [0.594, 0.097],
  [0.651, 0.114],
  [0.746, 0.089],
  [0.871, 0.035],
];
let serial = 0;
export function textureFills(
  root: Element,
  d: Design,
  page: number,
  values: Values,
  pixels: number,
) {
  const [, , w, h] = root.getAttribute("viewBox")!.split(/[ ,]+/).map(Number);
  // A single 406px sample covers at most 340 print pixels. Mirrored
  // quadrants make opposite edges meet without stretching the grain.
  const side = Math.min(
    Math.min(w, h) * 0.44,
    (Math.max(w, h) * 340) / (pixels || Math.max(w, h)),
  );
  const painted = new Map<string, string>();
  function tile(
    node: Element,
    name: Values[string]["finish"],
    strength: number,
    base: string,
  ) {
    if (!name || name === "Plain" || !strength) return;
    const key = [name, strength, base].join(":");
    const cached = painted.get(key);
    if (cached) return node.setAttribute("fill", cached);
    const id = "grain" + ++serial;
    function create(
      parent: Element,
      tag: string,
      attrs: Record<string, string | number>,
    ) {
      const el = root.ownerDocument.createElementNS(ns, tag);
      for (const [key, v] of Object.entries(attrs))
        el.setAttribute(key, String(v));
      parent.append(el);
      return el;
    }
    const [mean, deviation] = tones[finishNames.indexOf(name) - 1];
    const rgb = [1, 3, 5].map((i) => parseInt(base.slice(i, i + 2), 16) / 255);
    const light = rgb[0] * 0.213 + rgb[1] * 0.715 + rgb[2] * 0.072;
    const gain = (0.068 + 0.108 * light) / deviation;
    const matrix = rgb
      .flatMap((v) => [
        gain * 0.213,
        gain * 0.715,
        gain * 0.072,
        0,
        v - gain * mean,
      ])
      .concat([0, 0, 0, 1, 0]);
    const defs = create(root, "defs", {});
    const filter = create(defs, "filter", {
      id: id + "tone",
      "color-interpolation-filters": "sRGB",
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    });
    create(filter, "feColorMatrix", {
      type: "matrix",
      values: matrix.join(" "),
    });
    const pattern = create(defs, "pattern", {
      id,
      "data-material": name,
      patternUnits: "userSpaceOnUse",
      width: 2 * side,
      height: 2 * side,
      viewBox: "0 0 812 812",
    });
    create(pattern, "rect", { width: 812, height: 812, fill: base });
    const relief = create(pattern, "g", { opacity: strength / 100 });
    create(relief, "image", {
      id: id + "image",
      width: 406,
      height: 406,
      href: material(name),
      filter: "url(#" + id + "tone)",
    });
    for (const transform of [
      "translate(812 0) scale(-1 1)",
      "translate(0 812) scale(1 -1)",
      "translate(812 812) scale(-1 -1)",
    ])
      create(relief, "use", { href: "#" + id + "image", transform });
    painted.set(key, "url(#" + id + ")");
    node.setAttribute("fill", "url(#" + id + ")");
  }
  for (const f of d.fields) {
    const row = values[f.id];
    if (
      f.page !== page ||
      f.ignore ||
      !f.fill ||
      f.box ||
      !row ||
      row.object === "Hide"
    )
      continue;
    if (row.finish && row.finish !== "Plain") {
      const base = row.fill ?? f.fill;
      for (const el of root.querySelectorAll('[data-id="' + f.id + '"]')) {
        const paints = [el, ...el.querySelectorAll("[fill]")].filter(
          (n) => n.getAttribute("fill")?.toUpperCase() === base.toUpperCase(),
        );
        for (const n of paints)
          tile(n, row.finish, row.strength ?? defaultStrength, base);
      }
    }
    if (f.id === "ring" && row.centerFinish) {
      const center = root.querySelector('[data-badge="center"]');
      if (center)
        tile(
          center,
          row.centerFinish,
          row.centerStrength ?? defaultStrength,
          row.center ?? "#FFFFFF",
        );
    }
  }
}
