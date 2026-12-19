import { Hold } from "./Hold";
import { Wipe } from "./Wipe";
import { movable } from "../core/geometry";
import { ToolHints } from "./ToolHints";
import { nearby } from "../core/precision";
import { Markup } from "./Markup";
import { overlay } from "../core/markup";
import { Repair } from "./Repair";
import { DesignPresets } from "./DesignPresets";
import { currentTheme, type Theme } from "./Theme";
import { Regions } from "./Regions";
import { Blend } from "./Blend";
import { neighbors, touching } from "../core/contact";
import { SideInks } from "./SideInks";
import { Objects } from "./Objects";
import { sideInks, paintName, reversePair, transfer } from "../core/paint";
import { ExportPanel } from "./ExportPanel";
import { Textures } from "./Textures";

import { Layers2 } from "lucide-react";
import { Explorer } from "./Explorer";
import type { Design } from "../core/model";
import {
  House,
  ChevronDown,
  ChevronUp,
  Menu,
  MousePointer2,
  WandSparkles,
  Blend as Invert,
  Copy,
  Grid2X2,
  ArrowLeft,
  FolderOpen,
  PaintBucket,
  Dices,
} from "lucide-react";
import { Library, sections } from "./Library";
import { themeKey, archive, projectID } from "../core/storage";
import { record } from "../core/library";
import { contrast } from "../core/model";
import { Zoom } from "./Zoom";
import { useState, useMemo, useEffect, useRef } from "react";
import {
  SwatchBook,
  Download,
  Plus,
  Move,
  ListFilter,
  Pencil,
  Layers,
  Heart,
  ChevronLeft,
  ChevronRight,
  Undo2,
  Redo2,
  RotateCcw,
  Shuffle,
  Lock,
  LockOpen,
  X,
  Check,
  Columns2,
  Bookmark,
} from "lucide-react";
import {
  originalPaint,
  canSwitch,
  validate,
  card,
  group,
  options,
  apply,
  props,
  swap,
  pairs,
  ratio,
  type Prop,
  type Values,
  type Field,
} from "../core/model";
import { prepare, render, download } from "../core/art";
import { localStore } from "../core/storage";
import { Setup } from "./Setup";
import custom from "../configs/client.json";
function start() {
  const data =
    localStore.read() ?? ("version" in custom ? validate(custom) : card());
  return data.pages.length ? prepare(data) : card();
}
const properties = (f: Field) =>
  props.filter(
    (p) =>
      p === "opacity" ||
      p === "object" ||
      (p === "inner" || p === "center" ? f.id === "ring" : f[p]),
  );
