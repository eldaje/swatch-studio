import { useState } from "react";
import { render } from "../core/art";
import { remix } from "../core/finishes";
import type { Design, Values } from "../core/model";
export function Explorer({
  d,

  choose,
}: {
  d: Design;

  choose: (values: Values) => void;
}) {
  const [offset, setOffset] = useState(0);
  const collection = remix(d);
  const visible = collection.slice(offset, offset + 4);
  return (
    <>
      <h2>Remix</h2>
      <p>
        Try approved pairs across all pages. Locked fields keep their colors.
        Tap a preview to apply it to draft {d.active}.
      </p>
      {!collection.length && (
        <p className="warn">No other approved pair fits the unlocked fields.</p>
      )}
      <div className="tiles explore">
        {visible.map(({ name, values }, i) => (
          <button key={i} onClick={() => choose(values)} aria-label={name}>
            <div className="proofs">
              {d.pages.map((_, j) => (
                <div
                  key={j}
                  dangerouslySetInnerHTML={{
                    __html: render(d, j, values, "sample" + i + "p" + j),
                  }}
                />
              ))}
            </div>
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
