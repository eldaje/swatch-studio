import { paintName } from "./paint";
import type { Design, Values } from "./model";
export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return "#" + (h >>> 0).toString(16).padStart(8, "0").toUpperCase();
}
export function fingerprint(values: Values) {
  return hash(
    JSON.stringify(
      Object.keys(values)
        .sort()
        .map((id) => [
          id,
          Object.entries(values[id]).sort(([a], [b]) => a.localeCompare(b)),
        ]),
    ),
  );
}
export function versionTitle(d: Design, values: Values) {
  return hash(
    JSON.stringify([
      d.title,
      d.fields.map((f) => [f.id, f.fill, f.stroke]),
      fingerprint(values),
    ]),
  );
}
export function record(d: Design, values: Values) {
  const title = fingerprint(values);
  if (title === fingerprint(d.values)) return d;
  const changes = d.fields.flatMap((f) => {
    const row = values[f.id] ?? {},
      prev = d.values[f.id] ?? {};
    return [...new Set([...Object.keys(row), ...Object.keys(prev)])].flatMap(
      (key) => {
        const prop = key as keyof typeof row;
        return row[prop] === prev[prop]
          ? []
          : [
              {
                field: f.id,
                label:
                  f.name +
                  " · " +
                  key +
                  " · " +
                  (prop === "moveGroup"
                    ? row.moveGroup
                      ? "Linked"
                      : "Unlinked"
                    : prop === "allowOverlap"
                      ? "Overlap permission"
                      : prop === "gradient" && row.gradient
                        ? paintName(d, row.gradient.end) +
                          " " +
                          row.gradient.startAt +
                          "–" +
                          row.gradient.endAt +
                          "%"
                        : prop === "pose"
                          ? "Placement"
                          : typeof row[prop] === "string" &&
                              String(row[prop]).startsWith("#")
                            ? paintName(d, String(row[prop])) + " " + row[prop]
                            : (row[prop] ?? "Default")),
              },
            ];
      },
    );
  });
  const first = changes[0];
  const item = {
    values,
    field: first?.field ?? d.target,
    label:
      (first?.label ?? "Defaults") +
      (changes.length > 1 ? " +" + (changes.length - 1) : ""),
    time: Date.now(),
    draft: d.active,
  };
  return { ...d, values, history: [item, ...d.history].slice(0, 100) };
}
export function readCSV(raw: string) {
  const rows = raw.replace(/^\uFEFF/, "").split(/\r?\n/);
  const colors = new Map<string, string>();
  for (const [i, line] of rows.entries()) {
    if (!line.trim()) continue;
    const m = line.match(
      /^\s*(?:"((?:[^"]|"")*)"|([^",]+))\s*,\s*"?([^",]+)"?\s*$/,
    );
    if (!m) throw Error("Row " + (i + 1) + " needs two columns");
    const name = (m[1] ?? m[2]).trim().replaceAll('""', '"'),
      hex = m[3].trim().replace(/^#/, "").toUpperCase();
    if (
      !colors.size &&
      /^(colou?r[ _]?)?name$/i.test(name) &&
      /^hex([ _]?code)?$/i.test(hex)
    )
      continue;
    if (!name || !/^([0-9A-F]{6})$/.test(hex))
      throw Error("Row " + (i + 1) + " needs a name and six-digit hex code");
    colors.set("#" + hex, name);
  }
  if (!colors.size) throw Error("No colors found");
  return [...colors].map(([hex, name]) => ({ hex, name }));
}
