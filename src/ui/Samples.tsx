import { labelSample } from "../core/sampleLabels";
import { useState } from "react";
import ribbons from "../samples/ribbons.webp?inline";
import sphere from "../samples/atlas-sphere.jpeg?inline";
import facets from "../samples/atlas-facets.webp?inline";
import { trace } from "../core/trace";
import { prepare } from "../core/art";
import { validate, type Design } from "../core/model";
const samples = [
  ...["Hyvmynd", "Cylyndyr", "Dryvmynd"].map((name, i) => ({
    name,
    url: ribbons,
    i,
    cols: 3,
  })),
  { name: "Atlas sphere", url: sphere, i: 0, cols: 1 },
  { name: "Atlas facets", url: facets, i: 0, cols: 1 },
];
export function Samples({ open }: { open: (d: Design) => void }) {
  const [busy, set] = useState(""),
    [error, fail] = useState("");
  return (
    <details className="sampleShelf">
      <summary>Sample library</summary>
      <p>
        Choose a design to trace its colors. In Build a Combo, tap a region to
        edit its group or ungroup it.
      </p>
      <div>
        {samples.map(({ name, url, i, cols }) => (
          <button
            key={name}
            disabled={!!busy}
            onClick={async () => {
              set(name);
              fail("");
              try {
                open(
                  prepare(
                    validate(labelSample(await trace(url, name, 10, i, cols))),
                  ),
                );
              } catch (e) {
                fail(String(e).slice(0, 120));
              } finally {
                set("");
              }
            }}
          >
            <span
              style={{
                backgroundImage: "url(" + url + ")",
                backgroundSize: cols * 100 + "% 100%",
                backgroundPosition: i * 50 + "% center",
              }}
            />
            {busy === name ? "Tracing…" : name}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