type Action = { project: Design } | { values: Values };
function Studio() {
  const [paletteGroup, filterGroup] = useState("All");
  const [near, contact] = useState<Field[]>([]);
  const [d, set] = useState(start),
    [combo, C] = useState(false),
    [modal, M] = useState(""),
    [wipe, setWipe] = useState(false),
    [prop, S] = useState<Prop>("fill"),
    [hide, H] = useState(false),
    [fav, F] = useState(false),
    [pair, A] = useState(0),
    [mode, show] = useState(""),
    [notice, say] = useState(""),
    [past, B] = useState<Action[]>([]),
    [future, N] = useState<Action[]>([]),
    [stored, T] = useState(true),
    [selected, Q] = useState<number[]>([]),
    [includeCurrent, showCurrent] = useState(true),
    [comparePage, showPage] = useState(0);
  const [theme, style] = useState<Theme>(() => {
    try {
      return JSON.parse(localStorage.getItem(themeKey) ?? "{}") ?? {};
    } catch {
      return {};
    }
  });
  const owner = !("version" in custom && "target" in custom && custom.target);
  useEffect(() => {
    try {
      localStorage.setItem(themeKey, JSON.stringify(theme));
    } catch {
      T(false);
    }
    const skin = currentTheme(theme).id;
    document.documentElement.dataset.skin = skin;
    const root = document.documentElement.style;
    for (const key of ["Workspace", "Canvas", "Accent", "Highlight"] as const) {
      const value =
          skin !== "custom" && key === "Canvas" ? undefined : theme[key],
        name = "--" + key.toLowerCase();
      if (value && /^#[0-9A-F]{6}$/i.test(value)) {
        root.setProperty(name, value);
        root.setProperty(
          name + "-ink",
          contrast(value, "#FFFFFF") >= 4.5 ? "white" : "#171521",
        );
      } else {
        root.removeProperty(name);
        root.removeProperty(name + "-ink");
      }
    }
  }, [theme]);
  function openProject(x: Design) {
    setStack([]);
    pickObject(false);
    filterGroup("All");
    if (
      projectID(d) !== projectID(x) &&
      !archive(d) &&
      !confirm("Storage is full. Continue without archiving this draft?")
    )
      return;
    outlineView(false);
    set(x);
    S("fill");
    B([{ project: d }]);
    say("");
    arrange([]);
    show("");
    N([]);
    Q([]);
    A(0);
    H(false);
    F(false);
    M("");
  }
  const [versionName, rename] = useState("");
  const [saveError, failSave] = useState("");
  function save() {
    rename(d.title + " · " + new Date().toLocaleDateString());
    failSave("");
    M("save");
  }
  function saveDraft(device: boolean) {
    const name = versionName.trim();
    if (!name) return;
    const next = { ...d, saved: [...d.saved, { name, values: d.values }] };
    if (device) {
      download(
        name.replace(/[^a-zA-Z0-9_. -]+/g, "-") + ".json",
        JSON.stringify(next),
      );
    } else {
      if (!localStore.write(next)) {
        failSave("Device storage is full. Save a copy to your device instead.");
        return;
      }
      set(next);
      say(name + " saved to library.");
    }
    M("");
  }
  const f = d.fields.find((x) => x.id === d.target)!,
    page = f.page,
    fields = d.fields.filter((x) => !x.ignore && x.page === page);
  const p = properties(f).includes(prop) ? prop : properties(f)[0];
  const paint =
    p === "fill" || p === "stroke" || p === "inner" || p === "center";
  const badge = f.id === "ring";
  const label = (key: Prop) =>
    badge
      ? ((
          {
            fill: "Ring",
            stroke: "Outer border",
            inner: "Inner border",
            center: "Center",
          } as Partial<Record<Prop, string>>
        )[key] ?? key)
      : key === "stroke"
        ? "Outline"
        : key;
  const hiddenEdge = p === "inner" && !d.values.ring?.inner;
  function removeEdge() {
    const row = { ...d.values.ring };
    delete row.inner;
    change({ ...d.values, ring: row });
  }

  const current =
    d.values[f.id]?.[p] ??
    (p === "opacity"
      ? String(f.baseOpacity ?? 1)
      : p === "object"
        ? "Show"
        : p === "font"
          ? f.font
          : (originalPaint(f, p, d.values) ?? d.values.ring?.fill ?? f.fill))!;
  const library = pairs(d),
    pairing = library[pair] ?? library[0];
  const choices = options(d, f, p).filter((v) =>
    group(d, f).every((x) => {
      const list = options(d, x, p);
      return !list.length || list.includes(v);
    }),
  );
  const groups = Object.entries(d.palette).map(([name, entries]) => ({
    name,
    inks: new Set(
      entries.flatMap((v) =>
        "hex" in v ? [v.hex] : [v.dark.hex, v.light?.hex, v.accent?.hex],
      ),
    ),
  }));
  if (paletteGroup === "Used in design" || paletteGroup === "Other side")
    groups.push({
      name: paletteGroup,
      inks: new Set(
        d.pages.flatMap((_, i) =>
          paletteGroup === "Other side" && i === page
            ? []
            : sideInks(d, i).map((c) => c.hex),
        ),
      ),
    });
  const matching = groups.find((g) => g.name === paletteGroup);
  const filtered = [...new Set(choices)].filter(
    (v) =>
      !paint ||
      ((!matching || matching.inks.has(v)) &&
        (!hide || ratio(d, f, v, p) >= 3) &&
        (!fav || d.favorites.includes(v))),
  );
  const [order, arrange] = useState<string[]>([]);
  const list = order.length
    ? [
        ...order.filter((v) => filtered.includes(v)),
        ...filtered.filter((v) => !order.includes(v)),
      ]
    : filtered;
  const index = list.indexOf(current),
    liked = d.favorites.includes(current);
  const title = (v: string) => (paint ? paintName(d, v) : v);
  function changedInk(field: Field) {
    const bg = fields.find((x) => x.role === "background");
    return [
      field,
      ...(["mark", "line"].includes(field.id)
        ? fields.filter((x) => x.id === "ring")
        : bg
          ? [bg]
          : []),
    ].some((x) => {
      const row = d.values[x.id];
      return (
        row &&
        ((row.fill && row.fill !== originalPaint(x, "fill", d.values)) ||
          (row.center && row.center !== "#FFFFFF") ||
          (row.opacity && Number(row.opacity) !== (x.baseOpacity ?? 1)))
      );
    });
  }
  const original =
    paint && current === originalPaint(f, p, d.values) && !changedInk(f);
  const taps = useRef({ id: "", time: 0 });
  const art = useRef<HTMLDivElement>(null);
  const [, , width, height] = (
    d.pages[page].match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 1 1"
  )
    .split(/[ ,]+/)
    .map(Number);
  const [outlines, outlineView] = useState(false);
  const [flat, setFlat] = useState(false);
  const cleanSvg = useMemo(
    () => render(d, page, undefined, "", !flat),
    [d, page, flat],
  );
  const svg = overlay(cleanSvg, d, page);
  const hasTexture = fields.some((x) => {
    const row = d.values[x.id];
    return (
      (row?.finish && row.finish !== "Plain" && row.strength !== 0) ||
      (row?.centerFinish &&
        row.centerFinish !== "Plain" &&
        row.centerStrength !== 0)
    );
  });

  useEffect(() => {
    let live = true;
    contact([]);
    if (!paint || f.box || f.traced) return;
    const timer = setTimeout(() => {
      neighbors(cleanSvg, d, f)
        .then((list) => {
          if (live) contact(list);
        })
        .catch(() => {});
    }, 180);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [cleanSvg, d, f, paint]);
  useEffect(() => {
    if (!theme.prefs?.delay) {
      T(localStore.write(d));
      return;
    }
    const flush = () => T(localStore.write(d));
    const timer = window.setTimeout(flush, 400);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [d, theme.prefs?.delay]);
  useEffect(() => {
    art.current
      ?.querySelectorAll("[data-id]")
      .forEach((n) =>
        n.classList.toggle(
          "active",
          combo &&
            (f.traced
              ? group(d, f).some((x) => x.id === n.getAttribute("data-id"))
              : n.getAttribute("data-id") === f.id),
        ),
      );
  }, [d, f, combo, svg]);
  function choose(x: Field) {
    setStack([]);
    pickObject(false);
    filterGroup("All");
    F(false);
    H(false);
    arrange([]);
    say("");
    show("");
    S(properties(x)[0]);
    set({ ...d, target: x.id });
  }
  function change(values: Values) {
    if (JSON.stringify(values) === JSON.stringify(d.values)) return;
    B([...past.slice(-59), { values: d.values }]);
    N([]);
    set(record(d, values));
  }
  function cycle(delta: number) {
    if (!locked && list.length)
      change(
        swap(
          d,
          f,
          p,
          list[
            index < 0
              ? delta > 0
                ? 0
                : list.length - 1
              : (index + delta + list.length) % list.length
          ],
        ),
      );
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !modal &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !mode &&
        !(
          e.target instanceof HTMLSelectElement ||
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        ) &&
        ["ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault();
        cycle(e.key === "ArrowLeft" ? -1 : 1);
      }
      if (e.key === "Escape") {
        setStack([]);
        pickObject(false);
        M("");
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function patch(a: Partial<Field>) {
    set({
      ...d,
      fields: d.fields.map((x) =>
        group(d, f).includes(x) ? { ...x, ...a } : x,
      ),
    });
  }
  function shuffle() {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    arrange(result);
    say("Swatches reordered. Your design is unchanged.");
  }
  function copy(invert = false) {
    const next = transfer(d, page, invert);
    say(
      JSON.stringify(next) === JSON.stringify(d.values)
        ? "No compatible, unlocked colors to change."
        : invert
          ? "Swapped background and text colors on this side."
          : "Copied matching approved colors to " + side(1 - page) + ".",
    );
    change(next);
  }
  const side = (i: number) =>
    d.type === "Business card" && i < 2
      ? ["Front", "Back"][i]
      : "Page " + (i + 1);
  const locked = group(d, f).some((x) => x.lock);
  const outline = (x: Field) =>
    !!x.stroke && (x.role === "lettering" || x.role === "logo" || !!x.font);
  const used = paint && (
    <SideInks
      d={d}
      page={page}
      choices={choices}
      current={hiddenEdge ? "" : current}
      locked={locked}
      select={(value) => change(swap(d, f, p, value))}
    />
  );
  const other = d.active === "A" ? "B" : "A";
  function switchDraft() {
    set({
      ...d,
      active: other,
      alternate: d.values,
      values: d.alternate ?? d.values,
    });
    B([]);
    N([]);
    M("");
  }
  const [, , previewWidth, previewHeight] = (
    d.pages[comparePage]?.match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 1 1"
  )
    .split(/[ ,]+/)
    .map(Number);
  const versions = [
    { name: "Defaults", values: {} },
    ...(d.alternate ? [{ name: "Draft " + other, values: d.alternate }] : []),
    ...d.saved,
    ...(d.reference ? [{ name: "Ref Lock", values: d.reference }] : []),
  ];
  const dialog = useRef<HTMLDivElement>(null);
  const launcher = modal === "Menu" || modal === "modes";
  const trigger = useRef<HTMLButtonElement | null>(null);
  function launch(name: "Menu" | "modes", button: HTMLButtonElement) {
    trigger.current = button;
    M(modal === name ? "" : name);
  }
  useEffect(() => {
    if (launcher) {
      dialog.current
        ?.querySelector<HTMLButtonElement>(".dock button, .modeGrid button")
        ?.focus({ preventScroll: true });
    } else if (!modal && trigger.current) {
      trigger.current.focus({ preventScroll: true });
      trigger.current = null;
    }
  }, [launcher, modal]);
  useEffect(() => {
    setWipe(false);
    dialog.current?.scrollTo(0, 0);
  }, [modal]);
  function openCompare() {
    showPage(page);
    showCurrent(true);
    const first = d.reference ? versions.length - 1 : d.alternate ? 1 : 0;
    Q([first, ...d.saved.map((_, i) => i + (d.alternate ? 2 : 1)).slice(-2)]);
    M("compare");
  }
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => say(""), 4000);
    return () => clearTimeout(id);
  }, [notice]);
  const inspector = useRef<HTMLElement>(null);
  useEffect(() => {
    inspector.current?.scrollTo(0, 0);
  }, [f.id, combo, p]);
  const viewKey = useMemo(
    () => themeKey + ".view." + projectID(d),
    [d.pages, d.title],
  );
  useEffect(() => {
    try {
      const view = JSON.parse(localStorage.getItem(viewKey) ?? "null");
      if (!view) C(!!theme.prefs?.combo);
      if (view) {
        C(view.combo === true);
        if (view.field === d.target && props.includes(view.prop)) S(view.prop);
      }
    } catch {}
  }, [viewKey]);
  useEffect(() => {
    try {
      localStorage.setItem(
        viewKey,
        JSON.stringify({ field: d.target, prop: p, combo }),
      );
    } catch {}
  }, [viewKey, d.target, p, combo]);
  const [stack, setStack] = useState<string[]>([]);
  function openObject() {
    pickObject(false);
    setStack([]);
    show("Options");
  }
  const [picking, pickObject] = useState(false);
  const pref = theme.prefs ?? {};
  const phoneMedia = useMemo(
    () =>
      matchMedia(
        "(pointer:coarse) and (max-width:700px), (pointer:coarse) and (max-height:500px) and (max-width:1050px)",
      ),
    [],
  );
  const [phone, setPhone] = useState(phoneMedia.matches);
  useEffect(() => {
    const resize = () => setPhone(phoneMedia.matches);
    phoneMedia.addEventListener("change", resize);
    return () => phoneMedia.removeEventListener("change", resize);
  }, [phoneMedia]);
  const [inspecting, inspect] = useState(false);
  const [folded, fold] = useState(false);
  const layerButton = (
    <button
      title="Layers"
      onClick={() => {
        openObject();
        show("Layers");
      }}
    >
      <Layers />
    </button>
  );
  const mobileStart = phone && (pref.fullStart ?? true);
  const expanded =
    mobileStart &&
    !inspecting &&
    !combo &&
    (!modal ||
      launcher ||
      modal === "save" ||
      modal === "export" ||
      modal === "Gallery");
  function toggleFavorite() {
    set({
      ...d,
      favorites: liked
        ? d.favorites.filter((x) => x !== current)
        : [...d.favorites, current],
    });
  }
  const [homeKey, returnHome] = useState(0);
  function home() {
    M("");
    show("");
    setStack([]);
    pickObject(false);
    setWipe(false);
    setFlat(false);
    if (!modal) {
      C(false);
      inspect(false);
      fold(false);
    }
    outlineView(false);
    H(false);
    F(false);
    filterGroup("All");
    inspector.current?.scrollTo(0, 0);
    returnHome((k) => k + 1);
  }
  function layerLock(item: Field) {
    const members = group(d, item);
    const lock = !members.some((g) => g.lock);
    B([...past.slice(-59), { project: d }]);
    N([]);
    set({
      ...d,
      fields: d.fields.map((g) => (members.includes(g) ? { ...g, lock } : g)),
    });
  }
  const modeButtons = (
    <>
      <button
        title={combo ? "Edit" : "Combo"}
        aria-label={combo ? "Edit" : "Combo"}
        onClick={() => {
          C(!combo);
          M("");
        }}
      >
        <Layers />
      </button>
      {(
        pref.modes ?? [
          "Design presets",
          "Texture Explorer",
          "Remix",
          "Compare",
          "Markup",
        ]
      ).map((name) => {
        const Icon =
          name === "Design presets"
            ? SwatchBook
            : name === "Texture Explorer"
              ? PaintBucket
              : name === "Remix"
                ? Dices
                : name === "Compare"
                  ? Columns2
                  : Pencil;
        if (name === "Design presets" && modal !== "modes") return null;
        return (
          <button
            title={name}
            aria-label={name}
            key={name}
            onClick={() =>
              name === "Compare"
                ? openCompare()
                : M(
                    name === "Design presets"
                      ? "shoes"
                      : name === "Texture Explorer"
                        ? "texture"
                        : name.toLowerCase(),
                  )
            }
          >
            <Icon />
          </button>
        );
      })}
    </>
  );
  return (
    <div
      className="workspace"
      data-expanded={expanded}
      data-phone={phone}
      data-left={!!theme.left}
      data-roomy={!!pref.roomy}
      data-bottom={!!pref.bottom}
    >
      <ToolHints />
      <header>
        <button
          aria-label="Menu"
          title="Menu"
          aria-expanded={modal === "Menu"}
          aria-haspopup="dialog"
          onClick={(e) => launch("Menu", e.currentTarget)}
        >
          <Menu />
        </button>
        <div className="brand">
          <button
            className="studioHome"
            title="Home"
            aria-label="Home"
            onClick={home}
          >
            <House />
            Swatch Studio
          </button>
          <h1 title={d.title}>{d.title}</h1>
        </div>
        <span className="spacer" />
        <button
          aria-label="Save"
          title="Save"
          className="primary saveDraft"
          onClick={save}
        >
          <Bookmark />
        </button>
        <button
          aria-label={owner ? "Setup" : "Create"}
          title={owner ? "Setup" : "Create"}
          onClick={() => M(owner ? "setup" : "create")}
        >
          <Plus />
        </button>
        {(!pref.modes || pref.modes.includes("Design presets")) && (
          <button
            className="presetLaunch"
            aria-label="Design presets"
            onClick={() => M("shoes")}
          >
            <SwatchBook />
          </button>
        )}
        <nav>
          <button
            aria-label="Modes"
            title="Modes"
            aria-expanded={modal === "modes"}
            aria-haspopup="dialog"
            onClick={(e) => launch("modes", e.currentTarget)}
          >
            <Grid2X2 />
          </button>
        </nav>
      </header>
      <main data-type={d.type}>
        {!stored && (
          <p className="warn">
            Local save unavailable. Export project JSON before closing.
          </p>
        )}
        <section>
          <div className="rail">
            <small>Workspace</small>
            <div className="modeGrid">{modeButtons}</div>
            <hr />
            <small>{side(page)} layers</small>
            {fields.map((x) => (
              <button
                key={x.id}
                aria-pressed={x === f}
                aria-label={"Select " + x.name}
                onClick={() => choose(x)}
              >
                <i
                  style={{
                    background: d.values[x.id]?.fill ?? x.fill ?? x.stroke,
                  }}
                />
                {x.name}
              </button>
            ))}
          </div>
          <article>
            <div className="stage">
              {!mode && canSwitch(d, page) && (
                <div
                  className="markChoice"
                  role="group"
                  aria-label="Wordmark style"
                >
                  <small>Wordmark</small>
                  {(["Signature", "Fine script"] as const).map((wordmark) => (
                    <button
                      key={wordmark}
                      disabled={d.fields.some(
                        (x) =>
                          ["mark", "line"].includes(x.id) &&
                          group(d, x).some((g) => g.lock),
                      )}
                      aria-pressed={
                        (d.values.mark?.wordmark ?? "Signature") === wordmark
                      }
                      onClick={() =>
                        change({
                          ...d.values,
                          mark: { ...d.values.mark, wordmark },
                        })
                      }
                    >
                      {wordmark}
                    </button>
                  ))}
                </div>
              )}
              <Zoom
                toolbar={
                  <>
                    {" "}
                    {d.pages.length === 2 ? (
                      d.pages.map((_, i) =>
                        page === i ? null : (
                          <button
                            key={i}
                            aria-label={side(i)}
                            title={"Show " + side(i)}
                            disabled={
                              !d.fields.some((x) => x.page === i && !x.ignore)
                            }
                            className={page === i ? "on" : ""}
                            onClick={() =>
                              choose(
                                d.fields.find(
                                  (x) =>
                                    x.page === i &&
                                    !x.ignore &&
                                    x.role === "lettering",
                                ) ??
                                  d.fields.find(
                                    (x) => x.page === i && !x.ignore,
                                  )!,
                              )
                            }
                          >
                            <span className="flipSide" aria-hidden="true">
                              {side(page)} <span>⇄</span>
                            </span>
                          </button>
                        ),
                      )
                    ) : d.pages.length > 2 ? (
                      <select
                        aria-label="Page"
                        value={page}
                        onChange={(e) =>
                          choose(
                            d.fields.find(
                              (x) =>
                                !x.ignore && x.page === Number(e.target.value),
                            )!,
                          )
                        }
                      >
                        {d.pages.map((_, i) => (
                          <option
                            key={i}
                            disabled={
                              !d.fields.some((x) => !x.ignore && x.page === i)
                            }
                            value={i}
                          >
                            {side(i)}
                          </option>
                        ))}
                      </select>
                    ) : null}
                    <button
                      title="Undo"
                      disabled={!past.length}
                      onClick={() => {
                        const last = past.at(-1)!;
                        N([
                          ...future,
                          "project" in last
                            ? { project: d }
                            : { values: d.values },
                        ]);
                        if ("project" in last) show("");
                        Q([]);
                        set(
                          "project" in last
                            ? last.project
                            : record(d, last.values),
                        );
                        B(past.slice(0, -1));
                      }}
                    >
                      <Undo2 />
                    </button>
                    <button
                      title="Redo"
                      disabled={!future.length}
                      onClick={() => {
                        const last = future.at(-1)!;
                        B([
                          ...past,
                          "project" in last
                            ? { project: d }
                            : { values: d.values },
                        ]);
                        if ("project" in last) show("");
                        Q([]);
                        set(
                          "project" in last
                            ? last.project
                            : record(d, last.values),
                        );
                        N(future.slice(0, -1));
                      }}
                    >
                      <Redo2 />
                    </button>
                    <Hold
                      label="Restore defaults"
                      disabled={!Object.keys(d.values).length}
                      run={() => {
                        if (
                          pref.confirmRestore &&
                          !confirm("Restore draft defaults?")
                        )
                          return;
                        change({});
                        say("Draft restored · Undo available");
                      }}
                    >
                      <RotateCcw />
                    </Hold>
                  </>
                }
                editor={
                  mode && (
                    <Objects
                      sensitivity={pref.snapLevel ?? 2}
                      choices={fields.filter((item) => stack.includes(item.id))}
                      switchField={(item) => {
                        choose(item);
                        show(
                          movable(item) && !group(d, item).some((g) => g.lock)
                            ? mode
                            : "Options",
                        );
                      }}
                      chooseLayer={(item) => {
                        choose(item);
                        setStack(stack);
                        show("Options");
                      }}
                      free={pref.free}
                      guidesOff={pref.guidesOff}
                      gridCount={pref.gridCount ?? 20}
                      gridChange={(gridCount, guidesOff) =>
                        style({
                          ...theme,
                          prefs: { ...pref, gridCount, guidesOff },
                        })
                      }
                      fieldName={
                        badge && paint && p !== "fill"
                          ? "Badge · " + label(p)
                          : p === "stroke" && outline(f)
                            ? f.name + " outline"
                            : f.name
                      }
                      key={f.id}
                      art={art}
                      repair={
                        owner
                          ? () => {
                              show("");
                              if (document.fullscreenElement)
                                void document.exitFullscreen().catch(() => {});
                              M("repair");
                            }
                          : undefined
                      }
                      mode={mode}
                      show={show}
                      f={f}
                      d={d}
                      locked={locked}
                      lock={layerLock}
                      color={() => {
                        fold(false);
                        if (!paint) S(f.fill ? "fill" : "stroke");
                        show("");
                        if (!document.querySelector(".tray"))
                          document
                            .querySelector("aside")
                            ?.scrollIntoView({ block: "start" });
                      }}
                      change={change}
                    />
                  )
                }
                onExit={() => setFlat(false)}
                tray={(exitFull) => (
                  <div className="tray" data-folded={phone && folded}>
                    <div className="row">
                      {expanded ? (
                        layerButton
                      ) : (
                        <button
                          className="fullHome"
                          aria-label="Workspace home"
                          title="Home"
                          onClick={() => {
                            exitFull();
                            home();
                          }}
                        >
                          <House />
                        </button>
                      )}
                      <select
                        aria-label="Tray field"
                        value={f.id}
                        onChange={(e) =>
                          choose(fields.find((x) => x.id === e.target.value)!)
                        }
                      >
                        {fields.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                      <button
                        title="Object mode"
                        aria-label="Object mode"
                        onClick={openObject}
                      >
                        <Move />
                      </button>
                      <select
                        aria-label="Tray property"
                        value={p}
                        onChange={(e) => S(e.target.value as Prop)}
                      >
                        {properties(f).map((k) => (
                          <option key={k} value={k}>
                            {label(k)}
                          </option>
                        ))}
                      </select>
                      {phone ? (
                        <button
                          title={folded ? "Show options" : "Hide options"}
                          aria-expanded={!folded}
                          onClick={() => fold(!folded)}
                        >
                          {folded ? <ChevronUp /> : <ChevronDown />}
                        </button>
                      ) : (
                        <button
                          className="textureSwitch"
                          aria-label="Preview textures"
                          title={
                            hasTexture
                              ? "Preview textures"
                              : "Choose a material in Texture Explorer first"
                          }
                          disabled={!hasTexture}
                          aria-pressed={hasTexture && !flat}
                          onClick={() => setFlat(!flat)}
                        >
                          <Layers2 />
                        </button>
                      )}
                    </div>
                    {phone && (
                      <div className="quickInk">
                        {!expanded && layerButton}
                        <span className="trayName">
                          {hiddenEdge ? "None" : title(current)}{" "}
                          {paint && !hiddenEdge && <code>{current}</code>}
                        </span>
                        {paint && !hiddenEdge && (
                          <>
                            <code
                              className={
                                !original && ratio(d, f, current, p) < 3
                                  ? "warn"
                                  : ""
                              }
                            >
                              {ratio(d, f, current, p).toFixed(2)}:1
                              {!original && ratio(d, f, current, p) < 3
                                ? " · Faint"
                                : ""}
                            </code>
                            <button
                              title="Favorite"
                              aria-pressed={liked}
                              onClick={toggleFavorite}
                            >
                              <Heart fill={liked ? "currentColor" : "none"} />
                            </button>
                          </>
                        )}
                        {hasTexture && (
                          <button
                            title="Preview textures"
                            aria-pressed={!flat}
                            onClick={() => setFlat(!flat)}
                          >
                            <Layers2 />
                          </button>
                        )}
                      </div>
                    )}
                    {!phone && paint && (
                      <span className="trayName">
                        {hiddenEdge ? "None" : title(current)}{" "}
                        {!hiddenEdge && <code>{current}</code>}
                      </span>
                    )}
                    {used}
                    <div className="trayScroll">
                      {f.traced && p === "fill" && (
                        <Blend d={d} f={f} change={change} />
                      )}
                      {p === "inner" && (
                        <button disabled={locked} onClick={removeEdge}>
                          None
                        </button>
                      )}
                      {!list.length && "No matches"}
                      {list.map((v) => (
                        <button
                          key={v}
                          disabled={locked}
                          aria-label={title(v)}
                          title={title(v) + " " + v}
                          aria-pressed={!hiddenEdge && v === current}
                          style={paint ? { background: v } : undefined}
                          onClick={() => change(swap(d, f, p, v))}
                        >
                          {!paint && v}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                resetKey={page + "-" + width + "-" + height + "-" + homeKey}
                expanded={expanded}
                exitExpanded={() => {
                  fold(false);
                  inspect(true);
                }}
                onSwipe={(delta) => {
                  if (!mode && !pref.swipeOff && !picking) cycle(delta);
                }}
              >
                <div
                  ref={art}
                  style={{ "--ratio": width / height } as React.CSSProperties}
                  className={
                    "art " +
                    (f.traced && outlines ? "contours " : "") +
                    "interactive"
                  }
                  onClick={(e) => {
                    const node = e.target as Element;
                    const hit =
                      node.closest("[data-id]")?.getAttribute("data-id") ??
                      (node.hasAttribute("data-badge") ? "ring" : "");
                    const item = fields.find((x) => x.id === hit);
                    if (picking) {
                      const ids = [
                        ...new Set(
                          nearby(
                            e.currentTarget,
                            e.clientX,
                            e.clientY,
                            "[data-id],[data-badge]",
                            12,
                          ).map((n) => n.getAttribute("data-id") ?? "ring"),
                        ),
                      ];
                      const candidates = ids.flatMap((id) =>
                        fields.filter((field) => field.id === id),
                      );
                      const first =
                        candidates.find(
                          (field) => field.role !== "background",
                        ) ?? candidates[0];
                      if (first) {
                        choose(first);
                        setStack(ids);
                        show("Options");
                      } else
                        say(
                          "Tap inside the artwork or choose a field from the list.",
                        );
                      return;
                    }
                    if (
                      !item &&
                      owner &&
                      !taps.current.id &&
                      taps.current.time > 0 &&
                      performance.now() - taps.current.time < 400
                    ) {
                      taps.current.time = 0;
                      if (document.fullscreenElement)
                        void document.exitFullscreen().catch(() => {});
                      M("repair");
                      return;
                    }
                    const twice =
                      item &&
                      hit === taps.current.id &&
                      performance.now() - taps.current.time < 400;
                    taps.current = { id: hit, time: performance.now() };
                    if (twice) {
                      choose(item);
                      show("Options");
                      taps.current.time = 0;
                      return;
                    }

                    const part = (e.target as Element).getAttribute(
                      "data-badge",
                    );
                    if (part) {
                      const ring = fields.find((x) => x.id === "ring");
                      if (ring) {
                        choose(ring);
                        S(part as Prop);
                      }
                      return;
                    }
                    const id = (e.target as Element)
                      .closest("[data-id]")
                      ?.getAttribute("data-id");
                    const x = fields.find((x) => x.id === id);
                    if (x) {
                      choose(x);
                      if (
                        (outline(x) || x.id === "ring") &&
                        (e.target as Element).hasAttribute("stroke")
                      )
                        S("stroke");
                    }
                  }}
                  dangerouslySetInnerHTML={{ __html: svg }}
                />
              </Zoom>
            </div>{" "}
            {notice && (
              <p className="note" role="status">
                {notice}
              </p>
            )}
          </article>
          <aside ref={inspector}>
            {" "}
            <div className="fieldLine">
              {" "}
              <button
                className="editObject"
                aria-expanded={!!mode}
                title="Object mode"
                aria-label="Object mode"
                onClick={openObject}
              >
                <Move />
              </button>
              <button
                title="Select object"
                aria-label="Select object"
                aria-pressed={picking}
                onClick={() => {
                  show("");
                  setStack([]);
                  pickObject(!picking);
                }}
              >
                <MousePointer2 />
              </button>
              {combo && (
                <button
                  title="Lock field"
                  onClick={() => patch({ lock: !locked })}
                >
                  {locked ? <Lock /> : <LockOpen />}
                </button>
              )}
              {f.group && (
                <button
                  disabled={locked}
                  onClick={() => {
                    B([...past.slice(-59), { project: d }]);
                    N([]);
                    patch({ group: "" });
                  }}
                >
                  Ungroup {f.group}
                </button>
              )}
              <select
                aria-label="Field"
                value={
                  f.id +
                  (badge && ["stroke", "inner", "center"].includes(p)
                    ? ":" + p
                    : p === "stroke" && outline(f)
                      ? ":outline"
                      : "")
                }
                onChange={(e) => {
                  const [id, part] = e.target.value.split(":");
                  choose(fields.find((x) => x.id === id)!);
                  if (part) S(part === "outline" ? "stroke" : (part as Prop));
                  e.target.blur();
                }}
              >
                {fields.flatMap((x) => [
                  <option key={x.id} value={x.id}>
                    {x.name}
                    {x.group ? " · " + x.group : ""}
                  </option>,
                  ...(x.id === "ring"
                    ? ["Outer border", "Inner border", "Center"].map(
                        (name, i) => (
                          <option
                            key={name}
                            value={"ring:" + ["stroke", "inner", "center"][i]}
                          >
                            Badge · {name}
                          </option>
                        ),
                      )
                    : []),
                  outline(x) && (
                    <option key={x.id + ":outline"} value={x.id + ":outline"}>
                      {x.name} outline
                    </option>
                  ),
                ])}
              </select>
            </div>
            {picking && (
              <small role="status">
                Tap an object on the design to open its tools.
              </small>
            )}
            <div className="contextActions">
              <button
                title="Layers"
                aria-label="Layers"
                onClick={() => {
                  openObject();
                  show("Layers");
                }}
              >
                <Layers />
              </button>
              {owner && (
                <button title="Field repair" onClick={() => M("repair")}>
                  <WandSparkles />
                </button>
              )}
              {combo && d.pages.length === 2 && (
                <button
                  title={"Copy " + side(page) + " → " + side(1 - page)}
                  onClick={() => copy()}
                >
                  <Copy />
                </button>
              )}
              <button title="Invert colors" onClick={() => copy(true)}>
                <Invert />
              </button>{" "}
              {d.markup?.items.some((m) => m.page === page) && (
                <button
                  onClick={() =>
                    set({
                      ...d,
                      markup: { ...d.markup!, visible: !d.markup!.visible },
                    })
                  }
                >
                  {d.markup.visible ? "Hide markup" : "Show markup"}
                </button>
              )}
              {f.traced ? (
                <button
                  aria-pressed={outlines}
                  onClick={() => outlineView(!outlines)}
                >
                  {outlines ? "Hide contours" : "Show contours"}
                </button>
              ) : null}
              {owner && f.traced && (
                <button
                  disabled={
                    locked ||
                    group(d, f).some((x) => !x.traced || x.page !== page)
                  }
                  onClick={() => M("regions")}
                >
                  Edit group
                </button>
              )}
              <Hold
                label="Reset selected field"
                run={() => {
                  const next = { ...d.values };
                  for (const x of group(d, f)) delete next[x.id];
                  change(next);
                }}
              >
                <RotateCcw />
              </Hold>
              {combo && (
                <button
                  disabled={!paint || list.length < 2}
                  aria-label="Shuffle"
                  title="Reorder swatches only"
                  onClick={shuffle}
                >
                  <Shuffle />
                </button>
              )}
            </div>
            <div className={badge ? "tabs badgeTabs" : "tabs"}>
              {properties(f).map((k) => (
                <button
                  key={k}
                  disabled={!properties(f).includes(k)}
                  className={p === k ? "tab" : ""}
                  onClick={() => S(k)}
                >
                  {label(k)}
                </button>
              ))}
            </div>
            {!f.font && (f.role === "lettering" || f.id === "mark") && (
              <small className="fontReason">
                Outlined or raster text · Font requires live text
              </small>
            )}
            {f.traced && p === "fill" && <Blend d={d} f={f} change={change} />}
            {p === "inner" && (
              <button disabled={locked || hiddenEdge} onClick={removeEdge}>
                Remove inner border
              </button>
            )}
            {f.role === "ornament" && !f.box && (
              <div className="row weights">
                <span>Line weight</span>
                {[0, 0.15, 0.35, 0.7, 1].map((n) => (
                  <button
                    key={n}
                    disabled={locked}
                    aria-pressed={(d.values[f.id]?.weight ?? 0) === n}
                    onClick={() =>
                      change({
                        ...d.values,
                        [f.id]: { ...d.values[f.id], weight: n },
                      })
                    }
                  >
                    {n || "Original"}
                  </button>
                ))}
              </div>
            )}
            {combo && pairing && (
              <div className="pair row">
                <i style={{ background: pairing.dark.hex }} />
                <i
                  style={{ background: (pairing.light ?? pairing.accent)?.hex }}
                />
                <select
                  aria-label="Palette pair"
                  value={pair}
                  onChange={(e) => A(+e.target.value)}
                >
                  {library.map((x, i) => (
                    <option key={i} value={i}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <button
                  className="primary"
                  onClick={() => change(apply(d, pairing))}
                >
                  Apply pair
                </button>
              </div>
            )}
            {combo && (
              <>
                {!!library.length && (
                  <details className="presets">
                    <summary>Pairing presets · {library.length}</summary>
                    {library.map((entry, i) => (
                      <div className="row" key={i}>
                        <button
                          onClick={() => {
                            A(i);
                            change(apply(d, entry));
                          }}
                        >
                          <i style={{ background: entry.dark.hex }} />
                          <i
                            style={{
                              background: (entry.light ?? entry.accent)?.hex,
                            }}
                          />
                          {entry.name}
                        </button>
                        <button
                          aria-label={"Invert " + entry.name}
                          onClick={() => {
                            A(i);
                            change(apply(d, reversePair(entry)));
                          }}
                        >
                          Invert
                        </button>
                      </div>
                    ))}
                  </details>
                )}
              </>
            )}
            {paint ? (
              <>
                <div className="choice row">
                  <b style={{ background: current }} />
                  <div>
                    <h3>{hiddenEdge ? "No inner border" : title(current)}</h3>
                    <code title={title(current)}>
                      {hiddenEdge ? "None" : current}
                    </code>
                  </div>
                  <span className="spacer" />
                  <button
                    title="Favorite"
                    aria-pressed={liked}
                    onClick={toggleFavorite}
                  >
                    <Heart fill={liked ? "currentColor" : "none"} />
                  </button>
                </div>
                <div className="row">
                  <span
                    className={
                      !original && ratio(d, f, current, p) < 3
                        ? "warn"
                        : "ratio"
                    }
                  >
                    {ratio(d, f, current, p).toFixed(2)}:1{" "}
                    {original
                      ? "· Original contrast"
                      : ratio(d, f, current, p) < 3
                        ? "· Too faint"
                        : "contrast"}
                  </span>
                  <span className="spacer" />
                  {d.pages.length === 2 && (
                    <button
                      className="usage"
                      aria-pressed={paletteGroup === "Other side"}
                      onClick={() => {
                        filterGroup(
                          paletteGroup === "Other side" ? "All" : "Other side",
                        );
                        F(false);
                      }}
                    >
                      Used on {side(1 - page).toLowerCase()}
                    </button>
                  )}
                  <details className="paletteFilter">
                    <summary aria-label="Filter palette">
                      <ListFilter />
                      {hide || fav || paletteGroup !== "All"
                        ? "Filtered"
                        : "Filter"}
                    </summary>
                    <select
                      aria-label="Palette group"
                      value={paletteGroup}
                      onChange={(e) => filterGroup(e.target.value)}
                    >
                      <option>All</option>
                      <option>Used in design</option>
                      {d.pages.length === 2 && <option>Other side</option>}
                      {groups
                        .filter((g) => g.name in d.palette)
                        .map((g) => (
                          <option key={g.name}>{g.name}</option>
                        ))}
                    </select>
                    <button
                      aria-label="Favorites"
                      aria-pressed={fav}
                      title="Favorites"
                      className={fav ? "on" : ""}
                      onClick={() => F(!fav)}
                    >
                      <Heart />
                    </button>
                    <label>
                      <input
                        type="checkbox"
                        checked={hide}
                        onChange={() => H(!hide)}
                      />{" "}
                      Hide faint
                    </label>
                  </details>
                </div>
                <div className="colors">
                  {list.map((v) => (
                    <button
                      key={v}
                      title={title(v) + " " + v}
                      aria-label={title(v)}
                      disabled={locked}
                      className={!hiddenEdge && v === current ? "chosen" : ""}
                      style={{
                        background: v,
                        color:
                          ratio({ ...d, fields: [] }, f, v) > 3
                            ? "white"
                            : "black",
                      }}
                      onClick={() => change(swap(d, f, p, v))}
                    >
                      {!hiddenEdge && v === current && <Check />}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="row library">
                {list.map((v) => (
                  <button
                    disabled={locked}
                    key={v}
                    className={!hiddenEdge && v === current ? "on" : ""}
                    onClick={() => change(swap(d, f, p, v))}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}
            <div className="cycle row">
              <button
                disabled={locked || !list.length}
                title="Previous"
                onClick={() => cycle(-1)}
              >
                <ChevronLeft />
              </button>
              <span>
                {locked
                  ? "Locked"
                  : !list.length
                    ? "No matches"
                    : index >= 0
                      ? (paint ? "Color " : "Option ") +
                        (index + 1) +
                        " of " +
                        list.length
                      : "Current outside " + list.length + " choices"}
              </span>
              <button
                disabled={locked || !list.length}
                title="Next"
                onClick={() => cycle(1)}
              >
                <ChevronRight />
              </button>
            </div>
            {used}
            {paint && (
              <details className="where">
                <summary>Where used · {current}</summary>
                {d.pages.map((_, i) => (
                  <p key={i}>
                    {side(i)} ·{" "}
                    {sideInks(d, i).find((c) => c.hex === current.toUpperCase())
                      ?.fields || "Unused"}
                  </p>
                ))}
              </details>
            )}
            {near.map((g) => {
              const r = touching(d, f, g);
              const edited = [f, g].some((x) => {
                const row = d.values[x.id];
                return (
                  row?.pose ||
                  row?.weight ||
                  (row?.fill && row.fill !== x.fill) ||
                  (row?.stroke && row.stroke !== x.stroke)
                );
              });
              return r < 3 ? (
                <p key={g.id} className={edited ? "warn" : "note"}>
                  {edited ? "Low contrast" : "Original contrast"} · {f.name}{" "}
                  touches {g.name} · {r.toFixed(2)}:1
                </p>
              ) : null;
            })}
            {combo &&
              fields
                .filter(
                  (x) =>
                    x.role === "lettering" &&
                    x.fill &&
                    ratio(
                      d,
                      x,
                      d.values[x.id]?.fill ??
                        originalPaint(x, "fill", d.values)!,
                    ) < (x.large ? 3 : 4.5),
                )
                .map((x) => (
                  <p className={changedInk(x) ? "warn" : "note"} key={x.id}>
                    {x.name} ·{" "}
                    {ratio(
                      d,
                      x,
                      d.values[x.id]?.fill ??
                        originalPaint(x, "fill", d.values)!,
                    ).toFixed(2)}
                    :1 · Suggested {x.large ? 3 : 4.5}:1
                  </p>
                ))}
          </aside>
        </section>
      </main>
      {modal && (
        <div
          className={
            launcher
              ? "overlay launcher"
              : modal === "Settings"
                ? "overlay liveSettings"
                : "overlay"
          }
          onClick={() => M("")}
        >
          <div
            role="dialog"
            aria-label={
              launcher ? (modal === "Menu" ? "Menu" : "Modes") : undefined
            }
            data-view={modal}
            onClick={(e) => e.stopPropagation()}
            ref={dialog}
          >
            {sections.includes(modal) && (
              <div className="panelNav">
                <button
                  title="Back"
                  onClick={() =>
                    M(
                      ["History", "Import colors"].includes(modal)
                        ? "Settings"
                        : "Menu",
                    )
                  }
                >
                  <ArrowLeft />
                </button>
                <h2>{modal === "Gallery" ? "Library" : modal}</h2>
                <button title="Close" onClick={home}>
                  <House />
                </button>
              </div>
            )}
            {!sections.includes(modal) && (
              <button
                className="close"
                title="Close"
                onClick={launcher ? () => M("") : home}
              >
                {launcher ? <X /> : <House />}
              </button>
            )}
            {modal === "modes" ? (
              <div className="modeGrid">{modeButtons}</div>
            ) : modal === "create" ? (
              <>
                <h2>Project</h2>
                <div className="menuGrid">
                  {owner && (
                    <>
                      <button onClick={() => M("upload")}>
                        New from upload
                      </button>
                      <button onClick={() => M("Templates")}>Templates</button>
                      <button onClick={() => M("blank")}>
                        Blank workspace
                      </button>
                    </>
                  )}
                  <button onClick={() => M("Gallery")}>Library</button>
                  <button
                    onClick={() => {
                      if (
                        !d.alternate ||
                        confirm("Replace draft " + other + " with a copy?")
                      ) {
                        set({
                          ...d,
                          active: other,
                          values: d.values,
                          alternate: d.values,
                        });
                        B([]);
                        N([]);
                        M("");
                      }
                    }}
                  >
                    Duplicate draft {d.active}
                  </button>
                  {d.alternate && (
                    <button onClick={switchDraft}>Switch to {other}</button>
                  )}
                </div>
              </>
            ) : modal === "blank" && owner ? (
              <>
                <h2>Blank workspace</h2>
                <p>
                  Choose a source to begin. Your current work stays open until
                  you confirm.
                </p>
                <button onClick={() => M("upload")}>Upload</button>
                <button onClick={() => M("Gallery")}>Library</button>
              </>
            ) : modal === "markup" ? (
              <Markup d={d} page={page} update={set} />
            ) : modal === "shoes" ? (
              <DesignPresets
                d={d}
                page={page}
                owner={owner}
                apply={(project, values) => {
                  B([...past.slice(-59), { project: d }]);
                  N([]);
                  set(record(project, values));
                  M("");
                  arrange([]);
                  say(
                    "Design preset applied. Undo restores your previous palette and colors.",
                  );
                }}
              />
            ) : modal === "repair" && owner ? (
              <Repair
                d={d}
                f={f}
                apply={(next, saved) => {
                  B([...past.slice(-59), { project: d }]);
                  N([]);
                  set(next);
                  M("");
                  S("fill");
                  show("");
                  arrange([]);
                  outlineView(false);
                  H(false);
                  F(false);
                  say(
                    saved
                      ? "Repair saved to library"
                      : "Field saved. Choose an approved color to preview it.",
                  );
                }}
              />
            ) : modal === "regions" ? (
              <Regions
                d={d}
                f={f}
                apply={(next) => {
                  B([...past.slice(-59), { project: d }]);
                  N([]);
                  set(next);
                  M("");
                  S("fill");
                }}
              />
            ) : modal === "save" ? (
              <div className="saveSheet">
                <h2>Save draft {d.active}</h2>
                <label>
                  Version name
                  <input
                    value={versionName}
                    onChange={(e) => rename(e.target.value)}
                  />
                </label>
                {saveError && (
                  <p className="warn" role="alert">
                    {saveError}
                  </p>
                )}
                <button
                  disabled={!versionName.trim()}
                  className="primary"
                  aria-label="To library"
                  onClick={() => saveDraft(false)}
                >
                  <Bookmark />
                  <span>
                    To library
                    <small>Keep in Library on this browser</small>
                  </span>
                </button>
                <button
                  disabled={!versionName.trim()}
                  aria-label="To device"
                  onClick={() => saveDraft(true)}
                >
                  <Download />
                  <span>
                    To device<small>Download an editable JSON project</small>
                  </span>
                </button>
              </div>
            ) : modal === "texture" ? (
              <Textures
                d={d}
                page={page}
                choose={(values) => {
                  change(values);
                  M("");
                }}
              />
            ) : modal === "remix" ? (
              <Explorer
                d={d}

                choose={(values) => {
                  change(values);
                  M("");
                }}
              />
            ) : sections.includes(modal) || modal === "Menu" ? (
              <Library
                activePage={page}
                compare={(values) => {
                  const index = versions.findIndex((v) => v.values === values);
                  if (index >= 0) {
                    showPage(page);
                    showCurrent(true);
                    Q([index]);
                    M("compare");
                  }
                }}
                d={d}
                section={modal}
                navigate={M}
                open={openProject}
                change={change}

                owner={owner}
                theme={theme}
                style={style}
                update={set}
              />
            ) : modal === "setup" || modal === "upload" ? (
              <>
                {modal === "setup" && (
                  <button
                    className="projectTools"
                    title="Project actions"
                    onClick={() => M("create")}
                  >
                    <FolderOpen />
                  </button>
                )}
                <Setup
                  fresh={modal === "upload"}
                  current={d}
                  done={openProject}
                />
              </>
            ) : modal === "export" ? (
              <ExportPanel d={d} page={page} traced={f.traced} side={side} />
            ) : (
              <>
                <h2>Compare designs</h2>
                <button
                  onClick={() => {
                    if (
                      !d.reference ||
                      confirm("Replace the locked reference?")
                    ) {
                      set({ ...d, reference: structuredClone(d.values) });
                      Q([d.reference ? versions.length - 1 : versions.length]);
                      showCurrent(true);
                    }
                  }}
                >
                  <Lock />
                  {d.reference ? "Replace reference" : "Set reference"}
                </button>
                <div className="row">
                  {d.pages.map((_, i) => (
                    <button
                      key={i}
                      className={comparePage === i ? "on" : ""}
                      onClick={() => showPage(i)}
                    >
                      {side(i)}
                    </button>
                  ))}
                </div>
                <div className="compareTabs">
                  <button aria-pressed={!wipe} onClick={() => setWipe(false)}>
                    Side by side
                  </button>
                  <button aria-pressed={wipe} onClick={() => setWipe(true)}>
                    Before / after
                  </button>
                </div>
                {wipe ? (
                  <Wipe
                    stage={art.current!.closest(".stage")!}
                    d={d}
                    page={comparePage}
                    versions={versions}
                  />
                ) : (
                  <>
                    <p>Choose up to four versions. Tap a preview to use it.</p>
                    <div className="row picks">
                      <label>
                        <input
                          type="checkbox"
                          checked={includeCurrent}
                          onChange={() => {
                            if (!includeCurrent) Q(selected.slice(-3));
                            showCurrent(!includeCurrent);
                          }}
                        />
                        Current · {d.active}
                      </label>
                      {versions.map((x, i) => (
                        <label key={i}>
                          <input
                            type="checkbox"
                            checked={selected.includes(i)}
                            onChange={() =>
                              Q(
                                selected.includes(i)
                                  ? selected.filter((j) => j !== i)
                                  : [
                                      ...selected.slice(
                                        includeCurrent ? -2 : -3,
                                      ),
                                      i,
                                    ],
                              )
                            }
                          />
                          {x.name}
                        </label>
                      ))}
                    </div>
                    <div
                      className="compare"
                      style={
                        {
                          "--preview-width":
                            (32 * previewWidth) / previewHeight + "vh",
                        } as React.CSSProperties
                      }
                    >
                      {includeCurrent && (
                        <div className="current">
                          <div
                            dangerouslySetInnerHTML={{
                              __html: render(
                                d,
                                comparePage,
                                d.values,
                                "current",
                              ),
                            }}
                          />
                          Current · {d.active}
                        </div>
                      )}
                      {selected.map((i) => {
                        const x = versions[i];
                        if (!x) return null;
                        return (
                          <button
                            key={i}
                            title={
                              d.alternate && i === 1
                                ? "Switch drafts"
                                : "Apply to current draft"
                            }
                            onClick={() => {
                              if (d.alternate && i === 1) return switchDraft();
                              change(x.values);
                              M("");
                            }}
                          >
                            <div
                              dangerouslySetInnerHTML={{
                                __html: render(
                                  d,
                                  comparePage,
                                  x.values,
                                  "preview" + i,
                                ),
                              }}
                            />
                            {x.name}
                          </button>
                        );
                      })}
                    </div>
                    <p>
                      Tap a saved preview to apply it to draft {d.active}.
                      Switch drafts to keep both versions editable.
                    </p>
                  </>
                )}
                {!d.alternate && (
                  <button onClick={switchDraft}>Try a copy</button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
export default Studio;
