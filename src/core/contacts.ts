import type { Field } from "./model";
import type { Pose } from "./geometry";

// Sample isolated SVG paint once at tool entry. During a gesture only the
// moving mask changes. Transparent counters and the badge interior stay clear.
export async function contactMap(
  svg: SVGSVGElement,
  field: Field,
  others: Field[],
  signal: AbortSignal,
  linked: Field[] = [],
) {
  const { width, height, x, y } = svg.viewBox.baseVal;
  if (!width || !height || !others.length) return;
  const k = 560 / Math.max(width, height);
  const canvas = document.createElement("canvas");
  const w = (canvas.width = Math.ceil(width * k)),
    h = (canvas.height = Math.ceil(height * k));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const root = svg.cloneNode(true) as SVGSVGElement;
  root.setAttribute("width", String(w));
  root.setAttribute("height", String(h));
  const center = root.querySelector('[data-badge="center"]');
  if (center) center.setAttribute("data-id", "badge-cutout");
  root.querySelector('[data-badge="inner"]')?.setAttribute("data-id", "ring");
  // Remove unassigned artwork but preserve resources such as clip paths.
  root
    .querySelectorAll(
      "path,rect,circle,ellipse,line,polyline,polygon,text,image,use",
    )
    .forEach((n) => {
      if (!n.closest("[data-id],defs,clipPath,mask,pattern")) n.remove();
    });
  const nodes = Array.from(root.querySelectorAll("[data-id]")).filter(
    (n) => n.getAttribute("display") !== "none",
  );
  // A pixel can belong to several layers. Intern repeated combinations
  // so the per-pixel map stays one integer even on a deep stack.
  const groups: number[][] = [[], ...others.map((_, i) => [i + 1])];
  const owners = new Uint32Array(w * h);
  const peers = linked.length ? new Uint32Array(w * h) : undefined;
  // Rasterize in sequence to bound decoded image memory on phones.
  let moving: HTMLCanvasElement | undefined;
  let cutout: Uint8ClampedArray | undefined;
  const layers = [field, ...others].map((item) => item.id);
  if (center) layers.unshift("badge-cutout");
  for (const [index, id] of layers.entries()) {
    const i = index - Number(!!center);
    if (signal.aborted) return;
    let found = false;
    for (const node of nodes) {
      const match = node.getAttribute("data-id") === id;
      found ||= match;
      if (match) node.removeAttribute("display");
      else node.setAttribute("display", "none");
    }
    if (!found) continue;
    const img = new Image();
    img.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(new XMLSerializer().serializeToString(root));
    await img.decode();
    if (signal.aborted) return;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    if (i < 0) {
      cutout = ctx.getImageData(0, 0, w, h).data;
      continue;
    }
    // The opaque badge masks the floral stems printed behind it.
    if (
      (id === "ring" ||
        (id === "flora" &&
          !!center &&
          !!(
            root
              .querySelector('[data-id="flora"]')!
              .compareDocumentPosition(center) & 4
          ) &&
          i > 0 &&
          field.id !== "ring")) &&
      cutout
    ) {
      const mask = ctx.getImageData(0, 0, w, h);
      for (let p = 3; p < mask.data.length; p += 4)
        if (cutout[p] > 0) mask.data[p] = 0;
      ctx.putImageData(mask, 0, 0);
    }
    if (!i) {
      moving = document.createElement("canvas");
      moving.width = w;
      moving.height = h;
      moving.getContext("2d")!.drawImage(canvas, 0, 0);
    } else {
      const destination =
        peers && linked.includes(others[i - 1]) ? peers : owners;
      const pixels = ctx.getImageData(0, 0, w, h).data;
      const unions = new Map<number, number>([[0, i]]);
      for (let p = 0; p < owners.length; p++) {
        if (pixels[4 * p + 3] <= 24) continue;
        const prior = destination[p];
        let joint = unions.get(prior);
        if (joint === undefined) {
          joint = groups.push([...groups[prior], i]) - 1;
          unions.set(prior, joint);
        }
        destination[p] = joint;
      }
    }
  }
  if (!moving) return;
  const source = moving;
  return (base: Pose, next: Pose, cx: number, cy: number) => {
    const a = (cx - x) * k,
      b = (cy - y) * k;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(a + (next.x - base.x) * k, b + (next.y - base.y) * k);
    ctx.rotate(((next.angle - base.angle) * Math.PI) / 180);
    ctx.scale(next.scale / base.scale, next.scale / base.scale);
    ctx.drawImage(source, -a, -b);
    ctx.restore();
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const hits = new Map<number, number>();
    const cells = new Set<number>();
    // A linked layer translates with the selection. Sample its original
    // mask at the inverse displacement, retaining internal overlap warnings.
    const dx = Math.round((next.x - base.x) * k),
      dy = Math.round((next.y - base.y) * k);
    for (let p = 0; p < owners.length; p++) {
      if (pixels[4 * p + 3] <= 24) continue;
      const u = p % w,
        v = Math.floor(p / w);
      const owner = owners[p],
        peer = peers && u - dx >= 0 && u - dx < w ? peers[p - dx - dy * w] : 0;
      if (!owner && !peer) continue;
      if (owner) hits.set(owner, (hits.get(owner) ?? 0) + 1);
      if (peer) hits.set(peer, (hits.get(peer) ?? 0) + 1);
      cells.add(u - (u % 4) + (v - (v % 4)) * w);
    }
    const totals = new Map<number, number>();
    for (const [key, count] of hits)
      for (const id of groups[key])
        totals.set(id, (totals.get(id) ?? 0) + count);
    const names = [...totals]
      .filter(([, count]) => count >= 2)
      .map(([id]) => others[id - 1].name);
    if (!names.length) return;
    // Coalesce adjacent cells so large fills do not create huge SVG paths.
    let path = "";
    for (const p of cells) {
      let span = 4;
      while ((p % w) + span < w && cells.delete(p + span)) span += 4;
      path +=
        "M" +
        (x + (p % w) / k).toFixed(2) +
        " " +
        (y + Math.floor(p / w) / k).toFixed(2) +
        "h" +
        (span / k).toFixed(2) +
        "v" +
        (4 / k).toFixed(2) +
        "h-" +
        (span / k).toFixed(2) +
        "Z";
    }
    return { names, path };
  };
}
