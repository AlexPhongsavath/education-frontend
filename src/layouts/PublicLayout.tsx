import { ChevronDown, Download, Expand, Facebook, GraduationCap, LayoutDashboard, LogIn, Mail, MapPin, Menu, Moon, Phone, Shrink, SlidersHorizontal, Sun, X, Youtube } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/auth";
import { InstallButton, useInstallFlow } from "../components/InstallApp";
import { Modal } from "../components/ui";
import { getLocale, L, setLocale, t, type Key } from "../i18n";
import { api, mediaUrl } from "../lib/api";
import { useSite } from "../lib/site";
import { useFullscreen } from "../lib/fullscreen";
import { useMenu, type NavItem } from "../lib/menu";
import { useSchoolTheme, useThemeMode } from "../lib/theme";
import type { Home } from "../lib/types";
import { useQuery } from "@tanstack/react-query";

export function BrandMark({ logo, size }: { logo: string | null | undefined; size?: number }) {
  return (
    <span className="brand-mark" style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      {logo ? <img src={mediaUrl(logo)} alt="" /> : <GraduationCap size={size ? size * 0.5 : 28} strokeWidth={1.75} />}
    </span>
  );
}

/** Inline SVG flags (emoji flags don't render on Windows). */
function Flag({ id }: { id: "lo" | "en" }) {
  const style = { borderRadius: 2, boxShadow: "0 0 0 1px rgba(0,0,0,.15)", flexShrink: 0 } as const;
  if (id === "lo") {
    return (
      <svg width="22" height="15" viewBox="0 0 30 20" aria-hidden style={style}>
        <rect width="30" height="20" fill="#CE1126" />
        <rect y="5" width="30" height="10" fill="#002868" />
        <circle cx="15" cy="10" r="4" fill="#fff" />
      </svg>
    );
  }
  return (
    <svg width="22" height="15" viewBox="0 0 60 40" aria-hidden style={style}>
      <rect width="60" height="40" fill="#012169" />
      <path d="M0 0L60 40M60 0L0 40" stroke="#fff" strokeWidth="8" />
      <path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" strokeWidth="3" />
      <path d="M30 0V40M0 20H60" stroke="#fff" strokeWidth="13" />
      <path d="M30 0V40M0 20H60" stroke="#C8102E" strokeWidth="8" />
    </svg>
  );
}

/** One tap swaps the language, like the POS: shows the current one (Lao by default) with its flag. */
export function LangToggle({ className = "screen-tool lang" }: { className?: string }) {
  const loc = getLocale();
  const next = loc === "lo" ? "en" : "lo";
  const names = { lo: "ລາວ", en: "EN" } as const;
  const full = { lo: "ລາວ", en: "English" } as const;
  return (
    <button type="button" className={className} lang={loc} onClick={() => setLocale(next)}
      aria-label={`${t("lang.switch")}: ${full[loc]} → ${full[next]}`} title={full[next]}>
      <Flag id={loc} /> <span>{names[loc]}</span>
    </button>
  );
}

/** One-tap sun/moon switch between light and dark (like the POS). `light`: the small version for the dark top strip. */
export function ThemeToggle({ light, className }: { light?: boolean; className?: string }) {
  const { dark, toggle } = useThemeMode();
  const label = dark ? t("theme.toLight") : t("theme.toDark");
  const Icon = dark ? Sun : Moon;
  return (
    <button type="button" className={className ?? "icon-btn"} style={light ? { width: 32, height: 32 } : undefined} aria-label={label} title={label} onClick={toggle}>
      <Icon size={light ? 16 : 20} aria-hidden />
    </button>
  );
}

/**
 * Install app · full screen · light/dark · language, as one pill, on every screen (public header, signed-in
 * and admin shells). Phones hide full screen (iPhone has none; a phone app comes from Install instead).
 */
/**
 * "⚙ Screen ▾": a small menu with install app, full screen and light/dark (tablets and computers).
 * `up`: opens upwards (the signed-in sidebar sits at the bottom of the screen).
 */
