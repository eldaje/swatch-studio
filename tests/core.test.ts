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
