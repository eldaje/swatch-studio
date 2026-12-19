import { it, expect } from "vitest";
import {
  card,
  validate,
  apply,
  pairs,
  colors,
  contrast,
  swap,
  options,
} from "../src/core/model";
it("maps the nine fields and preserves all approved hex values", () => {
  const d = card();
  expect(d.fields.map((f) => f.id)).toEqual([
    "front",
    "flora",
    "ring",
    "mark",
    "line",
    "back",
    "flowers",
    "name",
    "contacts",
  ]);
  expect(
    colors(d)
      .map((x) => x.hex.slice(1))
      .join(" "),
  ).toBe(
    "744B43 F7F5F0 F0E9E8 C8B7B1 1A3628 E6DEC3 D4AF37 111A2C E1D7C6 4A1C24 F3E6E3 47594B F4F1EA 8C5E5D F6EBEA 2D2D2D D8CDAD 37474F F2D8C9 864536 F5E9DD 4A4B35 EAC2B7 6B4C5A F4EFE6 412338 E2CFB6 1B4D54 D1B280 423D33 F0E6D2 0C1B33 DFE0E2 2B1E16 D69F6B 2D3827 F7F5F0 4D2C1F D98863 102542 F0EFEA 382945 E5E4E2 5C534D D5B895 2C3A2A C6A664 5A6B55 EEDC9A 374754 B89B5E 8C4332 F3E5D8 A66D6B EFE2E1 2A2A2A D4C7A3 121A2F C0C5CE 5C3A4D EAE3DE 3B2818 C68E58 1A4C54 B08D5B 1F4A38 E8EAE6 4F2336 D8C08B 4A535C F0C8B6 4A503D DDA7A5 222B49 DDCBA4 5E2129 F4D8D8 434B54 F0EAD6 4A362D C67B5C 1B3320 FFFFF0 5D738A E8D8C3 A59D00",
  );
});
it("isolates swaps and guards imports", () => {
  const d = card(),
    f = d.fields[7];
  expect(options(d, f, "font")).toEqual([]);
  expect(swap(d, f, "fill", "#123456")).toEqual({});
  d.values = swap(d, f, "fill", "#744B43");
  expect(d.values).toEqual({ name: { fill: "#744B43" } });
  expect(validate(JSON.parse(JSON.stringify(d)))).toEqual(d);
  expect(() =>
    validate({ ...d, values: { name: { font: "Arial" } } }),
  ).toThrow();
  expect(() => validate({ ...d, version: 2 })).toThrow();
});
it("maps pairs by role and skips locks", () => {
  const d = card();
  d.fields[7].lock = true;
  expect(apply(d, pairs(d)[0])).toEqual({
    front: { fill: "#1A3628" },
    back: { fill: "#1A3628" },
    line: { fill: "#E6DEC3" },
    contacts: { fill: "#E6DEC3" },
    ring: { fill: "#D4AF37" },
  });
});
it("computes relative luminance", () =>
  expect(contrast("#000000", "#FFFFFF")).toBe(21));
