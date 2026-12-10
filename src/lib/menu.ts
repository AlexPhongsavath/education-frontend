import { t, type Key, L } from "../i18n";
import { useSite } from "./site";
import type { Look, MenuItem, MenuSettings } from "./types";

/** Built-in pages in their original order, with the route and default label of each. */
export const BUILTIN: { id: string; to: string; key: Key }[] = [
  { id: "about", to: "/about", key: "nav.about" },
  { id: "staff", to: "/staff", key: "nav.staff" },
  { id: "residents", to: "/residents", key: "nav.residents" },
  { id: "news", to: "/news", key: "nav.news" },
  { id: "activities", to: "/activities", key: "nav.activities" },
  { id: "research", to: "/research", key: "nav.research" },
  { id: "calendar", to: "/calendar", key: "nav.calendar" },
  { id: "downloads", to: "/downloads", key: "nav.downloads" },
  { id: "hospitals", to: "/hospitals", key: "nav.hospitals" },
  { id: "contact", to: "/contact", key: "nav.contact" },
];

/** The site's art and icons. Menus saved before looks existed: medical for the medical sector (and no menu at all), general otherwise. */
export const lookOf = (m?: Pick<MenuSettings, "sector" | "look"> | null): Look => m?.look ?? ((m?.sector ?? "medical") === "medical" ? "medical" : "general");

export const pagePath = (m: Pick<MenuItem, "id" | "type">) => (m.type === "custom" ? `/p/${m.id}` : (BUILTIN.find((b) => b.id === m.id)?.to ?? "/"));

export interface NavLink {
  to: string;
  label: string;
}
export interface NavItem extends NavLink {
  /** Set for a heading: it has no page of its own (`to` is its first page). */
  heading?: boolean;
  children: NavLink[];
}

/**
 * Home, then the menu-bar items that are on. A page under an item that is off or missing shows in the bar
 * itself; a heading with no page on under it is left out.
 */
function navTree(items: MenuItem[], label: (id: string) => string): NavItem[] {
  const on = items.filter((x) => x.on);
  const name = (x: MenuItem) => (x.type === "builtin" ? label(x.id) : L(x, "label"));
  const isTop = (x: MenuItem) => !x.parent || !on.some((p) => p.id === x.parent && !p.parent);
  const out: NavItem[] = [{ to: "/", label: t("nav.home"), children: [] }];
  for (const x of on) {
    if (!isTop(x) || (x.type === "heading" && x.parent)) continue;
    const children = on.filter((c) => c.parent === x.id && c.type !== "heading").map((c) => ({ to: pagePath(c), label: name(c) }));
    if (x.type === "heading") {
      if (children.length) out.push({ to: children[0]!.to, label: name(x), heading: true, children });
    } else out.push({ to: pagePath(x), label: name(x), children });
  }
  return out;
}

/**
 * The school's menu (Settings → Menu & pages). While the site settings load, and for a school that
 * never saved a menu, it is the original menu: every built-in page, default names.
 */
export function useMenu() {
  const site = useSite().data;
  const items: MenuItem[] = site?.menu?.items ?? BUILTIN.map((b) => ({ id: b.id, type: "builtin", on: true, label_la: "", label_en: "" }));
  const find = (id: string, type: MenuItem["type"] = "builtin") => items.find((x) => x.id === id && x.type === type);
  const label = (id: string): string => {
    const own = L(find(id), "label");
    if (own) return own;
    const b = BUILTIN.find((x) => x.id === id);
    return b ? t(b.key) : id;
  };
  return {
    loaded: !!site,
    sector: site?.menu?.sector ?? "medical",
    /** Medical art and icons (cross, heartbeat, hospital) rather than the general ones (book, dots, grid). */
    medical: lookOf(site?.menu) === "medical",
    items,
    /** The menu bar: Home, then the items that are on, in the school's order, each with the pages of its dropdown. */
    nav: navTree(items, label),
    /** Every page that is on, without headings (footer links). */
    pages: [{ to: "/", label: t("nav.home") }, ...items.filter((x) => x.on && x.type !== "heading").map((x) => ({ to: pagePath(x), label: x.type === "builtin" ? label(x.id) : L(x, "label") }))],
    /** A built-in page is on (a built-in page missing from the saved menu counts as off). */
    on: (id: string) => !site || !!find(id)?.on,
    label,
    custom: (slug: string) => items.find((x) => x.type === "custom" && x.id === slug),
  };
}
