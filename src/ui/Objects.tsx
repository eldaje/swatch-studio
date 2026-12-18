import {
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  RotateCcw,
  Check,
  Move,
  WandSparkles,
  Scaling,
  Lock,
  Unlock,
  Palette,
  ArrowLeft,
} from "lucide-react";
import { createPortal } from "react-dom";
import { useRef, useState, useLayoutEffect, type RefObject } from "react";
import { origin, bounds, movable, type Pose } from "../core/geometry";
import type { Design, Field, Values } from "../core/model";
export function Objects({
  free,
  guidesOff,
  repair,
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
  free?: boolean;
  guidesOff?: boolean;
  repair?: () => void;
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
  const [reference, match] = useState("");
  const [snap, toggle] = useState(!free);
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
  const targets = d.fields.filter(
    (x) =>
      x.page === f.page &&
      x.id !== f.id &&
      !x.ignore &&
      d.values[x.id]?.object !== "Hide" &&
      x.role !== "background" &&
      !x.box,
  );
  const ref = reference && svg ? bounds(svg, reference) : undefined;
  const target =
    ref ?? (v ? { x: v.x, y: v.y, w: v.width, h: v.height } : undefined);
  const tx = target ? target.x + target.w / 2 : 0,
    ty = target ? target.y + target.h / 2 : 0;
  function align(vertical: boolean) {
    if (!box) return;
    commit(
      vertical
        ? { ...pose, y: pose.y + ty - y }
        : { ...pose, x: pose.x + tx - x },
    );
  }
  function size(axis: "w" | "h") {
    if (!box || !target || !box[axis]) return;
    return (current.scale * target[axis]) / box[axis];
  }
  function snapScale(scale: number) {
    const closest = [1, size("w"), size("h")].find(
      (n) => n && Math.abs(scale - n) < 0.035,
    );
    return Math.max(0.2, Math.min(3, snap && closest ? closest : scale));
  }
  const left = box && v ? Math.round(box.x - v.x) : 0,
    right = box && v ? Math.round(v.width + v.x - box.x - box.w) : 0;
  const top = box && v ? Math.round(box.y - v.y) : 0,
    bottom = box && v ? Math.round(v.y + v.height - box.y - box.h) : 0;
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
                      scale: snapScale(
                        start.pose.scale + (dx / v.width - dy / v.height) * 1.6,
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
            {snap && !guidesOff && (
              <rect
                x={v.x}
                y={v.y}
                width={v.width}
                height={v.height}
                fill="url(#moveGrid)"
              />
            )}
            <g strokeWidth={step * 0.07} fill="none">
              {target && (
                <g stroke="#167bd5" strokeDasharray={step * 0.32}>
                  <path
                    d={`M${tx} ${v.y}v${v.height} M${v.x} ${ty}h${v.width}`}
                  />
                  {ref && (
                    <rect x={ref.x} y={ref.y} width={ref.w} height={ref.h} />
                  )}
                </g>
              )}
              <path
                d={`M${x} ${v.y}V${box.y} M${x} ${box.y + box.h}V${v.y + v.height}`}
                stroke="#ffae33"
              />
              {mode === "Scale" &&
                [box.x, box.x + box.w].flatMap((cx) =>
                  [box.y, box.y + box.h].map((cy) => (
                    <circle
                      key={cx + "/" + cy}
                      cx={cx}
                      cy={cy}
                      r={step * 0.28}
                      fill="#994bfa"
                      stroke="white"
                    />
                  )),
                )}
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
        <div className="objectHead">
          {active && (
            <button aria-label="Object menu" onClick={() => show("Options")}>
              <ArrowLeft />
            </button>
          )}
          <b>
            {f.name}
            {active ? " · " + mode : ""}
          </b>
          {active && (
            <button title="Reset placement" onClick={() => commit(origin)}>
              <RotateCcw />
            </button>
          )}
          <button aria-label="Done" onClick={() => show("")}>
            <Check />
            Done
          </button>
        </div>
        {!active && (
          <div className="objectActions">
            <button
              disabled={!movable(f) || locked}
              onClick={() => show("Move")}
            >
              <Move />
              Move
            </button>
            <button
              disabled={!movable(f) || locked}
              onClick={() => show("Scale")}
            >
              <Scaling />
              Scale
            </button>
            <button disabled={locked || !(f.fill || f.stroke)} onClick={color}>
              <Palette />
              Color
            </button>
            {repair && (
              <button className="repairAction" onClick={repair}>
                <WandSparkles />
                Repair
              </button>
            )}
            <button
              onClick={() => {
                lock();
                show("");
              }}
            >
              {locked ? (
                <>
                  <Unlock />
                  Unlock
                </>
              ) : (
                <>
                  <Lock />
                  Lock
                </>
              )}
            </button>
          </div>
        )}
        {active && (
          <>
            <div className="alignBar">
              <select
                aria-label="Align to"
                value={reference}
                onChange={(e) => match(e.target.value)}
              >
                <option value="">Page</option>
                {targets.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              {mode === "Move" ? (
                <>
                  <button
                    title="Center horizontally"
                    onClick={() => align(false)}
                  >
                    <AlignHorizontalJustifyCenter />
                  </button>
                  <button title="Center vertically" onClick={() => align(true)}>
                    <AlignVerticalJustifyCenter />
                  </button>
                </>
              ) : (
                (["w", "h"] as const).map((axis) => {
                  const n = size(axis);
                  return (
                    <button
                      key={axis}
                      disabled={!n || n < 0.2 || n > 3}
                      aria-label={axis === "w" ? "Match width" : "Match height"}
                      onClick={() => n && commit({ ...pose, scale: n })}
                    >
                      {axis === "w" ? "Width" : "Height"}
                    </button>
                  );
                })
              )}
              <label>
                <input
                  type="checkbox"
                  checked={snap}
                  onChange={() => toggle(!snap)}
                />{" "}
                Snap
              </label>
            </div>
            <div className="metrics">
              {mode === "Move" ? (
                <>
                  Left {left} · Right {right}　 Top {top} · Bottom {bottom}
                </>
              ) : (
                <>
                  Scale {Math.round(current.scale * 100)}% ·{" "}
                  {Math.round(box?.w ?? 0)} × {Math.round(box?.h ?? 0)}
                </>
              )}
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
          </>
        )}
      </div>
    </>
  );
}
