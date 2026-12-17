import { position } from "./geometry";
import { paintName } from "./paint";
import { material } from "./finishes";
import purify from "dompurify";
import fine from "../configs/lofty-fine.json";
import {
  originalPaint,
  canSwitch,
  props,
  type Design,
  type Values,
} from "./model";
export const ns = "http://www.w3.org/2000/svg";
const png = /^data:image\/(png|jpeg);base64,[\w+/=]+$/;
export function clean(source: string) {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = doc.documentElement;
  if (root.localName !== "svg") throw Error("Invalid SVG");
  for (const el of [root, ...root.querySelectorAll("*")]) {
    for (const k of [
      "fill",
      "stroke",
      "stroke-width",
      "font-family",
      "font-size",
      "opacity",
      "fill-rule",
    ]) {
      const style = (el as SVGElement).style?.getPropertyValue(k);
      if (style) el.setAttribute(k, style);
    }
    for (const a of [...el.attributes]) {
      if (
        a.localName === "href" &&
        png.test(a.value.replace(/\s/g, "")) &&
        el.localName === "image"
      ) {
        el.setAttribute("href", a.value.replace(/\s/g, ""));
        if (a.name !== "href") el.removeAttribute(a.name);
      } else if (
        a.localName === "href" ||
        a.name === "style" ||
        /url\s*\(|\\/i.test(a.value)
      )
        el.removeAttribute(a.name);
    }
  }
  const safe = purify.sanitize(root.outerHTML, {
    ALLOWED_TAGS: [
      "svg",
      "g",
      "path",
      "rect",
      "ellipse",
      "circle",
      "polygon",
      "polyline",
      "line",
      "text",
      "tspan",
      "image",
      "title",
    ],
    FORBID_ATTR: ["style", "class", "id", "name"],
    ADD_ATTR: ["data-id"],
  });
  const svg = new DOMParser().parseFromString(safe, "image/svg+xml")
    .documentElement as unknown as SVGSVGElement;
  if (svg.localName !== "svg") throw Error("Unsupported SVG");
  if (!svg.hasAttribute("viewBox"))
    svg.setAttribute(
      "viewBox",
      "0 0 " +
        (parseFloat(svg.getAttribute("width") || "") || 600) +
        " " +
        (parseFloat(svg.getAttribute("height") || "") || 600),
    );
  const dims = svg.getAttribute("viewBox")!.trim().split(/[ ,]+/).map(Number);
  if (
    dims.length !== 4 ||
    !dims.every(Number.isFinite) ||
    dims[2] <= 0 ||
    dims[3] <= 0
  )
    throw Error("Invalid page size");
  svg.setAttribute("viewBox", dims.join(" "));
  svg.setAttribute("xmlns", ns);
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  return svg;
}
export function prepare(d: Design) {
  const pages = d.pages.map(clean);
  for (const f of d.fields) {
    const nodes = [
      ...pages[f.page].querySelectorAll('[data-id="' + f.id + '"]'),
    ];
    if (!nodes.length || (f.font && nodes.some((n) => n.localName !== "text")))
      throw Error("Invalid artwork mapping");
  }
  return { ...d, pages: pages.map((p) => p.outerHTML) };
}
export function render(
  d: Design,
  page: number,
  values: Values = d.values,
  scope = "",
) {
  const root = new DOMParser().parseFromString(
    d.pages[page],
    "image/svg+xml",
  ).documentElement;
  for (const f of d.fields.filter((f) => f.page === page && !f.ignore)) {
    const row = values[f.id] ?? {};
    if (
      values.mark?.wordmark === "Fine script" &&
      (f.id === "mark" || f.id === "line")
    ) {
      const node = root.querySelector('[data-id="' + f.id + '"]')!;
      const path = root.ownerDocument.createElementNS(ns, "path");
      path.setAttribute("d", fine[f.id]);
      path.setAttribute(
        "transform",
        "translate(33 33) scale(.125) translate(284 " +
          (f.id === "mark" ? 839 : 1148) +
          ")",
      );
      path.setAttribute("fill", row.fill ?? originalPaint(f, "fill", values)!);
      path.setAttribute("fill-rule", "evenodd");
      if (row.stroke) {
        path.setAttribute("stroke", row.stroke);
        path.setAttribute("stroke-width", "1.5");
        path.setAttribute("stroke-linejoin", "round");
      }
      node.replaceChildren(path);
    }
    const nodes = [...root.querySelectorAll('[data-id="' + f.id + '"]')];
    for (const el of nodes) {
      if (el.localName === "image" && f.box && row.fill) {
        const filter = document.createElementNS(ns, "filter");
        filter.id = scope + "tint" + f.id;
        filter.innerHTML =
          '<feFlood flood-color="' +
          row.fill +
          '"/><feComposite in2="SourceAlpha" operator="in"/>';
        root.prepend(filter);
        el.setAttribute("filter", "url(#" + filter.id + ")");
      }
      if (row.object === "Hide") el.setAttribute("display", "none");
      if (row.opacity) {
        if (f.baseOpacity !== undefined)
          el.querySelector("[opacity]")?.removeAttribute("opacity");
        el.setAttribute("opacity", row.opacity);
      }
      if (row.weight && f.role === "ornament" && !f.box) {
        const stroke = row.stroke ?? f.stroke ?? row.fill ?? f.fill;
        if (stroke)
          for (const n of [
            el,
            ...el.querySelectorAll(
              "path,circle,line,polyline,rect,polygon,ellipse",
            ),
          ]) {
            if (n.localName === "g") continue;
            n.setAttribute("stroke", stroke);
            n.setAttribute("stroke-width", String(row.weight));
            n.setAttribute("stroke-linejoin", "round");
          }
      }
      if (row.font && el.localName === "text")
        el.setAttribute("font-family", row.font);
      for (const p of ["fill", "stroke"] as const)
        if (row[p]) {
          for (const child of [el, ...el.querySelectorAll("*")])
            if (
              child.getAttribute(p)?.toUpperCase() === f[p]?.toUpperCase() &&
              f[p]
            )
              child.setAttribute(p, row[p]);
          if (el.localName === "g" && !el.querySelector("[" + p + "]"))
            el.setAttribute(p, row[p]);
        }
    }
    if (f.id === "ring" && root.querySelector('[data-id="flora"]')) {
      const center = nodes[0]?.nextElementSibling;
      if (center?.localName === "path") {
        center.setAttribute("data-badge", "center");
        if (row.object === "Hide") center.setAttribute("display", "none");
        if (row.opacity) center.setAttribute("opacity", row.opacity);
        if (row.center) center.setAttribute("fill", row.center);
        if (row.inner) {
          const edge = center.cloneNode(false) as Element;
          edge.setAttribute("data-badge", "inner");
          edge.setAttribute("stroke", row.inner);
          edge.setAttribute("fill", "none");
          edge.setAttribute("stroke-width", "1.5");
          center.after(edge);
        }
      }
    }
    const variant = f.variants.find((v) => v.name === row.object);
    if (variant && nodes.length) {
      const holder = document.createElement("div");
      holder.style.cssText = "position:fixed;visibility:hidden;width:600px";
      document.body.append(holder);
      const svg = holder.appendChild(
        document.importNode(root, true),
      ) as unknown as SVGSVGElement;
      const inverse = svg.getScreenCTM()!.inverse();
      const rects = [...svg.querySelectorAll('[data-id="' + f.id + '"]')].map(
        (n) => n.getBoundingClientRect(),
      );
      const a = new DOMPoint(
        Math.min(...rects.map((r) => r.left)),
        Math.min(...rects.map((r) => r.top)),
      ).matrixTransform(inverse);
      const b = new DOMPoint(
        Math.max(...rects.map((r) => r.right)),
        Math.max(...rects.map((r) => r.bottom)),
      ).matrixTransform(inverse);
      holder.remove();
      nodes.forEach((n) => n.setAttribute("display", "none"));
      const img = document.createElementNS(ns, "image");
      for (const [k, v] of Object.entries({
        x: a.x,
        y: a.y,
        width: b.x - a.x,
        height: b.y - a.y,
        href: variant.url,
        "data-id": f.id,
        opacity: row.opacity ?? 1,
      }))
        img.setAttribute(k, String(v));
      root.append(img);
    }
  }
  position(root, d, page, values);
  const background = d.fields.find(
    (f) =>
      f.page === page &&
      f.role === "background" &&
      !f.ignore &&
      values[f.id]?.finish &&
      values[f.id].finish !== "Plain",
  );
  const surface = background && values[background.id]?.finish;
  if (surface) {
    const [x, y, width, height] = root.getAttribute("viewBox")!.split(/[ ,]+/);
    const img = root.ownerDocument.createElementNS(ns, "image");
    for (const [k, v] of Object.entries({
      x,
      y,
      width,
      height,
      "data-material": surface,
      href: material(surface),
      preserveAspectRatio: "xMidYMid slice",
      "pointer-events": "none",
      style: "mix-blend-mode:multiply;opacity:.65",
    }))
      img.setAttribute(k, v);
    root.append(img);
    const relief = img.cloneNode(false) as Element;
    relief.setAttribute("style", "mix-blend-mode:soft-light;opacity:.82");
    root.append(relief);
  }
  return root.outerHTML;
}
export function download(name: string, data: string) {
  const link = document.createElement("a");
  link.download = name;
  link.href = data.startsWith("data:")
    ? data
    : URL.createObjectURL(new Blob([data], { type: "application/json" }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
// Use the original aspect ratio even when the stock is nonstandard.
const longEdge: Record<Design["type"], number> = {
  "Business card": 1050,
  Letterhead: 3300,
  Flyer: 3300,
  Sign: 4096,
  "Social post": 1080,
  "Label/packaging": 1800,
  Menu: 3600,
  Catalog: 3300,
  Other: 0,
};
async function rasterize(svg: string, type: Design["type"]) {
  const img = new Image();
  const root = new DOMParser().parseFromString(
    svg,
    "image/svg+xml",
  ).documentElement;
  const [, , w, h] = root.getAttribute("viewBox")!.split(/[ ,]+/).map(Number);
  const canvas = document.createElement("canvas"),
    scale = (longEdge[type] || Math.min(4096, Math.max(w, h))) / Math.max(w, h);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  root.setAttribute("width", String(canvas.width));
  root.setAttribute("height", String(canvas.height));
  img.src =
    "data:image/svg+xml;charset=utf-8," + encodeURIComponent(root.outerHTML);
  await img.decode();
  canvas.getContext("2d")!.drawImage(img, 0, 0);
  return canvas;
}
export async function exportPNG(
  svg: string,
  page: number,
  type: Design["type"],
) {
  download(
    "page-" + (page + 1) + ".png",
    (await rasterize(svg, type)).toDataURL(),
  );
}
export async function exportPDF(d: Design) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  for (const [i, source] of d.pages.entries()) {
    const canvas = await rasterize(render(d, i), d.type);
    const png = await pdf.embedPng(canvas.toDataURL());
    const [, , w, h] = source
      .match(/viewBox="([^"]+)"/)![1]
      .split(/[ ,]+/)
      .map(Number);
    const k = d.type === "Business card" ? 252 / Math.max(w, h) : 1;
    const page = pdf.addPage([w * k, h * k]);
    page.drawImage(png, { width: w * k, height: h * k });
  }
  download(
    d.title.replace(/\.[a-z0-9]+$/i, "") + ".pdf",
    await pdf.saveAsBase64({ dataUri: true }),
  );
}
export function spec(d: Design) {
  const rows: {
    page: number;
    field: string;
    property: string;
    option: string;
    value: string;
  }[] = d.fields
    .filter((f) => !f.ignore)
    .flatMap((f) =>
      props.flatMap((property) => {
        const value =
          d.values[f.id]?.[property] ??
          (property === "opacity"
            ? String(f.baseOpacity ?? 1)
            : property === "object"
              ? "Show"
              : property === "font"
                ? f.font
                : originalPaint(f, property, d.values));
        return value
          ? [
              {
                page: f.page + 1,
                field: f.name,
                property,
                option: paintName(d, value),
                value,
              },
            ]
          : [];
      }),
    );
  for (const f of d.fields) {
    for (const property of ["weight", "pose"] as const) {
      const component = d.values[f.id]?.[property];
      if (component !== undefined)
        rows.push({
          page: f.page + 1,
          field: f.name,
          property,
          value: JSON.stringify(component),
          option: property === "weight" ? "Line weight" : "Placement",
        });
    }
    const value = d.values[f.id]?.finish;
    if (value)
      rows.push({
        page: f.page + 1,
        field: f.name,
        property: "finish",
        option: value,
        value,
      });
  }
  const field = d.fields.find((f) => f.id === "mark");
  if (field && canSwitch(d, field.page)) {
    const value = d.values.mark?.wordmark ?? "Signature";
    return [
      ...rows,
      {
        page: field.page + 1,
        field: field.name,
        property: "wordmark",
        option: value,
        value,
      },
    ];
  }
  return rows;
}
