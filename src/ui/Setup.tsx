import { trace } from "../core/trace";
import { remember } from "../core/uploads";
import { colorName, paintName } from "../core/paint";
import { finishNames, surfaceField } from "../core/model";
import { useState } from "react";
import {
  roles,
  types,
  validate,
  schema,
  color,
  pairSchema,
  type Design,
  type Field,
} from "../core/model";
import { prepare, render } from "../core/art";
import { guess, intake, readFile, masks, detect } from "../core/intake";

export function Setup({
  fresh = false,
  current,
  done,
}: {
  fresh?: boolean;
  current: Design;
  done: (d: Design) => void;
}) {
  const [d, set] = useState(current),
    [kind, K] = useState<string>(current.type),
    [raw, R] = useState(""),
    [error, E] = useState(""),
    [page, P] = useState(0);
  const [focus, highlight] = useState("");
  const [detail, detailLevel] = useState(9);
  const [beforeTrace, restoreMasks] = useState<Design>();
  const [busy, working] = useState(false);
  const [uploaded, U] = useState(false),
    [previous, undoType] = useState<string[]>([]);
  const svg = d.pages[page];
  const [, , w, h] = (svg?.match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 1 1")
    .split(/[ ,]+/)
    .map(Number);
  const type =
    kind === "Auto-detect"
      ? guess(
          ...(d.pages[0]
            .match(/viewBox="([^"]+)"/)![1]
            .split(/[ ,]+/)
            .slice(2)
            .map(Number) as [number, number]),
        )
      : kind;
  function update(f: Field, a: Partial<Field>) {
    set({ ...d, fields: d.fields.map((x) => (x === f ? { ...x, ...a } : x)) });
  }
  async function run(fn: () => Promise<void>) {
    try {
      E("");
      working(true);
      await new Promise((resolve) => setTimeout(resolve, 20));
      await fn();
    } catch (err) {
      E(String(err).slice(0, 200));
    } finally {
      working(false);
    }
  }
  function load(x: Design) {
    restoreMasks(undefined);
    highlight("");
    P(0);
    U(true);
    undoType([]);
    set(x);
    K(x.type === "Other" ? "Auto-detect" : x.type);
  }
  function add(replace: boolean) {
    const palette = replace
      ? {
          "Identity sheet": [],
          "Teaser pairs": [],
          "Theme variants": [],
          "Replacement baseline": [],
        }
      : structuredClone(d.palette);
    if (raw.trim().startsWith("{") && raw.includes('"Identity sheet"')) {
      const input = schema.shape.palette.parse(JSON.parse(raw));
      for (const key of Object.keys(input) as (keyof typeof input)[])
        Object.assign(palette, { [key]: [...palette[key], ...input[key]] });
    } else {
      const rows: unknown[] = raw.trim().startsWith("[")
        ? JSON.parse(raw)
        : raw
            .split(/\n/)
            .filter((x) => x.trim())
            .flatMap<unknown>((x) => {
              const codes = x.match(/#?[a-f\d]{6}\b/gi) ?? [];
              if (!codes.length && /hex/i.test(x)) return [];
              if (!codes.length) throw Error("Expected six-digit hex");
              const name = x.split(codes[0]!)[0].replace(/[, ]+$/, "");
              const list = codes.map((v, i) => ({
                name:
                  (name || colorName("#" + v.replace("#", ""))) +
                  (name && codes.length > 1
                    ? ([" dark", " light", " accent"][i] ?? "")
                    : ""),
                hex: "#" + v.replace("#", "").toUpperCase(),
              }));
              return name && list.length > 1
                ? [{ name, dark: list[0], light: list[1], accent: list[2] }]
                : list;
            });
      for (const row of rows) {
        const c = color.safeParse(row);
        if (c.success) palette["Identity sheet"].push(c.data);
        else palette["Teaser pairs"].push(pairSchema.parse(row));
      }
    }
    set({
      ...d,
      palette,
      ...(replace
        ? {
            sourceColors: [],
            values: {},
            alternate: undefined,
            reference: undefined,
            history: [],
            saved: [],
            favorites: [],
          }
        : {}),
    });
    R("");
  }
  return (
    <>
      <h2>{fresh && !uploaded ? "New from upload" : "Design setup"}</h2>
      <div className="row">
        <label className="btn primary">
          <span role="status">{busy ? "Processing…" : "Open design"}</span>
          <input
            disabled={busy}
            hidden
            type="file"
            multiple
            accept=".pdf,.svg,.png,.jpg,.jpeg,.webp,.heic,.heif,.json,image/svg+xml,image/png,image/jpeg,image/webp,image/heic,image/heif,application/pdf,application/json"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (
                files.length > 100 ||
                files.reduce((sum, file) => sum + file.size, 0) >
                  32 * 1024 * 1024
              ) {
                E("Choose up to 100 pages and 32 MB per import.");
                return;
              }
              if (files.length > 1) {
                run(async () => {
                  if (!files.every((f) => /\.svg$/i.test(f.name)))
                    throw Error(
                      "Select one PDF or image, or multiple SVG pages",
                    );
                  load(
                    detect(
                      await Promise.all(files.map((f) => f.text())),
                      files[0].name,
                    ),
                  );
                });
                return;
              }
              const f = files[0];
              if (f)
                run(async () =>
                  load(
                    f.name.endsWith(".json")
                      ? prepare(validate(JSON.parse(await f.text())))
                      : await intake(f),
                  ),
                );
            }}
          />
        </label>
      </div>
      <p>
        One or more SVG pages, PDF, PNG, JPG, WebP, HEIC or project JSON ·
        processed on this device
      </p>
      {fresh && !uploaded ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          {(d.raster || d.layout || beforeTrace) && (
            <div className="row">
              <label>
                Color clusters{" "}
                <select
                  value={detail}
                  onChange={(e) => detailLevel(+e.target.value)}
                >
                  {[3, 5, 7, 9, 12, 16].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <button
                onClick={() =>
                  run(async () => {
                    const source = beforeTrace ?? d;
                    const url =
                      source.raster ??
                      new DOMParser()
                        .parseFromString(source.pages[0], "image/svg+xml")
                        .querySelector("image")!
                        .getAttribute("href")!;
                    const traced = await trace(url, d.title, detail);
                    restoreMasks(source);
                    set({ ...traced, palette: d.palette });
                  })
                }
              >
                Trace shapes
              </button>
              {beforeTrace && (
                <button
                  onClick={() => {
                    set(beforeTrace);
                    restoreMasks(undefined);
                  }}
                >
                  Restore masks
                </button>
              )}
            </div>
          )}
          {!d.layout && d.fields.some((x) => x.traced) && (
            <p>
              {d.fields.length} traced regions. Similar colors share a group.
              Clear or rename groups below to refine them.
            </p>
          )}
          <input
            aria-label="Title"
            value={d.title}
            onChange={(e) => set({ ...d, title: e.target.value })}
          />
          <select
            aria-label="Design type"
            value={kind}
            onChange={(e) => {
              undoType([...previous, kind]);
              K(e.target.value);
            }}
          >
            {["Auto-detect", ...types].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {previous.length > 0 && (
            <button
              onClick={() => {
                K(previous.at(-1)!);
                undoType(previous.slice(0, -1));
              }}
            >
              Undo type change
            </button>
          )}
          {svg && (
            <>
              <p>
                {kind === "Auto-detect" ? "Suggested type · " : ""}
                {type} · {w} × {h} · {d.pages.length}{" "}
                {type === "Business card" ? "side(s)" : "page(s)"}
              </p>
              {d.layout ? (
                <label>
                  {d.fields.length} elements · Tap the preview or choose a field
                  <select
                    aria-label="Preview detected field"
                    value={focus}
                    onChange={(e) => highlight(e.target.value)}
                  >
                    <option value="">Original layout</option>
                    {d.fields.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="row">
                  {d.pages.map((_, i) => (
                    <button key={i} onClick={() => P(i)}>
                      View {i + 1}
                    </button>
                  ))}
                </div>
              )}
              <div
                className={
                  d.layout
                    ? "proof layoutPreview"
                    : d.fields[0]?.traced
                      ? "proof contours"
                      : "proof"
                }
              >
                {d.layout && focus && (
                  <style>
                    {'.layoutPreview path[data-id="' +
                      focus +
                      '"]{fill:#cc2277;fill-opacity:.65;stroke:#962161;stroke-width:.4;vector-effect:non-scaling-stroke}'}
                  </style>
                )}
                <div
                  onClick={(e) => {
                    if (d.layout) {
                      const id = (e.target as Element).getAttribute("data-id");
                      if (id && d.fields.some((x) => x.id === id))
                        highlight(id);
                    }
                  }}
                  dangerouslySetInnerHTML={{ __html: render(d, page, {}) }}
                />
                {d.fields
                  .filter(
                    (f) => f.page === page && f.box && !f.repair && d.raster,
                  )
                  .map((f) => {
                    const [x, y, b, t] = f.box!;
                    return (
                      <div
                        key={f.id}
                        className="mask"
                        style={{
                          left: (x / w) * 100 + "%",
                          top: (y / h) * 100 + "%",
                          width: (b / w) * 100 + "%",
                          height: (t / h) * 100 + "%",
                        }}
                        onPointerDown={(e) =>
                          e.currentTarget.setPointerCapture(e.pointerId)
                        }
                        onPointerMove={(e) => {
                          if (!e.currentTarget.hasPointerCapture(e.pointerId))
                            return;
                          const r =
                            e.currentTarget.parentElement!.getBoundingClientRect();
                          update(f, {
                            box: [
                              Math.max(
                                0,
                                Math.min(
                                  w - b,
                                  ((e.clientX - r.x) * w) / r.width - b / 2,
                                ),
                              ),
                              Math.max(
                                0,
                                Math.min(
                                  h - t,
                                  ((e.clientY - r.y) * h) / r.height - t / 2,
                                ),
                              ),
                              b,
                              t,
                            ],
                          });
                        }}
                      >
                        {f.name}
                      </div>
                    );
                  })}
              </div>
            </>
          )}
          <details>
            <summary>
              Approved palettes · {d.palette["Identity sheet"].length}{" "}
              individual colors
            </summary>
            <textarea
              value={raw}
              placeholder="Hex, Name,#123456,#FFFFFF or JSON"
              onChange={(e) => R(e.target.value)}
            />
            <input
              type="file"
              accept=".csv,.txt,.json"
              onChange={async (e) => R(await e.target.files![0].text())}
            />
            <button onClick={() => run(async () => add(false))}>
              Add colors
            </button>
            <button onClick={() => run(async () => add(true))}>
              Replace & clear combos
            </button>
          </details>
          <label>
            Approved installed fonts
            <input
              value={d.fonts.join(",")}
              onChange={(e) => set({ ...d, fonts: e.target.value.split(",") })}
            />
          </label>
          <h3>Confirm fields</h3>
          <p>
            Select the layers to keep. Names are automatic. Matching group names
            link fields.
          </p>
          {d.fields
            .filter((f) => f.page === page)
            .map((f, i) => (
              <details key={f.id + i}>
                <summary>
                  <i style={{ background: f.fill ?? f.stroke }} /> {f.name} ·{" "}
                  {f.ignore ? "Ignored" : f.role} · {f.page + 1}{" "}
                  {f.fill && " · " + paintName(d, f.fill) + " " + f.fill}{" "}
                  {f.stroke &&
                    " · Outline " + paintName(d, f.stroke) + " " + f.stroke}
                </summary>
                {surfaceField(f) && (
                  <fieldset>
                    <legend>Approved materials</legend>
                    {finishNames.map((name) => (
                      <label key={name}>
                        <input
                          type="checkbox"
                          checked={f.finishes.includes(name)}
                          onChange={() =>
                            update(f, {
                              finishes: f.finishes.includes(name)
                                ? f.finishes.filter((x) => x !== name)
                                : [...f.finishes, name],
                            })
                          }
                        />
                        {name}
                      </label>
                    ))}
                  </fieldset>
                )}
                <input
                  aria-label="Field name"
                  value={f.name}
                  onChange={(e) => update(f, { name: e.target.value })}
                />
                <select
                  value={f.role}
                  onChange={(e) =>
                    update(f, { role: e.target.value as Field["role"] })
                  }
                >
                  {roles.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                {f.font &&
                  Array.from(
                    new DOMParser()
                      .parseFromString(d.pages[f.page], "image/svg+xml")
                      .querySelectorAll('text[data-id="' + f.id + '"]'),
                  ).map((node, num) =>
                    node.children.length ? null : (
                      <label key={num}>
                        Original live text
                        <input
                          value={node.textContent ?? ""}
                          onChange={(e) => {
                            const doc = new DOMParser().parseFromString(
                              d.pages[f.page],
                              "image/svg+xml",
                            );
                            doc.querySelectorAll(
                              'text[data-id="' + f.id + '"]',
                            )[num].textContent = e.target.value;
                            set({
                              ...d,
                              pages: d.pages.map((s, i) =>
                                i === f.page
                                  ? doc.documentElement.outerHTML
                                  : s,
                              ),
                            });
                          }}
                        />
                      </label>
                    ),
                  )}
                <input
                  placeholder="Group name"
                  value={f.group ?? ""}
                  onChange={(e) => update(f, { group: e.target.value })}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={!!f.ignore}
                    onChange={() => update(f, { ignore: !f.ignore })}
                  />
                  Ignore
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!f.large}
                    onChange={() => update(f, { large: !f.large })}
                  />
                  Large text
                </label>
                {d.raster &&
                  f.box &&
                  !f.repair &&
                  f.box.map((n, j) => (
                    <label key={j}>
                      {["X", "Y", "Width", "Height"][j]}
                      <input
                        type="number"
                        value={Math.round(n)}
                        onChange={(e) => {
                          const box = [...f.box!] as Field["box"];
                          box![j] = +e.target.value;
                          update(f, { box });
                        }}
                      />
                    </label>
                  ))}
                <label>
                  Approved opacity steps
                  <input
                    defaultValue={f.steps.join(",")}
                    onBlur={(e) =>
                      update(f, {
                        steps: e.target.value.split(",").map(Number),
                      })
                    }
                  />
                </label>
                <label>
                  Approved hex subset (blank for all)
                  <input
                    defaultValue={f.allowed?.join(",")}
                    onBlur={(e) =>
                      update(f, {
                        allowed: e.target.value
                          ? e.target.value
                              .split(",")
                              .map((x) => x.trim().toUpperCase())
                          : undefined,
                      })
                    }
                  />
                </label>
                <label>
                  Add object variant
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file)
                        run(async () =>
                          update(f, {
                            variants: [
                              ...f.variants,
                              { name: file.name, url: await readFile(file) },
                            ],
                          }),
                        );
                    }}
                  />
                </label>
              </details>
            ))}
          <footer>
            {error && <p role="alert">{error}</p>}
            <button
              className="primary"
              disabled={!d.fields.some((f) => !f.ignore)}
              onClick={() =>
                run(async () => {
                  const next = d.raster ? await masks(d, d.raster) : d;
                  const target =
                    d.fields.find(
                      (f) => d.layout && !f.ignore && f.id === focus,
                    ) ??
                    d.fields.find((f) => !f.ignore && f.id === d.target) ??
                    d.fields.find((f) => !f.ignore)!;
                  const result = prepare(
                    validate({
                      ...next,
                      type,
                      target: target.id,
                      fonts: d.fonts.map((x) => x.trim()).filter(Boolean),
                      fields: d.fields.map((f) => ({
                        ...f,
                        name: f.name.replace(/^Artwork /, type + " "),
                      })),
                    }),
                  );
                  if (uploaded)
                    try {
                      await remember(result);
                    } catch {
                      alert(
                        "My Uploads storage unavailable. Export project JSON to keep a copy.",
                      );
                    }
                  done(result);
                })
              }
            >
              Confirm {type} & fields
            </button>
          </footer>
        </>
      )}
    </>
  );
}
