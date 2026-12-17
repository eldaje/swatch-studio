import {
  group,
  options,
  type Design,
  type Field,
  type Values,
} from "../core/model";
import { paintName } from "../core/paint";
export function Blend({
  d,
  f,
  change,
}: {
  d: Design;
  f: Field;
  change: (v: Values) => void;
}) {
  const members = group(d, f),
    g = d.values[f.id]?.gradient;
  const palette = [...new Set(options(d, f, "fill"))].filter((v) =>
    members.every((x) => options(d, x, "fill").includes(v)),
  );
  if (members.some((x) => !x.traced || x.lock) || !palette.length) return null;
  function edit(gradient: Values[string]["gradient"]) {
    const v = { ...d.values };
    for (const x of members) v[x.id] = { ...v[x.id], gradient };
    change(v);
  }
  return (
    <details className="blend">
      <summary>Gradient stops</summary>
      <p>
        Choose the first color with the fill swatches. The blend runs left to
        right across the selection.
      </p>
      <label>
        End color
        <select
          aria-label="End color"
          value={g?.end ?? ""}
          onChange={(e) =>
            edit(
              e.target.value
                ? { startAt: 0, endAt: 100, ...g, end: e.target.value }
                : undefined,
            )
          }
        >
          <option value="">Solid fill</option>
          {palette.map((v) => (
            <option key={v} value={v}>
              {paintName(d, v)} · {v}
            </option>
          ))}
        </select>
      </label>
      {g && (
        <>
          <div
            style={{
              height: 14,
              background:
                "linear-gradient(to right," +
                (d.values[f.id]?.fill ?? f.fill) +
                " " +
                g.startAt +
                "%," +
                g.end +
                " " +
                g.endAt +
                "%)",
            }}
          />
          <label>
            Start · {g.startAt}%
            <input
              type="range"
              aria-label="Start stop"
              min="0"
              max={g.endAt - 1}
              value={g.startAt}
              onChange={(e) => edit({ ...g, startAt: +e.target.value })}
            />
          </label>
          <label>
            End · {g.endAt}%
            <input
              type="range"
              aria-label="End stop"
              min={g.startAt + 1}
              max="100"
              value={g.endAt}
              onChange={(e) => edit({ ...g, endAt: +e.target.value })}
            />
          </label>
        </>
      )}
    </details>
  );
}
