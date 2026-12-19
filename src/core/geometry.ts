import type { Design, Values } from "./model";
export const origin = { x: 0, y: 0, scale: 1, angle: 0 };
export type Pose = typeof origin;
export const movable = (f: Design["fields"][number]) =>
  !f.ignore && !f.box && f.role !== "background";
// Safari can expose legacy SVGMatrix objects. Copy their six numeric
// components before combining transforms, and skip unmounted/hidden views.
function screen(node: SVGGraphicsElement) {
  const m = node.getScreenCTM?.();
  if (!m || !(m.a * m.d - m.b * m.c)) return;
  return new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]);
}
export function bounds(svg: SVGSVGElement, id: string) {
  const inv = screen(svg)?.inverse();
  if (!inv) return;
  const rects = Array.from(svg.querySelectorAll('[data-id="' + id + '"]'))
    .filter((n) => n.getAttribute("display") !== "none")
    .map((n) => n.getBoundingClientRect());
  if (!rects.length) return;
  const a = new DOMPoint(
    Math.min(...rects.map((r) => r.left)),
    Math.min(...rects.map((r) => r.top)),
  ).matrixTransform(inv);
  const b = new DOMPoint(
    Math.max(...rects.map((r) => r.right)),
    Math.max(...rects.map((r) => r.bottom)),
  ).matrixTransform(inv);
  return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
}
export function position(
  root: Element,
  d: Design,
  page: number,
  values: Values,
) {
  const fields = d.fields.filter(
    (f) => f.page === page && movable(f) && values[f.id]?.pose,
  );
  if (!fields.length) return;
  const svg = document.importNode(root, true) as unknown as SVGSVGElement;
  svg.style.cssText = "position:fixed;visibility:hidden;width:600px;top:0";
  document.body.append(svg);
  try {
    for (const f of fields) {
      const pose = values[f.id].pose!,
        box = bounds(svg, f.id);
      if (!box) continue;
      const cx = box.x + box.w / 2,
        cy = box.y + box.h / 2;
      const shift = new DOMMatrix()
        .translate(pose.x + cx, pose.y + cy)
        .rotate(pose.angle)
        .scale(pose.scale)
        .translate(-cx, -cy);
      transformParts(svg, root, f.id)(shift);
    }
  } finally {
    svg.remove();
  }
}

// Cache parent coordinates once per gesture. Live preview and final export
// must transform exactly the same parts, including all badge borders.
export function transformParts(svg: SVGSVGElement, root: Element, id: string) {
  const selector =
    '[data-id="' + id + '"]' + (id === "ring" ? ",[data-badge]" : "");
  const nodes = root.querySelectorAll(selector);
  const inv = screen(svg)?.inverse();
  const parts = Array.from(svg.querySelectorAll(selector)).flatMap((el, i) => {
    const parent =
      el.parentElement &&
      screen(el.parentElement as unknown as SVGGraphicsElement);
    if (!inv || !parent || !nodes[i]) return [];
    const m = inv.multiply(parent);
    return [
      {
        node: nodes[i],
        original: nodes[i].getAttribute("transform"),
        m,
        back: m.inverse(),
      },
    ];
  });
  return (shift?: DOMMatrix) => {
    for (const { node, original, m, back } of parts) {
      if (!shift) {
        if (original === null) node.removeAttribute("transform");
        else node.setAttribute("transform", original);
        continue;
      }
      const a = back.multiply(shift).multiply(m);
      const values = [a.a, a.b, a.c, a.d, a.e, a.f];
      if (values.every(Number.isFinite))
        node.setAttribute(
          "transform",
          "matrix(" + values.join(" ") + ") " + (original ?? ""),
        );
    }
  };
}
