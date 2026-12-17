import { useState, useMemo, useEffect, useRef } from "react";
import {
  SwatchBook,
  Settings2,
  Download,
  ArrowLeftRight,
  Layers,
  Heart,
  ChevronLeft,
  ChevronRight,
  Undo2,
  Redo2,
  RotateCcw,
  Shuffle,
  Pin,
  Lock,
  LockOpen,
  X,
  Check,
  Columns2,
  Bookmark,
} from "lucide-react";
import {
  validate,
  card,
  group,
  options,
  apply,
  props,
  swap,
  colors,
  pairs,
  ratio,
  type Prop,
  type Values,
  type Field,
} from "../core/model";
import { prepare, render, spec, download, exportPNG } from "../core/art";
import { localStore } from "../core/storage";
import { Setup } from "./Setup";
import custom from "../configs/client.json";
function start() {
  const data =
    localStore.read() ?? ("version" in custom ? validate(custom) : card());
  return data.pages.length ? prepare(data) : card();
}
const properties = (f: Field) =>
  props.filter((p) => p === "opacity" || p === "object" || f[p]);
function Studio() {
  const [d, set] = useState(start),
    [combo, C] = useState(false),
    [modal, M] = useState(""),
    [prop, S] = useState<Prop>("fill"),
    [hide, H] = useState(false),
    [fav, F] = useState(false),
    [pair, A] = useState(0),
    [past, B] = useState<Values[]>([]),
    [future, N] = useState<Values[]>([]),
    [stored, T] = useState(true),
    [selected, Q] = useState<number[]>([]),
    [base, D] = useState<Values>({});
  const f = d.fields.find((x) => x.id === d.target)!,
    page = f.page,
    fields = d.fields.filter((x) => !x.ignore && x.page === page);
  const p = properties(f).includes(prop) ? prop : properties(f)[0];
  const paint = p === "fill" || p === "stroke";
  const current =
    d.values[f.id]?.[p] ??
    (p === "opacity" ? "1" : p === "object" ? "Show" : f[p])!;
  const palette = colors(d),
    library = pairs(d),
    pairing = library[pair] ?? library[0];
  const choices = options(d, f, p).filter((v) =>
    group(d, f).every((x) => {
      const list = options(d, x, p);
      return !list.length || list.includes(v);
    }),
  );
  const list = [...new Set(choices)].filter(
    (v) =>
      !paint ||
      ((!hide || ratio(d, f, v) >= 3) && (!fav || d.favorites.includes(v))),
  );
  const index = list.indexOf(current),
    liked = d.favorites.includes(current);
  const title = (v: string) =>
    palette.find((c) => c.hex === v)?.name ?? (paint ? "Original" : v);
  const touch = useRef(0),
    art = useRef<HTMLDivElement>(null);
  const [, , width, height] = (
    d.pages[page].match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 1 1"
  )
    .split(/[ ,]+/)
    .map(Number);
  const svg = useMemo(() => render(d, page), [d, page]);
  useEffect(() => {
    T(localStore.write(d));
  }, [d]);
  useEffect(() => {
    art.current
      ?.querySelectorAll("[data-id]")
      .forEach((n) =>
        n.classList.toggle(
          "active",
          combo && n.getAttribute("data-id") === f.id,
        ),
      );
  }, [f, combo, svg]);
  function choose(x: Field) {
    S(properties(x)[0]);
    set({ ...d, target: x.id });
  }
  function change(values: Values) {
    B([...past.slice(-59), d.values]);
    N([]);
    set({ ...d, values });
  }
  function cycle(delta: number) {
    if (list.length)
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
        !(e.target instanceof HTMLSelectElement) &&
        ["ArrowLeft", "ArrowRight"].includes(e.key)
      )
        cycle(e.key === "ArrowLeft" ? -1 : 1);
      if (e.key === "Escape") M("");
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
    let values = d.values;
    const seen = new Set<string>();
    for (const x of d.fields)
      if (!x.ignore && !seen.has(x.group || x.id)) {
        seen.add(x.group || x.id);
        for (const k of properties(x)) {
          const opts = options(d, x, k);
          if (opts.length && (k !== "object" || x.variants.length))
            values = swap(
              { ...d, values },
              x,
              k,
              opts[Math.floor(Math.random() * opts.length)],
            );
        }
      }
    change(values);
  }
  const side = (i: number) =>
    d.type === "Business card" && i < 2
      ? ["Front", "Back"][i]
      : "Page " + (i + 1);
  const locked = group(d, f).some((x) => x.lock);
  const compare = combo
    ? selected.map((i) => d.saved[i]).filter(Boolean)
    : [
        { name: "Reference", values: base },
        { name: "Current", values: d.values },
      ];
  return (
    <>
      <header>
        <strong>
          <SwatchBook /> Swatch Studio
        </strong>
        <span className="spacer" />
        <small className="status">
          {stored ? "●  Saved locally" : "Storage full · export JSON"}
        </small>
        {!("version" in custom && "target" in custom && custom.target) && (
          <button onClick={() => M("setup")}>
            <Settings2 /> Setup
          </button>
        )}
        <button className="primary" onClick={() => M("export")}>
          <Download /> Export
        </button>
      </header>
      <main>
        {!stored && (
          <p className="warn">
            Local save unavailable. Export project JSON before closing.
          </p>
        )}
        <div className="bar">
          <div>
            <small>
              {d.type} / {d.pages.length}{" "}
              {d.type === "Business card" ? "sides" : "pages"}
            </small>
            <h1>{d.title}</h1>
          </div>
          <nav>
            <button className={!combo ? "on" : ""} onClick={() => C(false)}>
              <ArrowLeftRight />
              Quick Swap
            </button>
            <button className={combo ? "on" : ""} onClick={() => C(true)}>
              <Layers />
              Build a Combo
            </button>
          </nav>
        </div>
        <section>
          <article>
            <div
              className="stage"
              onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
              onTouchEnd={(e) => {
                const dx = e.changedTouches[0].clientX - touch.current;
                if (Math.abs(dx) > 45 && !combo) cycle(dx < 0 ? 1 : -1);
              }}
            >
              <div className="tools">
                {d.pages.map((_, i) => (
                  <button
                    key={i}
                    disabled={!d.fields.some((x) => x.page === i && !x.ignore)}
                    className={page === i ? "on" : ""}
                    onClick={() =>
                      choose(
                        d.fields.find(
                          (x) =>
                            x.page === i && !x.ignore && x.role === "lettering",
                        ) ?? d.fields.find((x) => x.page === i && !x.ignore)!,
                      )
                    }
                  >
                    {side(i)}
                  </button>
                ))}
                <span className="spacer" />
                <button
                  title="Undo"
                  disabled={!past.length}
                  onClick={() => {
                    N([...future, d.values]);
                    set({ ...d, values: past.at(-1)! });
                    B(past.slice(0, -1));
                  }}
                >
                  <Undo2 />
                </button>
                <button
                  title="Redo"
                  disabled={!future.length}
                  onClick={() => {
                    B([...past, d.values]);
                    set({ ...d, values: future.at(-1)! });
                    N(future.slice(0, -1));
                  }}
                >
                  <Redo2 />
                </button>
                <button
                  title="Reset"
                  onClick={() => {
                    const next = { ...d.values };
                    for (const x of combo ? d.fields : group(d, f))
                      delete next[x.id];
                    change(next);
                  }}
                >
                  <RotateCcw />
                </button>
              </div>
              <div
                ref={art}
                style={{ "--ratio": width / height } as React.CSSProperties}
                className={"art " + (combo ? "interactive" : "")}
                onClick={(e) => {
                  if (!combo) return;
                  const id = (e.target as Element)
                    .closest("[data-id]")
                    ?.getAttribute("data-id");
                  const x = fields.find((x) => x.id === id);
                  if (x) choose(x);
                }}
                dangerouslySetInnerHTML={{ __html: svg }}
              />
              <div className="hint">
                {combo
                  ? "Tap artwork to select a field"
                  : "Swipe or use ← → to swap"}
                {d.pages[0].includes('data-id="flora"') &&
                  "   ·   " + (page ? "3.5 × 2 in" : "2 × 3.5 in")}
              </div>
            </div>
            <div className="row bottom">
              <button onClick={() => M("compare")}>
                <Columns2 />
                Compare{combo ? " (" + d.saved.length + ")" : ""}
              </button>
              {combo ? (
                <>
                  <button onClick={shuffle}>
                    <Shuffle />
                    Shuffle
                  </button>
                  <button
                    className="primary"
                    onClick={() => {
                      const name = prompt("Name this combo");
                      if (name) {
                        set({
                          ...d,
                          saved: [...d.saved, { name, values: d.values }],
                        });
                        Q([...selected.slice(-3), d.saved.length]);
                      }
                    }}
                  >
                    <Bookmark />
                    Save combo
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    D(d.values);
                    M("pinned");
                  }}
                >
                  Set reference
                </button>
              )}
            </div>
          </article>
          <aside>
            <div className="row">
              <small>
                <Pin /> {combo ? "Selected field" : "Pinned field"}
              </small>
              <span className="spacer" />
              {combo && (
                <button
                  title="Lock field"
                  onClick={() => patch({ lock: !locked })}
                >
                  {locked ? <Lock /> : <LockOpen />}
                </button>
              )}
              {f.group && (
                <button onClick={() => patch({ group: "" })}>
                  Ungroup {f.group}
                </button>
              )}
            </div>
            <select
              aria-label="Field"
              value={f.id}
              onChange={(e) =>
                choose(fields.find((x) => x.id === e.target.value)!)
              }
            >
              {fields.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                  {x.group ? " · " + x.group : ""}
                </option>
              ))}
            </select>
            <div className="tabs">
              {props.map((k) => (
                <button
                  key={k}
                  disabled={!properties(f).includes(k)}
                  className={p === k ? "tab" : ""}
                  onClick={() => S(k)}
                >
                  {k}
                </button>
              ))}
            </div>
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
                <button onClick={() => change(apply(d, pairing))}>
                  Apply pair
                </button>
              </div>
            )}
            {paint ? (
              <>
                <div className="choice row">
                  <b style={{ background: current }} />
                  <div>
                    <h3>{title(current)}</h3>
                    <code>{current}</code>
                  </div>
                  <span className="spacer" />
                  <button
                    title="Favorite"
                    onClick={() =>
                      set({
                        ...d,
                        favorites: liked
                          ? d.favorites.filter((x) => x !== current)
                          : [...d.favorites, current],
                      })
                    }
                  >
                    <Heart fill={liked ? "currentColor" : "none"} />
                  </button>
                </div>
                <div className="row">
                  <span className={ratio(d, f, current) < 3 ? "warn" : "ratio"}>
                    {ratio(d, f, current).toFixed(2)}:1{" "}
                    {ratio(d, f, current) < 3 ? "· Too faint" : "contrast"}
                  </span>
                  <span className="spacer" />
                  <label>
                    <input
                      type="checkbox"
                      checked={hide}
                      onChange={() => H(!hide)}
                    />{" "}
                    Hide faint
                  </label>
                </div>
                <div className="row library">
                  <small>Approved colors</small>
                  <span className="spacer" />
                  <button className={fav ? "on" : ""} onClick={() => F(!fav)}>
                    <Heart /> Favorites
                  </button>
                </div>
                <div className="colors">
                  {list.map((v) => (
                    <button
                      key={v}
                      title={title(v) + " " + v}
                      aria-label={title(v)}
                      disabled={locked}
                      className={v === current ? "chosen" : ""}
                      style={{
                        background: v,
                        color:
                          ratio({ ...d, fields: [] }, f, v) > 3
                            ? "white"
                            : "black",
                      }}
                      onClick={() => change(swap(d, f, p, v))}
                    >
                      {v === current && <Check />}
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
                    className={v === current ? "on" : ""}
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
                    : (index >= 0 ? index + 1 : "Original") +
                      " / " +
                      list.length}
              </span>
              <button
                disabled={locked || !list.length}
                title="Next"
                onClick={() => cycle(1)}
              >
                <ChevronRight />
              </button>
            </div>
            {!f.font && (
              <p>
                Outlined and raster text can change color only. Font is
                unavailable.
              </p>
            )}
            {combo &&
              fields
                .filter(
                  (x) =>
                    x.role === "lettering" &&
                    x.fill &&
                    ratio(d, x, d.values[x.id]?.fill ?? x.fill) <
                      (x.large ? 3 : 4.5),
                )
                .map((x) => (
                  <p className="warn" key={x.id}>
                    {x.name} falls below {x.large ? 3 : 4.5}:1
                  </p>
                ))}
          </aside>
        </section>
      </main>
      {modal && (
        <div className="overlay" onClick={() => M("")}>
          <div role="dialog" onClick={(e) => e.stopPropagation()}>
            <button className="close" title="Close" onClick={() => M("")}>
              <X />
            </button>
            {modal === "setup" ? (
              <Setup
                current={d}
                done={(x) => {
                  set(x);
                  S("fill");
                  B([]);
                  N([]);
                  Q([]);
                  D({});
                  A(0);
                  H(false);
                  F(false);
                  M("");
                }}
              />
            ) : modal === "export" ? (
              <>
                <h2>Export design</h2>
                <div className="row">
                  {d.pages.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => exportPNG(render(d, i), i, d.type)}
                    >
                      {side(i)} PNG
                    </button>
                  ))}
                  <button
                    onClick={() =>
                      download("spec.json", JSON.stringify(spec(d), null, 2))
                    }
                  >
                    Spec JSON
                  </button>
                  <button
                    onClick={() => download("project.json", JSON.stringify(d))}
                  >
                    Project JSON
                  </button>
                </div>
              </>
            ) : modal === "pinned" ? (
              <h2>Reference saved for comparison</h2>
            ) : (
              <>
                <h2>Compare · {side(page)}</h2>
                {combo && (
                  <>
                    {!d.saved.length && <p>Save a combo first.</p>}
                    {d.saved.map((x, i) => (
                      <label key={i}>
                        <input
                          type="checkbox"
                          checked={selected.includes(i)}
                          onChange={() =>
                            Q(
                              selected.includes(i)
                                ? selected.filter((n) => n !== i)
                                : [...selected.slice(-3), i],
                            )
                          }
                        />
                        {x.name}
                      </label>
                    ))}
                  </>
                )}
                <div className="compare">
                  {compare.map((x, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        change(x.values);
                        M("");
                      }}
                    >
                      <div
                        dangerouslySetInnerHTML={{
                          __html: render(d, page, x.values),
                        }}
                      />
                      {x.name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
export default Studio;
