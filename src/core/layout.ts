import { contour } from "./trace";
import type { Field } from "./model";
import type { Grid } from "./selection";

type Blob = { pixels: number[]; x: number; y: number; r: number; b: number };
const width = (a: Blob) => a.r - a.x + 1,
  height = (a: Blob) => a.b - a.y + 1;
const hex = (n: number) => "#" + n.toString(16).padStart(6, "0").toUpperCase();
function distance(a: number, b: number) {
  return Math.max(
    Math.abs((a >> 16) - (b >> 16)),
    Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)),
    Math.abs((a & 255) - (b & 255)),
  );
}
function merge(a: Blob, b: Blob) {
  a.x = Math.min(a.x, b.x);
  a.y = Math.min(a.y, b.y);
  a.r = Math.max(a.r, b.r);
  a.b = Math.max(a.b, b.b);
  for (const p of b.pixels) a.pixels.push(p);
}
// Work from connected foreground, then repeat the separation inside large
// surfaces. Labels can use the same ink as the page without joining it.
export function layout({ data, width: w, height: h }: Grid) {
  const n = w * h;
  if (w < 120 || h < 120) return [];
  const rgb = new Int32Array(n);
  // Bound histogram memory even for photographic uploads.
  const stride = Math.max(1, Math.ceil(n / 80000));
  const hist = new Map<number, number>();
  let bg = 0,
    peak = 0;
  for (let i = 0; i < n; i++) {
    const c = (rgb[i] =
      (data[i * 4] << 16) | (data[i * 4 + 1] << 8) | data[i * 4 + 2]);
    if (i % stride || data[i * 4 + 3] < 128) continue;
    const count = (hist.get(c) ?? 0) + 1;
    hist.set(c, count);
    if (count > peak) {
      bg = c;
      peak = count;
    }
  }
  // Compression can spread a flat background over many neighboring RGB
  // values. Require a dense neighborhood before attempting layout analysis.
  let noise = 5;
  if (peak * stride < n * 0.13) {
    const buckets = new Map<number, number>();
    let best = 0,
      bin = 0;
    for (const [c, count] of hist) {
      const key = c & 0xf0f0f0;
      const value = (buckets.get(key) ?? 0) + count;
      buckets.set(key, value);
      if (value > best) {
        best = value;
        bin = key;
      }
    }
    let r = 0,
      g = 0,
      b = 0;
    for (const [c, count] of hist) {
      if ((c & 0xf0f0f0) !== bin) continue;
      r += (c >> 16) * count;
      g += ((c >> 8) & 255) * count;
      b += (c & 255) * count;
    }
    if (!best) return [];
    const center =
      (Math.round(r / best) << 16) |
      (Math.round(g / best) << 8) |
      Math.round(b / best);
    let support = 0,
      nearest = Infinity;
    for (const [c, count] of hist) {
      const d = distance(c, center);
      if (d <= 7) support += count;
      if (d < nearest) {
        nearest = d;
        bg = c;
      }
    }
    if (support * stride < n * 0.13) return [];
    noise = 8;
  }
  const state = new Uint8Array(n),
    queue = new Int32Array(n);
  const unit = Math.min(w, h);
  function components(
    list: ArrayLike<number>,
    surface: number,
    tolerance: number,
  ) {
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      state[i] = +(
        data[4 * i + 3] > 100 && distance(rgb[i], surface) > tolerance
      );
    }
    const parts: Blob[] = [];
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      if (!state[i]) continue;
      let tail = 1,
        x = w,
        y = h,
        r = 0,
        b = 0;
      queue[0] = i;
      state[i] = 0;
      for (let t = 0; t < tail; t++) {
        const j = queue[t],
          u = j % w,
          v = Math.floor(j / w);
        x = Math.min(x, u);
        r = Math.max(r, u);
        y = Math.min(y, v);
        b = Math.max(b, v);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const m = j + dy * w + dx;
            if (u + dx >= 0 && u + dx < w && state[m]) {
              state[m] = 0;
              queue[tail++] = m;
            }
          }
      }
      if (tail >= 2)
        parts.push({ pixels: Array.from(queue.subarray(0, tail)), x, y, r, b });
    }
    return parts;
  }
  const whole = Int32Array.from({ length: n }, (_, i) => i);
  const parts = components(whole, bg, noise);
  if (parts.length > 5000) return [];
  const structural = (p: Blob) =>
    width(p) > unit * 0.105 &&
    height(p) > unit * 0.048 &&
    (width(p) > unit * 0.32 || p.pixels.length > width(p) * height(p) * 0.44);
  const large = parts.filter(structural);
  if (
    !large.length ||
    large.length > 30 ||
    (!large.some((p) => width(p) > w * 0.45) && h < 1.85 * w)
  )
    return [];
  if (
    !large.some(
      (p) =>
        width(p) / height(p) > 1.45 &&
        p.pixels.length > width(p) * height(p) * 0.55,
    ) &&
    h < 1.85 * w
  )
    return [];
  const owner = new Int32Array(n),
    depths = [-1];
  let levelNow = 0;
  const items: {
    name: string;
    role: Field["role"];
    fill: string;
    top: number;
    index: number;
  }[] = [];
  function color(p: Blob) {
    let best = 0,
      ink = 0;
    const bins = new Map<number, number>();
    for (const i of p.pixels) {
      const c = rgb[i],
        v = (bins.get(c) ?? 0) + 1;
      bins.set(c, v);
      if (v > best) {
        best = v;
        ink = c;
      }
    }
    return ink;
  }
  function add(p: Blob, name: string, role: Field["role"], ink = color(p)) {
    const index = items.length + 1;
    depths.push(levelNow);
    items.push({ name, role, fill: hex(ink), top: p.y, index });
    for (const i of p.pixels) owner[i] = index;
  }
  function blocks(letters: Blob[], parent: string, level: number) {
    const rows: Blob[] = [];
    for (const p of letters.sort((a, b) => a.y - b.y || a.x - b.x)) {
      if (p.pixels.some((i) => depths[owner[i]] > level)) continue;
      if (p.pixels.length < Math.max(2, unit * 0.003)) continue;
      if (width(p) > 0.32 * w && height(p) < unit * 0.01) {
        add(p, "Divider", "ornament");
        continue;
      }
      const row = rows.find(
        (q) =>
          p.y <= q.b + unit * 0.006 &&
          p.x <= q.r + unit * 0.16 &&
          p.r >= q.x - unit * 0.16,
      );
      if (row) merge(row, p);
      else rows.push(p);
    }
    for (let i = 0; i < rows.length; i++)
      for (let j = i + 1; j < rows.length; j++) {
        const a = rows[i],
          b = rows[j];
        if (
          a.y <= b.b &&
          b.y <= a.b &&
          a.x <= b.r + unit * 0.13 &&
          b.x <= a.r + unit * 0.13
        ) {
          merge(a, b);
          rows.splice(j--, 1);
        }
      }
    const lines: Blob[] = [];
    for (const p of rows.sort((a, b) => a.y - b.y)) {
      const last = lines.at(-1);
      if (
        last &&
        p.y - last.b < Math.max(3, Math.min(height(last), height(p)) * 0.92) &&
        p.x < last.r &&
        p.r > last.x &&
        distance(color(p), color(last)) < 35 &&
        height(last) < unit * 0.22
      )
        merge(last, p);
      else lines.push(p);
    }
    for (const p of lines) {
      if (p.pixels.length < unit * 0.025) continue;
      const logo =
        !parent &&
        p.y < h * 0.29 &&
        height(p) > unit * 0.06 &&
        width(p) < w * 0.45;
      const name = logo
        ? "Logo"
        : parent === "Top banner"
          ? "Banner text"
          : parent.includes("button")
            ? "Button label"
            : parent === "Badge"
              ? "Monogram"
              : height(p) > unit * 0.055
                ? height(p) > unit * 0.12 &&
                  p.pixels.length / (width(p) * height(p)) < 0.24 &&
                  width(p) > w * 0.7 &&
                  height(p) < unit * 0.2
                  ? "Body copy"
                  : "Headline"
                : "Text label";
      add(p, name, logo ? "logo" : "lettering");
    }
  }
  function split(list: Blob[], parent = "", depth = 0) {
    const letters: Blob[] = [];
    for (const p of list) {
      levelNow = depth;
      if (p.pixels.some((i) => depths[owner[i]] > depth)) continue;
      const W = width(p),
        H = height(p),
        ratio = W / H,
        coverage = p.pixels.length / (W * H);
      if (
        depth > 2 ||
        parent.includes("button") ||
        parent === "Badge" ||
        parent === "Top banner" ||
        !(
          structural(p) ||
          (depth &&
            W > unit * 0.055 &&
            ratio > 0.7 &&
            ratio < 1.3 &&
            H > unit * 0.055 &&
            coverage < 0.24)
        )
      ) {
        letters.push(p);
        continue;
      }
      const top = p.y < h * 0.06 && W > w * 0.78 && ratio > 3;
      const ring = coverage < 0.28;
      const badge = ratio > 0.74 && ratio < 1.3 && W < unit * 0.34;
      const button = !top && ratio > 1.38 && H < unit * 0.27;
      const spans = new Int32Array(H * 2);
      for (let j = 0; j < H; j++) spans[2 * j] = w;
      for (const i of p.pixels) {
        const k = (Math.floor(i / w) - p.y) * 2;
        spans[k] = Math.min(spans[k], i % w);
        spans[k + 1] = Math.max(spans[k + 1], i % w);
      }
      const arch =
        !button &&
        !badge &&
        !top &&
        spans[2 * Math.floor(H * 0.08)] > p.x + W * 0.14 &&
        spans[2 * Math.floor(H * 0.8)] < p.x + W * 0.08;
      const name = top
        ? "Top banner"
        : badge
          ? "Badge"
          : button
            ? ring
              ? "Outlined button"
              : "Filled button"
            : arch
              ? "Arched card"
              : "Card";
      const ink = color(p);
      add(
        p,
        name,
        top || button ? "highlight" : badge ? "logo" : "ornament",
        ink,
      );
      const inside: number[] = [];
      for (let j = 0; j < H; j++) {
        const start = spans[2 * j],
          end = spans[2 * j + 1];
        for (let x = start; x <= end; x++) {
          const i = (p.y + j) * w + x;
          if (ring) {
            if (!owner[i] || owner[i] !== items.length) inside.push(i);
          } else {
            owner[i] = items.length;
            inside.push(i);
          }
        }
      }
      if (!inside.length) continue;
      const base = ring ? color({ ...p, pixels: inside }) : ink;
      const pieces = components(
        inside,
        base,
        ring ? 10 : Math.max(7, distance(base, bg) * 0.18),
      );
      const nested: Blob[] = [];
      for (const piece of pieces) {
        const border = width(piece) > W * 0.91 && height(piece) > H * 0.85;
        if (border) {
          if (!ring && !button && !top && piece.pixels.length < W * H * 0.12)
            add(piece, "Card border", "ornament");
          continue;
        }
        if (
          (button || badge) &&
          (piece.y < p.y + H * 0.13 ||
            piece.b > p.b - H * 0.13 ||
            piece.x < p.x + W * 0.04 ||
            piece.r > p.r - W * 0.04)
        )
          continue;
        if (
          !ring &&
          (piece.x <= p.x + 1 ||
            piece.r >= p.r - 1 ||
            piece.y <= p.y + 1 ||
            piece.b >= p.b - 1)
        )
          continue;
        nested.push(piece);
      }
      split(nested, name, depth + 1);
    }
    levelNow = depth;
    blocks(letters, parent, depth);
  }
  split(parts);
  if (items.length > 100 || !items.length) return [];
  // Bound contour memory for textured or noisy backgrounds.
  let changes = 0;
  for (let i = 0; i < n; i++) {
    if (i % w && owner[i] !== owner[i - 1]) changes++;
    if (i >= w && owner[i] !== owner[i - w]) changes++;
    if (changes > 200000) return [];
  }
  const groups = Array.from({ length: items.length + 1 }, () => [] as number[]);
  for (let i = 0; i < n; i++)
    if (data[i * 4 + 3] >= 100) groups[owner[i]].push(i);
  const names = new Map<string, number>();
  let size = 0;
  const result = [
    {
      name: "Page background",
      fill: hex(bg),
      role: "background" as const,
      index: 0,
      top: -1,
    },
    ...items.sort((a, b) => a.top - b.top),
  ].flatMap((p) => {
    const pixels = groups[p.index];
    if (!pixels.length) return [];
    const num = (names.get(p.name) ?? 0) + 1;
    names.set(p.name, num);
    const path = contour(Int32Array.from(pixels), pixels.length, w, owner);
    size += path.length;
    return [
      {
        id: "element" + p.index,
        name: p.name + (num > 1 ? " " + num : ""),
        fill: p.fill,
        role: p.role,
        page: 0,
        traced: true,
        path,
      },
    ];
  });
  return size < 1200000 ? result : [];
}
