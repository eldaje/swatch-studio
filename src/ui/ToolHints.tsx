import { useEffect, useState } from "react";
export function ToolHints() {
  const [hint, set] = useState<{ x: number; y: number; label: string }>();
  useEffect(() => {
    let target: HTMLButtonElement | null = null,
      held: HTMLButtonElement | null = null;
    let timer = 0,
      hide = 0,
      x = 0,
      y = 0;
    function cancel() {
      clearTimeout(timer);
      target = null;
      set(undefined);
    }
    function down(e: PointerEvent) {
      cancel();
      held = null;
      const b = (e.target as Element).closest("button");
      const label = b?.title || b?.getAttribute("aria-label");
      if (
        !b ||
        !label ||
        b.classList.contains("holdAction") ||
        !e.isPrimary ||
        e.button !== 0 ||
        !b.querySelector("svg.lucide")
      )
        return;
      target = b;
      x = e.clientX;
      y = e.clientY;
      timer = window.setTimeout(() => {
        if (!b.isConnected) return;
        held = b;
        const r = b.getBoundingClientRect();
        set({
          label,
          x: Math.max(104, Math.min(innerWidth - 104, r.left + r.width / 2)),
          y: r.top > 78 ? r.top - 48 : r.bottom + 6,
        });
      }, 490);
    }
    function move(e: PointerEvent) {
      if (target && Math.hypot(e.clientX - x, e.clientY - y) > 9) cancel();
    }
    function up() {
      clearTimeout(timer);
      target = null;
      clearTimeout(hide);
      hide = window.setTimeout(() => {
        held = null;
        set(undefined);
      }, 900);
    }
    function click(e: MouseEvent) {
      if (held?.contains(e.target as Node) && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        held = null;
      }
    }
    function context(e: MouseEvent) {
      if (target?.contains(e.target as Node) && e.button !== 2)
        e.preventDefault();
    }
    const c = new AbortController(),
      opts = { capture: true, signal: c.signal };
    document.addEventListener("pointerdown", down, opts);
    document.addEventListener("pointermove", move, opts);
    document.addEventListener("pointerup", up, opts);
    document.addEventListener("pointercancel", cancel, opts);
    document.addEventListener("scroll", cancel, opts);
    document.addEventListener("click", click, opts);
    document.addEventListener("contextmenu", context, opts);
    return () => {
      c.abort();
      clearTimeout(timer);
      clearTimeout(hide);
    };
  }, []);
  return hint ? (
    <div
      role="tooltip"
      className="toolHint"
      style={{ left: hint.x, top: hint.y }}
    >
      {hint.label}
    </div>
  ) : null;
}
