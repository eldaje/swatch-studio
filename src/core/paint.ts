import { colornames as names } from "color-name-list/short";
import {
  colors,
  options,
  group,
  originalPaint,
  type Design,
  type Field,
  type Pair,
  type Values,
} from "./model";
const named: Record<string, string> = {
  "#A59D00": "Mustard gold",
  "#3D4C00": "Dark olive green",
  "#1E2300": "Black olive",
  "#191D00": "Deep olive",
  "#FFFFFF": "White",
  "#000000": "Black",
};
export function colorName(hex: string, provided?: string) {
  if (
    provided &&
    !/^(#?[a-f\d]{6}|replacement baseline)$| (dark|accent)$/i.test(provided)
  )
    return provided;
  if (!/^#[a-f\d]{6}$/i.test(hex)) return hex;
  const key = hex.toUpperCase();
  if (named[key]) return named[key];
  let best = Infinity;
  for (const c of names) {
    const distance = [1, 3, 5].reduce(
      (s, i) =>
        s +
        (parseInt(c.hex.slice(i, i + 2), 16) -
          parseInt(key.slice(i, i + 2), 16)) **
          2,
      0,
    );
    if (distance < best) {
      best = distance;
      named[key] = c.name;
    }
  }
  return named[key];
}
export const paintName = (d: Design, v: string) =>
  colorName(v, colors(d).find((c) => c.hex === v)?.name);
export const reversePair = (p: Pair): Pair => ({
  name: p.name,
  dark: p.light ?? p.accent!,
  light: p.dark,
  accent: p.dark,
});
export function transfer(d: Design, page: number, invert = false) {
  const values: Values = { ...d.values };
  const visible = d.fields.filter((f) => !f.ignore);
  const source = visible.filter((f) => f.page === page);
  const target = visible.filter((f) => f.page === (invert ? page : 1 - page));
  const value = (f: Field, k: "fill" | "stroke") =>
    d.values[f.id]?.[k] ?? originalPaint(f, k, d.values);
  const bg = source.find((f) => f.role === "background"),
    ink = source.find((f) => f.role === "lettering");
  function write(f: Field, k: "fill" | "stroke", v?: string) {
    if (
      !v ||
      !f[k] ||
      group(d, f).some((g) => g.lock || !options(d, g, k).includes(v))
    )
      return;
    for (const g of group(d, f)) values[g.id] = { ...values[g.id], [k]: v };
  }
  for (const f of target) {
    if (invert) {
      if (!bg || !ink) continue;
      const first = value(bg, "fill"),
        second = value(ink, "fill") ?? value(ink, "stroke");
      for (const k of ["fill", "stroke"] as const) {
        const old = value(f, k);
        write(
          f,
          k,
          old === first ? second : old === second ? first : undefined,
        );
      }
    } else {
      const same = source.filter((g) => g.role === f.role);
      const index = target.filter((g) => g.role === f.role).indexOf(f);
      const match = same[index] ?? same[0];
      if (!match) continue;
      for (const k of ["fill", "stroke"] as const) write(f, k, value(match, k));
    }
  }
  return values;
}

// Read the active draft each time either side changes. Keep exact ink values
// even when two palette entries have the same display name.
export function sideInks(d: Design, page: number) {
  const inks = new Map<string, Set<string>>();
  function add(value: string | undefined, label: string) {
    if (!value) return;
    const hex = value.toUpperCase();
    const fields = inks.get(hex) ?? new Set<string>();
    fields.add(label);
    inks.set(hex, fields);
  }
  const changed = new Set<string>();
  for (const f of d.fields) {
    const row = d.values[f.id];
    if (
      f.page !== page ||
      f.ignore ||
      row?.object === "Hide" ||
      Number(row?.opacity) === 0 ||
      f.variants.some((v) => v.name === row?.object)
    )
      continue;
    for (const v of [row?.fill, row?.stroke, row?.inner, row?.center])
      if (v) changed.add(v.toUpperCase());
    add(row?.fill ?? originalPaint(f, "fill", d.values), f.name);
    if (!(
      f.id === "mark" &&
      d.values.mark?.wordmark === "Fine script" &&
      !row?.stroke
    ))
      add(row?.stroke ?? f.stroke, f.name + " outline");
    if (f.id === "ring") {
      add(row?.center ?? "#FFFFFF", "Badge center");
      add(row?.inner, "Inner border");
    }
  }
  return [...inks]
    .sort(([a], [b]) => Number(changed.has(b)) - Number(changed.has(a)))
    .map(([hex, names]) => ({
      hex,
      fields: [...names].join(", "),
      name: paintName(d, hex),
    }));
}
