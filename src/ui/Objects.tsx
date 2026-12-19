import { LayerStack } from "./LayerStack";
import { Layers } from "lucide-react";
import { Precision } from "./Precision";
import { linked, intentional, protectedLayer, place } from "../core/placement";
import { SlidersHorizontal } from "lucide-react";
import { contactMap } from "../core/contacts";
import { snapTo } from "../core/precision";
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
  ChevronDown,
  ArrowLeft,
  AlignStartVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignEndHorizontal,
} from "lucide-react";
import { createPortal } from "react-dom";
import {
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
  type RefObject,
} from "react";
import {
  origin,
  bounds,
  transformParts,
  movable,
  type Pose,
} from "../core/geometry";
import type { Design, Field, Values } from "../core/model";
export function Objects({
  sensitivity,
  choices,
  switchField,
  chooseLayer,
  free,
  guidesOff,
  gridCount,
  gridChange,
  repair,
  fieldName,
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
  sensitivity: number;
  choices: Field[];
  switchField: (item: Field) => void;
  chooseLayer: (f: Field) => void;
  free?: boolean;
  guidesOff?: boolean;
  gridCount: number;
  gridChange: (n: number, off: boolean) => void;
  repair?: () => void;
  fieldName: string;
  art: RefObject<HTMLDivElement | null>;
  d: Design;
  f: Field;
  mode: string;
  show: (s: string) => void;
  locked: boolean;
  lock: (item: Field) => void;
  color: () => void;
  change: (values: Values) => void;
}) {
  const [fine, tools] = useState(false);
  const members = useMemo(() => linked(d, f), [d, f]);
  const blocked = members.some((g) => protectedLayer(d, g));
  const row = d.values[f.id] ?? {};
  const pose = row.pose ?? origin;
  const [reference, match] = useState("");
  const [snap, toggle] = useState(!free);
  const [box, measure] = useState<ReturnType<typeof bounds>>();
  const drag = useRef<{
    x: number;
    y: number;
    pose: Pose;
    next?: Pose;
    apply: ReturnType<typeof transformParts>;
    cx: number;
    cy: number;
    pointer: number;
  } | null>(null);
  const [draft, setDraft] = useState<Pose>();
  function preview(pose?: Pose) {
    setDraft(pose);
    const start = drag.current;
    if (!start || !pose) return;
    start.next = pose;
    start.apply(
      new DOMMatrix()
        .translate(
          start.cx + pose.x - start.pose.x,
          start.cy + pose.y - start.pose.y,
        )
        .scale(pose.scale / start.pose.scale)
        .translate(-start.cx, -start.cy),
    );
  }
  function release() {
    const start = drag.current;
    drag.current = null;
    start?.apply();
    setDraft(undefined);
    return start?.next;
  }
  useLayoutEffect(
    () => () => {
      drag.current?.apply();
      drag.current = null;
    },
    [mode, d],
  );
  const [dimensions, resize] = useState<{ width: number; height: number }>();
  const active = mode === "Move" || mode === "Scale";
  useLayoutEffect(() => {
    const svg = art.current?.querySelector("svg");
    if (!svg || !active) return;
    if (draft && !drag.current) {
      const b = bounds(svg, f.id);
      if (b) {
        const cx = b.x + b.w / 2,
          cy = b.y + b.h / 2;
        const apply = transformParts(svg, svg, f.id);
        apply(
          new DOMMatrix()
            .translate(cx, cy)
            .rotate(draft.angle - pose.angle)
            .translate(-cx, -cy),
        );
        measure(bounds(svg, f.id));
        return () => apply();
      }
    }
    measure(bounds(svg, f.id));
  }, [art, d, f, active, draft, pose.angle]);
  // Follow rotation and toolbar reflow. The zoom layer supplies pan and scale.
  useLayoutEffect(() => {
    const svg = art.current?.querySelector("svg");
    if (!active || !svg) return;
    const observer = new ResizeObserver(() =>
      resize({ width: svg.clientWidth, height: svg.clientHeight }),
    );
    observer.observe(svg);
    return () => observer.disconnect();
  }, [active, art, d]);
  function commit(next: Pose) {
    if (!locked && movable(f)) change(place(d, f, next));
    setDraft(undefined);
  }
  const svg = art.current?.querySelector("svg");
  const v = svg?.viewBox.baseVal;
  const step = v ? Math.min(v.width, v.height) / gridCount : 1;
  const round = (n: number, axis: "x" | "y") => {
    if (!snap || !target || !box) return n;
    const length = axis === "x" ? "w" : "h";
    const offset = current[axis] + target[axis] - box[axis];
    const span = target[length] - box[length];
    return snapTo(
      n,
      [offset, offset + span / 2, offset + span, Math.round(n / step) * step],
      step * 0.09 * sensitivity,
    );
  };
  const current = draft ?? pose;
  const x = box ? box.x + box.w / 2 : 0,
    y = box ? box.y + box.h / 2 : 0;
  const targets = useMemo(
    () =>
      d.fields.filter(
        (x) =>
          x.page === f.page &&
          x.id !== f.id &&
          !x.ignore &&
          d.values[x.id]?.object !== "Hide" &&
          x.role !== "background" &&
          !x.box,
      ),
    [d, f],
  );
  type Scan = NonNullable<Awaited<ReturnType<typeof contactMap>>>;
  const [scan, setScan] = useState<{ check: Scan; cx: number; cy: number }>();
  useLayoutEffect(() => {
    setScan(undefined);
    const root = art.current?.querySelector("svg");
    if (!active || !root) return;
    const initial = bounds(root, f.id);
    if (!initial) return;
    const cancel = new AbortController();
    void contactMap(
      root,
      f,
      targets.filter((g) => !intentional(d, f, g)),
      cancel.signal,
      members,
    )
      .then((check) => {
        if (check && !cancel.signal.aborted)
          setScan({
            check,
            cx: initial.x + initial.w / 2,
            cy: initial.y + initial.h / 2,
          });
      })
      .catch(() => {
        /* Unsupported SVG paint must never interrupt placement. */
      });
    return () => cancel.abort();
  }, [active, art, f, targets, d, members]);
  const contact = useMemo(
    () => scan?.check(pose, current, scan.cx, scan.cy),
    [scan, pose, current],
  );

  const [ref, measureReference] = useState<ReturnType<typeof bounds>>();
  useLayoutEffect(() => {
    const root = art.current?.querySelector("svg");
    measureReference(
      reference && root && targets.some((g) => g.id === reference)
        ? bounds(root, reference)
        : undefined,
    );
  }, [art, d, reference, targets, active]);

  const target = reference
    ? ref
    : v
      ? { x: v.x, y: v.y, w: v.width, h: v.height }
      : undefined;
  const tx = target ? target.x + target.w / 2 : 0,
    ty = target ? target.y + target.h / 2 : 0;
  function align(vertical: boolean) {
    if (!box || !target) return;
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
    const options = [1, size("w"), size("h")].filter(
      (n): n is number => !!n && n >= 0.2 && n <= 3,
    );
    return Math.max(
      0.2,
      Math.min(3, snap ? snapTo(scale, options, 0.0175 * sensitivity) : scale),
    );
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
              width: dimensions?.width ?? svg!.clientWidth,
              height: dimensions?.height ?? svg!.clientHeight,
            }}
            viewBox={[v.x, v.y, v.width, v.height].join(" ")}
            onPointerDown={(e) => {
              if (
                !e.isPrimary ||
                e.button !== 0 ||
                !svg ||
                locked ||
                (mode === "Move" && blocked)
              )
                return;
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              const transforms = [f, ...(mode === "Move" ? members : [])].map(
                (g) => transformParts(svg, svg, g.id),
              );
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                pose,
                pointer: e.pointerId,
                cx: x,
                cy: y,
                apply: (shift) => transforms.forEach((fn) => fn(shift)),
              };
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
                      x: round(start.pose.x + dx, "x"),
                      y: round(start.pose.y + dy, "y"),
                    };
              preview(next);
            }}
            onPointerCancel={(e) => {
              if (drag.current?.pointer === e.pointerId) release();
            }}
            onLostPointerCapture={(e) => {
              if (drag.current?.pointer === e.pointerId) release();
            }}
            onPointerUp={(e) => {
              if (drag.current?.pointer !== e.pointerId) return;
              const next = release();
              if (next) commit(next);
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
            {!guidesOff && (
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
            {contact && (
              <path
                className="collision"
                d={contact.path}
                stroke="#fff"
                strokeWidth={step * 0.05}
                fill="#ed2446"
                fillOpacity={0.66}
                paintOrder="stroke"
                pointerEvents="none"
              />
            )}
          </svg>,
          art.current!.closest(".zoomLayer")!,
        )}
      <div className="objectPanel">
        <div className="objectHead" data-active={active}>
          {!active && (
            <button
              title={mode === "Layers" ? "Object menu" : "Layers"}
              onClick={() => show(mode === "Layers" ? "Options" : "Layers")}
            >
              {mode === "Layers" ? <ArrowLeft /> : <Layers />}
            </button>
          )}
          {active && (
            <button
              aria-label="Object menu"
              onClick={() => {
                tools(false);
                show("Options");
              }}
            >
              <ArrowLeft />
            </button>
          )}
          {active && (
            <button
              title="Precision tools"
              aria-label="Precision tools"
              aria-pressed={fine}
              onClick={() => tools(!fine)}
            >
              <SlidersHorizontal />
            </button>
          )}
          {!active && choices.length > 1 ? (
            <select
              aria-label="Layers at point"
              value={f.id}
              onChange={(e) =>
                chooseLayer(choices.find((x) => x.id === e.target.value)!)
              }
            >
              {choices.map((item, i) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {i + 1}/{choices.length}
                </option>
              ))}
            </select>
          ) : (
            <label className="layerTitle">
              <b>
                {fieldName}
                {active ? " · " + mode : ""}
              </b>
              <ChevronDown size={14} />
              <select
                aria-label="Edit layer"
                value={f.id}
                onChange={(e) => {
                  const next = d.fields.find(
                    (item) => item.id === e.target.value,
                  );
                  if (next && next !== f) switchField(next);
                }}
              >
                {d.fields
                  .filter(
                    (item) =>
                      (item.page === f.page &&
                        !item.ignore &&
                        d.values[item.id]?.object !== "Hide") ||
                      item === f,
                  )
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {active && (
            <button title="Reset placement" onClick={() => commit(origin)}>
              <RotateCcw />
            </button>
          )}
          <button title="Done" aria-label="Done" onClick={() => show("")}>
            <Check />
          </button>
        </div>
        {mode === "Layers" && svg && (
          <LayerStack
            svg={svg}
            d={d}
            f={f}
            change={change}
            lock={lock}
            select={(g) => {
              switchField(g);
              show("Options");
            }}
            align={(id) => {
              match(id);
              tools(false);
              show("Move");
            }}
          />
        )}
        {!active && mode !== "Layers" && (
          <div className="objectActions">
            <button
              disabled={!movable(f) || locked || row.object === "Hide"}
              onClick={() => show("Move")}
            >
              <Move />
              Move
            </button>
            <button
              disabled={!movable(f) || locked || row.object === "Hide"}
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
                lock(f);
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
            {blocked && (
              <div role="status">Unlink locked or hidden layers to move.</div>
            )}
            {fine ? (
              <Precision
                d={d}
                f={f}
                pose={pose}
                commit={commit}
                change={(values) => {
                  match("");
                  change(values);
                }}
                gridCount={gridCount}
                guidesOff={guidesOff}
                gridChange={gridChange}
                blocked={blocked}
                contacts={contact?.names ?? []}
              />
            ) : (
              <>
                {reference && !ref && (
                  <small role="status">
                    Reference unavailable. Choose another layer.
                  </small>
                )}
                <div className="alignBar">
                  <select
                    aria-label="Align to"
                    value={reference}
                    onChange={(e) => match(e.target.value)}
                  >
                    <option value="">Page</option>
                    {targets
                      .filter((g) => mode !== "Move" || !members.includes(g))
                      .map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                  </select>
                  {mode === "Move" ? (
                    <>
                      <button
                        disabled={!target}
                        title="Center horizontally"
                        onClick={() => align(false)}
                      >
                        <AlignHorizontalJustifyCenter />
                      </button>
                      <button
                        disabled={!target}
                        title="Center vertically"
                        onClick={() => align(true)}
                      >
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
                          aria-label={
                            axis === "w" ? "Match width" : "Match height"
                          }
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
              </>
            )}
            {contact &&
              art.current?.closest(".viewport") &&
              createPortal(
                <div className="contactNotice" role="status">
                  Overlap · {contact.names.join(", ")}
                </div>,
                art.current.closest(".viewport")!,
              )}
            {!fine && (
              <>
                {mode === "Move" && box && ref && (
                  <div className="edgeAlign">
                    {(
                      [
                        ["Left", AlignStartVertical, ref.x - box.x, 0],
                        [
                          "Right",
                          AlignEndVertical,
                          ref.x + ref.w - box.x - box.w,
                          0,
                        ],
                        ["Top", AlignStartHorizontal, 0, ref.y - box.y],
                        [
                          "Bottom",
                          AlignEndHorizontal,
                          0,
                          ref.y + ref.h - box.y - box.h,
                        ],
                      ] as const
                    ).map(([name, Icon, dx, dy]) => (
                      <button
                        key={name}
                        disabled={blocked}
                        title={"Align " + name.toLowerCase() + " edges"}
                        onClick={() =>
                          commit({ ...pose, x: pose.x + dx, y: pose.y + dy })
                        }
                      >
                        <Icon />
                        {name}
                      </button>
                    ))}
                  </div>
                )}
                <div className="metrics">
                  {mode === "Move" && ref && box ? (
                    <>
                      Center offset · X {Math.round(x - tx)} · Y{" "}
                      {Math.round(y - ty)}
                    </>
                  ) : mode === "Move" ? (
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
                    step="0.1"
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
          </>
        )}
      </div>
    </>
  );
}