function ScreenMenu({ up }: { up?: boolean }) {
  const full = useFullscreen();
  const install = useInstallFlow();
  const { dark, toggle } = useThemeMode();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const ThemeIcon = dark ? Sun : Moon;
  return (
    <span className="screen-menu" ref={box}>
      <button type="button" className="screen-menu-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={18} aria-hidden /> <span>{t("screen.tools")}</span> <ChevronDown size={14} aria-hidden className="chev" />
      </button>
      {open && (
        <span className={`screen-menu-pop${up ? " up" : ""}`} role="menu">
          {install.show && (
            <button type="button" role="menuitem" onClick={pick(() => void install.start())}>
              <Download size={18} aria-hidden /> {t("install.button")}
            </button>
          )}
          {full.supported && (
            <button type="button" role="menuitem" onClick={pick(full.toggle)}>
              {full.on ? <Shrink size={18} aria-hidden /> : <Expand size={18} aria-hidden />} {full.on ? t("screen.exitFullscreen") : t("screen.fullscreen")}
            </button>
          )}
          <button type="button" role="menuitem" onClick={pick(toggle)}>
            <ThemeIcon size={18} aria-hidden /> {dark ? t("screen.lightMode") : t("screen.darkMode")}
          </button>
        </span>
      )}
      {install.sheet}
    </span>
  );
}

/**
 * The screen tools on every page (public header, sign-in, signed-in and admin shells).
 * Tablets and computers: [⚙ Screen ▾] [🇱🇦 ລາວ]. Phones: one pill [☾ | 🇱🇦 ລາວ] (plus ⬇ install outside the
 * public header, whose menu drawer has its own install button); a phone has no full screen.
 */
export function ScreenTools({ up }: { up?: boolean }) {
  return (
    <span className="screen-tools-row">
      <ScreenMenu up={up} />
      <span className="screen-tools" role="group" aria-label={t("screen.tools")}>
        <InstallButton tool className="st-install" />
        <ThemeToggle className="screen-tool st-theme" />
        <LangToggle />
      </span>
    </span>
  );
}

function Popup() {
  const home = useQuery({ queryKey: ["home"], queryFn: () => api<Home>("/public/home") });
  const popup = home.data?.popup;
  const key = popup ? `edu.popup.${popup.id}` : "";
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!popup) return;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {
      /* ignore */
    }
    const id = setTimeout(() => setOpen(true), 800);
    return () => clearTimeout(id);
  }, [popup, key]);
  if (!popup || !open) return null;
  const close = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
  };
  return (
    <Modal title={L(popup, "title")} onClose={close} footer={<button className="btn btn-primary" onClick={close}>{t("common.close")}</button>}>
      {popup.image_key && <img src={mediaUrl(popup.image_key)} alt="" style={{ borderRadius: 10, marginBottom: 16 }} />}
      <p style={{ margin: 0 }}>{L(popup, "summary")}</p>
      {popup.url && (
        <p style={{ marginTop: 16 }}>
          <a href={popup.url}>{t("common.readMore")}</a>
        </p>
      )}
    </Modal>
  );
}

/**
 * The phone menu. A group (an item with pages under it) folds: it starts closed each time the menu opens,
 * and its chevron opens and closes it. A heading folds from its whole row; an item that is also a page
 * keeps its link and folds from the chevron. A closed group holding the current page is marked.
 */
