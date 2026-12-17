import type { Design } from "./model";
// Owner sample annotations in trace pixels. These apply only when opening
// bundled art. Do not infer a mapping from the name of a user upload.
const labels: Record<string, [number, number, string][]> = {
  Hyvmynd: [
    [248, 104, "Teal fold"],
    [181, 211, "Plum fold"],
    [335, 141, "Olive fold"],
    [359, 227, "Gold fold"],
    [316, 259, "Copper fold"],
    [186, 265, "Rose fold"],
  ],
  Cylyndyr: [
    [219, 95, "Teal loop"],
    [159, 174, "Plum loop"],
    [296, 107, "Olive loop"],
    [342, 210, "Gold loop"],
    [275, 286, "Lower copper ribbon"],
    [176, 265, "Crossing copper ribbon"],
  ],
  Dryvmynd: [
    [205, 125, "Upper teal curl"],
    [292, 109, "Olive curl"],
    [333, 166, "Upper copper curl"],
    [309, 217, "Plum curl"],
    [269, 282, "Lower teal curl"],
    [228, 279, "Lower copper curl"],
    [155, 198, "Rose curl"],
  ],
  "Atlas sphere": [
    [251, 299, "Teal panels"],
    [520, 288, "Copper panels"],
    [511, 411, "Plum panels"],
    [409, 244, "Gold panels"],
  ],
  "Atlas facets": [
    [234, 278, "Teal facets"],
    [523, 237, "Copper facets"],
    [562, 355, "Plum facets"],
    [362, 179, "Gold facets"],
  ],
};
export function labelSample(d: Design) {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const doc = new DOMParser().parseFromString(d.pages[0], "image/svg+xml");
  const paths = Array.from(doc.querySelectorAll("path"), (el) => ({
    id: el.getAttribute("data-id"),
    path: new Path2D(el.getAttribute("d")!),
  }));
  const named = new Map<string, string>();
  for (const [x, y, label] of labels[d.title] ?? []) {
    const hit = paths.find((p) =>
      ctx.isPointInPath(p.path, x + 0.5, y + 0.5, "evenodd"),
    );
    if (hit?.id && !named.has(hit.id)) named.set(hit.id, label);
  }
  const fields = d.fields.map((f) => {
    const name = named.get(f.id);
    if (!name) return f;
    // The two crossing copper bands are adjacent and very similar in hue.
    const separate =
      d.title === "Cylyndyr" && name === "Crossing copper ribbon";
    return {
      ...f,
      name,
      ...(separate ? { group: undefined, traceReference: f.fill } : {}),
    };
  });
  for (const f of fields)
    if (f.group && fields.filter((x) => x.group === f.group).length === 1)
      f.group = undefined;
  return { ...d, fields, target: named.keys().next().value ?? d.target };
}
