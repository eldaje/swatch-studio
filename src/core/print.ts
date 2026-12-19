import type { Design } from "./model";
import { defaultStrength } from "./surfaces";

// A provider can consume this job and a clean PDF after its own preflight.
// No account, provider SDK, network request or order creation in the editor.
export function printJob(d: Design) {
  return {
    version: 1,
    title: d.title,
    type: d.type,
    format: "application/pdf",
    simulatedTextures: false,
    pages: d.pages.map((svg, page) => {
      const [, , w, h] = svg
        .match(/viewBox="([^"]+)"/)![1]
        .split(/[ ,]+/)
        .map(Number);
      const scale = d.type === "Business card" ? 252 / Math.max(w, h) : 1;
      return {
        page: page + 1,
        widthPt: w * scale,
        heightPt: h * scale,
        materials: d.fields
          .filter((f) => f.page === page && !f.ignore)
          .flatMap((f) => {
            const row = d.values[f.id];
            return [false, true].flatMap((center) => {
              const name = center ? row?.centerFinish : row?.finish;
              return !name || name === "Plain"
                ? []
                : [
                    {
                      field: f.id,
                      part: center ? "center" : "fill",
                      name,
                      strength:
                        (center ? row.centerStrength : row.strength) ??
                        defaultStrength,
                    },
                  ];
            });
          }),
      };
    }),
  };
}
export type PrintJob = ReturnType<typeof printJob>;
export interface PrintProvider {
  preflight(job: PrintJob): Promise<string[]>;
  quote(
    job: PrintJob,
    pdf: Uint8Array,
  ): Promise<{ currency: string; amountMinor: number }>;
}
