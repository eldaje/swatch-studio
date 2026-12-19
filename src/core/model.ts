import { markup } from "./marks";
import { z } from "zod";
import base from "../configs/palettes-lofty.json";
import lofty from "../configs/lofty-card.json";
import front from "../../public/samples/front.svg?raw";
import back from "../../public/samples/back.svg?raw";
const hex = z.string().regex(/^#[a-f\d]{6}$/i);
export const color = z.object({ name: z.string().min(1), hex });
export const pairSchema = z
  .object({
    name: z.string(),
    dark: color,
    light: color.optional(),
    accent: color.optional(),
  })
  .refine((p) => p.light || p.accent);
const palette = z.object({
  "Identity sheet": color.array(),
  "Teaser pairs": pairSchema.array(),
  "Theme variants": pairSchema.array(),
  "Replacement baseline": color.array(),
});
export const roles = [
  "background",
  "lettering",
  "highlight",
  "ornament",
  "logo",
] as const;
export const types = [
  "Business card",
  "Sign",
  "Mobile / web",
  "Letterhead",
  "Flyer",
  "Social post",
  "Label/packaging",
  "Menu",
  "Catalog",
  "Other",
] as const;
const id = z
  .string()
  .regex(/^[a-zA-Z][\w-]*$/)
  .refine((x) => !(x in Object.prototype));
export const finishNames = [
  "Plain",
  "Felt",
  "Paper",
  "Oak wood",
  "Kraft paper",
  "Linen",
  "Leather",
  "Cork",
  "Brushed aluminum",
  "Marble",
] as const;
// v6 wrote its entire default list into every field, even on untouched projects.
const obsolete = (value: unknown) =>
  value === "Pinstripe" || value === "Dotted";
function migrateFinishes(value: unknown) {
  if (!Array.isArray(value)) return value;
  if (
    JSON.stringify(value) ===
    JSON.stringify(["Plain", "Linen", "Pinstripe", "Dotted"])
  )
    return [...finishNames];
  return value.filter((item) => !obsolete(item));
}
const field = z.object({
  id,
  name: z.string(),
  page: z.number().int().nonnegative(),
  role: z.enum(roles),
  finishes: z.preprocess(
    migrateFinishes,
    z
      .enum(finishNames)
      .array()
      .default([...finishNames]),
  ),
  fill: hex.optional(),
  stroke: hex.optional(),
  font: z.string().optional(),
  baseOpacity: z.number().min(0).max(1).optional(),
  large: z.boolean().optional(),
  group: z.string().optional(),
  ignore: z.boolean().optional(),
  lock: z.boolean().optional(),
  allowed: hex.array().optional(),
  steps: z.number().min(0).max(1).array().default([1, 0.75, 0.5, 0.25]),
  variants: z
    .array(
      z.object({
        name: z.string(),
        url: z
          .string()
          .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/),
      }),
    )
    .default([]),
  repair: z
    .object({
      path: z
        .string()
        .min(1)
        .max(1500000)
        .regex(/^M[M0-9 HVZ]+Z$/),
      width: z.number().int().min(1).max(1900),
      height: z.number().int().min(1).max(1900),
      manual: z.boolean(),
      shade: z.boolean(),
    })
    .strict()
    .optional(),
  traced: z.boolean().optional(),
  traceReference: hex.optional(),
  traceSpan: z.tuple([z.number().min(0), z.number().min(0)]).optional(),
  box: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
});
export const props = [
  "fill",
  "stroke",
  "inner",
  "center",
  "font",
  "opacity",
  "object",
] as const;
export type Prop = (typeof props)[number];
const state = z.record(
  id,
  z
    .object({
      fill: hex.optional(),
      stroke: hex.optional(),
      inner: hex.optional(),
      center: hex.optional(),
      font: z.string().optional(),
      opacity: z.string().optional(),
      object: z.string().optional(),
      layerOrder: z.number().int().nonnegative().optional(),
      gradient: z
        .object({
          end: hex,
          startAt: z.number().int().min(0),
          endAt: z.number().int().max(100),
        })
        .refine((v) => v.startAt < v.endAt)
        .optional(),
      strength: z.number().int().min(0).max(100).optional(),
      centerFinish: z.enum(finishNames).optional(),
      centerStrength: z.number().int().min(0).max(100).optional(),
      finish: z.preprocess(
        (v) => (obsolete(v) ? undefined : v),
        z.enum(finishNames).optional(),
      ),
      weight: z.number().min(0).max(3).optional(),
      moveGroup: z.string().min(1).max(100).optional(),
      allowOverlap: z.array(id).optional(),
      pose: z
        .object({
          x: z.number().finite(),
          y: z.number().finite(),
          scale: z.number().min(0.2).max(3),
          angle: z.number().min(-180).max(180),
        })
        .strict()
        .optional(),
      wordmark: z.enum(["Signature", "Fine script"]).optional(),
    })
    .strict(),
);
export const schema = z.object({
  markup: markup.optional(),
  version: z.literal(1),
  title: z.string(),
  type: z.enum(types),
  target: z.string(),
  pages: z.string().array(),
  layout: z.boolean().optional(),
  raster: z
    .string()
    .regex(/^data:image\/png;base64,[\w+\/=]+$/)
    .optional(),
  fields: field.array(),
  palette: palette.default(base),
  sourceColors: hex.array().default([]),
  fonts: z
    .array(z.string().regex(/^[\w -]+$/))
    .default(["Georgia", "Arial", "Courier New"]),
  values: state.default({}),
  alternate: state.optional(),
  reference: state.optional(),
  active: z.enum(["A", "B"]).default("A"),
  history: z
    .array(
      z.object({
        values: state,
        field: id,
        label: z.string(),
        draft: z.enum(["A", "B"]),
        time: z.number(),
      }),
    )
    .max(100)
    .default([]),
  saved: z.array(z.object({ name: z.string(), values: state })).default([]),
  favorites: hex.array().default([]),
});
export type Design = z.infer<typeof schema>;
export type Field = Design["fields"][number];
export type Values = Design["values"];
export type Pair = z.infer<typeof pairSchema>;
export const pairs = (d: Design) => [
  ...d.palette["Teaser pairs"],
  ...d.palette["Theme variants"],
];
export const colors = (d: Design) => [
  ...d.palette["Identity sheet"],
  ...pairs(d).flatMap((p) => [
    p.dark,
    ...(p.light ? [p.light] : []),
    ...(p.accent ? [p.accent] : []),
  ]),
  ...d.palette["Replacement baseline"],
];
export function options(d: Design, f: Field, p: Prop) {
  if (f.ignore) return [];
  switch (p) {
    case "font":
      return f.font ? d.fonts : [];
    case "opacity":
      return f.steps.map(String);
    case "object":
      return ["Show", "Hide", ...f.variants.map((v) => v.name)];
    default:
      return (
        p === "inner" || p === "center"
          ? f.id === "ring" && d.pages[f.page]?.includes('data-id="flora"')
          : f[p]
      )
        ? colors(d)
            .map((c) => c.hex)
            .concat(d.sourceColors)
            .filter((h) => !f.allowed || f.allowed.includes(h))
        : [];
  }
}
export const surfaceField = (f: Field) =>
  !!f.fill &&
  !f.box &&
  !f.repair &&
  !f.traced &&
  ["background", "ornament", "highlight"].includes(f.role);
