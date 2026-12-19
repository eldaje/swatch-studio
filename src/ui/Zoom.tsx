import {
  useRef,
  useState,
  useEffect,
  type ReactNode,
  type PointerEvent,
} from "react";
import { Maximize, Minimize } from "lucide-react";
type Point = { x: number; y: number };
const fit = { x: 0, y: 0, k: 1 };
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const midpoint = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
export function Zoom({
  children,
  toolbar,
  editor,
  tray,
  onExit,
  onSwipe,
  resetKey,
  expanded,
  exitExpanded,
}: {
  children: ReactNode;
  toolbar: ReactNode;
  editor: ReactNode;
  tray: (exitFull: () => void) => ReactNode;
  onExit: () => void;
  onSwipe: (delta: number) => void;
  resetKey: string;
  expanded: boolean;
  exitExpanded: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const start = useRef<Point | null>(null),
    moved = useRef(false);
  const [view, set] = useState(fit);
  const [native, toggle] = useState(false);
  const full = native || expanded;
  useEffect(() => {
    set(fit);
    pointers.current.clear();
    start.current = null;
  }, [resetKey, full]);
  useEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(() => set(fit));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!full) onExit();
  }, [full, onExit]);
  useEffect(() => {
    if (!native) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggle(false);
    };
    const exit = () => {
      if (!document.fullscreenElement) toggle(false);
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("fullscreenchange", exit);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", escape);
      document.removeEventListener("fullscreenchange", exit);
    };
  }, [native]);
  function fullscreen() {
    if (expanded && !native) {
      exitExpanded();
      return;
    }
    const stage = box.current!.closest<HTMLElement>(".stage")!;
    if (full) {
      if (document.fullscreenElement === stage)
        void document.exitFullscreen().catch(() => {});
      toggle(false);
    } else {
      toggle(true);
      if (document.fullscreenEnabled)
        void stage.requestFullscreen().catch(() => {});
    }
  }
  function zoom(
    factor: number,
    from: Point = { x: 0, y: 0 },
    to: Point = from,
  ) {
    const r = box.current!.getBoundingClientRect();
    set((old) => {
      const k = Math.max(1, Math.min(8, old.k * factor));
      const offset = (key: "x" | "y", size: number) => {
        const limit = (size * (k - 1)) / 2;
        return Math.max(
          -limit,
          Math.min(limit, to[key] + ((old[key] - from[key]) * k) / old.k),
        );
      };
      return { k, x: offset("x", r.width), y: offset("y", r.height) };
    });
  }
  function point(e: PointerEvent) {
    const r = box.current!.getBoundingClientRect();
    return {
      x: e.clientX - r.left - r.width / 2,
      y: e.clientY - r.top - r.height / 2,
    };
  }
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    const map = pointers.current;
    if (!map.size) {
      start.current = point(e);
      moved.current = false;
    } else {
      start.current = null;
      moved.current = true;
    }
    map.set(e.pointerId, point(e));
    if (e.pointerType === "mouse")
      (e.target as Element).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    const map = pointers.current,
      old = map.get(e.pointerId);
    if (!old) return;
    const next = point(e);
    const before = [...map.values()];
    map.set(e.pointerId, next);
    if (map.size === 2) {
      const [a, b] = before,
        [c, d] = map.values();
      zoom(
        distance(c, d) / Math.max(1, distance(a, b)),
        midpoint(a, b),
        midpoint(c, d),
      );
    } else if (map.size === 1) {
      if (start.current && distance(start.current, next) > 6)
        moved.current = true;
      if (view.k > 1) zoom(1, old, next);
    }
  }
  function end(e: PointerEvent) {
    if (!pointers.current.delete(e.pointerId)) return;
    if (
      e.type === "pointerup" &&
      start.current &&
      view.k === 1 &&
      e.pointerType !== "mouse"
    ) {
      const end = point(e),
        dx = end.x - start.current.x;
      if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(end.y - start.current.y))
        onSwipe(dx < 0 ? 1 : -1);
    }
    start.current = null;
  }
  return (
    <>
      <div
        className="viewport"
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onClickCapture={(e) => {
          if (moved.current && e.detail) e.stopPropagation();
        }}
        style={{ cursor: view.k > 1 ? "grab" : undefined }}
      >
        <div
          className="zoomLayer"
          style={{
            transform:
              "translate(" +
              view.x +
              "px," +
              view.y +
              "px) scale(" +
              view.k +
              ")",
          }}
        >
          {children}
        </div>
      </div>
      {editor}
      {full && tray(fullscreen)}
      <div className="zoomTools" data-full={full}>
        <button
          aria-label="Zoom in"
          title="Zoom in"
          onClick={() => (view.k >= 8 ? set(fit) : zoom(1.5))}
        >
          <output>{Math.round(view.k * 100)}%</output>
        </button>
        <button onClick={() => set(fit)}>Fit</button>
        <button
          aria-label={full ? "Exit full screen" : "Full screen"}
          onClick={fullscreen}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
        {toolbar}
      </div>
    </>
  );
}
