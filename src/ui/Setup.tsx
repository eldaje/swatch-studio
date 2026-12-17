import { finishNames } from "../core/model";
import { useState } from "react";
import {
  card,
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
import letter from "../../public/samples/letterhead.svg?raw";
export function Setup({
  current,
  done,
}: {
  current: Design;
  done: (d: Design) => void;
}) {
  const [d, set] = useState(current),
    [kind, K] = useState<string>(current.type),
    [raw, R] = useState(""),
    [error, E] = useState(""),
    [page, P] = useState(0);
  const svg = d.pages[page];
  const [, , w, h] = (svg?.match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 1 1")
    .split(/[ ,]+/)
    .map(Number);
  const type = kind === "Auto-detect" ? guess(w, h) : kind;
  function update(f: Field, a: Partial<Field>) {
    set({ ...d, fields: d.fields.map((x) => (x === f ? { ...x, ...a } : x)) });
  }
  async function run(fn: () => Promise<void>) {
    try {
      E("");
      await fn();
    } catch (err) {
      E(String(err).slice(0, 200));
    }
  }
  function load(x: Design) {
    P(0);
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
                  (name || v) +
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
            values: {},
            alternate: undefined,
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
      <h2>Design setup</h2>
      <div className="row">
        <label className="btn primary">
          Open design
          <input
            hidden
            type="file"
            multiple
            accept=".pdf,.svg,.png,.jpg,.jpeg,.json"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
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
        <button onClick={() => load(card())}>Lofty card</button>
        <button onClick={() => load(detect([letter], "Northline"))}>
          Letterhead
        </button>
      </div>
      <p>
        One or more SVG pages, PDF, PNG, JPG or project JSON · processed on this
        device
      </p>
      <input
        aria-label="Title"
        value={d.title}
        onChange={(e) => set({ ...d, title: e.target.value })}
      />
      <select
        aria-label="Design type"
        value={kind}
        onChange={(e) => K(e.target.value)}
      >
        {["Auto-detect", ...types].map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
      {svg && (
        <>
          <p>
            {kind === "Auto-detect" ? "Suggested type · " : ""}
            {type} · {w} × {h} · {d.pages.length}{" "}
            {type === "Business card" ? "side(s)" : "page(s)"}
          </p>
          <div className="row">
            {d.pages.map((_, i) => (
              <button key={i} onClick={() => P(i)}>
                View {i + 1}
              </button>
            ))}
          </div>
          <div className="proof">
            <div dangerouslySetInnerHTML={{ __html: render(d, page, {}) }} />
            {d.fields
              .filter((f) => f.page === page && f.box)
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
          Approved palettes · {d.palette["Identity sheet"].length} individual
          colors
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
        <button onClick={() => run(async () => add(false))}>Add colors</button>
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
        Matching group names link fields. Outlines and raster lettering stay
        color-only. Font changes require live text.
      </p>
      {d.fields.map((f, i) => (
        <details key={f.id + i}>
          <summary>
            <i style={{ background: f.fill ?? f.stroke }} /> {f.name} ·{" "}
            {f.ignore ? "Ignored" : f.role} · {f.page + 1}
          </summary>
          {f.role === "background" && f.fill && !f.box && (
            <fieldset>
              <legend>Approved finishes</legend>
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
                      doc.querySelectorAll('text[data-id="' + f.id + '"]')[
                        num
                      ].textContent = e.target.value;
                      set({
                        ...d,
                        pages: d.pages.map((s, i) =>
                          i === f.page ? doc.documentElement.outerHTML : s,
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
          {f.box &&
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
                update(f, { steps: e.target.value.split(",").map(Number) })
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
                d.fields.find((f) => !f.ignore && f.id === d.target) ??
                d.fields.find((f) => !f.ignore)!;
              done(
                prepare(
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
                ),
              );
            })
          }
        >
          Confirm {type} & fields
        </button>
      </footer>
    </>
  );
}
