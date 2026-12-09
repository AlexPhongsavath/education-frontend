import { Bell, BookOpen, Globe, LayoutDashboard, LogOut, QrCode, Settings, UserRound } from "lucide-react";
import { useEffect } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/auth";
import { Avatar, Loading, Toasts } from "../components/ui";
import { L, t } from "../i18n";
import { useNotifications } from "../lib/classroom";
import { useSite } from "../lib/site";
import { useSchoolTheme } from "../lib/theme";
import { BrandMark, LangSwitch, ThemeMenu } from "./PublicLayout";

/** Signed-in area: sidebar on desktop, top bar + bottom tabs on phones. */
export function MemberLayout() {
  const { me, loading, signOut, canAny } = useAuth();
  const site = useSite();
  useSchoolTheme(site.data?.theme);
  const loc = useLocation();
  const notes = useNotifications();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  if (loading) return <div className="page"><Loading /></div>;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (me.must_set_email || me.must_change_password) return <Navigate to="/setup" replace />;

  const name = L(me, "name") || me.login_id || "";
  const unread = notes.data?.unread ?? 0;
  const isAdmin = canAny(["settings.manage", "users.manage", "roles.manage", "pages.edit", "storage.view", "logs.view", "class.manage_all", "attendance.manage_all"]) || me.permissions.some((p) => /^(news|activity|staff|resident|research|award|document|event|link|banner|popup|hospital)\./.test(p));
  const s = site.data?.site;

  return (
    <div className="app">
      <aside className="side" aria-label={t("member.dashboard")}>
        <Link to="/" className="brand">
          <BrandMark logo={s?.logo_key} />
          <span className="brand-text">
            <span className="brand-name">{L(s, "short") || L(s, "name")}</span>
            <span className="brand-sub">{L(s, "parent")}</span>
          </span>
        </Link>
        <nav>
          <NavLink to="/learn" end><LayoutDashboard size={20} /> {t("member.dashboard")}</NavLink>
          <NavLink to="/learn/classes"><BookOpen size={20} /> {t("member.classes")}</NavLink>
          <NavLink to="/learn/scan"><QrCode size={20} /> {t("member.scan")}</NavLink>
          <NavLink to="/learn/notifications"><Bell size={20} /> {t("member.notifications")} {unread > 0 && <span className="dot">{unread}</span>}</NavLink>
          <NavLink to="/learn/profile"><UserRound size={20} /> {t("member.profile")}</NavLink>
          {isAdmin && (
            <>
              <div className="nav-h">{t("member.admin")}</div>
              <NavLink to="/admin"><Settings size={20} /> {t("admin.title")}</NavLink>
            </>
          )}
          <a href="/"><Globe size={20} /> {t("member.website")}</a>
        </nav>
        <div className="spacer" />
        <div className="row" style={{ padding: "0 12px", gap: 8 }}>
          <span className="seg seg-dark"><LangSwitch /></span>
          <ThemeMenu />
        </div>
        <div className="me">
          <Avatar name={name} photo={me.photo_key} />
          <span className="who">
            <b>{name}</b>
            <small>{me.login_id ?? me.email}</small>
          </span>
          <button className="icon-btn" onClick={signOut} aria-label={t("member.signOut")} title={t("member.signOut")}><LogOut size={18} /></button>
        </div>
      </aside>

      <header className="appbar">
        <Link to="/learn" className="brand" style={{ flex: 1, minWidth: 0 }}>
          <BrandMark logo={s?.logo_key} />
          <span className="brand-text" style={{ minWidth: 0 }}>
            <span className="brand-name" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{L(s, "short") || L(s, "name")}</span>
          </span>
        </Link>
        <span className="seg seg-dark"><LangSwitch /></span>
        <Link to="/learn/profile" aria-label={t("member.profile")}><Avatar name={name} photo={me.photo_key} size={36} /></Link>
      </header>

      <main className="app-main" id="main">
        <Outlet />
      </main>

      <nav className="bottom-nav" aria-label={t("member.dashboard")}>
        <NavLink to="/learn" end><LayoutDashboard size={22} /> {t("member.dashboard")}</NavLink>
        <NavLink to="/learn/classes"><BookOpen size={22} /> {t("member.classes")}</NavLink>
        <NavLink to="/learn/scan" className="scan"><span className="ic"><QrCode size={22} /></span><span className="lb">{t("member.scan")}</span></NavLink>
        <NavLink to="/learn/notifications" style={{ position: "relative" }}><Bell size={22} /> {t("member.notifications")}{unread > 0 && <span className="dot" style={{ position: "absolute", top: 4, right: "calc(50% - 22px)" }}>{unread}</span>}</NavLink>
      </nav>
      <Toasts />
    </div>
  );
}
