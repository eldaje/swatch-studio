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
  "Letterhead",
  "Flyer",
  "Social post",
  "Label/packaging",
  "Menu",
  "Other",
] as const;
const id = z
  .string()
  .regex(/^[a-zA-Z][\w-]*$/)
  .refine((x) => !(x in Object.prototype));
export const finishNames = ["Plain", "Linen", "Pinstripe", "Dotted"] as const;
const field = z.object({
  id,
  name: z.string(),
  page: z.number().int().nonnegative(),
  role: z.enum(roles),
  finishes: z
    .enum(finishNames)
    .array()
    .default([...finishNames]),
  fill: hex.optional(),
  stroke: hex.optional(),
  font: z.string().optional(),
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
  box: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
});
export const props = ["fill", "stroke", "font", "opacity", "object"] as const;
export type Prop = (typeof props)[number];
const state = z.record(
  id,
  z
    .object({
      fill: hex.optional(),
      stroke: hex.optional(),
      font: z.string().optional(),
      opacity: z.string().optional(),
      object: z.string().optional(),
      finish: z.enum(finishNames).optional(),
      wordmark: z.enum(["Signature", "Fine script"]).optional(),
    })
    .strict(),
);
export const schema = z.object({
  version: z.literal(1),
  title: z.string(),
  type: z.enum(types),
  target: z.string(),
  pages: z.string().array(),
  raster: z
    .string()
    .regex(/^data:image\/png;base64,[\w+\/=]+$/)
    .optional(),
  fields: field.array(),
  palette: palette.default(base),
  fonts: z
    .array(z.string().regex(/^[\w -]+$/))
    .default(["Georgia", "Arial", "Courier New"]),
  values: state.default({}),
  alternate: state.optional(),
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
      return f[p]
        ? colors(d)
            .map((c) => c.hex)
            .filter((h) => !f.allowed || f.allowed.includes(h))
        : [];
  }
}
export function validate(input: unknown) {
  const d = schema.parse(input);
  if (
    d.fields.some((f) => !d.pages[f.page]) ||
    new Set(d.fields.map((f) => f.id)).size !== d.fields.length ||
    (d.pages.length && !d.fields.some((f) => !f.ignore && f.id === d.target))
  )
    throw Error("Check fields and target");
  for (const values of [
    d.values,
    d.alternate ?? {},
    ...d.history.map((c) => c.values),
    ...d.saved.map((c) => c.values),
  ])
    for (const [key, row] of Object.entries(values)) {
      const f = d.fields.find((f) => f.id === key);
      if (
        !f ||
        (row.finish &&
          (f.ignore ||
            f.role !== "background" ||
            !f.fill ||
            f.box ||
            !f.finishes.includes(row.finish))) ||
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
export function ratio(d: Design, f: Field, h: string) {
  const bg = d.fields.find(
    (x) => x.page === f.page && x.role === "background" && x.id !== f.id,
  );
  return contrast(
    h,
    bg && !["mark", "line"].includes(f.id)
      ? (d.values[bg.id]?.fill ?? bg.fill ?? "#FFFFFF")
      : "#FFFFFF",
    Number(d.values[f.id]?.opacity ?? 1),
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
export function originalPaint(f: Field, p: "fill" | "stroke", values: Values) {
  return f.id === "line" &&
    p === "fill" &&
    values.mark?.wordmark === "Fine script"
    ? "#3D4C00"
    : f[p];
}