import { readCSV, fingerprint } from "../src/core/library";
it("validates CSV batches and quoted color names", () => {
  expect(
    readCSV('Color Name,Hex Code\r\n"Green, dark",1a3628\nSnow,#ffffff'),
  ).toEqual([
    { name: "Green, dark", hex: "#1A3628" },
    { name: "Snow", hex: "#FFFFFF" },
  ]);
  expect(() => readCSV("Sky,#ABDEF0\nBad,hello")).toThrow("Row 2");
});
it("hashes stable fields and values independent of edit order", () => {
  const v = { fill: "#FFFFFF" },
    w = { stroke: "#744B43" };
  expect(fingerprint({ mark: v, line: w })).toBe(
    fingerprint({ line: w, mark: v }),
  );
  expect(fingerprint({ mark: v })).not.toBe(fingerprint({ line: v }));
});
import { remix, finishValues } from "../src/core/finishes";
it("honors locked fields and approved finishes during remix and import", () => {
  const d = card(),
    bg = d.fields.find((f) => f.id === "back")!;
  bg.finishes = ["Linen"];
  expect(finishValues(d, bg, "Felt")).toEqual({});
  expect(() =>
    validate({ ...d, values: { back: { finish: "Felt" } } }),
  ).toThrow();
  d.values = finishValues(d, bg, "Linen");
  bg.lock = true;
  expect(
    remix(d).every(
      (x) => x.values.back.finish === "Linen" && !x.values.back.fill,
    ),
  ).toBe(true);
});
it("migrates old texture defaults and saves without expanding custom subsets", () => {
  const d = card();
  const fields = d.fields.map((f, i) => ({
    ...f,
    finishes:
      i === 0 ? ["Linen", "Dotted"] : ["Plain", "Linen", "Pinstripe", "Dotted"],
  }));
  const values = { back: { fill: "#744B43", finish: "Pinstripe" } };
  const next = validate({
    ...d,
    fields,
    values,
    saved: [{ name: "Test", values }],
  });
  expect(next.fields[0].finishes).toEqual(["Linen"]);
  expect(next.fields[5].finishes).toContain("Oak wood");
  expect(next.saved[0].values.back.fill).toBe("#744B43");
  expect(next.values.back.finish).toBeUndefined();
});
import { transfer, reversePair, paintName } from "../src/core/paint";
it("matches side roles, inverts original ink and respects approvals", () => {
  const d = card();
  expect(paintName(d, "#A59D00")).toBe("Mustard gold");
  expect(transfer(d, 0).back.fill).toBe("#3D4C00");
  expect(transfer(d, 1).front.fill).toBe("#FFFFFF");
  expect(transfer(d, 1, true).name.fill).toBe("#FFFFFF");
  expect(apply(d, reversePair(pairs(d)[0])).front.fill).toBe("#E6DEC3");
  d.fields[5].allowed = ["#744B43"];
  expect(transfer(d, 0).back).toBeUndefined();
  d.fields[2].lock = true;
  expect(transfer(d, 0, true).ring).toBeUndefined();
  expect(() =>
    validate({
      ...d,
      values: { front: { pose: { x: 0, y: 1, scale: 1, angle: 0 } } },
    }),
  ).toThrow();
});
import { sideInks } from "../src/core/paint";
it("prioritizes edited inks, groups matching hex values and skips hidden objects", () => {
  const d = card();
  d.values = {
    name: { fill: "#744B43" },
    contacts: { fill: "#744B43" },
    flowers: { object: "Hide" },
    ring: { inner: "#111A2C" },
  };
  const back = sideInks(d, 1);
  expect(back[0]).toEqual({
    hex: "#744B43",
    name: "Terracotta Ink",
    fields: "Name, Contact lines",
  });
  expect(back.some((x) => x.hex === "#C8B7B1")).toBe(false);
  expect(sideInks(d, 0).some((x) => x.hex === "#111A2C")).toBe(true);
});
import { printJob } from "../src/core/print";
it("keeps surface strengths separate and rejects texture on lettering", () => {
  const d = card(),
    ring = d.fields.find((x) => x.id === "ring")!;
  d.values = finishValues(d, ring, "Paper", 18);
  d.values = finishValues(d, ring, "Oak wood", 54, true);
  expect(validate(JSON.parse(JSON.stringify(d))).values).toEqual(d.values);
  const job = printJob(d);
  expect(job.pages[0]).toMatchObject({
    widthPt: 144,
    heightPt: 252,
    materials: [
      { part: "fill", strength: 18 },
      { part: "center", strength: 54 },
    ],
  });
  expect(job.simulatedTextures).toBe(false);
  expect(() =>
    validate({ ...d, values: { ring: { finish: "Paper", strength: 101 } } }),
  ).toThrow();
  expect(() =>
    validate({ ...d, values: { name: { finish: "Paper" } } }),
  ).toThrow();
  ring.lock = true;
  expect(finishValues(d, ring, "Plain")).toEqual(d.values);
});
import { regions } from "../src/core/trace";
it("traces holes and disconnected matching regions without grouping unrelated inks", () => {
  const data = new Uint8ClampedArray(12 * 8 * 4);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 12; x++) {
      const red =
        (x <= 6 && y <= 6 && (x <= 1 || x >= 5 || y <= 1 || y >= 5)) ||
        (x >= 9 && x < 12 && y >= 1 && y < 5);
      data.set(
        red ? [235, 24, 24, 255] : [255, 255, 255, 255],
        4 * (y * 12 + x),
      );
    }
  const parts = regions(data, 12, 8, 3);
  const red = parts.filter((p) => p.fill === "#EB1818");
  expect(red.length).toBe(2);
  expect(red[0].group).toBe(red[1].group);
  expect(red.some((p) => p.path.split("M").length === 3)).toBe(true);
});
it("keeps distant same-color ribbons independent across transparent space", () => {
  const pixels = new Uint8ClampedArray(100 * 30 * 4);
  for (let y = 3; y < 20; y++)
    for (let x = 3; x < 97; x++) {
      if (x < 17 || x > 78) pixels.set([93, 140, 135, 255], (y * 100 + x) * 4);
    }
  const shapes = regions(pixels, 100, 30, 5);
  expect(shapes.length).toBe(2);
  expect(shapes[0].group).not.toBe(shapes[1].group);
  expect(shapes.every((p) => p.traceReference === p.fill)).toBe(true);
});
import { previewShoe, shoes } from "../src/core/shoes";
it("previews each shoe on the design without widening locked or client lists", () => {
  for (const shoe of shoes) {
    const d = card();
    const result = previewShoe(d, shoe, true);
    expect(result.changed).toBe(9);
    expect(
      validate({ ...result.project, values: result.values }).values,
    ).toEqual(result.values);
    expect(previewShoe(d, shoe, false).changed).toBe(0);
    expect(previewShoe(d, shoe, true, false, 0).values.back).toBeUndefined();
    d.fields[0].lock = true;
    d.fields[1].allowed = ["#744B43"];
    const protectedValues = previewShoe(d, shoe, true).values;
    expect(protectedValues.front).toBeUndefined();
    expect(protectedValues.flora).toBeUndefined();
  }
});

