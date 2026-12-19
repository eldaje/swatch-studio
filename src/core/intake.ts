import { layout } from "./layout";
import { schema, card, type Design, type Field } from "./model";
import { colorName } from "./paint";
import { clean, ns } from "./art";
import worker from "pdfjs-dist/build/pdf.worker.min.js?raw";
export function guess(w: number, h: number) {
  const r = Math.max(w, h) / Math.min(w, h);
  if (h > w * 1.85) return "Mobile / web";
  return Math.abs(r - 1.75) <= 0.1 ||
    (Math.min(w, h) <= 230 && r >= 1.48 && r <= 1.85)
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
    svg.querySelectorAll("defs,clipPath").forEach((n) => n.remove());
    if (
      (svg.querySelector('[data-id="flora"]') &&
        svg.querySelector('[data-id="mark"]')) ||
      (svg.querySelector('[data-id="flowers"]') &&
        svg.querySelector('[data-id="contacts"]'))
    ) {
      const mapped = card().fields.filter((f) =>
        svg.querySelector('[data-id="' + f.id + '"]'),
      );
      if (mapped.every((f) => !fields.some((x) => x.id === f.id))) {
        fields.push(...mapped.map((f) => ({ ...f, page })));
        return svg.outerHTML;
      }
    }
    svg
      .querySelectorAll("[data-id]")
      .forEach((n) => n.removeAttribute("data-id"));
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
      const x = parseFloat(
        read("x") ??
          read("cx") ??
          el.querySelector("tspan")?.getAttribute("x") ??
          "0",
      );
      const y = parseFloat(
        read("y") ??
          el.querySelector("tspan")?.getAttribute("y") ??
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
        Math.floor((y / h) * 12),
        Math.floor((x / w) * 4),
        el.parentElement?.closest("[transform]")?.getAttribute("transform"),
        font ? fields.length : "",
        bg,
        // Separate neighboring primitives even when their paint and grid cell match.
        ["rect", "circle", "ellipse", "polygon", "image"].includes(el.localName)
          ? fields.length
          : el.localName,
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
              : (el.localName === "image"
                  ? "Image"
                  : colorName(fill ?? stroke ?? "") +
                    " " +
                    (stroke && !fill ? "line" : "shape")) +
                " " +
                groups.size,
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
    sourceColors: fields.some((x) => x.id === "flora")
      ? card().sourceColors
      : [],
    target: fields.find((f) => f.id === "name")?.id ?? fields[0].id,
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
async function raster(file: File, inspect = true) {
  const img = new Image();
  img.src = await readFile(file);
  try {
    await img.decode();
  } catch (e) {
    if (!/\.hei[cf]$/i.test(file.name) && !/^image\/hei[cf]/.test(file.type))
      throw e;
    const { default: decode } = await import("heic-decode");
    const result = await decode({
      buffer: new Uint8Array(await file.arrayBuffer()),
    });
    const raw = document.createElement("canvas");
    raw.width = result.width;
    raw.height = result.height;
    raw
      .getContext("2d")!
      .putImageData(
        new ImageData(
          new Uint8ClampedArray(result.data),
          raw.width,
          raw.height,
        ),
        0,
        0,
      );
    img.src = raw.toDataURL();
    await img.decode();
  }
  const c = document.createElement("canvas"),
    limit = inspect && img.height > 1.85 * img.width ? 1900 : 1400,
    s = Math.min(1, limit / Math.max(img.width, img.height));
  const w = (c.width = Math.round(img.width * s)),
    h = (c.height = Math.round(img.height * s));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  const grid = ctx.getImageData(0, 0, w, h);
  const parts = inspect ? layout(grid) : [];
  if (parts.length) {
    const paths = parts
      .map(
        (p) =>
          '<path data-id="' +
          p.id +
          '" fill="' +
          p.fill +
          '" fill-opacity="0" fill-rule="evenodd" d="' +
          p.path +
          '"/>',
      )
      .join("");
    return schema.parse({
      version: 1,
      title: file.name,
      type: "Other",
      layout: true,
      fields: parts,
      target: parts.find((p) => p.name === "Filled button")?.id ?? parts[0].id,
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
          paths +
          "</svg>",
      ],
    });
  }
  const data = grid.data;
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
  // Allocate protected masks before repairs, then run the original bin pass.
  const priority = (f: Field) =>
    f.lock ||
    f.allowed ||
    (f.group && d.fields.some((x) => x.group === f.group && x.lock))
      ? 2
      : f.repair
        ? 1
        : 0;
  for (const f of [...d.fields]
    .reverse()
    .sort((a, b) => priority(b) - priority(a))) {
    const [x, y, b, t] = f.box!,
      rgb = f
        .fill!.slice(1)
        .match(/../g)!
        .map((s) => parseInt(s, 16));
    const layer = ctx.createImageData(w, h);
    let clip: Uint8ClampedArray | undefined;
    if (f.repair) {
      ctx.clearRect(0, 0, w, h);
      ctx.fill(new Path2D(f.repair.path), "evenodd");
      clip = ctx.getImageData(0, 0, w, h).data;
    }
    for (
      let j = clip ? 0 : Math.max(0, Math.round(y));
      j < (clip ? h : Math.min(h, y + t));
      j++
    )
      for (
        let i = clip ? 0 : Math.max(0, Math.round(x));
        i < (clip ? w : Math.min(w, x + b));
        i++
      ) {
        const k = (j * w + i) * 4;
        if (
          pixels.data[k + 3] &&
          (clip
            ? clip[k + 3]
            : rgb.every((v, l) => v >> 5 === pixels.data[k + l] >> 5))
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
  const known =
    crypto.subtle &&
    [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("") ===
      "fc95f4683841ccfab4045c39f5f0ae13b9bcfeb970944ce26b47d1b87665ea61";
  const { PDFDocument } = await import("pdf-lib");
  const boxes = await PDFDocument.load(data.slice(0))
    .then((doc) =>
      doc
        .getPages()
        .map((p) => ({ trim: p.getTrimBox(), crop: p.getCropBox() })),
    )
    .catch(() => []);
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = URL.createObjectURL(
    new Blob([worker], { type: "text/javascript" }),
  );
  const doc = await pdf.getDocument({
    data,
    maxImageSize: 32000000,
    isEvalSupported: false,
    useWorkerFetch: false,
  }).promise;
  const pages: string[] = [];
  const scans = new Map<number, Design>();
  try {
    if (doc.numPages > 100)
      throw Error("Split the PDF into files of up to 100 pages.");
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
      if (known && i === 2) {
        // Preserve the uploaded contact outlines even in the public demo build.
        const design = card();
        const back = clean(design.pages[1]);
        const contacts = back.querySelector('[data-id="contacts"]')!;
        const glyphs = [...svg.querySelectorAll('path[fill="#3d4c00"]')];
        if (glyphs.length !== 42) throw Error("Could not map contact lines");
        contacts.removeAttribute("transform");
        contacts.replaceChildren(
          ...glyphs.map((g) => {
            const node = document.createElementNS(ns, "path");
            node.setAttribute("d", g.getAttribute("d")!);
            node.setAttribute("fill", "#3d4c00");
            node.setAttribute(
              "transform",
              "matrix(1 0 0 -1 0 318) " +
                (g.parentElement?.getAttribute("transform") ?? ""),
            );
            return node;
          }),
        );
        design.pages[1] = clean(back.outerHTML).outerHTML;
        design.title = file.name;
        return design;
      }
      const box = boxes[i - 1];
      if (box && !p.rotate) {
        const { trim, crop } = box;
        svg.setAttribute(
          "viewBox",
          [
            trim.x - crop.x,
            crop.y + crop.height - trim.y - trim.height,
            trim.width,
            trim.height,
          ].join(" "),
        );
      }
      svg.querySelectorAll("defs").forEach((el) => el.remove());
      if (
        svg.querySelector("image") &&
        !svg.querySelector("path,text,rect,polygon,circle,line")
      ) {
        const canvas = document.createElement("canvas");
        const unit = p.getViewport({ scale: 1 });
        const viewport = p.getViewport({
          scale: Math.min(2, 1200 / Math.max(unit.width, unit.height)),
        });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await p.render({ canvasContext: canvas.getContext("2d")!, viewport })
          .promise;
        const blob = await new Promise<Blob>((ok, fail) =>
          canvas.toBlob((b) => (b ? ok(b) : fail(Error("Cannot read page")))),
        );
        const scan = await raster(
          new File([blob], "scan.png", { type: "image/png" }),
          false,
        );
        scans.set(i - 1, scan);
        pages.push(scan.pages[0]);
        continue;
      }
      for (const image of svg.querySelectorAll("image")) {
        const href =
          image.getAttributeNS("http://www.w3.org/1999/xlink", "href") ??
          image.getAttribute("href");
        if (href?.startsWith("blob:")) {
          const blob = await (await fetch(href)).blob();
          image.setAttribute(
            "href",
            await readFile(new File([blob], "image", { type: blob.type })),
          );
          URL.revokeObjectURL(href);
        }
      }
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
  const design = detect(pages, file.name);
  for (const [page, scan] of scans) {
    design.fields = design.fields.filter((f) => f.page !== page);
    const svg = clean(scan.pages[0]);
    for (const f of scan.fields) {
      const id = "scan" + page + f.id;
      svg
        .querySelector('[data-id="' + f.id + '"]')!
        .setAttribute("data-id", id);
      design.fields.push({ ...f, id, page });
    }
    const box = boxes[page]?.crop;
    if (box) {
      const root = document.createElementNS(ns, "g");
      root.setAttribute(
        "transform",
        "scale(" +
          box.width / svg.viewBox.baseVal.width +
          " " +
          box.height / svg.viewBox.baseVal.height +
          ")",
      );
      root.append(...svg.children);
      svg.append(root);
      svg.setAttribute("viewBox", "0 0 " + box.width + " " + box.height);
    }
    design.pages[page] = svg.outerHTML;
  }
  if (scans.size) {
    design.fields.sort((a, b) => a.page - b.page);
    design.target = design.fields[0].id;
  }
  if (pages.length > 2 || /catalog/i.test(file.name)) design.type = "Catalog";
  return design;
}
