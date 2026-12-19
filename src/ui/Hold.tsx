import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Commit on release, so leaving the target or pressing Escape can always cancel.
export function Hold({
  label,
  disabled,
  children,
  run,
}: {
  label: string;
  disabled?: boolean;
  children: ReactNode;
  run: () => void | Promise<void>;
}) {
  const start = useRef<{ at: number; source: number | string } | undefined>(
    undefined,
  );
  const [state, set] = useState<"idle" | "holding" | "hint" | "busy">("idle");
  const button = useRef<HTMLButtonElement>(null);
  const [ready, arm] = useState(false);
  const duration = 600;
  function cancel() {
    start.current = undefined;
    arm(false);
    set((s) => (s === "busy" ? s : "idle"));
  }
  useEffect(() => {
    const timer =
      state === "holding"
        ? setTimeout(() => arm(true), duration)
        : state === "hint"
          ? setTimeout(cancel, 2000)
          : undefined;
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      clearTimeout(timer);
    };
  }, [state]);
  function begin(source: number | string) {
    if (start.current || disabled || state === "busy") return;
    start.current = { at: performance.now(), source };
    set("holding");
  }
  async function finish(source: number | string) {
    const s = start.current;
    if (!s || s.source !== source) return;
    cancel();
    if (disabled) return;
    if (performance.now() - s.at < duration) {
      set("hint");
      return;
    }
    set("busy");
    try {
      await run();
    } finally {
      set("idle");
    }
  }
  const r = button.current?.getBoundingClientRect();
  function outside(e: React.PointerEvent) {
    const box = e.currentTarget.getBoundingClientRect();
    return (
      e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom
    );
  }
  return (
    <>
      <button
        type="button"
        ref={button}
        className="holdAction"
        aria-label={label}
        title={"Hold to confirm · " + label}
        data-state={state}
        disabled={disabled || state === "busy"}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          begin(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (start.current?.source === e.pointerId && outside(e)) cancel();
        }}
        onPointerUp={(e) => (outside(e) ? cancel() : void finish(e.pointerId))}
        onPointerCancel={cancel}
        onLostPointerCapture={() => {
          if (start.current) cancel();
        }}
        onBlur={cancel}
        onKeyDown={(e) => {
          if (e.key === "Escape") cancel();
          if (["Enter", " "].includes(e.key)) {
            e.preventDefault();
            if (!e.repeat) begin(e.key);
          }
        }}
        onKeyUp={(e) => {
          if (["Enter", " "].includes(e.key)) {
            e.preventDefault();
            void finish(e.key);
          }
        }}
        onClick={(e) => {
          if (!e.detail && !start.current && confirm(label + "?")) void run();
        }}
      >
        {children}
      </button>
      {r &&
        (state === "hint" || state === "holding") &&
        createPortal(
          <div
            className="toolHint holdHint"
            role="status"
            style={{
              left: Math.max(
                110,
                Math.min(innerWidth - 110, r.left + r.width / 2),
              ),
              top: r.top > 76 ? r.top - 58 : r.bottom + 5,
            }}
          >
            {ready ? "Release to confirm" : "Hold to confirm"} · {label}
            {state === "holding" && (
              <i style={{ animationDuration: duration + "ms" }} />
            )}
          </div>,
          button.current?.closest(".stage:fullscreen") ?? document.body,
        )}
    </>
  );
}