import { wand, paint, refine, describe } from "../src/core/selection";
import { layout } from "../src/core/layout";
it("keeps the wand connected, adjusts tolerance and preserves holes", () => {
  const data = new Uint8ClampedArray(4 * 25).fill(255);
  const g = { width: 5, height: 5, data };
  for (let y = 0; y < 5; y++) data[4 * (y * 5 + 2)] = 0;
  data[0] = 245;
  const p = { x: 0, y: 1 };
  expect(wand(g, p, 0).reduce((a, b) => a + b)).toBe(9);
  expect(wand(g, p, 11).reduce((a, b) => a + b)).toBe(10);
  expect(wand(g, p, 11, true).reduce((a, b) => a + b)).toBe(20);
  const bits = wand(g, p, 255);
  paint(bits, g, { x: 2.5, y: 2.5 }, { x: 2.5, y: 2.5 }, 0.6, 0);
  expect(describe(bits, g).path.split("M")).toHaveLength(3);
  expect(refine(bits, 5, "Fill gaps")[12]).toBe(1);
  expect(refine(bits, 5, "Border")[6]).toBe(1);
  expect(refine(bits, 5, "Contract")[6]).toBe(0);
  expect(refine(bits, 5, "Expand")[12]).toBe(1);
});
it("separates repeated panels, reverse lettering and a thin outline from the canvas", () => {
  const w = 300,
    h = 650,
    data = new Uint8ClampedArray(w * h * 4).fill(255);
  function rect(
    x: number,
    y: number,
    width: number,
    height: number,
    ink: number,
  ) {
    for (let j = y; j < y + height; j++)
      for (let i = x; i < x + width; i++)
        data.set([ink, ink, ink, 255], 4 * (j * w + i));
  }
  rect(0, 0, w, 40, 30);
  rect(190, 70, 90, 40, 30);
  rect(20, 300, 260, 40, 30);
  rect(110, 311, 50, 15, 255);
  rect(20, 355, 260, 40, 30);
  rect(22, 357, 256, 36, 255);
  rect(20, 468, 260, 182, 230);
  const names = layout({ width: w, height: h, data }).map((x) => x.name);
  expect(names).toEqual(
    expect.arrayContaining([
      "Page background",
      "Top banner",
      "Filled button",
      "Filled button 2",
      "Button label",
      "Outlined button",
      "Card",
    ]),
  );
});
import { markup, notes, emptyLayer, type Mark } from "../src/core/marks";
it("validates versioned, page-specific notes and rejects broken links", () => {
  const pin: Mark = {
    kind: "Pin",
    page: 1,
    id: "stable",
    ink: "#005FF0",
    number: 1,
    points: [{ x: 0.2, y: 0.6 }],
    size: 8,
    note: "Center",
    field: "name",
  };
  const layer = { ...emptyLayer, items: [pin] };
  expect(validate({ ...card(), markup: layer }).markup).toEqual(layer);
  expect(() =>
    validate({ ...card(), markup: { ...layer, items: [{ ...pin, page: 0 }] } }),
  ).toThrow();
  for (const bad of [
    { points: [] },
    { id: "<svg>" },
    { points: [{ x: -1, y: 2 }] },
    { ink: "url(x)" },
    { number: 0 },
  ])
    expect(
      markup.safeParse({ ...layer, items: [{ ...pin, ...bad }] }).success,
    ).toBe(false);
  expect(
    markup.safeParse({ ...layer, items: [pin, { ...pin, id: "b" }] }).success,
  ).toBe(false);
  expect(notes([pin, { ...pin, page: 0, note: "Front" }], 1)).toEqual([
    "#1 Center",
  ]);
});
import {
  connections,
  bindConnections,
  emptyConnections,
} from "../src/core/connections";
it("keeps integration adapters inert until explicitly configured and bound", async () => {
  const d = card(),
    config = {
      ...emptyConnections,
      print: "https://print.example/prepare",
      api: "https://review.example/check",
    };
  for (const print of [
    "javascript:alert(1)",
    "https://user:password@print.example",
    "http://print.example",
    "https://print.example/?token=x",
    "https://print.example/#key",
  ])
    expect(connections.safeParse({ ...config, print }).success).toBe(false);
  expect(bindConnections(config).review).toBeUndefined();
  let sent = 0;
  const bound = bindConnections(config, {
    print: (url) => ({
      preflight: async (job) => {
        sent++;
        return [url, job.format];
      },
      quote: async () => ({ currency: "USD", amountMinor: 0 }),
    }),
    api: (url) => ({
      review: async (body) => {
        sent++;
        return [url, String(body.version)];
      },
    }),
  });
  expect(sent).toBe(0);
  expect(await bound.preflight!(d)).toEqual([config.print, "application/pdf"]);
  expect(await bound.review!(d)).toEqual([config.api, "1"]);
  expect(sent).toBe(2);
});
it("checks locked references against field approvals separately from drafts", () => {
  const d = card();
  expect(() =>
    validate({ ...d, reference: { name: { fill: "#012345" } } }),
  ).toThrow();
  expect(
    validate({ ...d, reference: { name: { fill: "#744B43" } } }).alternate,
  ).toBeUndefined();
});

