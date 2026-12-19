import { createPortal } from "react-dom";
import { useMemo, useState } from "react";
import { render } from "../core/art";
import type { Design, Values } from "../core/model";

export function Wipe({
  d,
  page,
  stage,
  versions,
}: {
  d: Design;
  page: number;
  stage: Element;
  versions: { name: string; values: Values }[];
}) {
  const [at, set] = useState(50);
  const [index, select] = useState(0);
  const source = versions[index] ?? versions[0];
  const prior = source.values;
  // Drag only the clipping boundary. The two artwork trees stay mounted.
  const images = useMemo(
    () => [
      render(d, page, prior, "wipeBefore"),
      render(d, page, d.values, "wipeAfter"),
    ],
    [d, page, prior],
  );
  const [, , w, h] = d.pages[page]
    .match(/viewBox="([^"]+)"/)![1]
    .split(/[ ,]+/)
    .map(Number);
  return (
    <section className="wipe">
      <label>
        Before
        <select
          aria-label="Before version"
          value={index}
          onChange={(e) => select(+e.target.value)}
        >
          {versions.map((v, i) => (
            <option key={i} value={i}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      {createPortal(
        <div className="wipeSurface">
          <div
            className="wipeArt"
            style={{
              aspectRatio: w + "/" + h,
              width: "min(100%, " + (100 * w) / h + "cqh)",
            }}
          >
            <div
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: images[1] }}
            />
            <div
              aria-hidden="true"
              style={{ clipPath: "inset(0 " + (100 - at) + "% 0 0)" }}
              dangerouslySetInnerHTML={{ __html: images[0] }}
            />
            <span style={{ left: at + "%" }} aria-hidden="true" />
            <input
              type="range"
              min={0}
              max={100}
              value={at}
              onChange={(e) => set(+e.target.value)}
              aria-label="Before and current split"
              aria-valuetext={
                at + "% " + source.name + ", " + (100 - at) + "% current"
              }
            />
          </div>
        </div>,
        stage,
      )}
      <div className="wipeLabels">
        <span>{source.name}</span>
        <span>Current · {d.active}</span>
      </div>
    </section>
  );
}
