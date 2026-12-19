import { ChevronDown } from "lucide-react";
import outfit from "../fonts/outfit.txt?raw";
import plex from "../fonts/ibm-plex-mono.txt?raw";
export const fontNotices = [outfit, plex].join("\n");
import { shoes } from "../core/shoes";
export const themes = [
  ...shoes,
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
  left?: boolean;
  prefs?: {
    delay?: boolean;
    fullStart?: boolean;
    roomy?: boolean;
    swipeOff?: boolean;
    snapLevel?: number;
    gridCount?: number;
    free?: boolean;
    guidesOff?: boolean;
    confirmRestore?: boolean;
    combo?: boolean;
    modes?: string[];
    bottom?: boolean;
  };
  saved?: Record<string, Overrides>;
};
export function switchTheme(t: Theme, skin: string): Theme {
  const { Workspace, Canvas, Accent, Highlight } = t;
  const saved = {
    ...t.saved,
    [currentTheme(t).id]: { Workspace, Canvas, Accent, Highlight },
  };
  return { ...saved[skin], skin, saved, prefs: t.prefs, left: t.left };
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
