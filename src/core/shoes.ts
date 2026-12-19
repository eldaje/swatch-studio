export const shoes = [
  {
    id: "chron",
    name: "Chron Solarsoft",
    material: "Matte canvas · suede",
    colors: ["#D8DAD7", "#1C242E", "#9B744B"],
  },
  {
    id: "poler",
    name: "Poler Dunk High",
    material: "Brushed suede · weatherproof weave",
    colors: ["#7E7F7C", "#DDDFD3", "#323733", "#E7662F", "#D65D46"],
  },
  {
    id: "kd",
    name: "KD 7 N7",
    material: "Molded shell · fine mesh",
    colors: ["#142424", "#224852", "#58878C", "#749B9E", "#AEAA9F", "#2F302E"],
  },
  {
    id: "huarache",
    name: "Huarache Utility",
    material: "Matte neoprene · cage trim",
    colors: ["#D0CDBF", "#0A2367", "#7E0B12"],
  },
  {
    id: "stasis",
    name: "ACG Stasis Mineral Teal",
    material: "Ripstop · neoprene",
    colors: ["#72A4A4", "#686362", "#EDE5D1", "#F877AB", "#EC8745"],
  },
];
import { colors, group, options, type Design, type Values } from "./model";
type MapSpec = {
  base: number;
  ink: number;
  detail: number[];
  center: number;
  badgeInk: number;
  names: string[];
};
const recipes: Record<string, MapSpec> = {
  chron: {
    base: 0,
    ink: 1,
    detail: [2, 1],
    center: 0,
    badgeInk: 1,
    names: ["Canvas", "Midnight navy", "Gum"],
  },
  poler: {
    base: 0,
    ink: 2,
    detail: [3, 1, 4, 2],
    center: 1,
    badgeInk: 2,
    names: ["Trail grey", "Midsole", "Charcoal", "Safety orange", "Clay"],
  },
  kd: {
    base: 0,
    ink: 4,
    detail: [3, 1, 2, 5, 4],
    center: 1,
    badgeInk: 4,
    names: [
      "Deep teal",
      "Petrol",
      "Storm teal",
      "Mist teal",
      "Stone",
      "Graphite",
    ],
  },
  huarache: {
    base: 0,
    ink: 1,
    detail: [2, 1],
    center: 0,
    badgeInk: 1,
    names: ["Bone", "Royal blue", "Crimson"],
  },
  stasis: {
    base: 2,
    ink: 1,
    detail: [0, 3, 4, 1],
    center: 2,
    badgeInk: 1,
    names: ["Mineral teal", "Basalt", "Cream", "Retro pink", "Ember orange"],
  },
};
export type Shoe = (typeof shoes)[number];
export function inks(shoe: Shoe) {
  return shoe.colors.map((hex, i) => ({
    hex,
    name: recipes[shoe.id].names[i],
  }));
}
export function previewShoe(
  d: Design,
  shoe: Shoe,
  owner: boolean,
  invert = false,
  onlyPage?: number,
) {
  const known = new Set(colors(d).map((c) => c.hex.toUpperCase()));
  const added = owner ? inks(shoe).filter((c) => !known.has(c.hex)) : [];
  const project: Design = {
    ...d,
    palette: {
      ...d.palette,
      "Identity sheet": [...d.palette["Identity sheet"], ...added],
    },
  };
  const spec = recipes[shoe.id],
    tones = shoe.colors;
  const base = tones[invert ? spec.ink : spec.base],
    ink = tones[invert ? spec.base : spec.ink];
  const accents = [
    ...new Set([...spec.detail.map((i) => tones[i]), ink]),
  ].filter((x) => x !== base);
  const values: Values = { ...d.values };
  const seen = new Set<string>(),
    motifs = new Map<string, number>();
  let changed = 0,
    skipped = 0;
  for (const f of d.fields) {
    if (
      f.ignore ||
      seen.has(f.id) ||
      (onlyPage !== undefined && f.page !== onlyPage)
    )
      continue;
    const members = group(d, f);
    members.forEach((x) => seen.add(x.id));
    if (
      members.some(
        (x) => x.lock || (onlyPage !== undefined && x.page !== onlyPage),
      )
    ) {
      skipped += members.length;
      continue;
    }
    const badge =
      d.pages[f.page].includes('data-id="flora"') &&
      ["mark", "line", "ring"].includes(f.id);
    const motif = f.role === "ornament" || f.traced || f.role === "highlight";
    const key = f.group || f.id;
    if (
      motif &&
      !motifs.has(key) &&
      f.role !== "background" &&
      f.role !== "lettering"
    )
      motifs.set(key, motifs.size);
    const index = motifs.get(key) ?? 0;
    const detail = accents[index % accents.length];
    const foreground = badge && f.id !== "ring" ? tones[spec.badgeInk] : ink;
    const preferred =
      f.role === "background"
        ? base
        : f.role === "lettering"
          ? foreground
          : badge && f.id === "ring"
            ? accents[0]
            : motif
              ? detail
              : foreground;
    const edits: Values = {};
    let valid = true;
    for (const prop of ["fill", "stroke", "center", "inner"] as const) {
      const eligible = members.filter((x) =>
        prop === "inner"
          ? !!d.values[x.id]?.inner
          : prop === "center"
            ? options(project, x, prop).length > 0
            : !!x[prop],
      );
      if (!eligible.length) continue;
      const target =
        prop === "center"
          ? tones[spec.center]
          : (prop === "stroke" && f.fill) || prop === "inner"
            ? foreground
            : preferred;
      const preferredColors = [
        target,
        ...tones.filter((v) => v !== target && v !== base),
      ];
      const color = preferredColors.find((v) =>
        eligible.every((x) => options(project, x, prop).includes(v)),
      );
      if (!color) {
        valid = false;
        break;
      }
      for (const x of eligible) {
        const row = edits[x.id] ?? { ...values[x.id] };
        row[prop] = color;
        if (prop === "fill" && row.gradient) {
          const end = tones.find(
            (v) => v !== color && options(project, x, "fill").includes(v),
          );
          if (!end) {
            valid = false;
            break;
          }
          row.gradient = { ...row.gradient, end };
        }
        edits[x.id] = row;
      }
    }
    if (!valid || !Object.keys(edits).length) {
      skipped += members.length;
      continue;
    }
    for (const [id, row] of Object.entries(edits)) {
      if (JSON.stringify(row) !== JSON.stringify(values[id])) changed++;
      values[id] = row;
    }
  }
  return { project, values, changed, skipped, added };
}
