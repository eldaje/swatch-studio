import { saveSnapshot } from "../core/uploads";
import { useEffect, useState, useRef, type PointerEvent } from "react";
import { roles, type Field, type Design } from "../core/model";
import {
  canRefine,
  loadRepair,
  pathMask,
  repairProject,
  rebuild,
  type Source,
} from "../core/repair";
import { paint, refine, wand, type Point, type Mask } from "../core/selection";
import { Undo2, Redo2, Minus, Plus } from "lucide-react";
import "./repair.css";

type Props = {
  d: Design;
  f: Field;
  apply: (d: Design, saved?: boolean) => void;
};
export function Repair(props: Props) {
  const [src, load] = useState<Source>();
  const [error, fail] = useState("");
  const { d, f } = props;
  useEffect(() => {
    let live = true;
    loadRepair(d, f)
      .then((x) => {
        if (live) load(x);
      })
      .catch(() => fail("Could not read this page. Try a smaller image."));
    return () => {
      live = false;
    };
  }, [d, f]);
  return src ? (
    <Editor {...props} src={src} />
  ) : (
    <p role="status">{error || "Reading original artwork…"}</p>
  );
}
const tools = ["Wand", "Brush", "Erase", "Lasso", "Polygon", "Pan"] as const;
type Tool = (typeof tools)[number];
type Event = PointerEvent<HTMLCanvasElement>;
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
function Editor({ d, f, apply, src }: Props & { src: Source }) {
  const { width: w, height: h } = src.pixels;
  const [edit, editing] = useState(!!f.repair && canRefine(d, f));
  const [tool, pick] = useState<Tool>("Wand"),
    [subtract, cut] = useState(false),
    [tolerance, tune] = useState(24),
    [all, every] = useState(false),
    [edges, edge] = useState(0);
  const [diameter, size] = useState(
    Math.max(3, Math.round(Math.max(w, h) / 30)),
  );
  const [name, rename] = useState(""),
    [role, assign] = useState<Field["role"]>("ornament");
  const [shade, relief] = useState(f.repair?.shade ?? true);
  const [hidden, hide] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [mask, select] = useState<Mask>(edit ? src.current : src.empty);
  const [past, back] = useState<Mask[]>([]),
    [future, next] = useState<Mask[]>([]);
  const [seed, sample] = useState<Point>();
  const [vertices, polygon] = useState<Point[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, move] = useState({ k: 1, x: 0, y: 0 });
  const points = useRef(new Map<number, Point>());
  const stroke = useRef<{
    last: Point;
    bits: Mask;
    line: Point[];
  } | null>(null);
  const [count, total] = useState(0);
  function limit(bits: Mask) {
    for (let i = 0; i < bits.length; i++) bits[i] &= src.allowed[i];
    return bits;
  }
  function draw(bits: Mask, line: Point[] = []) {
    const ctx = canvas.current!.getContext("2d")!;
    const image = ctx.createImageData(w, h);
    image.data.set(src.pixels.data);
    if (!hidden)
      for (let i = 0; i < bits.length; i++)
        if (bits[i]) {
          const rim =
            !bits[i - 1] || !bits[i + 1] || !bits[i - w] || !bits[i + w];
          const k = i * 4;
          image.data[k] = rim ? 255 : image.data[k] * 0.48 + 110;
          image.data[k + 1] = rim ? 255 : image.data[k + 1] * 0.48 + 14;
          image.data[k + 2] = rim ? 255 : image.data[k + 2] * 0.48 + 88;
        }
    ctx.putImageData(image, 0, 0);
    if (line.length) {
      ctx.beginPath();
      for (const p of line) ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = "#e92989";
      ctx.lineWidth = Math.max(w, h) / 240 / view.k;
      ctx.stroke();
      for (const p of tool === "Polygon" ? line : [line[0]]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, ctx.lineWidth * 2, 0, 7);
        ctx.fillStyle = "#e92989";
        ctx.fill();
      }
    }
  }
  useEffect(() => {
    total(mask.reduce((s, v) => s + v, 0));
    draw(mask, vertices);
  }, [mask, hidden, vertices, view.k]);
  function push(bits: Mask, at?: Point) {
    fail("");
    hide(false);
    sample(at);
    polygon([]);
    back([...past.slice(-11), mask]);
    next([]);
    select(limit(bits));
  }
  function reset(update: boolean) {
    editing(update);
    sample(undefined);
    back([]);
    next([]);
    polygon([]);
    hide(false);
    fail("");
    select(update ? limit(src.current.slice()) : src.empty);
  }
  function match(
    at: Point,
    base: Mask,
    t = tolerance,
    global = all,
    sensitivity = edges,
  ) {
    const bits = wand(src.pixels, at, t, global, sensitivity, src.allowed);
    for (let i = 0; i < bits.length; i++)
      bits[i] = subtract ? base[i] & (1 - bits[i]) : bits[i] | base[i];
    return bits;
  }
  function retune(t: number, global: boolean, sensitivity: number) {
    tune(t);
    every(global);
    edge(sensitivity);
    if (seed && past.length)
      select(limit(match(seed, past[past.length - 1], t, global, sensitivity)));
  }
  function close(line: Point[]) {
    if (line.length < 3) return;
    const area = pathMask(
      "M" + line.map((p) => p.x + " " + p.y).join("L") + "Z",
      w,
      h,
    );
    for (let i = 0; i < area.length; i++) area[i] |= mask[i];
    push(area);
  }
  function pos(e: Event) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) * w) / r.width, 0, w - 0.001),
      y: clamp(((e.clientY - r.top) * h) / r.height, 0, h - 0.001),
    };
  }
  function down(e: Event) {
    e.currentTarget.setPointerCapture(e.pointerId);
    points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.current.size > 1) {
      stroke.current = null;
      draw(mask, vertices);
      return;
    }
    const p = pos(e);
    stroke.current = { last: p, bits: mask.slice(), line: [p] };
    if (tool === "Brush" || tool === "Erase") drag(e);
  }
  function drag(e: Event) {
    const old = points.current.get(e.pointerId);
    if (!old) return;
    const dx = e.clientX - old.x,
      dy = e.clientY - old.y;
    const other = [...points.current.entries()].find(
      ([id]) => id !== e.pointerId,
    )?.[1];
    points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (other || tool === "Pan") {
      const k = other
        ? clamp(
            (view.k * Math.hypot(e.clientX - other.x, e.clientY - other.y)) /
              Math.max(1, Math.hypot(old.x - other.x, old.y - other.y)),
            1,
            8,
          )
        : view.k;
      const box = e.currentTarget.parentElement!.getBoundingClientRect();
      move({
        k,
        x: clamp(
          view.x + dx * (other ? 0.5 : 1),
          -box.width * k * 0.48,
          box.width * k * 0.48,
        ),
        y: clamp(
          view.y + dy * (other ? 0.5 : 1),
          -box.height * k * 0.48,
          box.height * k * 0.48,
        ),
      });
      return;
    }
    const s = stroke.current;
    if (!s) return;
    const p = pos(e);
    if (tool === "Brush" || tool === "Erase") {
      paint(
        s.bits,
        src.pixels,
        s.last,
        p,
        diameter / 2,
        tool === "Erase" ? 0 : 1,
      );
      draw(s.bits);
    }
    if (tool === "Lasso") {
      s.line.push(p);
      draw(mask, s.line);
    }
    s.last = p;
  }
  function up(e: Event) {
    const s = stroke.current;
    points.current.delete(e.pointerId);
    stroke.current = null;
    if (!s || e.type === "pointercancel") {
      draw(mask, vertices);
      return;
    }
    const p = pos(e);
    if (tool === "Wand") {
      const i = Math.floor(p.y) * w + Math.floor(p.x);
      if (!src.allowed[i]) {
        fail("Choose visible, unlocked artwork.");
        return;
      }
      push(match(p, mask), p);
    } else if (tool === "Polygon") polygon([...vertices, p]);
    else if (tool === "Lasso") {
      if (s.line.length > 2) close(s.line);
      else draw(mask);
    } else if (tool !== "Pan") push(s.bits);
  }
  async function save(restore = false, toLibrary = false) {
    wait(true);
    try {
      const updated = restore
        ? await rebuild({
            ...d,
            fields: d.fields.map((x) =>
              x === f ? { ...x, repair: undefined } : x,
            ),
          })
        : await repairProject(d, f, src, mask, edit, shade, name, role);
      if (toLibrary) await saveSnapshot(updated, "Repair", f.page);
      apply(updated, toLibrary);
    } catch (err) {
      fail(err instanceof Error ? err.message : "Unable to save selection.");
      wait(false);
    }
  }
  const adjust = (k: number) => move({ k: clamp(k, 1, 8), x: 0, y: 0 });
  return (
    <div className="repair">
      <h2>Field repair</h2>
      <div className="repairGrid">
        <div className="repairLeft">
          <div className="repairStage">
            <canvas
              ref={canvas}
              width={w}
              height={h}
              aria-label="Selection canvas"
              style={{
                transform:
                  "translate(" +
                  view.x +
                  "px," +
                  view.y +
                  "px) scale(" +
                  view.k +
                  ")",
                cursor: tool === "Pan" ? "grab" : "crosshair",
              }}
              onPointerDown={down}
              onPointerMove={drag}
              onPointerUp={up}
              onPointerCancel={up}
            />
          </div>
          <div className="row repairView">
            <button
              aria-label="Zoom selection out"
              disabled={view.k === 1}
              onClick={() => adjust(view.k / 1.5)}
            >
              <Minus />
            </button>
            <button onClick={() => adjust(1)}>Fit</button>
            <button
              aria-label="Zoom selection in"
              disabled={view.k === 8}
              onClick={() => adjust(view.k * 1.5)}
            >
              <Plus />
            </button>
            <button onClick={() => hide(!hidden)}>
              {hidden ? "Show mask" : "View original"}
            </button>
          </div>
        </div>
        <div className="repairTools">
          {canRefine(d, f) && (
            <select
              aria-label="Repair destination"
              value={edit ? "current" : "new"}
              onChange={(e) => reset(e.target.value === "current")}
            >
              <option value="new">New field</option>
              <option value="current">Refine · {f.name}</option>
            </select>
          )}
          <div className="toolGrid">
            {tools.map((t) => (
              <button
                key={t}
                aria-pressed={tool === t}
                onClick={() => {
                  pick(t);
                  polygon([]);
                  hide(false);
                  sample(undefined);
                }}
              >
                {t}
              </button>
            ))}
          </div>
          {tool === "Wand" ? (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={subtract}
                  onChange={(e) => {
                    sample(undefined);
                    cut(e.target.checked);
                  }}
                />{" "}
                Subtract with wand
              </label>
              <label>
                Tolerance <output>{tolerance}</output>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={tolerance}
                  onChange={(e) => retune(+e.target.value, all, edges)}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={all}
                  onChange={(e) => retune(tolerance, e.target.checked, edges)}
                />{" "}
                Match across page
              </label>
            </>
          ) : tool === "Brush" || tool === "Erase" ? (
            <label>
              Brush size <output>{diameter} px</output>
              <input
                type="range"
                min={1}
                max={Math.max(12, Math.ceil(Math.max(w, h) / 6))}
                value={diameter}
                onChange={(e) => size(+e.target.value)}
              />
            </label>
          ) : tool === "Polygon" ? (
            <div className="row">
              <button
                disabled={!vertices.length}
                onClick={() => polygon(vertices.slice(0, -1))}
              >
                Remove point
              </button>
              <button
                disabled={vertices.length < 3}
                onClick={() => close(vertices)}
              >
                Close shape
              </button>
            </div>
          ) : null}
          <p>
            {
              {
                Wand: subtract
                  ? "Tap a region to remove it from the mask."
                  : "Tap a color to add it. Adjust tolerance after tapping.",
                Brush: "Paint over missed areas.",
                Erase: "Brush away unwanted parts of the selection.",
                Lasso: "Draw around an area and release to add it.",
                Polygon: "Tap corners, then close the shape.",
                Pan: "Drag to move the view. Pinch to zoom.",
              }[tool]
            }
          </p>
          <details>
            <summary>Refine edges</summary>
            {tool === "Wand" && !all && (
              <label>
                Edge sensitivity <output>{edges}</output>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={edges}
                  onChange={(e) => retune(tolerance, all, +e.target.value)}
                />
              </label>
            )}
            <div className="toolGrid">
              {(
                [
                  "Expand",
                  "Contract",
                  "Smooth",
                  "Border",
                  "Fill gaps",
                  "Clean specks",
                ] as const
              ).map((a) => (
                <button
                  key={a}
                  disabled={!count}
                  onClick={() => push(refine(mask, w, a))}
                >
                  {a}
                </button>
              ))}
            </div>
          </details>
          <details>
            <summary>Field options</summary>
            {!edit && (
              <>
                <input
                  aria-label="Optional field name"
                  value={name}
                  placeholder="Automatic name"
                  onChange={(e) => rename(e.target.value)}
                />
                <select
                  aria-label="Field role"
                  value={role}
                  onChange={(e) => assign(e.target.value as Field["role"])}
                >
                  {roles.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </>
            )}
            {(src.traced || d.raster) && (
              <label>
                <input
                  type="checkbox"
                  checked={shade}
                  onChange={(e) => relief(e.target.checked)}
                />{" "}
                Preserve shading
              </label>
            )}
            {edit && f.repair && !f.repair.manual && (
              <button disabled={busy} onClick={() => save(true)}>
                Restore detection
              </button>
            )}
            <p>
              Uses the original artwork. Selection changes apply across drafts.
              Colors stay on the approved list.
            </p>
          </details>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="repairFoot">
        <div className="row">
          <button
            aria-label="Undo selection"
            disabled={!past.length}
            onClick={() => {
              next([...future, mask]);
              select(past[past.length - 1]);
              back(past.slice(0, -1));
              sample(undefined);
            }}
          >
            <Undo2 />
          </button>
          <button
            aria-label="Redo selection"
            disabled={!future.length}
            onClick={() => {
              back([...past, mask]);
              select(future[future.length - 1]);
              next(future.slice(0, -1));
              sample(undefined);
            }}
          >
            <Redo2 />
          </button>
          <button disabled={!count} onClick={() => push(src.empty.slice())}>
            Clear
          </button>
          <output>{count.toLocaleString()} px</output>
        </div>
        <div className="row">
          <button
            disabled={busy || !count || !!vertices.length}
            onClick={() => save(false, true)}
          >
            Save to library
          </button>
          <button
            className="primary"
            disabled={busy || !count || !!vertices.length}
            onClick={() => save()}
          >
            {edit ? "Update field" : "Create field"}
          </button>
        </div>
      </div>
    </div>
  );
}
