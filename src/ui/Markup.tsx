import { Hold } from "./Hold";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Move,
  MapPin,
  Type,
  Pencil,
  MoveUpRight,
  Circle,
  Highlighter,
  Eraser,
  Undo2,
  Redo2,
  Eye,
  EyeOff,
  Trash2,
} from "lucide-react";
import type { Design } from "../core/model";
import { saveSnapshot } from "../core/uploads";
import { render } from "../core/art";
import {
  emptyLayer,
  inks,
  notes,
  type Mark,
  type Point,
  type Layer,
} from "../core/marks";
import { paper, annotatedPNG, markShape } from "../core/markup";
import "./markup.css";
const tools = {
  Move,
  Pin: MapPin,
  Text: Type,
  Draw: Pencil,
  Arrow: MoveUpRight,
  Circle,
  Highlight: Highlighter,
  Erase: Eraser,
};
type Tool = keyof typeof tools;
type Event = PointerEvent<SVGSVGElement>;
function position(e: Event) {
  const b = e.currentTarget.getBoundingClientRect(),
    unit = (n: number) => Math.min(1, Math.max(0, n));
  return {
    x: unit((e.clientX - b.left) / b.width),
    y: unit((e.clientY - b.top) / b.height),
  };
}
export function Markup({
  d,
  page,
  update,
}: {
  d: Design;
  page: number;
  update: (x: Design) => void;
}) {
  const [zoom, magnify] = useState(1),
    [pan, move] = useState(false);
  const layer = d.markup ?? emptyLayer,
    { items, visible, captions } = layer;
  const here = items.filter((m) => m.page === page);
  const [tool, pick] = useState<Tool>("Pin"),
    [ink, color] = useState<Mark["ink"]>(inks[0]),
    [size, width] = useState(8);
  const [selected, select] = useState(""),
    [past, back] = useState<Mark[][]>([]),
    [future, next] = useState<Mark[][]>([]);
  const [draft, preview] = useState<Mark>(),
    active = useRef<Mark | undefined>(undefined);
  const [status, say] = useState(""),
    [copy, manual] = useState(""),
    [output, show] = useState(false);
  const [busy, wait] = useState(false);
  const current = here.find((m) => m.id === selected);
  const art = useMemo(
    () => render(d, page),
    [d.pages, d.values, d.fields, page],
  );
  const { W, H } = paper(art);
  const lines = notes(items, page).join("\n");
  function change(patch: Partial<Layer>) {
    update({ ...d, markup: { ...layer, ...patch } });
    say("");
    manual("");
  }
  function checkpoint() {
    back([...past.slice(-59), items]);
    next([]);
  }
  function commit(list: Mark[]) {
    checkpoint();
    change({ items: list, visible: true });
  }
  function edit(patch: Partial<Mark>) {
    change({
      items: items.map((m) => (m === current ? { ...m, ...patch } : m)),
    });
  }
  function history(redo: boolean) {
    const source = redo ? future : past;
    if (!source.length) return;
    if (redo) {
      back([...past, items]);
      next(future.slice(0, -1));
    } else {
      next([...future, items]);
      back(past.slice(0, -1));
    }
    select("");
    change({ items: source.at(-1), visible: true });
  }
  const moving = useRef<{ mark: Mark; start: Point; endpoint: number } | null>(
    null,
  );
  // One pointer owns the entire transaction. Never mutate a mark on pointerdown.
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    tap?: () => void;
  } | null>(null);
  function cancel() {
    gesture.current = null;
    moving.current = null;
    active.current = undefined;
    preview(undefined);
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && gesture.current) {
        e.stopImmediatePropagation();
        cancel();
      }
    }
    window.addEventListener("keydown", escape, true);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("blur", cancel);
    };
  }, []);
  function start(e: Event) {
    if (gesture.current) {
      cancel();
      return;
    }
    if (pan || !visible || !e.isPrimary || e.button !== 0) return;
    const id = (e.target as Element)
      .closest("[data-mark]")
      ?.getAttribute("data-mark");
    let hit = here.find((m) => m.id === id);
    if (!hit && (tool === "Move" || tool === "Erase")) {
      // Prefer painted hits. Only expand the target when the tap misses the ink.
      outer: for (const radius of [3, 6, 9, 12]) {
        for (let j = 0; j < 20; j++) {
          const a = (Math.PI * j) / 10;
          const n = document
            .elementFromPoint(
              e.clientX + radius * Math.cos(a),
              e.clientY + radius * Math.sin(a),
            )
            ?.closest("[data-mark]");
          if (n && e.currentTarget.contains(n)) {
            hit = here.find((m) => m.id === n.getAttribute("data-mark"));
            if (hit) break outer;
          }
        }
      }
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const tx = (gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      tap: undefined as (() => void) | undefined,
    });
    if (tool === "Move") {
      if (!hit) hit = current;
      if (!hit) {
        cancel();
        return;
      }
      if (hit) {
        const endpoint = Number(
          (e.target as Element).getAttribute("data-end") ?? -1,
        );
        moving.current = { mark: hit, start: position(e), endpoint };
      }
      return;
    }
    if (tool === "Erase") {
      tx.tap = () => {
        if (hit) commit(items.filter((m) => m !== hit));
      };
      return;
    }
    if (hit && (tool === "Pin" || tool === "Text")) {
      const id = hit.id;
      tx.tap = () => select(id);
      return;
    }
    if (items.length >= 2000) {
      say("Project annotation limit reached.");
      return;
    }
    const m: Mark = {
      kind: tool,
      page,
      ink,
      size,
      points: [position(e)],
      id: crypto.randomUUID(),
      note: tool === "Text" ? "Text" : "",
    };
    if (tool === "Pin" || tool === "Text") {
      if (tool === "Pin") {
        m.number = 1 + Math.max(0, ...here.map((x) => x.number ?? 0));
        if (m.number > 99999) {
          say("Pin limit reached.");
          return;
        }
      }
      tx.tap = () => {
        commit([...items, m]);
        select(m.id);
      };
      return;
    }
    select("");
    active.current = m;
    preview(m);
  }
  function nudge(mark: Mark, x: number, y: number) {
    const points = mark.points.map((p) => ({ x: p.x + x / W, y: p.y + y / H }));
    if (points.some((p) => p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1)) return;
    commit(items.map((m) => (m.id === mark.id ? { ...m, points } : m)));
  }
  function drag(e: Event, end = false) {
    const tx = gesture.current;
    if (!tx || tx.id !== e.pointerId) return;
    if (end) gesture.current = null;
    if (tx.tap) {
      if (Math.hypot(tx.x - e.clientX, tx.y - e.clientY) > 12) {
        cancel();
        return;
      }
      if (end) tx.tap();
      return;
    }
    if (moving.current && e.isPrimary) {
      const { mark, start, endpoint } = moving.current;
      const pt = position(e);
      const shift = (key: keyof Point) =>
        mark.points.reduce(
          (delta, q) => Math.max(-q[key], Math.min(1 - q[key], delta)),
          pt[key] - start[key],
        );
      const dx = shift("x"),
        dy = shift("y");
      const updated = {
        ...mark,
        points: mark.points.map((q, i) =>
          endpoint < 0
            ? { x: q.x + dx, y: q.y + dy }
            : endpoint === i
              ? {
                  x: Math.min(1, Math.max(0, q.x + pt.x - start.x)),
                  y: Math.min(1, Math.max(0, q.y + pt.y - start.y)),
                }
              : q,
        ),
      };
      if (end) {
        select(mark.id);
        if (pt.x !== start.x || pt.y !== start.y)
          commit(items.map((m) => (m.id === mark.id ? updated : m)));
        moving.current = null;
        preview(undefined);
      } else preview(updated);
      return;
    }
    const m = active.current;
    if (!m || !e.isPrimary) return;
    const p = position(e);
    const points =
      m.kind === "Draw" ? [...m.points.slice(0, 19999), p] : [m.points[0], p];
    const updated = { ...m, points };
    if (end) {
      if (
        m.kind !== "Draw" &&
        Math.hypot(tx.x - e.clientX, tx.y - e.clientY) < 3
      ) {
        cancel();
        return;
      }
      commit([...items, updated]);
      active.current = undefined;
      preview(undefined);
    } else {
      active.current = updated;
      preview(updated);
    }
  }
  async function save() {
    wait(true);
    try {
      await saveSnapshot(d, "Markup", page);
      say("Saved to library · Menu → Library");
    } catch {
      say("Could not save. Export the project JSON to keep your work.");
    } finally {
      wait(false);
    }
  }
  if (output)
    return (
      <Output d={d} page={page} pins={!!lines} close={() => show(false)} />
    );
  return (
    <div className="markEditor">
      <div className="markRow">
        <h2>Markup</h2>
        <button
          title={visible ? "Hide layer" : "Show layer"}
          onClick={() => change({ visible: !visible })}
        >
          {visible ? <Eye /> : <EyeOff />}
        </button>
        <button
          title="Undo markup"
          disabled={!past.length}
          onClick={() => history(false)}
        >
          <Undo2 />
        </button>
        <button
          title="Redo markup"
          disabled={!future.length}
          onClick={() => history(true)}
        >
          <Redo2 />
        </button>
        <Hold
          label="Clear page"
          disabled={!here.length}
          run={() => {
            commit(items.filter((m) => m.page !== page));
            select("");
          }}
        >
          <Trash2 />
        </Hold>
      </div>
      <div className="markRow nibs">
        {Object.entries(tools).map(([name, Icon]) => (
          <button
            aria-pressed={!pan && tool === name}
            title={name}
            aria-label={name}
            key={name}
            onClick={() => {
              move(false);
              pick(name as Tool);
              select("");
              if (!visible) change({ visible: true });
            }}
          >
            <Icon />
          </button>
        ))}
      </div>
      {tool === "Move" && visible && !pan ? (
        <div className="markRow markPicker">
          <select
            aria-label="Select annotation"
            value={selected}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">Choose a mark</option>
            {here.map((m, i) => (
              <option key={m.id} value={m.id}>
                {m.number ? "#" + m.number : m.kind + " · " + (i + 1)}
                {m.note ? " — " + m.note.slice(0, 40) : ""}
              </option>
            ))}
          </select>
          {current && (
            <Hold
              label="Remove selected annotation"
              run={() => {
                commit(items.filter((m) => m.id !== selected));
                select("");
              }}
            >
              <Trash2 />
            </Hold>
          )}
        </div>
      ) : (
        tool !== "Erase" &&
        !pan && (
          <div className="markRow inks">
            {inks.map((c, i) => (
              <button
                key={c}
                title={
                  ["Red", "Blue", "Yellow", "Mint", "Black", "White"][i] +
                  " ink"
                }
                aria-pressed={ink === c}
                onClick={() => color(c)}
              >
                <span style={{ background: c }} />
              </button>
            ))}
            <input
              aria-label="Stroke size"
              type="range"
              min="2"
              max="32"
              value={size}
              onChange={(e) => width(+e.target.value)}
            />
            <b>{size}</b>
          </div>
        )
      )}
      <div className="markStage">
        <div
          style={{
            width:
              "min(" + zoom * 100 + "cqw, " + (zoom * 100 * W) / H + "cqh)",
            aspectRatio: String(W / H),
          }}
        >
          <div className="markArt" dangerouslySetInnerHTML={{ __html: art }} />
          <svg
            style={{ touchAction: pan ? "auto" : "none" }}
            aria-label="Annotation canvas"
            viewBox={"0 0 " + W + " " + H}
            onPointerDown={start}
            onPointerMove={(e) => drag(e)}
            onPointerUp={(e) => drag(e, true)}
            onPointerCancel={cancel}
            onLostPointerCapture={(e) => {
              if (gesture.current?.id === e.pointerId) cancel();
            }}
            dangerouslySetInnerHTML={{
              __html: visible
                ? (draft
                    ? [...here.filter((m) => m.id !== draft.id), draft]
                    : here
                  )
                    .map((m) => {
                      const body = markShape(m, W, H, captions);
                      if (tool !== "Move" || m.id !== selected) return body;
                      const adjustable =
                        ["Arrow", "Circle", "Highlight"].includes(m.kind) &&
                        m.points.length > 1;
                      return (
                        body +
                        m.points
                          .filter(
                            (_, i) =>
                              !i || (adjustable && i === m.points.length - 1),
                          )
                          .map(
                            (q, i) =>
                              `<circle data-mark="${m.id}" data-end="${adjustable ? i : -1}" cx="${q.x * W}" cy="${q.y * H}" r="${Math.min(W, H) * 0.028}" fill="white" fill-opacity=".65" stroke="#333" stroke-width="3"/>`,
                          )
                          .join("")
                      );
                    })
                    .join("")
                : "",
            }}
          />
        </div>
      </div>
      {current && visible && tool === "Move" && (
        <div
          className="markRow fineMove"
          role="group"
          aria-label="Fine position"
        >
          {(
            [
              ["left", -1, 0, ChevronLeft],
              ["up", 0, -1, ChevronUp],
              ["down", 0, 1, ChevronDown],
              ["right", 1, 0, ChevronRight],
            ] as const
          ).map(([name, x, y, Icon]) => (
            <button
              key={name}
              title={"Nudge " + name}
              onClick={() => nudge(current, x, y)}
            >
              <Icon />
            </button>
          ))}
        </div>
      )}
      {current && visible ? (
        <div className="markRow noteRow">
          <b>{current.number ? "#" + current.number : current.kind}</b>
          {["Pin", "Text"].includes(current.kind) && (
            <textarea
              rows={2}
              maxLength={1500}
              placeholder="Add a note"
              aria-label="Note"
              value={current.note}
              onFocus={(e) => {
                checkpoint();
                if (current.note === "Text") e.target.select();
              }}
              onChange={(e) => edit({ note: e.target.value })}
            />
          )}
          <select
            aria-label="Link field"
            value={current.field ?? ""}
            onChange={(e) => {
              checkpoint();
              edit({ field: e.target.value || undefined });
            }}
          >
            <option value="">Link field</option>
            {d.fields
              .filter((f) => f.page === page && !f.ignore)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
          </select>
          <button onClick={() => select("")}>Done</button>
        </div>
      ) : (
        <small>
          {pan
            ? "Scroll to position, then choose a tool."
            : !visible
              ? "Layer hidden · use the eye to show it"
              : tool === "Erase"
                ? "Tap a mark or its edge to erase it."
                : tool === "Pin" || tool === "Text"
                  ? "Tap to place or edit a mark."
                  : tool === "Move"
                    ? "Drag a mark or select a shape to adjust its handles."
                    : "Drag across the design."}
        </small>
      )}
      <div className="markRow">
        <button
          title="Zoom markup"
          onClick={() => {
            magnify(zoom === 4 ? 1 : zoom * 2);
            move(zoom !== 4);
          }}
        >
          {zoom}×
        </button>
        {zoom > 1 && (
          <button
            aria-pressed={pan}
            className={pan ? "primary" : ""}
            onClick={() => move(!pan)}
          >
            Pan
          </button>
        )}
        <label>
          <input
            type="checkbox"
            checked={captions}
            onChange={() => change({ captions: !captions })}
          />{" "}
          Captions
        </label>
        <button
          disabled={!lines}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(lines);
              say("Notes copied");
            } catch {
              manual(lines);
              say("Select and copy the notes below.");
            }
          }}
        >
          Copy notes
        </button>
      </div>
      {status && <output>{status}</output>}
      {copy && (
        <textarea readOnly value={copy} onFocus={(e) => e.target.select()} />
      )}
      <div className="markRow">
        <button aria-busy={busy} disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Save to library"}
        </button>
        <button
          className="primary"
          disabled={!here.length}
          onClick={() => show(true)}
        >
          Export image
        </button>
      </div>
    </div>
  );
}
function Output({
  d,
  page,
  pins,
  close,
}: {
  d: Design;
  page: number;
  pins: boolean;
  close: () => void;
}) {
  const [legend, toggle] = useState(pins),
    [file, set] = useState<File>(),
    [error, say] = useState("");
  useEffect(() => {
    let stale = false;
    set(undefined);
    say("");
    annotatedPNG(
      { ...d, markup: { ...d.markup!, visible: true } },
      page,
      legend,
    )
      .then((f) => {
        if (!stale) set(f);
      })
      .catch((err) => {
        if (!stale) say(String(err));
      });
    return () => {
      stale = true;
    };
  }, [d, page, legend]);
  const url = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <div className="markEditor">
      <div className="markRow">
        <button onClick={close}>‹ Markup</button>
        <h2>Export image</h2>
      </div>
      {pins && (
        <label>
          <input
            type="checkbox"
            checked={legend}
            onChange={() => toggle(!legend)}
          />{" "}
          Numbered notes legend
        </label>
      )}
      {error && <output>{error}</output>}
      {file ? (
        <>
          <img alt="Annotated preview" src={url} />
          <small>
            On iPhone, choose Save Image in the share sheet or touch and hold
            the preview.
          </small>
          <div className="markRow">
            {navigator.canShare?.({ files: [file] }) && (
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await navigator.share({ files: [file] });
                  } catch (e) {
                    if ((e as Error).name !== "AbortError")
                      say("Sharing unavailable. Download the PNG instead.");
                  }
                }}
              >
                Share / Photos
              </button>
            )}
            <a className="btn" download={file.name} href={url}>
              Download PNG
            </a>
          </div>
        </>
      ) : (
        !error && <output>Preparing image…</output>
      )}
    </div>
  );
}
