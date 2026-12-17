import { sideInks } from "../core/paint";
import type { Design } from "../core/model";
export function SideInks({
  d,
  page,
  select,
  choices,
  current,
  locked,
}: {
  d: Design;
  page: number;
  select: (value: string) => void;
  choices: string[];
  current: string;
  locked: boolean;
}) {
  if (d.pages.length !== 2) return null;
  const inks = sideInks(d, 1 - page);
  if (!inks.length) return null;
  const label =
    "Used on " +
    (d.type === "Business card"
      ? page
        ? "front"
        : "back"
      : "page " + (2 - page));
  return (
    <div className="otherSide" role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        {inks.map(({ hex, name, fields }) => {
          const value = choices.find((x) => x.toUpperCase() === hex);
          return (
            <button
              key={hex}
              aria-label={label + " · " + name + " " + hex + " · " + fields}
              title={fields + (value ? "" : " · Not approved for this field")}
              disabled={!value || locked}
              aria-pressed={hex === current.toUpperCase()}
              onClick={() => value && select(value)}
            >
              <i style={{ background: hex }} />
              <span>
                {name}
                <code>{hex}</code>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
