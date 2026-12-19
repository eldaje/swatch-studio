import { movable, origin, type Pose } from "./geometry";
import { group, type Design, type Field } from "./model";

// Placement links are independent of shared color groups.
export function linked(d: Design, f: Field) {
  const key = d.values[f.id]?.moveGroup;
  return key
    ? d.fields.filter(
        (g) =>
          g !== f &&
          g.page === f.page &&
          movable(g) &&
          d.values[g.id]?.moveGroup === key,
      )
    : [];
}
export function protectedLayer(d: Design, f: Field) {
  return (
    !movable(f) ||
    d.values[f.id]?.object === "Hide" ||
    group(d, f).some((g) => g.lock)
  );
}
export function toggleLink(d: Design, f: Field, g: Field) {
  const values = { ...d.values };
  if (f === g || g.page !== f.page || !movable(f) || !movable(g)) return values;
  const members = linked(d, f);
  const removing = members.includes(g);
  if (!removing && (protectedLayer(d, g) || linked(d, g).length)) return values;
  const key =
    values[f.id]?.moveGroup ?? "move-" + Math.random().toString(36).slice(2);
  values[g.id] = { ...values[g.id], moveGroup: removing ? undefined : key };
  values[f.id] = {
    ...values[f.id],
    moveGroup: removing && !members.some((m) => m !== g) ? undefined : key,
  };
  return values;
}
export function place(d: Design, f: Field, next: Pose) {
  const original = d.values[f.id]?.pose ?? origin;
  const dx = next.x - original.x,
    dy = next.y - original.y;
  const rest = dx || dy ? linked(d, f) : [];
  if ([f, ...rest].some((g) => protectedLayer(d, g))) return d.values;
  const values = { ...d.values, [f.id]: { ...d.values[f.id], pose: next } };
  for (const g of rest) {
    const pose = values[g.id]?.pose ?? origin;
    values[g.id] = {
      ...values[g.id],
      pose: { ...pose, x: pose.x + dx, y: pose.y + dy },
    };
  }
  return values;
}
export function intentional(d: Design, f: Field, g: Field) {
  return !!(
    d.values[f.id]?.allowOverlap?.includes(g.id) ||
    d.values[g.id]?.allowOverlap?.includes(f.id)
  );
}
export function toggleOverlap(d: Design, f: Field, g: Field) {
  const values = { ...d.values };
  if (g === f || g.page !== f.page) return values;
  if (!intentional(d, f, g)) {
    values[f.id] = {
      ...values[f.id],
      allowOverlap: [...(values[f.id]?.allowOverlap ?? []), g.id],
    };
  } else {
    for (const [a, b] of [
      [f, g],
      [g, f],
    ]) {
      const ids = values[a.id]?.allowOverlap;
      if (!ids?.includes(b.id)) continue;
      values[a.id] = {
        ...values[a.id],
        allowOverlap:
          ids.length === 1 ? undefined : ids.filter((id) => id !== b.id),
      };
    }
  }
  return values;
}