import { snapTo } from "../src/core/precision";
it("chooses the closest eligible snap and lets users move past it", () => {
  expect(snapTo(12, [10, 12.5, 16], 3)).toBe(12.5);
  expect(snapTo(12, [10, 16], 1)).toBe(12);
});
it("does not leak through a locked strip when using the connected wand", () => {
  const g = { width: 5, height: 1, data: new Uint8ClampedArray(20).fill(255) };
  const allowed = Uint8Array.of(1, 1, 0, 1, 1);
  expect([...wand(g, { x: 0, y: 0 }, 0, false, 0, allowed)]).toEqual([
    1, 1, 0, 0, 0,
  ]);
  expect([...wand(g, { x: 0, y: 0 }, 0, true, 0, allowed)]).toEqual([
    1, 1, 0, 1, 1,
  ]);
});
it("finds a banner and button on a noisy flat surface without a dominant exact RGB", () => {
  const width = 240,
    height = 520,
    data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const x = i % width,
      y = Math.floor(i / width);
    const foreground = y < 26 || (x >= 15 && x < 225 && y >= 200 && y < 223);
    const v = foreground ? 30 : 242;
    data.set([v + (i % 5), v + (i % 7), v + (i % 3), 255], i * 4);
  }
  expect(layout({ data, width, height }).map((item) => item.name)).toEqual(
    expect.arrayContaining(["Page background", "Top banner", "Filled button"]),
  );
});

import {
  linked,
  place,
  toggleLink,
  toggleOverlap,
  intentional,
} from "../src/core/placement";
it("links placement independently, prevents partial movement and round-trips exceptions", () => {
  const d = card(),
    mark = d.fields.find((f) => f.id === "mark")!,
    line = d.fields.find((f) => f.id === "line")!;
  d.values.line = { pose: { x: 4, y: -2, scale: 1.25, angle: 15 } };
  d.values = toggleLink(d, mark, line);
  d.values = place(d, mark, { x: 2, y: 3, scale: 0.8, angle: -12 });
  expect(d.values.line.pose).toEqual({ x: 6, y: 1, scale: 1.25, angle: 15 });
  d.values = toggleOverlap(d, line, mark);
  const saved = validate(JSON.parse(JSON.stringify(d)));
  expect(linked(saved, saved.fields[3]).map((f) => f.id)).toEqual(["line"]);
  expect(intentional(saved, mark, line)).toBe(true);
  d.values = toggleOverlap(d, mark, line);
  expect(intentional(d, line, mark)).toBe(false);
  line.lock = true;
  expect(place(d, mark, { x: 5, y: 7, scale: 1, angle: 0 })).toBe(d.values);
  d.values = toggleLink(d, mark, line);
  expect(linked(d, mark)).toHaveLength(0);
  d.values.mark.allowOverlap = ["contacts"];
  expect(() => validate(d)).toThrow();
});
