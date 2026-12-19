import { render, prepare } from "./art";
import { masks } from "./intake";
import { group, validate, type Design, type Field } from "./model";
import { colorName } from "./paint";
import { describe, type Grid, type Mask } from "./selection";

export function canRefine(d: Design, f: Field) {
  return (
    !!(f.repair || f.traced || (f.box && d.raster)) &&
    !f.ignore &&
    !group(d, f).some((x) => x.lock || x.allowed)
  );
}
async function image(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}
export function pathMask(path: string, w: number, h: number) {
  const ctx = surface(w, h);
  ctx.fill(new Path2D(path), "evenodd");
  return alpha(ctx.getImageData(0, 0, w, h));
}
function alpha(g: Grid) {
  const bits = new Uint8Array(g.width * g.height);
  for (let i = 0; i < bits.length; i++) bits[i] = +(g.data[4 * i + 3] >= 100);
  return bits;
}
export async function loadRepair(d: Design, f: Field) {
  const page = f.page;
  const svg = new DOMParser().parseFromString(
    render(d, page, {}, "repair", false),
    "image/svg+xml",
  ).documentElement;
  const [, , w, h] = svg.getAttribute("viewBox")!.split(/[ ,]+/).map(Number);
  const traced = d.fields.some((x) => x.page === page && x.traced);
  const scale = d.raster || traced ? 1 : 1200 / Math.max(w, h);
  const width = Math.max(1, Math.round(w * scale)),
    height = Math.max(1, Math.round(h * scale));
  if (Math.max(width, height) > 1900)
    throw Error("This image is too large for field repair.");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  const source = await image(
    d.raster ??
      "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.outerHTML),
  );
  const ctx = surface(width, height);
  ctx.drawImage(source, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  const allowed = alpha(pixels);
  const sourceDoc = new DOMParser().parseFromString(
    d.pages[page],
    "image/svg+xml",
  );
  async function read(x: Field) {
    if (x.repair) return pathMask(x.repair.path, width, height);
    const node = sourceDoc.querySelector('[data-id="' + x.id + '"]');
    if (x.box && d.raster && node) {
      const mask = surface(width, height);
      mask.drawImage(
        await image(node.getAttribute("href")!),
        0,
        0,
        width,
        height,
      );
      return alpha(mask.getImageData(0, 0, width, height));
    }
    return pathMask(node?.getAttribute("d") ?? "", width, height);
  }
  for (const x of d.fields) {
    if (
      x.page !== page ||
      x.ignore ||
      !(x.traced || x.repair || (x.box && d.raster)) ||
      canRefine(d, x)
    )
      continue;
    const blocked = await read(x);
    for (let i = 0; i < blocked.length; i++) if (blocked[i]) allowed[i] = 0;
  }
  const empty = new Uint8Array(width * height);
  const current = canRefine(d, f) ? await read(f) : empty;
  return { pixels, allowed, current, empty, traced };
}
export type Source = Awaited<ReturnType<typeof loadRepair>>;
export async function repairProject(
  d: Design,
  f: Field,
  src: Source,
  mask: Mask,
  edit: boolean,
  shade: boolean,
  name: string,
  role: Field["role"],
) {
  if (edit && !canRefine(d, f)) throw Error("This field is protected.");
  const { width, height } = src.pixels;
  const { fill, path, box } = describe(mask, src.pixels);
  let n = 1;
  while (d.fields.some((x) => x.id === "repair" + n)) n++;
  const id = edit ? f.id : "repair" + n;
  const repair = {
    width,
    height,
    path,
    shade,
    manual: !edit || !!f.repair?.manual,
  };
  const span: [number, number] = [box[0], box[0] + box[2]];
  const fields = edit
    ? d.fields.map((x) =>
        x === f ? { ...x, repair, traceSpan: x.traced ? span : undefined } : x,
      )
    : [
        ...d.fields,
        {
          id,
          name: name.trim() || colorName(fill) + " · " + n,
          page: f.page,
          fill,
          role,
          repair,
          ...(src.traced
            ? { traced: true, traceSpan: span }
            : d.raster
              ? { box }
              : {}),
        },
      ];
  return rebuild(validate({ ...d, fields, target: id }));
}
export async function rebuild(d: Design) {
  return prepare(d.raster ? await masks(d, d.raster) : d);
}
