import { createPortal } from "react-dom";
import { useRef, useState, useLayoutEffect, type RefObject } from "react";
import { origin, bounds, movable, type Pose } from "../core/geometry";
import type { Design, Field, Values } from "../core/model";
export function Objects({
  previewValues,
  art,
  d,
  f,
  mode,
  show,
  locked,
  lock,
  color,
  change,
}: {
  previewValues: (v: Values | undefined) => void;
  art: RefObject<HTMLDivElement | null>;
  d: Design;
  f: Field;
  mode: string;
  show: (s: string) => void;
  locked: boolean;
  lock: () => void;
  color: () => void;
  change: (values: Values) => void;
}) {
  const row = d.values[f.id] ?? {};
  const pose = row.pose ?? origin;
  const [snap, toggle] = useState(true);
  const [box, measure] = useState<ReturnType<typeof bounds>>();
  const drag = useRef<{ x: number; y: number; pose: Pose } | null>(null);
  const [draft, setDraft] = useState<Pose>();
  function preview(pose?: Pose) {
    setDraft(pose);
    previewValues(pose ? { ...d.values, [f.id]: { ...row, pose } } : undefined);
  }
  useLayoutEffect(() => () => previewValues(undefined), [previewValues]);

  const active = mode === "Move" || mode === "Scale";
  useLayoutEffect(() => {
    const svg = art.current?.querySelector("svg");
    if (svg && active) measure(bounds(svg, f.id));
  }, [art, d, f, active, draft]);
  function commit(next: Pose) {
    if (!locked && movable(f))
      change({ ...d.values, [f.id]: { ...row, pose: next } });
    preview(undefined);
  }
  const svg = art.current?.querySelector("svg");
  const v = svg?.viewBox.baseVal;
  const step = v ? Math.min(v.width, v.height) / 20 : 1;
  const round = (n: number) =>
    snap && Math.abs(n / step - Math.round(n / step)) < 0.18
      ? Math.round(n / step) * step
      : n;
  const current = draft ?? pose;
  const x = box ? box.x + box.w / 2 : 0,
    y = box ? box.y + box.h / 2 : 0;
  const left = box && v ? Math.round(box.x - v.x) : 0,
    right = box && v ? Math.round(v.width + v.x - box.x - box.w) : 0;
  return (
    <>
      {active &&
        box &&
        v &&
        createPortal(
          <svg
            className="guides"
            style={{
              width: svg!.getBoundingClientRect().width,
              height: svg!.getBoundingClientRect().height,
            }}
            viewBox={[v.x, v.y, v.width, v.height].join(" ")}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, pose };
            }}
            onPointerMove={(e) => {
              const start = drag.current;
              if (!start || !e.currentTarget.hasPointerCapture(e.pointerId))
                return;
              const k = v.width / e.currentTarget.getBoundingClientRect().width;
              const dx = (e.clientX - start.x) * k,
                dy = (e.clientY - start.y) * k;
              const next =
                mode === "Scale"
                  ? {
                      ...pose,
                      scale: Math.max(
                        0.2,
                        Math.min(3, start.pose.scale + (dx / v.width) * 2),
                      ),
                    }
                  : {
                      ...pose,
                      x: round(start.pose.x + dx),
                      y: round(start.pose.y + dy),
                    };
              preview(next);
            }}
            onPointerCancel={() => {
              drag.current = null;
              preview(undefined);
            }}
            onPointerUp={() => {
              if (drag.current && draft) commit(draft);
              drag.current = null;
            }}
          >
            <defs>
              <pattern
                id="moveGrid"
                patternUnits="userSpaceOnUse"
                width={step}
                height={step}
              >
                <path
                  d={"M0 " + step + " V0 H" + step}
                  fill="none"
                  stroke="#8096b9"
                  strokeWidth={step * 0.04}
                />
              </pattern>
            </defs>
            {snap && (
              <rect
                x={v.x}
                y={v.y}
                width={v.width}
                height={v.height}
                fill="url(#moveGrid)"
              />
            )}
            <g strokeWidth={step * 0.07} fill="none">
              <path
                d={
                  "M" +
                  x +
                  " " +
                  v.y +
                  "v" +
                  v.height +
                  " M" +
                  v.x +
                  " " +
                  y +
                  "h" +
                  v.width
                }
                stroke="#0bbfe2"
              />
              <path
                d={
                  "M" +
                  v.x +
                  " " +
                  y +
                  "H" +
                  box.x +
                  " M" +
                  (box.x + box.w) +
                  " " +
                  y +
                  "H" +
                  (v.width + v.x)
                }
                stroke="#ffae33"
              />
              <rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                stroke="#b67bff"
                strokeDasharray={step * 0.45}
              />
            </g>
          </svg>,
          art.current!.closest(".viewport")!,
        )}
      <div className="objectPanel">
        <div className="row">
          <b>{f.name}</b>
          {(["Move", "Scale"] as const).map((k) => (
            <button
              key={k}
              disabled={!movable(f) || locked}
              className={mode === k ? "on" : ""}
              onClick={() => show(k)}
            >
              {k}
            </button>
          ))}
          <button
            onClick={() => {
              lock();
              show("");
            }}
          >
            {locked ? "Unlock" : "Lock"}
          </button>
          <button disabled={locked || !(f.fill || f.stroke)} onClick={color}>
            Color
          </button>
          <button onClick={() => show("")}>Done</button>
        </div>
        {active && (
          <>
            <div className="row">
              <label>
                <input
                  type="checkbox"
                  checked={snap}
                  onChange={() => toggle(!snap)}
                />{" "}
                Snap
              </label>
              <span>Drag to {mode.toLowerCase()}</span>
              <b style={{ color: "#047996" }}>Center</b>
              <b style={{ color: "#985500" }}>
                Gaps {left} / {right}
              </b>
              <b style={{ color: "#6638ad" }}>
                {Math.round(current.scale * 100)}%
              </b>
            </div>
            <label className="row">
              Rotation{" "}
              <input
                aria-label="Rotation wheel"
                className="wheel"
                type="range"
                min="-180"
                max="180"
                value={current.angle}
                onChange={(e) =>
                  preview({ ...current, angle: +e.target.value })
                }
                onPointerUp={() => commit(current)}
                onKeyUp={() => commit(current)}
                onBlur={() => {
                  if (draft) commit(current);
                }}
              />
              {current.angle}°
            </label>
            <button onClick={() => commit(origin)}>Reset placement</button>
          </>
        )}
      </div>
    </>
  );
}
