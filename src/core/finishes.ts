import {
  apply,
  surfaceField,
  group,
  options,
  pairs,
  type Design,
  type Field,
  type Values,
} from "./model";
import { fingerprint } from "./library";

export function finishes(d: Design, field: Field) {
  if (field.ignore) return [];
  const members = group(d, field);
  if (members.some((x) => x.lock || !surfaceField(x))) return [];
  return field.finishes.filter((v) =>
    members.every((x) => x.finishes.includes(v)),
  );
}
export function remix(d: Design) {
  const seen = new Set([fingerprint(d.values)]);
  return pairs(d).flatMap((pair) => {
    const values = apply(d, pair);
    // Lofty's subtitle sits on an opaque white badge, even on dark cards.
    const line = d.fields.find((f) => f.id === "line");
    if (
      line &&
      d.pages[0].includes('data-id="flora"') &&
      !line.group &&
      !line.lock &&
      options(d, line, "fill").includes(pair.dark.hex)
    )
      values.line = { ...values.line, fill: pair.dark.hex };
    for (const f of d.fields.filter((f) => f.group)) {
      const members = group(d, f);
      if (
        members.some(
          (x) =>
            values[x.id]?.fill !== values[f.id]?.fill ||
            values[x.id]?.stroke !== values[f.id]?.stroke,
        )
      ) {
        for (const x of members)
          if (d.values[x.id]) values[x.id] = d.values[x.id];
          else delete values[x.id];
      }
    }
    const key = fingerprint(values);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ name: pair.name, values }];
  });
}
export function finishValues(
  d: Design,
  f: Field,
  finish: NonNullable<Values[string]["finish"]>,
  strength = 40,
  center = false,
) {
  const values = { ...d.values };
  if (!finishes(d, f).includes(finish)) return values;
  if (center) {
    if (f.id === "ring" && d.pages[f.page].includes('data-id="flora"'))
      values[f.id] = {
        ...values[f.id],
        centerFinish: finish,
        centerStrength: strength,
      };
  } else
    for (const x of group(d, f))
      values[x.id] = { ...values[x.id], finish, strength };
  return values;
}

import { finishNames } from "./model";
const samples = import.meta.glob<string>("../materials/*.webp", {
  eager: true,
  query: "?inline",
  import: "default",
});
export function material(name: string) {
  const i = finishNames.findIndex((n) => n === name);
  return samples["../materials/" + (i - 1) + ".webp"];
}
