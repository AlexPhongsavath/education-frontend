import { Facebook, GraduationCap, LayoutDashboard, LogIn, Mail, MapPin, Menu, Monitor, Moon, Palette, Phone, Sun, X, Youtube } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/auth";
import { Modal } from "../components/ui";
import { getLocale, L, setLocale, t, type Key } from "../i18n";
import { api, mediaUrl } from "../lib/api";
import { useSite } from "../lib/site";
import { useSchoolTheme, useThemeMode, type ThemeMode } from "../lib/theme";
import type { Home } from "../lib/types";
import { useQuery } from "@tanstack/react-query";

export const NAV: { to: string; key: Key }[] = [
  { to: "/", key: "nav.home" },
  { to: "/about", key: "nav.about" },
  { to: "/staff", key: "nav.staff" },
  { to: "/residents", key: "nav.residents" },
  { to: "/news", key: "nav.news" },
  { to: "/activities", key: "nav.activities" },
  { to: "/research", key: "nav.research" },
  { to: "/calendar", key: "nav.calendar" },
  { to: "/downloads", key: "nav.downloads" },
  { to: "/hospitals", key: "nav.hospitals" },
  { to: "/contact", key: "nav.contact" },
];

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

export function ThemeMenu({ light }: { light?: boolean }) {
  const { mode, setMode } = useThemeMode();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const opts: { id: ThemeMode; key: Key; icon: typeof Sun }[] = [
    { id: "light", key: "theme.light", icon: Sun },
    { id: "dark", key: "theme.dark", icon: Moon },
    { id: "system", key: "theme.system", icon: Monitor },
  ];
  const Icon = mode === "dark" ? Moon : mode === "light" ? Sun : Monitor;
  return (
    <div className="menu" ref={ref}>
      <button className="icon-btn" style={light ? { width: 32, height: 32 } : undefined} aria-haspopup="menu" aria-expanded={open} aria-label={t("theme.title")} onClick={() => setOpen((o) => !o)}>
        {light ? <Icon size={16} /> : <Palette size={20} />}
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          <div className="mh">{t("theme.mode")}</div>
          {opts.map((o) => (
            <button key={o.id} className="mi" role="menuitemradio" aria-checked={mode === o.id} onClick={() => (setMode(o.id), setOpen(false))}>
              <o.icon size={16} /> {t(o.key)}
            </button>
          ))}
        </div>
      )}
    </div>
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

export function PublicLayout() {
  const site = useSite();
  const { me } = useAuth();
  const loc = useLocation();
  const [drawer, setDrawer] = useState(false);
  useSchoolTheme(site.data?.theme);
  useEffect(() => {
    setDrawer(false);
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
          <ThemeMenu light />
        </div>
      </div>
      <header className="header">
        <div className="container bar">
          <Link to="/" className="brand" aria-label={name}>
            <BrandMark logo={s?.logo_key} />
            <span className="brand-text">
              <span className="brand-name" style={{ display: "block" }}>{name || " "}</span>
              <span className="brand-sub" style={{ display: "block" }}>{parent}</span>
            </span>
          </Link>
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
        <nav className="nav" aria-label="Main">
          <div className="container">
            <ul>
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} end={n.to === "/"}>
                    {t(n.key)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </nav>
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
            <nav>
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.to === "/"}>
                  {t(n.key)}
                </NavLink>
              ))}
            </nav>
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
              {NAV.slice(1).map((n) => (
                <li key={n.to}>
                  <Link to={n.to}>{t(n.key)}</Link>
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
