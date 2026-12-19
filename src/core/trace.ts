import { schema } from "./model";
import { colorName } from "./paint";
type Point = number[];
const distance = (a: Point, b: Point) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
// Separate chroma from lightness so relief on a single strap stays together.
function feature(r: number, g: number, b: number) {
  const light = 0.25 * r + 0.55 * g + 0.2 * b,
    scale = 205 / (85 + light);
  return [(r - g) * scale, (g - b) * scale, light * 0.43];
}
function nearest(p: Point, centers: Point[]) {
  let best = Infinity,
    index = 0;
  centers.forEach((c, i) => {
    const dist = distance(p, c);
    if (dist < best) {
      best = dist;
      index = i;
    }
  });
  return { best, index };
}
export function segment(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  count: number,
) {
  const bins = new Map<number, { p: Point; n: number; id: number }>();
  const ids = new Int32Array(w * h);
  for (let i = 0; i < ids.length; i++) {
    const k = i * 4;
    if (data[k + 3] < 90) {
      ids[i] = -1;
      continue;
    }
    const r = data[k],
      g = data[k + 1],
      b = data[k + 2],
      key = (r >> 3) * 1024 + (g >> 3) * 32 + (b >> 3);
    let bin = bins.get(key);
    if (!bin) {
      bin = { p: feature(r, g, b), n: 0, id: 0 };
      bins.set(key, bin);
    }
    bin.n++;
    ids[i] = key;
  }
  const pool = [...bins.values()].sort((a, b) => b.n - a.n);
  if (!pool.length) throw Error("No opaque regions found");
  const centers = [pool[0].p];
  while (centers.length < count) {
    let score = 0,
      seed: Point | undefined;
    for (const { p, n } of pool) {
      const { best } = nearest(p, centers);
      if (best < 100) continue;
      const merit = best * Math.sqrt(n);
      if (merit > score) {
        seed = p;
        score = merit;
      }
    }
    if (!seed) break;
    centers.push(seed);
  }
  for (let pass = 0; pass < 12; pass++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const bin of pool) {
      bin.id = nearest(bin.p, centers).index;
      const s = sums[bin.id];
      for (let k = 0; k < 3; k++) s[k] += bin.p[k] * bin.n;
      s[3] += bin.n;
    }
    sums.forEach((s, i) => {
      if (s[3]) centers[i] = s.slice(0, 3).map((v) => v / s[3]);
    });
  }
  for (let i = 0; i < ids.length; i++)
    if (ids[i] >= 0) ids[i] = bins.get(ids[i])!.id;
  if (pool.length <= count) return ids;
  // Majority cleanup keeps long contours and removes isolated JPEG speckles.
  const labels = ids.slice(),
    votes = new Uint8Array(centers.length);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (ids[i] < 0) continue;
      votes.fill(0);
      for (let a = i - w; a <= i + w; a += w)
        for (let j = a - 1; j <= a + 1; j++) {
          const v = ids[j];
          if (v >= 0 && ++votes[v] >= 5) labels[i] = v;
        }
    }
  // Temporarily cut strong relief edges before flooding, even when
  // both sides fell into one color cluster. Reclaim these pixels below.
  const light = (j: number) =>
    0.25 * data[j * 4] + 0.55 * data[j * 4 + 1] + 0.2 * data[j * 4 + 2];
  for (let i = w + 1; i < labels.length - w - 1; i++) {
    if (
      labels[i] < 0 ||
      i % w === 0 ||
      i % w === w - 1 ||
      ids[i - 1] < 0 ||
      ids[i + 1] < 0 ||
      ids[i - w] < 0 ||
      ids[i + w] < 0
    )
      continue;
    if (
      Math.max(
        Math.abs(light(i + 1) - light(i - 1)),
        Math.abs(light(i + w) - light(i - w)),
      ) > 50
    )
      labels[i] = -2;
  }
  return labels;
}
// Walk clockwise boundary edges. Even-odd fill retains holes and nested islands.
export function contour(
  pixels: Int32Array,
  n: number,
  w: number,
  labels: Int32Array,
) {
  const stride = w + 1,
    edges = new Map<number, number[]>();
  function edge(a: number, b: number) {
    const list = edges.get(a);
    if (list) list.push(b);
    else edges.set(a, [b]);
  }
  for (let j = 0; j < n; j++) {
    const i = pixels[j],
      x = i % w,
      a = i + Math.floor(i / w),
      c = a + stride + 1,
      v = labels[i];
    if (labels[i - w] !== v) edge(a, a + 1);
    if (x === w - 1 || labels[i + 1] !== v) edge(a + 1, c);
    if (labels[i + w] !== v) edge(c, c - 1);
    if (!x || labels[i - 1] !== v) edge(c - 1, a);
  }
  let path = "";
  for (const start of edges.keys())
    while (edges.get(start)?.length) {
      let a = start,
        previous = 0;
      path += "M" + (a % stride) + " " + Math.floor(a / stride);
      do {
        const list = edges.get(a)!;
        const b = list.pop()!;
        if (!list.length) edges.delete(a);
        if (previous && b - a !== previous)
          path +=
            Math.abs(previous) === 1
              ? "H" + (a % stride)
              : "V" + Math.floor(a / stride);
        previous = b - a;
        a = b;
      } while (a !== start);
      path += "Z";
    }
  return path;
}
// Link nearby pieces only. A color match across the page is not enough
// evidence that two ribbons belong to the same object.
function linkParts(
  parts: { fill: string; role: string; group: string }[],
  owners: Int32Array,
  w: number,
  h: number,
) {
  const parent = parts.map((_, i) => i);
  function root(i: number): number {
    return parent[i] === i ? i : (parent[i] = root(parent[i]));
  }
  const inks = parts.map(({ fill }) => {
    const [r, g, b] = [1, 3, 5].map((k) => parseInt(fill.slice(k, k + 2), 16));
    return {
      hue: Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b),
      chroma: Math.max(r, g, b) - Math.min(r, g, b),
      light: Math.max(r, g, b),
    };
  });
  const reach = Math.max(3, Math.round(Math.min(w, h) * 0.034));
  const stride = parts.length;
  const close = new Uint32Array(stride * stride);
  function scan(i: number, step: number, limit: number) {
    const a = owners[i];
    if (a < 0 || !limit || a === owners[i + step]) return;
    for (let k = 1; k <= limit; k++) {
      const b = owners[i + step * k];
      if (b >= 0 && a !== b) close[a * stride + b]++;
    }
  }
  for (let i = 0; i < owners.length; i++) {
    scan(i, 1, Math.min(reach, w - 1 - (i % w)));
    const down = Math.min(reach, h - 1 - Math.floor(i / w));
    scan(i, w, down);
    scan(i, w + 1, Math.min(down, w - 1 - (i % w)));
    scan(i, w - 1, Math.min(down, i % w));
  }
  // Parts arrive in descending area. A small shadow can attach to
  // one larger face, but cannot act as a bridge between two large faces.
  for (let j = 1; j < stride; j++) {
    let score = 0;
    for (let i = 0; i < j; i++) {
      const a = parts[i],
        b = parts[j];
      if (a.role !== b.role || a.role === "background") continue;
      const same = a.group === b.group;
      if (a.role === "lettering") {
        if (same) parent[j] = root(i);
        continue;
      }
      const contact = close[i * stride + j] + close[j * stride + i];
      if (same && contact >= reach) {
        parent[j] = root(i);
        break;
      }
      if (contact < reach * 2) continue;
      const x = inks[root(i)],
        y = inks[j];
      const hue = Math.cos(x.hue - y.hue);
      const shade =
        Math.min(x.chroma, y.chroma) >= 13 &&
        hue > 0.98 &&
        Math.abs(x.light - y.light) > 18 &&
        Math.min(x.light, y.light) < 140;
      if (!shade) continue;
      const weight = contact;
      if (weight > score) {
        score = weight;
        parent[j] = root(i);
      }
    }
  }
  return parts.map((_, i) => root(i));
}

