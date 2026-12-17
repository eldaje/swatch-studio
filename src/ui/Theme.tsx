import { ChevronDown } from "lucide-react";
import outfit from "../fonts/outfit.txt?raw";
import plex from "../fonts/ibm-plex-mono.txt?raw";
export const fontNotices = [outfit, plex].join("\n");
export const themes = [
  {
    id: "chron",
    name: "Chron Solarsoft",
    material: "Matte canvas · suede",
    colors: ["#D8DAD7", "#1C242E", "#9B744B"],
  },
  {
    id: "poler",
    name: "Poler Dunk High",
    material: "Brushed suede · weatherproof weave",
    colors: ["#7E7F7C", "#DDDFD3", "#323733", "#E7662F", "#D65D46"],
  },
  {
    id: "kd",
    name: "KD 7 N7",
    material: "Molded shell · fine mesh",
    colors: ["#142424", "#224852", "#58878C", "#749B9E", "#AEAA9F", "#2F302E"],
  },
  {
    id: "huarache",
    name: "Huarache Utility",
    material: "Matte neoprene · cage trim",
    colors: ["#D0CDBF", "#0A2367", "#7E0B12"],
  },
  {
    id: "stasis",
    name: "ACG Stasis Mineral Teal",
    material: "Ripstop · neoprene",
    colors: ["#72A4A4", "#686362", "#EDE5D1", "#F877AB", "#EC8745"],
  },
  {
    id: "custom",
    name: "Custom workspace",
    material: "Your workspace colors",
    colors: ["#eeedf3", "#6041ce", "#252333"],
  },
];
export type Part = "Workspace" | "Canvas" | "Accent" | "Highlight";
type Overrides = Partial<Record<Part, string>>;
export type Theme = Overrides & {
  skin?: string;
  saved?: Record<string, Overrides>;
};
export function switchTheme(t: Theme, skin: string): Theme {
  const { Workspace, Canvas, Accent, Highlight } = t;
  const saved = {
    ...t.saved,
    [currentTheme(t).id]: { Workspace, Canvas, Accent, Highlight },
  };
  return { ...saved[skin], skin, saved };
}
export function currentTheme(t: Theme) {
  return (
    themes.find((s) => s.id === t.skin) ?? themes[Object.keys(t).length ? 5 : 0]
  );
}
export function Switcher({
  theme,
  change,
  compact = false,
}: {
  theme: Theme;
  change: (t: Theme) => void;
  compact?: boolean;
}) {
  const active = currentTheme(theme);
  return (
    <div className="studioSwitcher">
      <label className="themePicker" title={active.name}>
        <span className="themeStrip" aria-hidden>
          {active.colors.map((c) => (
            <i key={c} style={{ background: c }} />
          ))}
        </span>
        <span>{active.name}</span>
        <ChevronDown />
        <select
          aria-label={compact ? "Studio theme" : "Theme preset"}
          value={active.id}
          onChange={(e) => change(switchTheme(theme, e.target.value))}
        >
          {themes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      {!compact && <p>{active.material}</p>}
    </div>
  );
}
