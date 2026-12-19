import type { Design, Values } from "./model";

// Sibling paint runs only. Never hoist paths out of transforms or clip groups.
export function paintStack(
  root: Element,
  d: Design,
  page: number,
  values: Values,
) {
  const fields = new Map(
    d.fields.filter((f) => f.page === page && !f.ignore).map((f) => [f.id, f]),
  );
  const nodes = Array.from(root.querySelectorAll("[data-id]"));
  const counts = new Map<string, number>();
  for (const n of nodes) {
    const id = n.getAttribute("data-id")!;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const runs: string[][] = [];
  const order: string[] = [];
  let previous: Element | undefined;
  for (const node of nodes) {
    const id = node.getAttribute("data-id")!,
      f = fields.get(id);
    if (!f) continue;
    order.push(id);
    if (
      f.box ||
      f.role === "background" ||
      counts.get(id) !== 1 ||
      node.querySelector("[data-id]")
    ) {
      previous = undefined;
      continue;
    }
    if (!previous || node.previousElementSibling !== previous) runs.push([]);
    runs.at(-1)!.push(id);
    previous = node;
    while (previous.nextElementSibling?.hasAttribute("data-badge"))
      previous = previous.nextElementSibling;
  }
  if (Object.values(values).some((v) => v.layerOrder !== undefined)) {
    const byId = new Map(nodes.map((n) => [n.getAttribute("data-id")!, n]));
    for (const run of runs) {
      if (
        run.length < 2 ||
        !run.some((id) => values[id]?.layerOrder !== undefined)
      )
        continue;
      const sorted = [...run].sort(
        (a, b) =>
          (values[a]?.layerOrder ?? run.indexOf(a)) -
          (values[b]?.layerOrder ?? run.indexOf(b)),
      );
      if (sorted.every((id, i) => id === run[i])) continue;
      const start = byId.get(run[0])!;
      const anchor = root.ownerDocument.createComment("stack");
      start.before(anchor);
      for (const id of sorted) {
        const node = byId.get(id)!;
        const parts = [node];
        while (parts.at(-1)!.nextElementSibling?.hasAttribute("data-badge"))
          parts.push(parts.at(-1)!.nextElementSibling!);
        anchor.before(...parts);
      }
      anchor.remove();
    }
  }
  return { runs, order: [...new Set(order.reverse())] };
}
