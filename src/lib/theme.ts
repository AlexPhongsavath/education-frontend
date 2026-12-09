/**
 * Appearance, like the POS: the school picks a brand colour (presets or any custom colour) and a page
 * surface (cream / white / stone) in Admin → Settings; each visitor picks Light / Dark / Auto.
 * From the one brand colour, accessible light and dark tokens are derived (WCAG AA against the panels).
 * public/boot.js replays the cached values before first paint, so there is no flash.
 */
import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "system" | "light" | "dark";
export type Surface = "cream" | "white" | "stone";

export const DEFAULT_BRAND = "#7a1f2e"; // burgundy
export const BRAND_PRESETS: { id: string; hex: string; la: string; en: string }[] = [
  { id: "burgundy", hex: DEFAULT_BRAND, la: "ແດງເລືອດໝູ", en: "Burgundy" },
  { id: "navy", hex: "#1f3a68", la: "ຟ້າເຂັ້ມ", en: "Navy" },
  { id: "forest", hex: "#1f5a3d", la: "ຂຽວປ່າ", en: "Forest" },
  { id: "teal", hex: "#0f6b6b", la: "ຂຽວອົມຟ້າ", en: "Teal" },
  { id: "plum", hex: "#5b2a6e", la: "ມ່ວງ", en: "Plum" },
  { id: "terracotta", hex: "#a2462b", la: "ດິນເຜົາ", en: "Terracotta" },
  { id: "ocean", hex: "#1f6aa5", la: "ຟ້າທະເລ", en: "Ocean" },
  { id: "charcoal", hex: "#3a3f44", la: "ເທົາຖ່ານ", en: "Charcoal" },
];
export const SURFACES: { id: Surface; la: string; en: string; swatch: string }[] = [
  { id: "cream", la: "ຄີມ", en: "Cream", swatch: "#f7f1e6" },
  { id: "white", la: "ຂາວ", en: "White", swatch: "#f5f6f7" },
  { id: "stone", la: "ຫີນ", en: "Stone", swatch: "#efede8" },
];

const PREFS_KEY = "edu.theme";
const VARS_KEY = "edu.theme.vars";
const SURFACE_KEY = "edu.theme.surface";
const HEX = /^#[0-9a-f]{6}$/i;

// Surfaces the brand sits on (mirror tokens.css).
const LIGHT_PANEL = "#fffdf9";
const DARK_PANEL = "#221a1b";
const DARK_ON = "#160d0e";

type RGB = [number, number, number];
const toRgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const toHex = (c: RGB) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a: string, b: string, t: number) => {
  const [r1, g1, b1] = toRgb(a);
  const [r2, g2, b2] = toRgb(b);
  return toHex([r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t]);
};
const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};
export const contrast = (a: string, b: string) => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
function nudge(hex: string, target: string, ok: (c: string) => boolean) {
  for (let t = 0; t <= 1; t += 0.04) {
    const c = mix(hex, target, t);
    if (ok(c)) return c;
  }
  return target;
}
const onColor = (bg: string) => (contrast(bg, "#ffffff") >= contrast(bg, DARK_ON) ? "#ffffff" : DARK_ON);

/** Light + dark brand tokens from one colour. */
export function brandVars(brand: string): Record<string, string> {
  const lSoftOf = (c: string) => mix(LIGHT_PANEL, c, 0.1);
  const l = nudge(brand, "#000000", (c) => contrast(c, lSoftOf(c)) >= 4.5 && contrast(c, LIGHT_PANEL) >= 4.5);
  const dSoftOf = (c: string) => mix(DARK_PANEL, c, 0.22);
  const d = nudge(brand, "#ffffff", (c) => contrast(c, dSoftOf(c)) >= 4.5 && contrast(c, DARK_PANEL) >= 4.5);
  const deep = nudge(mix(l, "#000000", 0.25), "#000000", (c) => contrast(c, "#ffffff") >= 7);
  return {
    "--brand-l": l,
    "--brand-l-hover": mix(l, "#000000", 0.14),
    "--brand-l-soft": lSoftOf(l),
    "--brand-l-on": onColor(l),
    "--brand-d": d,
    "--brand-d-hover": mix(d, "#ffffff", 0.14),
    "--brand-d-soft": dSoftOf(d),
    "--brand-d-on": onColor(d),
    "--brand-deep": deep,
  };
}
const BRAND_VAR_NAMES = Object.keys(brandVars(DEFAULT_BRAND));

function readMode(): ThemeMode {
  try {
    const m = (JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as { mode?: string }).mode;
    return m === "light" || m === "dark" ? m : "system";
  } catch {
    return "system";
  }
}

let school: { brand: string; surface: Surface } = { brand: DEFAULT_BRAND, surface: "cream" };

function apply(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", mode);
  root.setAttribute("data-surface", school.surface);
  const vars = brandVars(school.brand);
  for (const name of BRAND_VAR_NAMES) root.style.setProperty(name, vars[name]!);
  const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1a1314" : vars["--brand-l"]!);
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ mode }));
    localStorage.setItem(VARS_KEY, JSON.stringify(vars));
    localStorage.setItem(SURFACE_KEY, school.surface);
  } catch {
    /* storage blocked */
  }
}

/** Follow the school's saved colour and surface (from /api/public/site). */
export function useSchoolTheme(theme: { brand: string; surface: Surface } | undefined) {
  useEffect(() => {
    if (!theme) return;
    school = { brand: HEX.test(theme.brand) ? theme.brand : DEFAULT_BRAND, surface: theme.surface };
    apply(readMode());
  }, [theme?.brand, theme?.surface]);
}

/** Preview a colour without saving (Admin → Settings → Appearance). */
export function previewSchoolTheme(brand: string, surface: Surface) {
  school = { brand: HEX.test(brand) ? brand : DEFAULT_BRAND, surface };
  apply(readMode());
}

const MODE_EVENT = "edu-theme-mode";
const systemDark = () => matchMedia("(prefers-color-scheme: dark)").matches;

/** The visitor's mode, kept in step across every button on the page, plus whether the screen is dark right now. */
export function useThemeMode() {
  const [mode, setMode] = useState<ThemeMode>(readMode);
  const [sysDark, setSysDark] = useState(systemDark);
  const update = useCallback((m: ThemeMode) => {
    apply(m);
    window.dispatchEvent(new CustomEvent(MODE_EVENT, { detail: m }));
  }, []);
  useEffect(() => {
    const onMode = (e: Event) => setMode((e as CustomEvent<ThemeMode>).detail);
    window.addEventListener(MODE_EVENT, onMode);
    return () => window.removeEventListener(MODE_EVENT, onMode);
  }, []);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => {
      setSysDark(mq.matches);
      if (readMode() === "system") apply("system");
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const dark = mode === "dark" || (mode === "system" && sysDark);
  /** One tap: light <-> dark, starting from what the screen shows now. */
  const toggle = useCallback(() => update(dark ? "light" : "dark"), [dark, update]);
  return { mode, setMode: update, dark, toggle };
}