function DrawerNav({ nav, here }: { nav: NavItem[]; here: (to: string) => boolean }) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const base = useId();
  const toggle = (i: number) => setOpen((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  return (
    <nav>
      {nav.map((n, i) => {
        const key = n.to + n.label;
        if (!n.children.length) {
          return n.heading ? <div key={key} className="drawer-h">{n.label}</div> : <NavLink key={key} to={n.to} end={n.to === "/"}>{n.label}</NavLink>;
        }
        const isOpen = open.has(i);
        const id = `${base}-${i}`;
        const inside = n.children.some((c) => here(c.to));
        const chevron = <ChevronDown className="drawer-chev" size={20} aria-hidden="true" />;
        return (
          <div key={key} className={`drawer-group${inside ? " inside" : ""}`} data-open={isOpen}>
            {n.heading ? (
              <button type="button" className="drawer-row" aria-expanded={isOpen} aria-controls={id} onClick={() => toggle(i)}>
                <span>{n.label}</span>{chevron}
              </button>
            ) : (
              <div className="drawer-row split">
                <NavLink to={n.to}>{n.label}</NavLink>
                <button type="button" className="drawer-fold" aria-label={n.label} aria-expanded={isOpen} aria-controls={id} onClick={() => toggle(i)}>{chevron}</button>
              </div>
            )}
            <div id={id} className="drawer-body" inert={!isOpen}>
              <div className="drawer-inner">
                {n.children.map((c) => <NavLink key={c.to} to={c.to} className="sub">{c.label}</NavLink>)}
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

/** Room the school's name keeps next to the menu bar before the menu folds into ☰ (logo + a readable name). */
const BRAND_MIN = 280;
/** Space between the menu bar and the buttons (.header .nav + .actions margin on wide screens). */
const NAV_GAP = 32;

/**
 * True when the menu bar doesn't fit between the school's name and the buttons. Each school has its own menu
 * and the labels change with the language, so a fixed breakpoint can't know: measure. In compact mode the
 * menu stays laid out but invisible (.header.compact .nav), so its full width can still be read.
 */
function useNavFolds(header: RefObject<HTMLElement | null>) {
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const el = header.current;
    const bar = el?.querySelector<HTMLElement>(".bar");
    const list = el?.querySelector<HTMLElement>(".nav-top");
    const actions = el?.querySelector<HTMLElement>(".actions");
    if (!bar || !list || !actions) return;
    const check = () => {
      const navW = list.scrollWidth;
      if (!navW) return setCompact(false); // phones: the menu is display:none and ☰ is always on
      const cs = getComputedStyle(bar);
      const inner = bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const gap = parseFloat(cs.columnGap) || 0; // between name and menu, and between menu and buttons
      const menuBtn = actions.querySelector<HTMLElement>(".menu-btn");
      const actionsW = actions.offsetWidth - (menuBtn?.offsetWidth ? menuBtn.offsetWidth + 10 : 0);
      setCompact(BRAND_MIN + gap * 2 + navW + NAV_GAP + actionsW > inner);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(bar);
    ro.observe(list);
    ro.observe(actions);
    return () => ro.disconnect();
  }, [header]);
  return compact;
}

export function PublicLayout() {
  const site = useSite();
  const menu = useMenu();
  const NAV = menu.nav;
  const { me } = useAuth();
  const loc = useLocation();
  const [drawer, setDrawer] = useState(false);
  /** The menu-bar item whose dropdown is open, and the height of the panel behind it. */
  const [open, setOpen] = useState<number | null>(null);
  const [panelH, setPanelH] = useState(0);
  const headerRef = useRef<HTMLElement>(null);
  const compact = useNavFolds(headerRef);
  const here = (to: string) => loc.pathname === to || (to !== "/" && loc.pathname.startsWith(`${to}/`));
  useLayoutEffect(() => {
    const sub = open === null ? null : headerRef.current?.querySelector<HTMLElement>(`#nav-sub-${open}`);
    setPanelH(sub?.offsetHeight ?? 0);
  }, [open]);
  useSchoolTheme(site.data?.theme);
  useEffect(() => {
    setDrawer(false);
    setOpen(null);
  }, [loc.pathname]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    // One visit per browser per day for the counter.
    const day = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem("edu.visit") === day) return;
      localStorage.setItem("edu.visit", day);
    } catch {
      return;
    }
    void fetch("/api/public/visit", { method: "POST" });
  }, []);
  const s = site.data?.site;
  const name = L(s, "name") || L(site.data?.school, "name");
  const parent = L(s, "parent");
  useEffect(() => {
    if (name) document.title = parent ? `${name} · ${parent}` : name;
  }, [name, parent]);

  const home = useQuery({ queryKey: ["home"], queryFn: () => api<Home>("/public/home") });
  const year = new Date().getFullYear();
  /** "My classes" when signed in, otherwise "Sign in": in the header from tablet up, in the menu drawer on phones. */
  const enter = (className: string) =>
    me ? (
      <Link to="/learn" className={className}>
        <LayoutDashboard size={18} /> <span className="login-label">{t("nav.myClasses")}</span>
      </Link>
    ) : (
      <Link to="/login" className={className}>
        <LogIn size={18} /> <span className="login-label">{t("nav.login")}</span>
      </Link>
    );

  return (
    <>
      <a href="#main" className="skip">
        {t("nav.skip")}
      </a>
      <header className={`header${compact ? " compact" : ""}`} ref={headerRef} onMouseLeave={() => setOpen(null)} onKeyDown={(e) => e.key === "Escape" && setOpen(null)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOpen(null)}>
        <div className="container bar">
          <Link to="/" className="brand" aria-label={name}>
            <BrandMark logo={s?.logo_key} />
            <span className="brand-text">
              <span className="brand-name" style={{ display: "block" }}>{name || " "}</span>
              <span className="brand-sub" style={{ display: "block" }}>{parent}</span>
            </span>
          </Link>
          <nav className="nav" aria-label="Main">
            <ul className="nav-top">
              {NAV.map((n, i) => {
                const has = n.children.length > 0;
                const isOpen = open === i;
                const active = n.to === "/" ? loc.pathname === "/" : n.children.some((c) => here(c.to)) || (!n.heading && here(n.to));
                // Touch screens have no hover: the first tap on an item with a dropdown opens it.
                const tap = (e: MouseEvent) => {
                  if (n.heading || (has && !isOpen && (e.nativeEvent as PointerEvent).pointerType === "touch")) {
                    e.preventDefault();
                    setOpen(isOpen ? null : i);
                  }
                };
                return (
                  <li key={n.to + n.label} className={isOpen ? "open" : undefined} onMouseEnter={() => setOpen(has ? i : null)} onFocus={() => setOpen(has ? i : null)}>
                    {n.heading ? (
                      <button type="button" className={`nav-top-link${active ? " active" : ""}`} aria-expanded={isOpen} aria-controls={`nav-sub-${i}`} onClick={tap}>
                        {n.label} <ChevronDown size={14} aria-hidden />
                      </button>
                    ) : (
                      <Link to={n.to} className={`nav-top-link${active ? " active" : ""}`} aria-current={n.to === loc.pathname ? "page" : undefined} aria-expanded={has ? isOpen : undefined} onClick={tap}>
                        {n.label} {has && <ChevronDown size={14} aria-hidden />}
                      </Link>
                    )}
                    {has && (
                      <ul className="nav-sub" id={`nav-sub-${i}`} hidden={!isOpen}>
                        {n.children.map((c) => (
                          <li key={c.to}>
                            <NavLink to={c.to} onClick={() => setOpen(null)}>{c.label}</NavLink>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="actions">
            <ScreenTools />
            {enter("btn btn-primary header-cta")}
            <button className="icon-btn menu-btn" aria-label={t("nav.menu")} aria-expanded={drawer} onClick={() => setDrawer(true)}>
              <Menu size={24} />
            </button>
          </div>
        </div>
        <div className={`mega-bg${panelH ? " on" : ""}`} style={{ height: panelH }} aria-hidden />
      </header>

      {drawer && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawer(false)} />
          <aside className="drawer" aria-label={t("nav.menu")}>
            <header>
              <strong>{t("nav.menu")}</strong>
              <button className="icon-btn" aria-label={t("nav.close")} onClick={() => setDrawer(false)}>
                <X size={22} />
              </button>
            </header>
            <DrawerNav nav={NAV} here={here} />
            <div className="drawer-foot">
              <InstallButton />
              {enter("btn btn-primary drawer-cta")}
            </div>
          </aside>
        </>
      )}

      <main id="main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="footer-accent" />
        <div className="container footer-top">
          <div>
            <div className="fbrand">
              <BrandMark logo={s?.logo_key} size={52} />
              <div>
                <div className="brand-name">{name}</div>
                <div className="brand-sub">{parent}</div>
              </div>
            </div>
            <p style={{ maxWidth: 380 }}>{L(s, "footer")}</p>
            <div className="row" style={{ gap: 8 }}>
              {s?.facebook && (
                <a className="icon-btn" href={s.facebook} target="_blank" rel="noreferrer" aria-label="Facebook">
                  <Facebook size={20} />
                </a>
              )}
              {s?.youtube && (
                <a className="icon-btn" href={s.youtube} target="_blank" rel="noreferrer" aria-label="YouTube">
                  <Youtube size={20} />
                </a>
              )}
            </div>
          </div>
          <div>
            <h3>{t("footer.quick")}</h3>
            <ul style={{ gridTemplateColumns: "1fr 1fr" }}>
              {menu.pages.slice(1).map((n) => (
                <li key={n.to}>
                  <Link to={n.to}>{n.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>{t("footer.contact")}</h3>
            <ul>
              {L(s, "address") && (
                <li className="row" style={{ alignItems: "flex-start" }}>
                  <MapPin size={16} style={{ flex: "none", marginTop: 4 }} /> {L(s, "address")}
                </li>
              )}
              {s?.phone && (
                <li className="row">
                  <Phone size={16} /> <a href={`tel:${s.phone.replace(/\s/g, "")}`}>{s.phone}</a>
                </li>
              )}
              {s?.email && (
                <li className="row">
                  <Mail size={16} /> <a href={`mailto:${s.email}`}>{s.email}</a>
                </li>
              )}
            </ul>
            {home.data && (
              <div className="visits" style={{ marginTop: 24 }}>
                <div>
                  <b>{home.data.visitors.today.toLocaleString()}</b>
                  {t("home.visitorsToday")}
                </div>
                <div>
                  <b>{home.data.visitors.total.toLocaleString()}</b>
                  {t("home.visitorsTotal")}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="container footer-bottom">
          <span>{t("footer.rights", { year, name: name || "" })}</span>
          <span>{parent}</span>
        </div>
      </footer>
      <Popup />
    </>
  );
}
