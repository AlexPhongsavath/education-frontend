import { ArrowLeft, Bell, BookOpen, CalendarCheck, FileText, Gauge, Globe, HardDrive, History, LayoutDashboard, LogOut, QrCode, Settings, Shield, UserRound, Users } from "lucide-react";
import { useEffect } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/auth";
import { Avatar, Loading, Toasts } from "../components/ui";
import { L, t, type Key } from "../i18n";
import { useNotifications } from "../lib/classroom";
import { useSite } from "../lib/site";
import { useSchoolTheme } from "../lib/theme";
import { BrandMark, LangSwitch, ThemeMenu } from "./PublicLayout";

const CONTENT_RE = /^(news|activity|staff|resident|research|award|document|event|link|banner|popup|hospital)\./;

/** Admin menu, each item shown only with one of its permissions. */
export const ADMIN_NAV: { to: string; key: Key; icon: typeof Gauge; perms: string[] | "content" }[] = [
  { to: "/admin", key: "admin.overview", icon: Gauge, perms: [] },
  { to: "/admin/content", key: "admin.content", icon: FileText, perms: "content" },
  { to: "/admin/settings", key: "admin.settings", icon: Settings, perms: ["settings.manage", "pages.edit"] },
  { to: "/admin/users", key: "admin.users", icon: Users, perms: ["users.manage"] },
  { to: "/admin/roles", key: "admin.roles", icon: Shield, perms: ["roles.manage"] },
  { to: "/admin/attendance", key: "admin.attendance", icon: CalendarCheck, perms: ["attendance.manage_all"] },
  { to: "/admin/storage", key: "admin.storage", icon: HardDrive, perms: ["storage.view", "storage.manage"] },
  { to: "/admin/logs", key: "admin.logs", icon: History, perms: ["logs.view"] },
];

/** Signed-in area: sidebar on desktop, top bar + bottom tabs on phones. The admin pages use the same shell with their own menu. */
export function MemberLayout({ admin = false }: { admin?: boolean }) {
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
  const hasContent = me.permissions.includes("*") || me.permissions.some((p) => CONTENT_RE.test(p)) || canAny(["pages.edit"]);
  const adminNav = ADMIN_NAV.filter((n) => (n.perms === "content" ? hasContent : n.perms.length === 0 || canAny(n.perms)));
  const isAdmin = adminNav.length > 1;
  if (admin && !isAdmin) return <Navigate to="/learn" replace />;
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
        {admin ? (
          <nav>
            <NavLink to="/learn" end><ArrowLeft size={20} /> {t("admin.backToLearn")}</NavLink>
            <div className="nav-h">{t("admin.title")}</div>
            {adminNav.map((n) => <NavLink key={n.to} to={n.to} end={n.to === "/admin"}><n.icon size={20} /> {t(n.key)}</NavLink>)}
            <a href="/"><Globe size={20} /> {t("member.website")}</a>
          </nav>
        ) : (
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
        )}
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

      {admin && (
        <nav className="admin-tabs" aria-label={t("admin.title")}>
          {adminNav.map((n) => <NavLink key={n.to} to={n.to} end={n.to === "/admin"}>{t(n.key)}</NavLink>)}
        </nav>
      )}
      <main className="app-main" id="main">
        <Outlet />
      </main>

      {!admin && <nav className="bottom-nav" aria-label={t("member.dashboard")}>
        <NavLink to="/learn" end><LayoutDashboard size={22} /> {t("member.dashboard")}</NavLink>
        <NavLink to="/learn/classes"><BookOpen size={22} /> {t("member.classes")}</NavLink>
        <NavLink to="/learn/scan" className="scan"><span className="ic"><QrCode size={22} /></span><span className="lb">{t("member.scan")}</span></NavLink>
        <NavLink to="/learn/notifications" style={{ position: "relative" }}><Bell size={22} /> {t("member.notifications")}{unread > 0 && <span className="dot" style={{ position: "absolute", top: 4, right: "calc(50% - 22px)" }}>{unread}</span>}</NavLink>
      </nav>}
      <Toasts />
    </div>
  );
}