export function validate(input: unknown) {
  const d = schema.parse(input);
  if (
    d.title === "Lofty Piercing" &&
    d.pages[0]?.includes('data-id="flora"') &&
    JSON.stringify(d.palette) === JSON.stringify(base)
  )
    d.sourceColors = lofty.sourceColors;
  if (d.title === "Lofty Piercing" && d.pages[0]?.includes('data-id="flora"'))
    d.title = "Studio card";
  for (const f of d.fields) {
    if (f.id === "line" && f.name === "PIERCING") f.name = "Piercing";
    if (f.id === "flowers" && d.pages[f.page]?.includes('data-id="flowers"'))
      f.baseOpacity = 0.42;
  }
  if (
    d.fields.some(
      (f) =>
        !d.pages[f.page] ||
        (f.repair &&
          (!f.fill || f.font || (!f.box && !f.traced && !f.repair.manual))),
    ) ||
    d.markup?.items.some(
      (m) =>
        !d.pages[m.page] ||
        (m.field !== undefined &&
          !d.fields.some((f) => f.id === m.field && f.page === m.page)),
    ) ||
    new Set(d.fields.map((f) => f.id)).size !== d.fields.length ||
    (d.pages.length && !d.fields.some((f) => !f.ignore && f.id === d.target))
  )
    throw Error("Check fields and target");
  for (const values of [
    d.values,
    d.alternate ?? {},
    d.reference ?? {},
    ...d.history.map((c) => c.values),
    ...d.saved.map((c) => c.values),
  ])
    for (const [key, row] of Object.entries(values)) {
      const f = d.fields.find((f) => f.id === key);
      if (
        !f ||
        (row.gradient &&
          (!f.traced || !options(d, f, "fill").includes(row.gradient.end))) ||
        row.allowOverlap?.some(
          (other) =>
            other === key ||
            !d.fields.some((g) => g.page === f.page && g.id === other),
        ) ||
        (row.pose && (f.ignore || f.role === "background" || !!f.box)) ||
        (row.weight !== undefined &&
          (f.ignore || f.role !== "ornament" || !!f.box)) ||
        (row.strength !== undefined && !row.finish) ||
        (row.centerStrength !== undefined && !row.centerFinish) ||
        (row.centerFinish &&
          (key !== "ring" ||
            !d.pages[f.page].includes('data-id="flora"') ||
            f.ignore ||
            !f.finishes.includes(row.centerFinish))) ||
        (row.finish &&
          (f.ignore || !surfaceField(f) || !f.finishes.includes(row.finish))) ||
        (row.wordmark && (key !== "mark" || !canSwitch(d, f.page))) ||
        props.some(
          (p) => row[p] !== undefined && !options(d, f, p).includes(row[p]!),
        )
      )
        throw Error("Unapproved property or choice");
    }
  return d;
}
export const card = () => validate({ ...lofty, pages: [front, back] });
export const group = (d: Design, f: Field) =>
  d.fields.filter(
    (x) => !x.ignore && (x.id === f.id || (f.group && x.group === f.group)),
  );
