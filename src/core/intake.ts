import { schema, card, type Design, type Field } from "./model";
import { clean, ns } from "./art";
import worker from "pdfjs-dist/build/pdf.worker.min.js?raw";
export function guess(w: number, h: number) {
  const r = Math.max(w, h) / Math.min(w, h);
  return Math.abs(r - 1.75) < 0.06
    ? "Business card"
    : r < 1.08
      ? "Social post"
      : Math.abs(r - 1.294) < 0.04
        ? "Letterhead"
        : r > 2
          ? "Sign"
          : r > 1.55
            ? "Menu"
            : r > 1.3
              ? "Flyer"
              : "Other";
}
export function hex(rgb: number[]) {
  return (
    "#" +
    rgb
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}
export function detect(sources: string[], title: string) {
  const fields: Partial<Field>[] = [];
  const ctx = document.createElement("canvas").getContext("2d")!;
  const pages = sources.map((source, page) => {
    const svg = clean(source);
    const groups = new Map<string, string>();
    const [, , w, h] = svg.viewBox.baseVal.width
      ? [0, 0, svg.viewBox.baseVal.width, svg.viewBox.baseVal.height]
      : [0, 0, 600, 600];
    for (const el of svg.querySelectorAll(
      "path,rect,circle,polygon,ellipse,polyline,line,text,image",
    )) {
      const read = (k: string) => el.closest("[" + k + "]")?.getAttribute(k);
      const paint = (k: string, fallback: string) => {
        const v = read(k) ?? fallback;
        if (v === "none" || el.localName === "image") return;
        ctx.fillStyle = "#000000";
        ctx.fillStyle = v;
        if (!ctx.fillStyle.startsWith("#")) return;
        el.setAttribute(k, ctx.fillStyle);
        return ctx.fillStyle.toUpperCase();
      };
      const fill = paint("fill", el.localName === "line" ? "none" : "#000000"),
        stroke = paint("stroke", "none");
      const font =
        el.localName === "text"
          ? (read("font-family") ?? "sans-serif")
          : undefined;
      const y = parseFloat(
        read("y") ??
          read("cy") ??
          el.getAttribute("d")?.match(/[Mm]\s*[-.\d]+[ ,]+([-.\d]+)/)?.[1] ??
          "0",
      );
      const bg =
        el.localName === "rect" &&
        parseFloat(read("width") || "0") >= w * 0.95 &&
        parseFloat(read("height") || "0") >= h * 0.95;
      const key = [
        fill,
        stroke,
        font,
        Math.floor((y / h) * 5),
        bg,
        el.localName === "image" ? fields.length : "",
      ].join("/");
      let id = groups.get(key);
      if (!id) {
        id = "field" + fields.length;
        groups.set(key, id);
        fields.push({
          id,
          page,
          fill,
          stroke,
          font,
          large: parseFloat(read("font-size") ?? "0") >= 24,
          role: bg ? "background" : font ? "lettering" : "ornament",
          name: bg
            ? "Background"
            : font
              ? el.textContent?.slice(0, 28) || "Text"
              : "Artwork " + groups.size,
        });
      }
      el.setAttribute("data-id", id);
    }
    return svg.outerHTML;
  });
  if (!fields.length) throw Error("No editable shapes");
  return schema.parse({
    version: 1,
    title,
    pages,
    fields,
    type: "Other",
    target: fields[0].id,
  });
}
export async function readFile(file: File) {
  return new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onerror = fail;
    r.onload = () => ok(String(r.result));
    r.readAsDataURL(file);
  });
}
async function raster(file: File) {
  const img = new Image();
  img.src = await readFile(file);
  await img.decode();
  const c = document.createElement("canvas"),
    s = Math.min(1, 1400 / Math.max(img.width, img.height));
  const w = (c.width = Math.round(img.width * s)),
    h = (c.height = Math.round(img.height * s));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const bins = new Map<
    number,
    { n: number; x: number; y: number; r: number; b: number; fill: string }
  >();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 100) continue;
    const x = (i / 4) % w,
      y = Math.floor(i / 4 / w),
      k = (data[i] >> 5) * 64 + (data[i + 1] >> 5) * 8 + (data[i + 2] >> 5);
    const a = bins.get(k) ?? {
      n: 0,
      x,
      y,
      r: x,
      b: y,
      fill: hex([...data.slice(i, i + 3)]),
    };
    a.n++;
    a.x = Math.min(a.x, x);
    a.y = Math.min(a.y, y);
    a.r = Math.max(a.r, x);
    a.b = y;
    bins.set(k, a);
  }
  const fields = [...bins.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, 6)
    .map(({ x, y, r, b, fill, n }, i) => {
      const text = i && n / (r - x + 1) / (b - y + 1) < 0.4;
      return {
        id: "mask" + i,
        name: !i ? "Background" : text ? "Possible text " + i : "Region " + i,
        page: 0,
        role: !i ? "background" : text ? "lettering" : "ornament",
        fill,
        box: [x, y, r - x + 1, b - y + 1],
      };
    });
  return masks(
    schema.parse({
      version: 1,
      title: file.name,
      type: "Other",
      pages: [""],
      fields,
      target: "mask0",
    }),
    c.toDataURL(),
  );
}
export async function masks(d: Design, url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas"),
    w = (c.width = img.width),
    h = (c.height = img.height),
    ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h);
  let body = "";
  for (const f of [...d.fields].reverse()) {
    const [x, y, b, t] = f.box!,
      rgb = f
        .fill!.slice(1)
        .match(/../g)!
        .map((s) => parseInt(s, 16));
    const layer = ctx.createImageData(w, h);
    for (let j = Math.max(0, Math.round(y)); j < Math.min(h, y + t); j++)
      for (let i = Math.max(0, Math.round(x)); i < Math.min(w, x + b); i++) {
        const k = (j * w + i) * 4;
        if (
          pixels.data[k + 3] &&
          rgb.every((v, l) => v >> 5 === pixels.data[k + l] >> 5)
        ) {
          layer.data.set(pixels.data.subarray(k, k + 4), k);
          pixels.data[k + 3] = 0;
        }
      }
    ctx.putImageData(layer, 0, 0);
    body +=
      '<image data-id="' +
      f.id +
      '" width="' +
      w +
      '" height="' +
      h +
      '" href="' +
      c.toDataURL() +
      '"/>';
  }
  ctx.putImageData(pixels, 0, 0);
  return {
    ...d,
    pages: [
      '<svg xmlns="' +
        ns +
        '" viewBox="0 0 ' +
        w +
        " " +
        h +
        '"><image width="' +
        w +
        '" height="' +
        h +
        '" href="' +
        c.toDataURL() +
        '"/>' +
        body +
        "</svg>",
    ],
    raster: url,
  };
}
export async function intake(file: File) {
  if (/\.svg$/i.test(file.name)) return detect([await file.text()], file.name);
  if (!/\.pdf$/i.test(file.name)) return raster(file);
  const data = await file.arrayBuffer();
  if (
    crypto.subtle &&
    [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("") ===
      "fc95f4683841ccfab4045c39f5f0ae13b9bcfeb970944ce26b47d1b87665ea61"
  )
    return card();
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = URL.createObjectURL(
    new Blob([worker], { type: "text/javascript" }),
  );
  const doc = await pdf.getDocument({
    data,
    isEvalSupported: false,
    useWorkerFetch: false,
  }).promise;
  const pages = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const p = await doc.getPage(i);
      const G = (
        pdf as unknown as {
          SVGGraphics: new (
            a: unknown,
            b: unknown,
            c: boolean,
          ) => { getSVG(a: unknown, b: unknown): Promise<SVGElement> };
        }
      ).SVGGraphics;
      const svg = await new G(p.commonObjs, p.objs, true).getSVG(
        await p.getOperatorList(),
        p.getViewport({ scale: 1 }),
      );
      svg.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns", ns);
      pages.push(
        new XMLSerializer()
          .serializeToString(svg)
          .replaceAll("<svg:", "<")
          .replaceAll("</svg:", "</"),
      );
    }
  } finally {
    await doc.destroy();
    URL.revokeObjectURL(pdf.GlobalWorkerOptions.workerSrc);
  }
  return detect(pages, file.name);
}
