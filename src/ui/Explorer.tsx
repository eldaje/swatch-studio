import { useState } from "react";
import { render } from "../core/art";
import { finishes, finishValues, remix } from "../core/finishes";
import type { Design, Values } from "../core/model";
export function Explorer({
  d,
  page,
  texture,
  choose,
}: {
  d: Design;
  page: number;
  texture: boolean;
  choose: (values: Values) => void;
}) {
  const [offset, setOffset] = useState(0);
  const backgrounds = d.fields.filter(
    (x) =>
      x.page === page &&
      x.role === "background" &&
      x.fill &&
      !x.box &&
      !x.ignore,
  );
  const [id, setId] = useState(backgrounds[0]?.id);
  const field = backgrounds.find((f) => f.id === id);
  const collection = texture
    ? field
      ? finishes(d, field).map((name) => ({
          name,
          values: finishValues(d, field, name),
        }))
      : []
    : remix(d);
  const visible = collection.slice(offset, offset + 4);
  return (
    <>
      <h2>{texture ? "Texture Explorer" : "Remix"}</h2>
      <p>
        {texture
          ? "Choose a finish for this background. Contrast uses the base color."
          : "Try approved pairs across all pages. Locked fields keep their colors."}{" "}
        Tap a preview to apply it to draft {d.active}.
      </p>
      {texture && backgrounds.length > 1 && (
        <select
          aria-label="Texture field"
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          {backgrounds.map((f) => (
            <option value={f.id} key={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      )}
      {!collection.length && (
        <p className="warn">
          {texture
            ? "Choose a page with an unlocked vector background and approved finishes."
            : "No other approved pair fits the unlocked fields."}
        </p>
      )}
      <div className="tiles explore">
        {visible.map(({ name, values }, i) => (
          <button
            key={i}
            onClick={() => choose(values)}
            aria-label={name}
            aria-pressed={texture && (d.values[id]?.finish ?? "Plain") === name}
          >
            <div className="proofs">
              {(texture ? [page] : d.pages.map((_, i) => i)).map((j) => (
                <div
                  key={j}
                  dangerouslySetInnerHTML={{
                    __html: render(d, j, values, "sample" + i + "p" + j),
                  }}
                />
              ))}
            </div>
            {texture && field && (
              <svg
                className="finishChip"
                aria-hidden="true"
                viewBox="0 0 36 10"
                preserveAspectRatio="none"
              >
                <rect
                  width="36"
                  height="10"
                  fill={
                    name === "Plain"
                      ? (values[field.id]?.fill ?? field.fill)
                      : "url(#sample" +
                        i +
                        "p" +
                        page +
                        "finish-" +
                        field.id +
                        ")"
                  }
                />
              </svg>
            )}
            {name}
          </button>
        ))}
      </div>
      {collection.length > 4 && (
        <div className="row">
          <button disabled={!offset} onClick={() => setOffset(offset - 4)}>
            Previous four
          </button>
          <span>
            {offset + 1}–{offset + visible.length} of {collection.length}
          </span>
          <button
            onClick={() =>
              setOffset(offset + 4 >= collection.length ? 0 : offset + 4)
            }
          >
            Next four
          </button>
        </div>
      )}
    </>
  );
}
