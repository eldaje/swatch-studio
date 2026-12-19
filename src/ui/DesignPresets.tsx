import { useState, useMemo } from "react";
import { inks, previewShoe, shoes } from "../core/shoes";
import { render } from "../core/art";
import type { Design, Values } from "../core/model";
export function DesignPresets({
  d,
  page,
  owner,
  apply,
}: {
  d: Design;
  page: number;
  owner: boolean;
  apply: (project: Design, values: Values) => void;
}) {
  const [shoe, select] = useState(shoes[0]),
    [invert, flip] = useState(false),
    [all, both] = useState(true),
    [original, show] = useState(false);
  const { project, values, changed, skipped, added } = useMemo(
    () => previewShoe(d, shoe, owner, invert, all ? undefined : page),
    [d, shoe, owner, invert, all, page],
  );
  const visible =
    d.pages.length <= 2 && all ? d.pages.map((_, i) => i) : [page];
  return (
    <div className="designPresets">
      <h2>Design presets</h2>
      <div className="shoeProof">
        {visible.map((i) => (
          <div
            key={i}
            dangerouslySetInnerHTML={{
              __html: render(
                project,
                i,
                original ? d.values : values,
                "shoe" + i,
              ),
            }}
          />
        ))}
      </div>
      <div className="row">
        <button onClick={() => show(!original)}>
          {original ? "Show preset" : "Show current"}
        </button>
        <button
          aria-pressed={invert}
          onClick={() => {
            flip(!invert);
            show(false);
          }}
        >
          Invert
        </button>
        {d.pages.length > 1 && (
          <label>
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => {
                both(e.target.checked);
                show(false);
              }}
            />
            All {d.pages.length === 2 ? "sides" : "pages"}
          </label>
        )}
      </div>
      <div className="shoeList">
        {shoes.map((s) => (
          <button
            key={s.id}
            aria-label={s.name}
            aria-pressed={s.id === shoe.id}
            onClick={() => {
              select(s);
              show(false);
            }}
          >
            {s.name}
            <span className="spacer" />
            {inks(s).map((c) => (
              <i
                key={c.hex}
                title={c.name + " " + c.hex}
                style={{ background: c.hex }}
              />
            ))}
          </button>
        ))}
      </div>
      <p>
        {changed} fields change.{" "}
        {skipped > 0 && skipped + " locked or restricted fields skipped. "}
        Textures and layout stay in place.
      </p>
      {added.length > 0 && (
        <p>
          Applying adds {added.length} colors to this design’s approved palette.
        </p>
      )}
      <button
        className="primary"
        disabled={!changed || original}
        onClick={() => apply(project, values)}
      >
        Apply {shoe.name}
      </button>
    </div>
  );
}
