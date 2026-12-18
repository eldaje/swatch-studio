// Distances are in CSS pixels, independent of device pixel ratio.
export function nearby(
  root: Element,
  x: number,
  y: number,
  selector: string,
  radius: number,
) {
  const hits = new Set<Element>();
  for (const r of [0, radius / 3, (2 * radius) / 3, radius]) {
    const count = r ? 16 : 1;
    for (let i = 0; i < count; i++) {
      const a = (2 * Math.PI * i) / count;
      for (const node of document.elementsFromPoint(
        x + r * Math.cos(a),
        y + r * Math.sin(a),
      )) {
        const match = node.closest(selector);
        if (match && root.contains(match)) hits.add(match);
      }
    }
  }
  return [...hits];
}
export function snapTo(value: number, candidates: number[], distance: number) {
  let result = value;
  for (const candidate of candidates) {
    const delta = Math.abs(candidate - value);
    if (delta < distance) {
      result = candidate;
      distance = delta;
    }
  }
  return result;
}
