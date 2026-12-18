import { contour } from "./trace";
export type Grid = { width: number; height: number; data: Uint8ClampedArray };
export type Mask = Uint8Array;
export type Point = { x: number; y: number };

// Compare with the seed, never with the previous pixel. This prevents a slow
// gradient from carrying a connected selection across the entire image.
export function wand(
  g: Grid,
  p: Point,
  tolerance: number,
  all = false,
  edges = 0,
  allowed?: Mask,
) {
  const { width: w, height: h, data } = g,
    n = w * h,
    selected = new Uint8Array(n);
  const seed = Math.floor(p.y) * w + Math.floor(p.x);
  if ((allowed && !allowed[seed]) || !data[4 * seed + 3]) return selected;
  const delta = (i: number, j: number) =>
    Math.max(
      Math.abs(data[4 * i] - data[4 * j]),
      Math.abs(data[4 * i + 1] - data[4 * j + 1]),
      Math.abs(data[4 * i + 2] - data[4 * j + 2]),
      Math.abs(data[4 * i + 3] - data[4 * j + 3]),
    );
  const match = (i: number) =>
    (!allowed || allowed[i]) && data[i * 4 + 3] && delta(i, seed) <= tolerance;
  if (all) {
    for (let i = 0; i < n; i++) if (match(i)) selected[i] = 1;
  } else {
    const queue = new Int32Array(n);
    let tail = 0;
    function push(i: number, from: number) {
      if (
        !selected[i] &&
        match(i) &&
        (!edges || delta(i, from) <= 256 - edges)
      ) {
        selected[i] = 1;
        queue[tail++] = i;
      }
    }
    push(seed, seed);
    for (let k = 0; k < tail; k++) {
      const i = queue[k];
      if (i % w) push(i - 1, i);
      if (i % w < w - 1) push(i + 1, i);
      if (i >= w) push(i - w, i);
      if (i < n - w) push(i + w, i);
    }
  }
  return selected;
}
export function paint(
  mask: Mask,
  g: Grid,
  a: Point,
  b: Point,
  r: number,
  value: number,
) {
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, r / 2)),
  );
  for (let j = 0; j <= steps; j++) {
    const x = a.x + ((b.x - a.x) * j) / steps,
      y = a.y + ((b.y - a.y) * j) / steps;
    for (
      let v = Math.max(0, Math.floor(y - r));
      v < Math.min(g.height, y + r);
      v++
    ) {
      const span = Math.sqrt(Math.max(0, r * r - (v + 0.5 - y) ** 2));
      for (
        let u = Math.max(0, Math.ceil(x - span - 0.5));
        u <= Math.min(g.width - 1, x + span - 0.5);
        u++
      ) {
        const i = v * g.width + u;
        if (g.data[4 * i + 3]) mask[i] = value;
      }
    }
  }
}
export type Adjustment =
  "Expand" | "Contract" | "Smooth" | "Border" | "Fill gaps" | "Clean specks";
export function refine(mask: Mask, w: number, action: Adjustment) {
  const n = mask.length,
    out = mask.slice();
  if (action === "Fill gaps" || action === "Clean specks") {
    const value = action === "Fill gaps" ? 0 : 1,
      seen = new Uint8Array(n),
      q = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      if (seen[i] || mask[i] !== value) continue;
      let edge = false,
        tail = 0;
      function visit(j: number) {
        if (!seen[j] && mask[j] === value) {
          seen[j] = 1;
          q[tail++] = j;
        }
      }
      visit(i);
      for (let k = 0; k < tail; k++) {
        const j = q[k];
        if (j < w || j >= n - w || !(j % w) || j % w === w - 1) edge = true;
        if (j % w) visit(j - 1);
        if (j % w < w - 1) visit(j + 1);
        if (j >= w) visit(j - w);
        if (j < n - w) visit(j + w);
      }
      if (value ? tail < 12 : !edge)
        for (let k = 0; k < tail; k++) out[q[k]] = 1 - value;
    }
    return out;
  }
  for (let i = 0; i < n; i++) {
    let count = 0;
    for (let j = i - w; j <= i + w; j += w)
      if (j >= 0 && j < n) {
        count += mask[j];
        if (i % w) count += mask[j - 1];
        if (i % w < w - 1) count += mask[j + 1];
      }
    out[i] = +(action === "Expand"
      ? count > 0
      : action === "Smooth"
        ? count >= 5
        : action === "Border"
          ? !!mask[i] && count < 9
          : count === 9);
  }
  return out;
}
export function describe(mask: Mask, g: Grid) {
  const w = g.width,
    indices = new Int32Array(mask.length),
    channels = [0, 0, 0];
  let left = w,
    right = 0,
    top = g.height,
    bottom = 0,
    n = 0,
    edges = 0;
  for (let i = 0; i < mask.length; i++)
    if (mask[i]) {
      const x = i % w,
        y = Math.floor(i / w);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      indices[n++] = i;
      for (let k = 0; k < 3; k++) channels[k] += g.data[i * 4 + k];
      edges +=
        +(!x || !mask[i - 1]) +
        +(x === w - 1 || !mask[i + 1]) +
        +!mask[i - w] +
        +!mask[i + w];
    }
  if (!n) throw Error("Select part of the artwork first.");
  if (edges > 120000)
    throw Error("Too many edges. Clean specks or select a smaller area.");
  const fill =
    "#" +
    channels
      .map((v) =>
        Math.round(v / n)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase();
  const path = contour(indices, n, w, Int32Array.from(mask));
  return {
    fill,
    path,
    box: [left, top, right - left + 1, bottom - top + 1] as [
      number,
      number,
      number,
      number,
    ],
  };
}
