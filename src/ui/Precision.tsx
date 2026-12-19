import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import {
  intentional,
  linked,
  protectedLayer,
  toggleLink,
  toggleOverlap,
} from "../core/placement";
import type { Pose } from "../core/geometry";
import type { Design, Field, Values } from "../core/model";

function Numeric({
  label,
  value,
  range,
  save,
}: {
  label: string;
  value: number;
  range: [number, number];
  save: (n: number) => void;
}) {
  const [text, type] = useState<string>();
  const invalid =
    text !== undefined &&
    (!text.trim() ||
      !Number.isFinite(+text) ||
      +text < range[0] ||
      +text > range[1]);
  return (
    <label>
      {label}
      <input
        aria-label={label}
        type="number"
        step="any"
        min={range[0]}
        max={range[1]}
        aria-invalid={invalid}
        value={text ?? Number(value.toFixed(3))}
        onChange={(e) => type(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") type(undefined);
        }}
        onBlur={() => {
          if (!invalid && text !== undefined) save(+text);
          type(undefined);
        }}
      />
      {invalid && (
        <small>
          {range[0]} to {range[1]}
        </small>
      )}
    </label>
  );
}
export function Precision({
  d,
  f,
  pose,
  commit,
  change,
  gridCount,
  gridChange,
  guidesOff,
  blocked,
  contacts,
}: {
  d: Design;
  f: Field;
  pose: Pose;
  commit: (p: Pose) => void;
  change: (values: Values) => void;
  gridCount: number;
  gridChange: (n: number, off: boolean) => void;
  guidesOff?: boolean;
  blocked: boolean;
  contacts: string[];
}) {
  const [tab, select] = useState("Adjust");
  const [step, setStep] = useState(1);
  const links = linked(d, f);
  const options = d.fields.filter(
    (g) =>
      g !== f &&
      g.page === f.page &&
      !g.ignore &&
      !g.box &&
      g.role !== "background" &&
      (d.values[g.id]?.object !== "Hide" ||
        links.includes(g) ||
        intentional(d, f, g)),
  );
  return (
    <div className="precision">
      <div className="fineTabs">
        {["Adjust", "Grid", "Link", "Overlaps"].map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => select(name)}
          >
            {name}
            {name === "Link" && links.length ? " · " + links.length : ""}
          </button>
        ))}
      </div>
      {tab === "Adjust" && (
        <>
          <div className="nudgeRow">
            <select
              aria-label="Nudge step"
              value={step}
              onChange={(e) => setStep(+e.target.value)}
            >
              {[0.1, 0.5, 1, 5].map((n) => (
                <option value={n} key={n}>
                  {n} unit{n === 1 ? "" : "s"}
                </option>
              ))}
            </select>
            {(
              [
                ["left", ArrowLeft, -1, 0],
                ["up", ArrowUp, 0, -1],
                ["down", ArrowDown, 0, 1],
                ["right", ArrowRight, 1, 0],
              ] as const
            ).map(([name, Icon, x, y]) => (
              <button
                key={name}
                disabled={blocked}
                title={"Nudge " + name}
                aria-label={"Nudge " + name}
                onClick={() =>
                  commit({
                    ...pose,
                    x: pose.x + x * step,
                    y: pose.y + y * step,
                  })
                }
              >
                <Icon />
              </button>
            ))}
          </div>
          <div className="exactRow">
            <Numeric
              label="Scale %"
              value={pose.scale * 100}
              range={[20, 300]}
              save={(n) => commit({ ...pose, scale: n / 100 })}
            />
            <Numeric
              label="Rotation °"
              value={pose.angle}
              range={[-180, 180]}
              save={(angle) => commit({ ...pose, angle })}
            />
          </div>
        </>
      )}
      {tab === "Grid" && (
        <>
          <label>
            <input
              type="checkbox"
              checked={!guidesOff}
              onChange={() => gridChange(gridCount, !guidesOff)}
            />
            Show grid
          </label>
          <label>
            Divisions
            <select
              aria-label="Grid divisions"
              value={gridCount}
              onChange={(e) => gridChange(+e.target.value, !!guidesOff)}
            >
              {[10, 20, 40, 80].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {(tab === "Link" || tab === "Overlaps") && (
        <>
          <p>
            {tab === "Link"
              ? "Move together. Scale and rotation stay individual."
              : "Allow intentional overlaps with this layer."}
          </p>
          {!options.length && <p>No other eligible layers.</p>}
          {options.map((g) => {
            const member = links.includes(g),
              link = tab === "Link";
            const disabled =
              link &&
              !member &&
              (protectedLayer(d, g) || linked(d, g).length > 0);
            return (
              <label key={g.id}>
                <input
                  type="checkbox"
                  aria-label={(link ? "Link " : "Allow overlap with ") + g.name}
                  disabled={disabled}
                  checked={link ? member : intentional(d, f, g)}
                  onChange={() =>
                    change(link ? toggleLink(d, f, g) : toggleOverlap(d, f, g))
                  }
                />
                {g.name}
                {disabled ? (
                  <small>Unavailable</small>
                ) : !link && contacts.includes(g.name) ? (
                  <small>Touching</small>
                ) : null}
              </label>
            );
          })}
        </>
      )}
    </div>
  );
}