export function regions(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  count = 9,
) {
  const labels = segment(data, w, h, count),
    seen = new Uint8Array(w * h),
    q = new Int32Array(w * h);
  const parts: {
    n: number;
    start: number;
    id: number;
    fill: string;
    bottom: number;
    top: number;
  }[] = [];
  function visit(i: number, v: number, n: number) {
    if (!seen[i] && labels[i] === v) {
      seen[i] = 1;
      q[n++] = i;
    }
    return n;
  }
  function flood(start: number) {
    const id = labels[start];
    let n = visit(start, id, 0),
      r = 0,
      g = 0,
      b = 0,
      top = h,
      bottom = 0;
    for (let j = 0; j < n; j++) {
      const i = q[j],
        x = i % w,
        y = Math.floor(i / w);
      r += data[i * 4];
      g += data[i * 4 + 1];
      b += data[i * 4 + 2];
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (x) n = visit(i - 1, id, n);
      if (x < w - 1) n = visit(i + 1, id, n);
      n = visit(i - w, id, n);
      n = visit(i + w, id, n);
    }
    const fill =
      "#" +
      [r, g, b]
        .map((v) =>
          Math.round(v / n)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
        .toUpperCase();
    return { n, start, id, fill, top, bottom };
  }
  for (let i = 0; i < labels.length; i++)
    if (!seen[i] && labels[i] >= 0) {
      const part = flood(i);
      if (part.n >= Math.max(1, w * h * 0.00035)) parts.push(part);
    }
  // Grow the retained components into unclaimed speckles. Only walk
  // opaque neighbours so transparent counters stay empty in vector exports.
  const retained = parts.sort((a, b) => b.n - a.n).slice(0, 80);
  const owner = new Int32Array(w * h).fill(-1);
  seen.fill(0);
  retained.forEach((part, index) => {
    flood(part.start);
    for (let j = 0; j < part.n; j++) owner[q[j]] = index;
  });
  let tail = 0;
  for (let i = 0; i < owner.length; i++) if (owner[i] >= 0) q[tail++] = i;
  function grow(i: number, v: number) {
    if (owner[i] === -1 && labels[i] !== -1) {
      owner[i] = v;
      q[tail++] = i;
    }
  }
  for (let j = 0; j < tail; j++) {
    const i = q[j],
      x = i % w,
      v = owner[i];
    if (x) grow(i - 1, v);
    if (x < w - 1) grow(i + 1, v);
    grow(i - w, v);
    grow(i + w, v);
  }
  labels.set(owner);
  seen.fill(0);
  let size = 0;
  const traced = retained.flatMap((p, i) => {
    if (size > 450000) throw Error("Too many edges. Try fewer color clusters.");
    const { n } = flood(p.start);
    let left = w,
      right = 0;
    for (let j = 0; j < n; j++) {
      const x = q[j] % w;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
    }
    const path = contour(q, n, w, labels);
    size += path.length;
    const text = p.top > h * 0.68 && p.bottom - p.top < h * 0.16;
    const group = (text ? "Lettering " : "Color ") + (p.id + 1);

    const role = text
      ? "lettering"
      : !i && p.n > w * h * 0.26 && p.top === 0 && p.bottom === h - 1
        ? "background"
        : "logo";
    return [
      {
        path,
        traceSpan: [left, right],
        id: "shape" + i,
        fill: p.fill,
        name:
          (role === "background" ? "Background" : colorName(p.fill)) +
          " · " +
          (i + 1),
        group: role === "background" ? "Background" : group,
        role,
      },
    ];
  });
  const links = linkParts(traced, owner, w, h);
  return traced.map((p, i) => ({
    ...p,
    traceReference: traced[links[i]].fill,
    group: (p.role === "lettering" ? "Lettering " : "Region ") + (links[i] + 1),
  }));
}
export async function trace(
  url: string,
  title: string,
  count = 9,
  slice = 0,
  columns = 1,
) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const width = img.width / columns,
    scale = Math.min(1, 800 / Math.max(width, img.height));
  const canvas = document.createElement("canvas"),
    w = (canvas.width = Math.max(1, Math.round(width * scale))),
    h = (canvas.height = Math.max(1, Math.round(img.height * scale)));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, width * slice, 0, width, img.height, 0, 0, w, h);
  const parts = regions(ctx.getImageData(0, 0, w, h).data, w, h, count);
  if (!parts.length)
    throw Error(
      "No clear boundaries. Try fewer colors or use the original masks.",
    );
  const source =
    columns === 1 && /^data:image\/(jpeg|webp);/.test(url)
      ? url
      : canvas.toDataURL("image/png");
  const paths = parts
    .map(
      (p) =>
        '<path data-id="' +
        p.id +
        '" fill="' +
        p.fill +
        '" fill-opacity="0" fill-rule="evenodd" d="' +
        p.path +
        '"/>',
    )
    .join("");
  const fields = parts.map((p) => ({
    ...p,
    page: 0,
    traced: true,
    group:
      parts.filter((x) => x.group === p.group).length > 1 ? p.group : undefined,
  }));
  return schema.parse({
    version: 1,
    title,
    type: "Other",
    fields,
    target: fields.find((x) => x.role === "logo")?.id ?? fields[0].id,
    pages: [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
        w +
        " " +
        h +
        '"><image width="' +
        w +
        '" height="' +
        h +
        '" href="' +
        source +
        '"/>' +
        paths +
        "</svg>",
    ],
  });
}
