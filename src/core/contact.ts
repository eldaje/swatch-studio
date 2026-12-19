import { contrast, type Design, type Field } from "./model";
// Render a low-resolution field-ID map to discard invisible or occluded intersections.
export async function neighbors(svg: string, d: Design, f: Field) {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  const [, , w, h] = root.getAttribute("viewBox")!.split(/ +/).map(Number);
  const canvas = document.createElement("canvas"),
    k = 640 / Math.max(w, h);
  canvas.width = Math.max(1, Math.round(w * k));
  canvas.height = Math.max(1, Math.round(h * k));
  root.setAttribute("width", String(canvas.width));
  root.setAttribute("height", String(canvas.height));
  root.querySelectorAll("image,filter").forEach((n) => n.remove());
  const fields = d.fields.filter((x) => x.page === f.page && !x.ignore);
  const codes = new Map<number, string>();
  for (const [i, x] of fields.entries()) {
    const code = ((i + 1) * 104729) % 16777216;
    codes.set(code, x.id);
    const ink = "#" + code.toString(16).padStart(6, "0");
    for (const el of root.querySelectorAll('[data-id="' + x.id + '"]')) {
      for (const node of [el, ...el.querySelectorAll("*")]) {
        for (const attr of ["opacity", "fill-opacity", "stroke-opacity"])
          node.removeAttribute(attr);
        for (const p of ["stroke", "fill"])
          if (
            node.getAttribute(p) !== "none" &&
            (node.hasAttribute(p) || (node === el && p === "fill"))
          )
            node.setAttribute(p, ink);
      }
    }
  }
  const img = new Image();
  img.src =
    "data:image/svg+xml;charset=utf-8," + encodeURIComponent(root.outerHTML);
  await img.decode();
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const id = (i: number) =>
    pixels[i + 3] === 255
      ? codes.get((pixels[i] << 16) + (pixels[i + 1] << 8) + pixels[i + 2])
      : undefined;
  const seen = new Set<string>();
  for (let i = 0; i < pixels.length; i += 4)
    if (id(i) === f.id) {
      for (const step of [-4, 4, canvas.width * 4, -canvas.width * 4]) {
        if (
          Math.abs(step) === 4 &&
          ((i / 4) % canvas.width < 2 ||
            (i / 4) % canvas.width >= canvas.width - 2)
        )
          continue;
        const adjacent = id(i + step) ?? id(i + step * 2);
        if (adjacent && adjacent !== f.id) seen.add(adjacent);
      }
    }
  return fields.filter((x) => seen.has(x.id) && x.role !== "background");
}
export function touching(d: Design, f: Field, g: Field) {
  const ink = (x: Field) =>
    d.values[x.id]?.stroke ?? x.stroke ?? d.values[x.id]?.fill ?? x.fill;
  const a = ink(f),
    b = ink(g);
  return a && b ? contrast(a, b) : Infinity;
}
