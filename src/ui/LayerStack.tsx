import { movable } from "../core/geometry";
import { useLayoutEffect, useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Crosshair,
} from "lucide-react";
import { group, type Design, type Field, type Values } from "../core/model";
import { paintStack } from "../core/layers";
import { linked, protectedLayer } from "../core/placement";
export function LayerStack({
  svg,
  d,
  f,
  select,
  align,
  change,
  lock,
}: {
  svg: SVGSVGElement;
  d: Design;
  f: Field;
  select: (g: Field) => void;
  align: (id: string) => void;
  change: (v: Values) => void;
  lock: (g: Field) => void;
}) {
  const [{ order, runs }, setStack] = useState(() =>
    paintStack(svg, d, f.page, {}),
  );
  useLayoutEffect(() => {
    setStack(paintStack(svg, d, f.page, {}));
  }, [svg, d, f]);
  const fields = d.fields.filter((g) => g.page === f.page && !g.ignore);
  const rank = (g: Field) => order.indexOf(g.id);
  return (
    <div className="layerStack" aria-label="Layers" role="group">
      <small>Front to back · Crosshair aligns {f.name} to a layer</small>
      {fields
        .sort((a, b) => rank(a) - rank(b))
        .map((g) => {
          const row = d.values[g.id] ?? {},
            hidden = row.object === "Hide",
            locked = group(d, g).some((n) => n.lock);
          const run = runs.find((list) => list.includes(g.id)) ?? [];
          const i = run.indexOf(g.id);
          function shift(delta: number) {
            const next = run.slice();
            next.splice(i, 1);
            next.splice(i + delta, 0, g.id);
            const values = { ...d.values };
            next.forEach((id, layerOrder) => {
              values[id] = { ...values[id], layerOrder };
            });
            change(values);
          }
          return (
            <div key={g.id} className="layerRow">
              <button
                aria-pressed={g === f}
                title={"Edit " + g.name}
                onClick={() => select(g)}
              >
                {g.name}
              </button>
              <button
                title={"Align to " + g.name}
                disabled={
                  g === f ||
                  !movable(g) ||
                  hidden ||
                  protectedLayer(d, f) ||
                  linked(d, f).includes(g)
                }
                onClick={() => align(g.id)}
              >
                <Crosshair />
              </button>
              {[1, -1].map((delta) => {
                const neighbor = fields.find((n) => n.id === run[i + delta]);
                return (
                  <button
                    key={delta}
                    title={(delta === 1 ? "Raise " : "Lower ") + g.name}
                    disabled={
                      i < 0 ||
                      !neighbor ||
                      locked ||
                      group(d, neighbor).some((n) => n.lock)
                    }
                    onClick={() => shift(delta)}
                  >
                    {delta === 1 ? <ArrowUp /> : <ArrowDown />}
                  </button>
                );
              })}
              <button
                title={(hidden ? "Show " : "Hide ") + g.name}
                disabled={
                  locked || !!g.variants.find((v) => v.name === row.object)
                }
                onClick={() =>
                  change({
                    ...d.values,
                    [g.id]: { ...row, object: hidden ? "Show" : "Hide" },
                  })
                }
              >
                {hidden ? <EyeOff /> : <Eye />}
              </button>
              <button
                title={(locked ? "Unlock " : "Lock ") + g.name}
                onClick={() => lock(g)}
              >
                {locked ? <Lock /> : <Unlock />}
              </button>
            </div>
          );
        })}
    </div>
  );
}
