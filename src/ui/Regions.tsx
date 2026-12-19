import { useMemo, useState } from "react";
import { render } from "../core/art";
import { group, type Design, type Field } from "../core/model";

export function Regions({
  d,
  f,
  apply,
}: {
  d: Design;
  f: Field;
  apply: (next: Design) => void;
}) {
  const original = group(d, f);
  const [ids, pick] = useState(() => original.map((x) => x.id));
  const [name, rename] = useState(f.group ?? "");
  const [zoom, magnify] = useState(1);
  const fields = d.fields.filter(
    (x) => x.traced && !x.ignore && x.page === f.page,
  );
  const available = (x: Field) =>
    !group(d, x).some((m) => m.lock || m.page !== f.page || !m.traced);
  const nextName = name.trim();
  const duplicate =
    !!nextName &&
    nextName !== f.group &&
    d.fields.some((x) => x.group === nextName && !ids.includes(x.id));
  const svg = useMemo(() => render(d, f.page, {}), [d, f.page]);
  function toggle(id: string) {
    const x = fields.find((x) => x.id === id);
    if (x && available(x))
      pick(ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id]);
  }
  function commit() {
    const changes = d.fields.map((x) =>
      ids.includes(x.id)
        ? { ...x, group: ids.length > 1 ? nextName : undefined }
        : ids.length > 1 && original.includes(x)
          ? { ...x, group: undefined }
          : x,
    );
    for (const x of changes)
      if (
        x.group &&
        changes.filter((m) => m.group === x.group).length === 1 &&
        !x.lock &&
        d.fields.filter((m) => m.group === x.group).length > 1
      )
        changes[changes.indexOf(x)] = { ...x, group: undefined };
    apply({
      ...d,
      fields: changes,
      target: ids.includes(f.id) ? f.id : ids[0],
    });
  }
  return (
    <div className="groupEdit">
      <h2>Edit group</h2>
      <p>
        Tap pieces to link their colors. Tap again to remove a piece. The
        preview shows the original artwork.
      </p>
      <div className="groupProof">
        <style>
          {ids
            .map(
              (id) =>
                '.groupProof [data-id="' +
                id +
                '"]{fill:var(--highlight,#6741d9);fill-opacity:.48;stroke:white;stroke-width:1.25;vector-effect:non-scaling-stroke}',
            )
            .join("")}
        </style>
        <div
          style={{ width: zoom * 100 + "%" }}
          onClick={(e) =>
            toggle(
              (e.target as Element)
                .closest("[data-id]")
                ?.getAttribute("data-id") ?? "",
            )
          }
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
      <div className="row">
        <strong>{ids.length} selected</strong>
        <span className="spacer" />
        {[1, 2, 4].map((k) => (
          <button key={k} aria-pressed={zoom === k} onClick={() => magnify(k)}>
            {k}×
          </button>
        ))}
      </div>
      <details>
        <summary>Choose from {fields.length} regions</summary>
        <div className="regionRows">
          {fields.map((x) => (
            <label key={x.id}>
              <input
                type="checkbox"
                disabled={!available(x)}
                checked={ids.includes(x.id)}
                onChange={() => toggle(x.id)}
              />
              <i style={{ background: x.fill }} />
              {x.name}
              {!available(x) ? " · Locked" : ""}
            </label>
          ))}
        </div>
      </details>
      {ids.length > 1 && (
        <label>
          Group name
          <input
            value={name}
            maxLength={64}
            placeholder="Strap"
            onChange={(e) => rename(e.target.value)}
          />
        </label>
      )}
      {duplicate && (
        <p role="alert">That group already exists. Choose a different name.</p>
      )}
      <div className="row">
        <button onClick={() => pick([f.id])}>Only this piece</button>
        <span className="spacer" />
        <button
          disabled={
            ids.length === 0 || duplicate || (ids.length > 1 && !nextName)
          }
          className="primary"
          onClick={commit}
        >
          {ids.length === 1 ? "Separate piece" : "Apply group"}
        </button>
      </div>
    </div>
  );
}
