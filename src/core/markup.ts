import { rasterize, render } from "./art";
import type { Design } from "./model";
import { notes, type Mark } from "./marks";

const escape = (s: string) =>
  Array.from(s)
    .filter((c) => c === "\n" || c.charCodeAt(0) >= 32)
    .join("")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
function wrap(text: string, max: number) {
  const lines: string[] = [];
  for (const p of text.split("\n")) {
    let current = "";
    for (const chars of p.split(/(\s+)/)) {
      if (current.length + chars.length > max && current) {
        lines.push(current.trimEnd());
        current = "";
      }
      for (const ch of chars) {
        if (current.length >= max) {
          lines.push(current);
          current = "";
        }
        current += ch;
      }
    }
    lines.push(current);
  }
  return lines;
}
export function markShape(m: Mark, W: number, H: number, captions: boolean) {
  const points = m.points.map((p) => [p.x * W, p.y * H]);
  const [x, y] = points[0],
    [u, v] = points.at(-1)!;
  const c = m.ink,
    sw = m.size,
    contrast = ["#FFD600", "#FFFFFF", "#00C89A"].includes(c)
      ? "#141922"
      : "#fff";
  let content = "";
  if (m.kind === "Draw") {
    content =
      points.length === 1
        ? '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          sw / 2 +
          '" fill="' +
          c +
          '"/>'
        : '<polyline points="' +
          points.map((p) => p.join(",")).join(" ") +
          '"/>';
  } else if (m.kind === "Circle") {
    content =
      '<ellipse cx="' +
      (x + u) / 2 +
      '" cy="' +
      (y + v) / 2 +
      '" rx="' +
      Math.max(Math.abs(u - x) / 2, sw) +
      '" ry="' +
      Math.max(Math.abs(v - y) / 2, sw) +
      '"/>';
  } else if (m.kind === "Highlight") {
    content =
      '<rect x="' +
      Math.min(x, u) +
      '" y="' +
      Math.min(y, v) +
      '" width="' +
      Math.max(sw, Math.abs(u - x)) +
      '" height="' +
      Math.max(sw, Math.abs(v - y)) +
      '" stroke-width="2" fill="' +
      c +
      '" fill-opacity=".34"/>';
  } else if (m.kind === "Arrow") {
    const a = Math.atan2(v - y, u - x),
      len = Math.min(Math.max(30, sw * 4), Math.hypot(v - y, u - x) * 0.55);
    const tip = (angle: number) =>
      [u - len * Math.cos(angle), v - len * Math.sin(angle)].join(",");
    content =
      '<path d="M' +
      x +
      " " +
      y +
      "L" +
      u +
      " " +
      v +
      "M" +
      tip(a - 0.5) +
      "L" +
      u +
      " " +
      v +
      " " +
      tip(a + 0.5) +
      '"/>';
  } else {
    const r = Math.max(32, sw + 24),
      px = clamp(x, r + 3, W - r - 3),
      py = clamp(y, r + 3, H - r - 3);
    if (m.kind === "Pin")
      content =
        '<circle cx="' +
        px +
        '" cy="' +
        py +
        '" r="' +
        r +
        '" stroke="' +
        contrast +
        '" stroke-width="4" fill="' +
        c +
        '"/><text x="' +
        px +
        '" y="' +
        (py + 11) +
        '" text-anchor="middle" font-size="' +
        (m.number! > 99 ? 21 : 31) +
        '" fill="' +
        contrast +
        '" stroke="none">#' +
        m.number +
        "</text>";
    if ((m.kind === "Text" || captions) && m.note.trim()) {
      const font = 26 + sw * 0.6;
      const lines = wrap(
        m.note.trim(),
        Math.floor((Math.min(W * 0.65, 760) - 28) / font / 0.68),
      );
      const limit = Math.max(
        1,
        Math.min(m.kind === "Pin" ? 3 : 18, Math.floor((H - 35) / font / 1.28)),
      );
      const visible = lines.slice(0, limit);
      if (lines.length > limit)
        visible[limit - 1] = visible[limit - 1].slice(0, -1) + "…";
      const w = Math.min(
          W - 8,
          Math.max(...visible.map((l) => Array.from(l).length)) * font * 0.69 +
            30,
        ),
        h = visible.length * font * 1.28 + 18;
      const left = clamp(
        m.kind === "Text"
          ? x
          : px + r + 10 + w < W
            ? px + r + 10
            : px - r - 10 - w,
        4,
        W - w - 4,
      );
      let top = clamp(m.kind === "Text" ? y : py - h / 2, 4, H - h - 4);
      if (m.kind === "Pin" && left < px + r && left + w > px - r)
        top = py + h + r + 10 < H ? py + r + 8 : py - r - h - 8;
      content +=
        '<rect x="' +
        left +
        '" y="' +
        top +
        '" width="' +
        w +
        '" height="' +
        h +
        '" rx="12" fill="' +
        contrast +
        '" stroke-width="3"/>' +
        visible
          .map(
            (line, i) =>
              '<text stroke="none" fill="' +
              c +
              '" font-size="' +
              font +
              '" x="' +
              (left + 14) +
              '" y="' +
              (top + 8 + font * (1 + i * 1.28)) +
              '">' +
              escape(line) +
              "</text>",
          )
          .join("");
    }
  }
  return (
    '<g data-mark="' +
    m.id +
    '" fill="none" stroke="' +
    c +
    '" stroke-width="' +
    sw +
    '" stroke-linecap="round" stroke-linejoin="round" font-family="Arial,sans-serif" font-weight="bold">' +
    content +
    "</g>"
  );
}
export function paper(svg: string) {
  const [x, y, w, h] = svg
    .match(/viewBox="([^"]+)"/)![1]
    .split(/[ ,]+/)
    .map(Number);
  const scale = Math.min(w, h) / 1000;
  return { x, y, scale, W: w / scale, H: h / scale };
}
export function overlay(svg: string, d: Design, page: number) {
  const layer = d.markup;
  if (!layer?.visible || !layer.items.some((m) => m.page === page)) return svg;
  const { x, y, scale, W, H } = paper(svg);
  const content = layer.items
    .filter((m) => m.page === page)
    .map((m) => markShape(m, W, H, layer.captions))
    .join("");
  return svg.replace(
    /<\/svg>\s*$/,
    () =>
      '<g pointer-events="none" transform="translate(' +
      x +
      " " +
      y +
      ") scale(" +
      scale +
      ')">' +
      content +
      "</g></svg>",
  );
}
export async function annotatedPNG(d: Design, page: number, legend: boolean) {
  const art = await rasterize(overlay(render(d, page), d, page), d.type);
  let out = art;
  const pins = notes(d.markup?.items ?? [], page);
  if (legend && pins.length) {
    const font = Math.max(13, Math.round(Math.min(art.width, art.height) / 31)),
      pad = font,
      lineHeight = Math.ceil(font * 1.45);
    const lines = pins.flatMap((s) =>
      wrap(s, Math.max(4, Math.floor((art.width - 2 * pad) / font / 0.76))),
    );
    out = document.createElement("canvas");
    out.width = art.width;
    out.height = art.height + pad * 2 + lineHeight * (lines.length + 1);
    if (out.height > 16000 || out.width * out.height > 16000000)
      throw Error(
        "Legend too long. Copy the notes and export without a legend.",
      );
    const ctx = out.getContext("2d")!;
    ctx.drawImage(art, 0, 0);
    ctx.fillStyle = "white";
    ctx.fillRect(0, art.height, out.width, out.height - art.height);
    ctx.fillStyle = "#191f28";
    ctx.font = "bold " + font + "px Arial";
    ctx.fillText("Notes", pad, art.height + pad + font);
    ctx.font = font + "px Arial";
    lines.forEach((line, i) =>
      ctx.fillText(
        line,
        pad,
        art.height + pad + font + lineHeight * (i + 1),
        out.width - 2 * pad,
      ),
    );
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    out.toBlob((x) => (x ? resolve(x) : reject(new Error("PNG unavailable")))),
  );
  return new File([blob], "markup-page-" + (page + 1) + ".png", {
    type: "image/png",
  });
}
