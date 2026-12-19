import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { render, exportPNG, exportPDF, download, spec } from "../core/art";
import type { Design } from "../core/model";
import { printJob } from "../core/print";

export function ExportPanel({
  d,
  page,
  traced,
  side,
}: {
  d: Design;
  page: number;
  traced?: boolean;
  side: (n: number) => string;
}) {
  const running = useRef(false);
  const [task, set] = useState({
    name: "",
    status: "",
    busy: false,
    error: false,
  });
  async function run(
    name: string,
    work: (report: (n: number, count: number) => void) => Promise<void> | void,
  ) {
    if (running.current) return;
    running.current = true;
    set({ name, status: "Preparing…", busy: true, error: false });
    try {
      await new Promise((resolve) => setTimeout(resolve, 25));
      await work((n, count) =>
        set((s) => ({ ...s, status: "Page " + n + " of " + count })),
      );
      set({ name, status: "Download started", busy: false, error: false });
    } catch {
      set({
        name,
        status:
          "Could not prepare this file. Try a single page or save the project JSON.",
        busy: false,
        error: true,
      });
    } finally {
      running.current = false;
    }
  }
  function action(
    name: string,
    work: Parameters<typeof run>[1],
    primary = false,
  ) {
    const active = task.name === name;
    return (
      <button
        key={name}
        className={primary ? "primary" : ""}
        disabled={task.busy}
        aria-label={name}
        aria-busy={active && task.busy}
        onClick={() => void run(name, work)}
      >
        {active && task.busy ? task.status : name}
        {active && !task.busy && !task.error && (
          <Check className="readyTick" aria-hidden="true" />
        )}
      </button>
    );
  }
  return (
    <>
      <h2>Export design</h2>
      <div className="fileActions">
        {d.pages.map((_, i) =>
          action(
            side(i) + " PNG",
            () => exportPNG(render(d, i), i, d.type),
            i === page,
          ),
        )}
        {action("All pages PDF", (report) => exportPDF(d, true, report))}
        {traced &&
          action("Traced SVG", () =>
            download("traced.svg", render(d, page, d.values, "", false, true)),
          )}
        {action("Spec JSON", () =>
          download("spec.json", JSON.stringify(spec(d), null, 2)),
        )}
        {action("Project JSON", () =>
          download("project.json", JSON.stringify(d)),
        )}
      </div>
      {task.name && (
        <p role={task.error ? "alert" : "status"} className="fileStatus">
          {task.name} · {task.status}
        </p>
      )}
      <details>
        <summary>Print on demand</summary>
        <p>
          Download artwork without simulated grain for printing on real stock.
          The job file lists page sizes and material preferences. Check bleed
          and margins with your printer. No provider is connected.
        </p>
        <div className="fileActions">
          {action("Ink-only PDF", (report) => exportPDF(d, false, report))}
          {action("Print job JSON", () =>
            download("print-job.json", JSON.stringify(printJob(d), null, 2)),
          )}
        </div>
      </details>
    </>
  );
}
