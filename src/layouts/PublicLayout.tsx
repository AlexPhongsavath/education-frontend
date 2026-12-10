import { ChevronDown, Expand, Facebook, GraduationCap, LayoutDashboard, LogIn, Mail, MapPin, Menu, Moon, Phone, Shrink, Sun, X, Youtube } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/auth";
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

export function LangSwitch() {
  const loc = getLocale();
  return (
    <div className="seg" role="group" aria-label={t("lang.switch")}>
      <button aria-pressed={loc === "lo"} onClick={() => setLocale("lo")} lang="lo">
        ລາວ
      </button>
      <button aria-pressed={loc === "en"} onClick={() => setLocale("en")} lang="en">
        EN
      </button>
    </div>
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

/** Full screen + light/dark as one pill, then the language switch: the signed-in and admin screens (kiosk tablets). */
export function ScreenTools() {
  const full = useFullscreen();
  const label = full.on ? t("screen.exitFullscreen") : t("screen.fullscreen");
  return (
    <span className="screen-tools-row">
      <span className="screen-tools" role="group" aria-label={t("screen.tools")}>
        {full.supported && (
          <button type="button" className="screen-tool" onClick={full.toggle} aria-label={label} aria-pressed={full.on} title={label}>
            {full.on ? <Shrink size={18} aria-hidden /> : <Expand size={18} aria-hidden />}
          </button>
        )}
        <ThemeToggle className="screen-tool" />
      </span>
      <span className="seg seg-dark"><LangSwitch /></span>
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

  return (
    <>
      <a href="#main" className="skip">
        {t("nav.skip")}
      </a>
      <div className="topbar">
        <div className="container">
          {s?.phone && (
            <a href={`tel:${s.phone.replace(/\s/g, "")}`} className="hide-sm">
              <Phone size={13} /> {s.phone}
            </a>
          )}
          {s?.email && (
            <a href={`mailto:${s.email}`} className="hide-sm">
              <Mail size={13} /> {s.email}
            </a>
          )}
          <span className="spacer" />
          <LangSwitch />
          <ThemeToggle light />
        </div>
      </div>
      <header className="header" ref={headerRef} onMouseLeave={() => setOpen(null)} onKeyDown={(e) => e.key === "Escape" && setOpen(null)}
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
            {me ? (
              <Link to="/learn" className="btn btn-primary">
                <LayoutDashboard size={18} /> <span className="login-label">{t("nav.myClasses")}</span>
              </Link>
            ) : (
              <Link to="/login" className="btn btn-primary">
                <LogIn size={18} /> <span className="login-label">{t("nav.login")}</span>
              </Link>
            )}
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
