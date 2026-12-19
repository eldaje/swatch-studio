import { Hold } from "./Hold";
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
import { useState, useEffect, useMemo, useRef } from "react";
import { colors, type Design, type Values } from "../core/model";
import { themeKey, projectID, projects } from "../core/storage";
import { versionTitle, readCSV } from "../core/library";
import { render, download } from "../core/art";
import { Templates } from "./Templates";
import {
  Copy,
  Columns2,
  Clock,
  Heart,
  Upload,
  Check,
  Trash2,
  Folder,
  PanelsTopLeft,
  Settings,
  Download,
} from "lucide-react";
function Thumbnail({
  x,
  page,
  values,
  index,
}: {
  x: Design;
  page: number;
  values: Values;
  index: number;
}) {
  const node = useRef<HTMLSpanElement>(null);
  const [show, set] = useState(false);
  useEffect(() => {
    if (!node.current) return;
    if (!window.IntersectionObserver) {
      set(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => set(entry.isIntersecting),
      { root: node.current.closest("[role=dialog]"), rootMargin: "140px" },
    );
    observer.observe(node.current);
    return () => observer.disconnect();
  }, []);
  const html = useMemo(
    () =>
      show ? overlay(render(x, page, values, "thumb" + index), x, page) : "",
    [show, x, page, values, index],
  );
  return (
    <span
      className="thumbArt"
      ref={node}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
export const sections = [
  "History",
  "Gallery",
  "Templates",
  "Settings",
  "Import colors",
];
export function Library({
  activePage,
  d,
  compare,
  section,
  navigate,
  open,
  change,

  owner,
  theme,
  style,
  update,
}: {
  activePage: number;
  d: Design;
  compare: (v: Values) => void;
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
  const collection = useMemo(
    () => (["Gallery", "Templates"].includes(section) ? projects(d) : []),
    [d, section],
  );
  const [uploads, refresh] = useState<Awaited<ReturnType<typeof recent>>>([]);
  useEffect(() => {
    if (section === "Gallery" && owner)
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
  const prefs = theme.prefs ?? {};
  const setPrefs = (patch: typeof prefs) =>
    style({
      ...theme,
      skin: currentTheme(theme).id,
      prefs: { ...prefs, ...patch },
    });
  const modes = prefs.modes ?? [
    "Design presets",
    "Texture Explorer",
    "Remix",
    "Compare",
    "Markup",
  ];
  const [filter, F] = useState("Recent"),
    [query, search] = useState(""),
    [chosen, select] = useState("");
  const [stars, star] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(themeKey + ".stars") ?? "[]",
      );
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  function favorite(id: string) {
    const next = stars.includes(id)
      ? stars.filter((x) => x !== id)
      : [...stars, id];
    star(next);
    try {
      localStorage.setItem(themeKey + ".stars", JSON.stringify(next));
    } catch {
      N("Favorites unavailable after reload");
    }
  }
  function option(
    key: Exclude<keyof typeof prefs, "modes" | "snapLevel" | "gridCount">,
    name: string,
  ) {
    return (
      <label className="reach">
        <input
          type="checkbox"
          checked={prefs[key] ?? key === "fullStart"}
          onChange={(e) => setPrefs({ [key]: e.target.checked })}
        />
        {name}
      </label>
    );
  }
  const [order, sort] = useState("Default");
  const items = useMemo(
    () =>
      section !== "Gallery"
        ? []
        : [
            ...[...sheets, ...uploads]
              .sort((a, b) => b.when - a.when)
              .flatMap((entry) => {
                try {
                  const x = reopen(entry),
                    sheet = "page" in entry;
                  const page = sheet ? Number(entry.page) : 0;
                  return [
                    {
                      id: (sheet ? "sheet" : "upload") + entry.id,
                      kind: sheet ? "Projects" : "My Uploads",
                      name: entry.title,
                      x,
                      values: x.values,
                      page,
                      run: () => open(x),
                      remove: async () => {
                        try {
                          if (sheet) {
                            await removeSnapshot(entry.id);
                            list(await snapshots());
                          } else {
                            await forget(entry.id);
                            refresh(await recent());
                          }
                          select("");
                        } catch {
                          N("Delete failed");
                        }
                      },
                    },
                  ];
                } catch {
                  return [];
                }
              }),
            ...entries.map(({ name, x, values }) => ({
              id: projectID(x) + name + versionTitle(x, values),
              kind: "Versions",
              name,
              x,
              values,
              page: x === d ? activePage : 0,
              run: () => restore(x, values),
              remove:
                x === d && d.saved.some((v) => v.values === values)
                  ? () => {
                      {
                        update({
                          ...d,
                          saved: d.saved.filter((v) => v.values !== values),
                        });
                        select("");
                      }
                    }
                  : undefined,
            })),
          ],
    [section, d, activePage, sheets, uploads],
  );
  const gallery = items.filter(
    (t) =>
      (filter === "Recent" ||
        filter === t.kind ||
        (filter === "Favorites" && stars.includes(t.id))) &&
      (t.name + " " + t.x.title).toLowerCase().includes(query.toLowerCase()),
  );
  if (order === "Name")
    gallery.sort(
      (a, b) =>
        a.x.title.localeCompare(b.x.title) || a.name.localeCompare(b.name),
    );
  return (
    <>
      {section === "Menu" && (
        <div className="dock">
          {(
            [
              ["Settings", Settings],
              ["Gallery", Folder],
              ["Templates", PanelsTopLeft],
              ["export", Download],
            ] as const
          ).map(([key, Icon]) => {
            const name =
              key === "Gallery" ? "Library" : key === "export" ? "Export" : key;
            return key === "Templates" && !owner ? null : (
              <button
                key={key}
                title={name}
                aria-label={name}
                onClick={() => navigate(key)}
              >
                <Icon />
              </button>
            );
          })}
        </div>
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
          <div className="dock filters">
            {(
              [
                ["Recent", Clock],
                ["Favorites", Heart],
                ["Projects", Folder],
                ["Versions", Copy],
                ["My Uploads", Upload],
              ] as const
            ).map(([key, Icon]) =>
              key === "My Uploads" && !owner ? null : (
                <button
                  key={key}
                  title={key}
                  aria-pressed={filter === key}
                  onClick={() => {
                    F(key);
                    select("");
                  }}
                >
                  <Icon />
                </button>
              ),
            )}
          </div>
          <div className="librarySearch">
            <input
              type="search"
              aria-label="Search library"
              placeholder={"Search · " + filter}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Sort library"
              value={order}
              onChange={(e) => sort(e.target.value)}
            >
              <option>Default</option>
              <option>Name</option>
            </select>
          </div>
          {note && <p role="status">{note}</p>}
          {!gallery.length && <p>No matching items in {filter}.</p>}
          <div className="tiles shelf">
            {gallery.map(({ id, x, page, values, name, run, remove }, i) => (
              <div className="shelfItem" key={id + i}>
                <button
                  title={name}
                  aria-label={name}
                  aria-expanded={chosen === id + i}
                  onClick={() => select(chosen === id + i ? "" : id + i)}
                >
                  <Thumbnail x={x} page={page} values={values} index={i} />
                  <span>{name}</span>
                </button>
                {chosen === id + i && (
                  <div className="shelfDetails">
                    <b>
                      {x.title} · {name}
                    </b>
                    <small>
                      {x.type} · {x.pages.length} view(s) ·{" "}
                      {versionTitle(x, values)}
                    </small>
                    <div className="dock">
                      <button className="primary" onClick={run}>
                        Open
                      </button>
                      <button
                        title="Favorite item"
                        aria-pressed={stars.includes(id)}
                        onClick={() => favorite(id)}
                      >
                        <Heart />
                      </button>
                      {x === d && values !== d.values && (
                        <button
                          title="Compare with current"
                          onClick={() => compare(values)}
                        >
                          <Columns2 />
                        </button>
                      )}
                      {owner && (
                        <button
                          title="Duplicate project"
                          onClick={() => {
                            const title = prompt(
                              "Project name",
                              x.title + " copy",
                            )?.trim();
                            if (!title) return;
                            if (
                              collection.some(
                                (project) => project.title === title,
                              )
                            ) {
                              N("Choose an unused name.");
                              return;
                            }
                            open({ ...x, values, title, history: [] });
                          }}
                        >
                          <Copy />
                        </button>
                      )}
                      {remove && (
                        <Hold label="Remove copy" run={remove}>
                          <Trash2 />
                        </Hold>
                      )}
                    </div>
                  </div>
                )}
              </div>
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
          <details>
            <summary>Layout and interaction</summary>
            <label className="reach">
              <input
                type="checkbox"
                checked={!!theme.left}
                onChange={() =>
                  style({
                    ...theme,
                    skin: currentTheme(theme).id,
                    left: !theme.left,
                  })
                }
              />{" "}
              Left-handed controls
            </label>
            {option("roomy", "Comfortable spacing")}
            {option("fullStart", "Start in full screen on phones")}
            {option("bottom", "Bottom header on phones")}
            <label className="reach">
              Snap sensitivity
              <select
                aria-label="Snap sensitivity"
                value={prefs.snapLevel ?? 2}
                onChange={(e) => setPrefs({ snapLevel: +e.target.value })}
              >
                <option value="1">Fine</option>
                <option value="2">Standard</option>
                <option value="3">Strong</option>
              </select>
            </label>
            {option("free", "Start with snapping off")}
            {option("guidesOff", "Hide alignment grid")}
            {option("swipeOff", "Disable swipe to swap")}
          </details>
          <details>
            <summary>Projects</summary>
            {option("delay", "Wait 400 ms after edits to autosave")}
            {option("confirmRestore", "Confirm before restoring defaults")}
          </details>
          <details>
            <summary>Modes</summary>
            {option("combo", "Start new projects in Combo")}
            {[
              "Design presets",
              "Texture Explorer",
              "Remix",
              "Compare",
              "Markup",
            ].map((mode) => (
              <div key={mode} className="row">
                <label className="reach">
                  <input
                    type="checkbox"
                    checked={modes.includes(mode)}
                    onChange={() =>
                      setPrefs({
                        modes: modes.includes(mode)
                          ? modes.filter((x) => x !== mode)
                          : [...modes, mode],
                      })
                    }
                  />
                  {mode}
                </label>
                <button
                  disabled={!modes.includes(mode) || modes[0] === mode}
                  title={"Move first · " + mode}
                  onClick={() =>
                    setPrefs({
                      modes: [mode, ...modes.filter((x) => x !== mode)],
                    })
                  }
                >
                  ↑
                </button>
              </div>
            ))}
          </details>
          {owner && (
            <details>
              <summary>Imports</summary>
              <button onClick={() => navigate("upload")}>Import design</button>
              <button onClick={() => navigate("Import colors")}>
                Import colors
              </button>
            </details>
          )}
          <button className="historyLink" onClick={() => navigate("History")}>
            History
          </button>
          {owner && <Connections />}
          <Switcher theme={theme} change={style} />
          {owner && <Samples open={open} />}
          <details>
            <summary>Workspace colors</summary>
            <div className="row themeTabs">
              {(["Workspace", "Canvas", "Accent", "Highlight"] as const).map(
                (k) => (
                  <button
                    key={k}
                    title={k}
                    aria-label={k}
                    aria-pressed={part === k}
                    style={{ background: "var(--" + k.toLowerCase() + ")" }}
                    onClick={() => P(k)}
                  >
                    {part === k && <Check />}
                  </button>
                ),
              )}
            </div>
            <h3>
              {part} ·
              <i
                style={{
                  background:
                    theme[part] ?? "var(--" + part.toLowerCase() + ")",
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
                      ...(part === "Canvas" &&
                      currentTheme(theme).id !== "custom"
                        ? {
                            ...switchTheme(theme, "custom"),
                            Highlight:
                              theme.Highlight ?? theme.saved?.custom?.Highlight,
                          }
                        : theme),
                      skin:
                        part === "Canvas" ? "custom" : currentTheme(theme).id,
                      [part]: hex,
                    })
                  }
                />
              ))}
            </div>
            <button onClick={() => style({ ...theme, [part]: undefined })}>
              Reset {part.toLowerCase()}
            </button>
            <button
              onClick={() => style({ skin: "chron", prefs, left: theme.left })}
            >
              Reset appearance
            </button>
          </details>
          <details>
            <summary>Information</summary>
            <p>Swatch Studio · v19.10 · Build 19.10 · 19 Dec 2026</p>

            <details>
              <summary>Component licenses</summary>
              <pre style={{ whiteSpace: "pre-wrap" }}>
                {notices}
                {"\n"}
                {fontNotices}
              </pre>
            </details>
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
