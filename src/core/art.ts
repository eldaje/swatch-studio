import { paintStack } from "./layers";
import { tracePaint } from "./tracePaint";
import { printJob } from "./print";
import { position } from "./geometry";
import { paintName } from "./paint";
import { textureFills, defaultStrength } from "./surfaces";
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
const png = /^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/;
export function clean(source: string) {
  if (/<!DOCTYPE[^>]*\[|<!ENTITY/i.test(source))
    throw Error("SVG entity declarations are unsupported");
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
    if (f.repair?.manual && !f.box) {
      if (nodes.length) throw Error("Duplicate repair mapping");
      continue;
    }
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
  textures = true,
  vector = false,
) {
  const root = new DOMParser().parseFromString(
    d.pages[page],
    "image/svg+xml",
  ).documentElement;
  for (const f of d.fields.filter((f) => f.page === page && !f.ignore)) {
    const row = values[f.id] ?? {};
    if (f.repair && !f.box) {
      const repair = f.repair;
      const [x, y, w, h] = root
        .getAttribute("viewBox")!
        .split(/[ ,]+/)
        .map(Number);
      const path = repair.manual
        ? root.ownerDocument.createElementNS(ns, "path")
        : root.querySelector('[data-id="' + f.id + '"]')!;
      path.setAttribute("d", repair.path);
      path.setAttribute("fill-rule", "evenodd");
      if (repair.manual) {
        path.setAttribute("data-id", f.id);
        path.setAttribute("fill", f.fill!);
        path.setAttribute("fill-opacity", !f.traced && row.fill ? "1" : "0");
        path.setAttribute("pointer-events", "fill");
        if (!f.traced)
          path.setAttribute(
            "transform",
            "translate(" +
              x +
              " " +
              y +
              ") scale(" +
              w / repair.width +
              " " +
              h / repair.height +
              ")",
          );
        root.append(path);
      }
    }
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
        if (f.repair?.shade && f.fill) {
          const rgb = (s: string) =>
            [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
          const [r, g, b] = rgb(f.fill),
            light = 0.25 * r + 0.55 * g + 0.2 * b;
          const matrix = rgb(row.fill)
            .flatMap((v) => [0.25, 0.55, 0.2, 0, v - light])
            .concat([0, 0, 0, 1, 0]);
          filter.setAttribute("color-interpolation-filters", "sRGB");
          filter.innerHTML =
            '<feColorMatrix type="matrix" values="' + matrix.join(" ") + '"/>';
        }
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
  tracePaint(root, d, page, values, vector);
  position(root, d, page, values);
  if (Object.values(values).some((v) => v.layerOrder !== undefined))
    paintStack(root, d, page, values);
  if (textures) textureFills(root, d, page, values, longEdge[d.type]);
  return root.outerHTML;
}
export function download(name: string, data: string) {
  const link = document.createElement("a");
  link.download = name;
  link.href = data.startsWith("data:")
    ? data
    : URL.createObjectURL(
        new Blob([data], {
          type: name.endsWith(".svg") ? "image/svg+xml" : "application/json",
        }),
      );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
// Use the original aspect ratio even when the stock is nonstandard.
const longEdge: Record<Design["type"], number> = {
  "Business card": 1050,
  Letterhead: 3300,
  Flyer: 3300,
  Sign: 4096,
  "Mobile / web": 0,
  "Social post": 1080,
  "Label/packaging": 1800,
  Menu: 3600,
  Catalog: 3300,
  Other: 0,
};
export async function rasterize(svg: string, type: Design["type"]) {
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
type Report = (page: number, total: number) => void;
export async function buildPDF(d: Design, textures = true, report?: Report) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  for (const [i, size] of printJob(d).pages.entries()) {
    report?.(i + 1, d.pages.length);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const canvas = await rasterize(
      render(d, i, d.values, "", textures),
      d.type,
    );
    const png = await pdf.embedPng(canvas.toDataURL());
    canvas.width = canvas.height = 0;
    const page = pdf.addPage([size.widthPt, size.heightPt]);
    page.drawImage(png, { width: size.widthPt, height: size.heightPt });
  }
  return pdf.save();
}
export async function exportPDF(d: Design, textures = true, report?: Report) {
  const bytes = await buildPDF(d, textures, report);
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
  );
  const a = document.createElement("a");
  a.download =
    d.title.replace(/\.[a-z0-9]+$/i, "") + (textures ? ".pdf" : "-ink.pdf");
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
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
    const row = d.values[f.id];
    if (row?.gradient)
      rows.push({
        page: f.page + 1,
        field: f.name,
        property: "gradient",
        option: paintName(d, row.gradient.end),
        value: JSON.stringify(row.gradient),
      });
    if (row?.centerFinish)
      rows.push({
        page: f.page + 1,
        field: "Badge center",
        property: "finish",
        option: row.centerFinish,
        value: row.centerFinish,
      });
    for (const center of [false, true]) {
      const finish = center ? row?.centerFinish : row?.finish;
      if (finish && finish !== "Plain") {
        const value = String(
          (center ? row.centerStrength : row.strength) ?? defaultStrength,
        );
        rows.push({
          page: f.page + 1,
          field: center ? "Badge center" : f.name,
          property: "strength",
          option: value + "%",
          value,
        });
      }
    }
    const value = row?.finish;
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
