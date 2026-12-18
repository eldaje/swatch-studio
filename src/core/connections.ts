import { z } from "zod";
import { themeKey } from "./storage";
import { printJob, type PrintProvider } from "./print";
import type { Design } from "./model";

const endpoint = z
  .string()
  .trim()
  .max(512)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return (
        value.startsWith("https://") &&
        !url.username &&
        !url.password &&
        !/[?#\s]/.test(value)
      );
    } catch {
      return false;
    }
  }, "Use an HTTPS service URL without credentials, query or fragment.");
export const connections = z
  .object({ version: z.literal(1), print: endpoint, api: endpoint })
  .strict();
export type Connections = z.infer<typeof connections>;
export const emptyConnections: Connections = { version: 1, print: "", api: "" };
const key = themeKey + ".connections.v1";
export function readConnections(): Connections {
  try {
    return connections.parse(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return { ...emptyConnections };
  }
}
export function writeConnections(input: Connections) {
  const value = connections.parse(input);
  if (!value.print && !value.api) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify(value));
  return value;
}
// The host must supply trusted provider adapters. No transport ships by default.
export type Adapters = {
  print?: (url: string) => PrintProvider;
  api?: (url: string) => {
    review: (body: {
      version: 1;
      markup: Design["markup"];
    }) => Promise<string[]>;
  };
};
export function bindConnections(config: Connections, adapters: Adapters = {}) {
  const { print, api } = connections.parse(config);
  const printer = print && adapters.print?.(print);
  const reviewer = api && adapters.api?.(api);
  return {
    preflight: printer
      ? (d: Design) => printer.preflight(printJob(d))
      : undefined,
    review: reviewer
      ? (d: Design) => reviewer.review({ version: 1, markup: d.markup })
      : undefined,
  };
}
