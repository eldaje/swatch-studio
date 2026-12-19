import { z } from "zod";
export const inks = [
  "#DC174A",
  "#005FF0",
  "#FFD600",
  "#00C89A",
  "#16181D",
  "#FFFFFF",
] as const;
const unit = z.number().min(0).max(1);
const point = z.object({ x: unit, y: unit });
const mark = z
  .object({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
    page: z.number().int().nonnegative(),
    kind: z.enum(["Pin", "Text", "Draw", "Arrow", "Circle", "Highlight"]),
    points: point.array().min(1).max(20000),
    ink: z.enum(inks),
    size: z.number().int().min(2).max(32),
    number: z.number().int().positive().max(99999).optional(),
    note: z.string().max(1500).default(""),
    field: z.string().optional(),
  })
  .strict()
  .refine((m) => (m.kind === "Pin") === (m.number !== undefined));
export const markup = z
  .object({
    version: z.literal(1),
    visible: z.boolean(),
    captions: z.boolean(),
    items: mark.array().max(2000),
  })
  .strict()
  .superRefine(({ items }, ctx) => {
    const ids = new Set<string>(),
      numbers = new Set<string>();
    for (const m of items) {
      const key = m.page + "-" + m.number;
      if (ids.has(m.id) || (m.number && numbers.has(key)))
        ctx.addIssue({ code: "custom", message: "Duplicate annotation" });
      ids.add(m.id);
      if (m.number) numbers.add(key);
    }
  });
export type Mark = z.infer<typeof mark>;
export type Point = z.infer<typeof point>;
export type Layer = z.infer<typeof markup>;
export const emptyLayer: Layer = {
  version: 1,
  visible: true,
  captions: true,
  items: [],
};
export function notes(items: Mark[], page: number) {
  return items
    .filter((x) => x.page === page && x.kind === "Pin")
    .sort((a, b) => a.number! - b.number!)
    .map((m) => "#" + m.number + " " + m.note.trim());
}
