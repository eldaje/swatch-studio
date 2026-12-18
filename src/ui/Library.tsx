import { Connections } from "./Connections";
import { snapshots, removeSnapshot, type Sheet } from "../core/uploads";
import { overlay } from "../core/markup";
import {
  Switcher,
  switchTheme,
  fontNotices,
  type Theme,
  type Part,
  currentTheme,
} from "./Theme";
import { Samples } from "./Samples";
import notices from "../core/notices.txt?raw";
import { recent, forget, reopen } from "../core/uploads";
import { colorName, paintName } from "../core/paint";
import { useState, useEffect } from "react";
import { colors, type Design, type Values } from "../core/model";
import { projectID, projects } from "../core/storage";
import { versionTitle, readCSV } from "../core/library";
import { render, download } from "../core/art";
import { Templates } from "./Templates";
import {
  History,
  WandSparkles,
  Folder,
  PanelsTopLeft,
  Settings,
  FileSpreadsheet,
  Settings2,
  Download,
} from "lucide-react";
export const sections = [
  "History",
  "Gallery",
  "Templates",
  "Settings",
  "Import colors",
  "My Uploads",
];
export function Library({
  d,
  section,
  navigate,
  open,
  change,

  owner,
  theme,
  style,
  update,
}: {
  d: Design;
  section: string;
  navigate: (s: string) => void;
  open: (x: Design) => void;
  change: (v: Values) => void;

  owner: boolean;
  theme: Theme;
  style: (t: Theme) => void;
  update: (x: Design) => void;
}) {
  const [sheets, list] = useState<Sheet[]>([]);
  useEffect(() => {
    if (section === "Gallery")
      snapshots()
        .then(list)
        .catch(() => N("Library unavailable"));
  }, [section]);
  const [raw, R] = useState(""),
    [note, N] = useState(""),
    [part, P] = useState<Part>("Canvas");
  const [collection] = useState(() => projects(d));
  const [uploads, refresh] = useState<Awaited<ReturnType<typeof recent>>>([]);
  useEffect(() => {
    if (section === "My Uploads")
      recent()
        .then(refresh)
        .catch(() => N("Device storage unavailable"));
  }, [section]);
  const palette = [...new Map(colors(d).map((c) => [c.hex, c])).values()];
  const entries = collection.flatMap((x) =>
    [
      ...(section === "Gallery"
        ? [
            { name: "Current · " + x.active, values: x.values },
            ...(x.alternate
              ? [
                  {
                    name: "Draft " + (x.active === "A" ? "B" : "A"),
                    values: x.alternate,
                  },
                ]
              : []),
          ]
        : []),
      ...x.saved,
    ].map((s) => ({ ...s, x })),
  );
  function restore(x: Design, v: Values) {
    if (x === d) {
      change(v);
      navigate("");
    } else open({ ...x, values: v });
  }
  return (
    <>
      {section !== "Settings" && (
        <h2>{section === "Gallery" ? "Library" : section}</h2>
      )}
      {section === "Menu" && (
        <div className="menuGrid">
          {owner && (
            <button onClick={() => navigate("setup")}>
              <Settings2 />
              Setup
            </button>
          )}
          <button onClick={() => navigate("export")}>
            <Download />
            Export
          </button>
          {owner && (
            <button onClick={() => navigate("repair")}>
              <WandSparkles />
              Field repair
            </button>
          )}
          {sections.map((s, i) => {
            const Icon = [
              History,
              Folder,

              PanelsTopLeft,
              Settings,
              FileSpreadsheet,
              Folder,
            ][i];
            return !owner && [2, 4, 5].includes(i) ? null : (
              <button key={s} onClick={() => navigate(s)}>
                <Icon />
                {s === "Gallery" ? "Library" : s}
              </button>
            );
          })}
        </div>
      )}
      {section === "My Uploads" && owner && (
        <>
          <p>
            Original imports on this device. Edited versions are in Library.
          </p>
          <button onClick={() => navigate("setup")}>Open design</button>
          {!uploads.length && (
            <p>{note || "Your confirmed uploads will appear here."}</p>
          )}
          {uploads.map((u) => (
            <div className="row upload" key={u.id}>
              <button onClick={() => open(reopen(u))}>
                {u.title} · {u.design.type} · {u.design.pages.length} pages
              </button>
              <button
                aria-label={"Remove " + u.title}
                onClick={async () => {
                  if (confirm("Remove this upload from this device?")) {
                    await forget(u.id);
                    refresh(await recent());
                  }
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </>
      )}
      {section === "History" && (
        <>
          <p>
            {d.title} · Tap a change to restore it in draft {d.active}.
          </p>
          {!d.history.length && <p>Changes will appear here.</p>}
          {d.history.map((item, i) => (
            <button
              className="logEntry"
              key={i}
              onClick={() => restore(d, item.values)}
            >
              <code>{versionTitle(d, item.values)}</code>
              <span>{item.label}</span>
              <small>
                {item.draft} ·{" "}
                {new Date(item.time).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </small>
            </button>
          ))}
        </>
      )}
      {section === "Gallery" && (
        <>
          {sheets.length > 0 && (
            <>
              <h3>Editable projects</h3>
              <div className={section === "Gallery" ? "tiles" : "saves"}>
                {sheets.map((sheet, i) => {
                  try {
                    const x = reopen(sheet);
                    return (
                      <div key={sheet.id}>
                        <button
                          style={{ width: "100%" }}
                          onClick={() => open(x)}
                        >
                          {section === "Gallery" && (
                            <div className="proofs">
                              <div
                                dangerouslySetInnerHTML={{
                                  __html: overlay(
                                    render(
                                      x,
                                      sheet.page,
                                      x.values,
                                      "sheet" + i,
                                    ),
                                    x,
                                    sheet.page,
                                  ),
                                }}
                              />
                            </div>
                          )}
                          {sheet.title}
                        </button>
                        <button
                          onClick={async () => {
                            if (confirm("Delete this library copy?"))
                              try {
                                await removeSnapshot(sheet.id);
                                list(await snapshots());
                              } catch {
                                N("Delete failed");
                              }
                          }}
                        >
                          Delete copy
                        </button>
                      </div>
                    );
                  } catch {
                    return <p key={sheet.id}>Cannot open {sheet.title}</p>;
                  }
                })}
              </div>
              <h3>Versions</h3>
            </>
          )}
          {!entries.length && <p>Your named versions will appear here.</p>}
          <div className={section === "Gallery" ? "tiles" : "saves"}>
            {entries.map(({ name, x, values }, i) => (
              <button key={i} onClick={() => restore(x, values)}>
                {section === "Gallery" && (
                  <div className="proofs">
                    {x.pages.map((_, j) => (
                      <div
                        key={j}
                        dangerouslySetInnerHTML={{
                          __html: render(x, j, values, "g" + i + "p" + j),
                        }}
                      />
                    ))}
                  </div>
                )}
                <span>{name}</span>
                <small>{x.title}</small>
                <code>{versionTitle(x, values)}</code>
              </button>
            ))}
          </div>
        </>
      )}
      {section === "Templates" && owner && (
        <Templates
          open={(x) =>
            open(
              collection.find((a) => projectID(a) === projectID(x)) ?? {
                ...x,
                palette: d.palette,
                fonts: d.fonts,
              },
            )
          }
        />
      )}
      {section === "Settings" && (
        <>
          {owner && <Connections />}
          <label className="reach">
            <input
              type="checkbox"
              checked={!!theme.left}
              onChange={() => style({ ...theme, left: !theme.left })}
            />{" "}
            Left-handed controls
          </label>
          <Switcher theme={theme} change={style} />
          {owner && <Samples open={open} />}
          <b className="settingsTitle">Workspace colors</b>
          <div className="row themeTabs">
            {(["Workspace", "Canvas", "Accent", "Highlight"] as const).map(
              (k) => (
                <button
                  key={k}
                  className={part === k ? "on" : ""}
                  onClick={() => P(k)}
                >
                  {k}
                </button>
              ),
            )}
          </div>
          <h3>
            <i
              style={{
                background: theme[part] ?? "var(--" + part.toLowerCase() + ")",
              }}
            />{" "}
            {(currentTheme(theme).id === "custom" || part !== "Canvas") &&
            theme[part]
              ? paintName(d, theme[part]!) + " " + theme[part]
              : "Default"}
          </h3>
          {part === "Canvas" && currentTheme(theme).id !== "custom" && (
            <p>Choosing a canvas color switches to Custom workspace.</p>
          )}
          <div className="colors siteColors">
            {palette.map(({ name, hex }, i) => (
              <button
                key={i}
                aria-label={colorName(hex, name)}
                title={colorName(hex, name) + " " + hex}
                style={{ background: hex }}
                className={theme[part] === hex ? "chosen" : ""}
                onClick={() =>
                  style({
                    ...(part === "Canvas" && currentTheme(theme).id !== "custom"
                      ? {
                          ...switchTheme(theme, "custom"),
                          Highlight:
                            theme.Highlight ?? theme.saved?.custom?.Highlight,
                        }
                      : theme),
                    skin: part === "Canvas" ? "custom" : currentTheme(theme).id,
                    [part]: hex,
                  })
                }
              />
            ))}
          </div>
          <button onClick={() => style({})}>Reset workspace</button>

          <details>
            <summary>Component licenses</summary>
            <pre style={{ whiteSpace: "pre-wrap" }}>
              {notices}
              {"\n"}
              {fontNotices}
            </pre>
          </details>
        </>
      )}
      {section === "Import colors" && owner && (
        <>
          <p>
            Upload a two-column CSV or paste rows. The header is optional.
            Duplicate hex codes are skipped.
          </p>
          <button
            onClick={() =>
              download(
                "colors.csv",
                "Color Name,Hex Code\\nPine,#1A3628\\nCream,#E6DEC3".replaceAll(
                  "\\n",
                  "\n",
                ),
              )
            }
          >
            Sample CSV
          </button>
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label="CSV file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                R(await f.text());
                N("");
              }
            }}
          />
          <textarea
            rows={6}
            aria-label="CSV rows"
            placeholder={"Color Name,Hex Code\nPlum,#412338"}
            value={raw}
            onChange={(e) => {
              R(e.target.value);
              N("");
            }}
          />
          <button
            className="primary"
            onClick={() => {
              try {
                const batch = readCSV(raw).filter(
                  (c) => !palette.some((x) => x.hex.toUpperCase() === c.hex),
                );
                update({
                  ...d,
                  palette: {
                    ...d.palette,
                    "Identity sheet": [
                      ...d.palette["Identity sheet"],
                      ...batch,
                    ],
                  },
                });
                N(batch.length + " colors added to " + d.title);
                R("");
              } catch (e) {
                N(String(e));
              }
            }}
          >
            Import CSV
          </button>
          <p role="status">{note}</p>
        </>
      )}
    </>
  );
}
