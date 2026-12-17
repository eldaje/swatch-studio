import { useState } from "react";
import { render } from "../core/art";
import { finishes, finishValues, material } from "../core/finishes";
import { surfaceField, type Design, type Values } from "../core/model";
import { defaultStrength } from "../core/surfaces";

export function Textures({
  d,
  page,
  choose,
}: {
  d: Design;
  page: number;
  choose: (v: Values) => void;
}) {
  const layers = d.fields
    .filter(
      (f) =>
        f.page === page &&
        !f.ignore &&
        surfaceField(f) &&
        finishes(d, f).length,
    )
    .flatMap((f) => {
      const main = { field: f, label: f.name, center: false };
      return f.id === "ring" && d.pages[page].includes('data-id="flora"')
        ? [main, { field: f, label: "Badge center", center: true }]
        : [main];
    });
  const [index, select] = useState(
    Math.max(
      0,
      layers.findIndex((l) => l.field.role === "background"),
    ),
  );
  const [draft, edit] = useState(d.values);
  const [all, broadcast] = useState(false);
  const [flat, compare] = useState(false);
  const layer = layers[index];
  if (!layer)
    return (
      <p>No unlocked vector surfaces with approved materials on this page.</p>
    );
  const { field, center } = layer;
  const value = draft[field.id];
  const name = (center ? value?.centerFinish : value?.finish) ?? "Plain";
  const strength =
    (center ? value?.centerStrength : value?.strength) ?? defaultStrength;
  const backgrounds = d.fields.filter(
    (f) => f.role === "background" && !f.ignore && finishes(d, f).length,
  );
  const linked = all && field.role === "background";
  function update(next: typeof name, level: number, across = linked) {
    let values = draft;
    for (const f of across ? backgrounds : [field]) {
      values = finishValues({ ...d, values }, f, next, level, center);
    }
    edit(values);
    compare(false);
  }
  const skipped = linked
    ? backgrounds.filter((f) => !finishes(d, f).includes(name)).length
    : 0;
  return (
    <div className="surfaceEditor">
      <h2>Texture Explorer</h2>
      <div className="materialProof">
        <div
          dangerouslySetInnerHTML={{
            __html: render(d, page, draft, "surface", !flat),
          }}
        />
        <button aria-pressed={flat} onClick={() => compare(!flat)}>
          {flat ? "Show texture" : "View flat"}
        </button>
      </div>
      <label className="layerPick">
        Layer
        <select
          aria-label="Texture layer"
          value={index}
          onChange={(e) => {
            select(+e.target.value);
            compare(false);
            broadcast(false);
          }}
        >
          {layers.map(({ label, field, center }, i) => (
            <option key={i} value={i}>
              {label} ·{" "}
              {(center
                ? draft[field.id]?.centerFinish
                : draft[field.id]?.finish) ?? "Plain"}
            </option>
          ))}
        </select>
      </label>
      {field.role === "background" && backgrounds.length > 1 && (
        <label className="allSides">
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => {
              broadcast(e.target.checked);
              if (e.target.checked) update(name, strength, true);
            }}
          />
          Apply to all backgrounds across sides and pages
        </label>
      )}
      {skipped > 0 && (
        <p>{skipped} backgrounds skipped due to material restrictions.</p>
      )}
      <div className="materials" aria-label="Approved materials">
        {finishes(d, field).map((n) => (
          <button
            key={n}
            aria-pressed={n === name}
            onClick={() => update(n, strength)}
          >
            <i
              style={{
                background:
                  n === "Plain"
                    ? "white"
                    : "center / cover url(" + material(n) + ")",
              }}
            />
            {n}
          </button>
        ))}
      </div>
      <label className="strength">
        Strength
        <input
          aria-label="Texture strength"
          type="range"
          min={0}
          max={100}
          disabled={name === "Plain"}
          value={strength}
          onChange={(e) => update(name, +e.target.value)}
        />
        <output>{strength}%</output>
      </label>
      <div className="row">
        <button onClick={() => edit(d.values)}>Revert</button>
        <button className="primary" onClick={() => choose(draft)}>
          Apply textures
        </button>
      </div>
    </div>
  );
}