export function swap(d: Design, f: Field, p: Prop, v: string) {
  const members = group(d, f).filter((x) => options(d, x, p).length);
  const next = { ...d.values };
  if (members.some((x) => x.lock || !options(d, x, p).includes(v))) return next;
  for (const x of members) next[x.id] = { ...next[x.id], [p]: v };
  return next;
}
export function apply(d: Design, p: Pair) {
  const next = { ...d.values };
  for (const f of d.fields) {
    const c =
      f.role === "background"
        ? p.dark
        : f.role === "lettering"
          ? (p.light ?? p.accent)
          : f.role === "highlight"
            ? (p.accent ?? p.light)
            : null;
    if (c && !group(d, f).some((x) => x.lock))
      for (const prop of ["fill", "stroke"] as const)
        if (options(d, f, prop).includes(c.hex)) {
          next[f.id] = { ...next[f.id], [prop]: c.hex };
          break;
        }
  }
  return next;
}
export function contrast(a: string, b: string, alpha = 1) {
  const rgb = (s: string) =>
    [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
  const lum = (v: number[]) =>
    v.reduce(
      (n, x, i) =>
        n +
        [0.2126, 0.7152, 0.0722][i] *
          (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4),
      0.05,
    );
  const bg = rgb(b),
    r = lum(rgb(a).map((x, i) => alpha * x + (1 - alpha) * bg[i])) / lum(bg);
  return Math.max(r, 1 / r);
}
export function ratio(d: Design, f: Field, h: string, p?: Prop) {
  const bg = d.fields.find(
    (x) => x.page === f.page && x.role === "background" && x.id !== f.id,
  );
  return contrast(
    h,
    f.id === "ring" && (p === "inner" || p === "center")
      ? (d.values.ring?.fill ?? f.fill!)
      : ["mark", "line"].includes(f.id)
        ? (d.values.ring?.center ?? "#FFFFFF")
        : bg
          ? (d.values[bg.id]?.fill ?? bg.fill ?? "#FFFFFF")
          : "#FFFFFF",
    Number(d.values[f.id]?.opacity ?? f.baseOpacity ?? 1),
  );
}

export function canSwitch(d: Design, page: number) {
  return (
    d.pages[page]?.includes('data-id="flora"') &&
    ["mark", "line"].every((id) =>
      d.fields.some((f) => f.page === page && f.id === id && !f.ignore),
    )
  );
}
export function originalPaint(
  f: Field,
  p: "fill" | "stroke" | "inner" | "center",
  values: Values,
) {
  if (p === "inner" || p === "center")
    return f.id === "ring" && p === "center" ? "#FFFFFF" : undefined;
  return f.id === "line" &&
    p === "fill" &&
    values.mark?.wordmark === "Fine script"
    ? "#3D4C00"
    : f[p];
}
