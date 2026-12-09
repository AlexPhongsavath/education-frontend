import { useQuery } from "@tanstack/react-query";
import { BookOpen, DollarSign, HardDrive, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { fmtDate, L, t } from "../../i18n";
import { api } from "../../lib/api";
import { fmtSize, type ClassItem } from "../../lib/classroom";
import { ADMIN_NAV } from "../../layouts/MemberLayout";
import { useSite } from "../../lib/site";

interface Log { id: string; action: string; target: string | null; created_at: string; name_la: string | null; name_en: string | null }

export function OverviewPage() {
  const { can, canAny, me } = useAuth();
  const site = useSite();
  const users = useQuery({ queryKey: ["ov-users"], queryFn: () => api<{ total: number }>("/admin/users?limit=1"), enabled: can("users.manage") });
  const pending = useQuery({ queryKey: ["ov-pending"], queryFn: async () => (await api<{ items: { pending_setup: boolean }[] }>("/admin/users?limit=500")).items.filter((u) => u.pending_setup).length, enabled: can("users.manage") });
  const classes = useQuery({ queryKey: ["classes", false, true], queryFn: () => api<ClassItem[]>("/classes?all=1"), enabled: can("class.manage_all") });
  const storage = useQuery({ queryKey: ["admin-storage"], queryFn: () => api<{ total: { bytes: number; files: number }; cost: { total: number } }>("/admin/storage"), enabled: canAny(["storage.view", "storage.manage"]) });
  const logs = useQuery({ queryKey: ["ov-logs"], queryFn: () => api<{ items: Log[] }>("/admin/logs?kind=audit"), enabled: can("logs.view") });
  const hasContent = me?.permissions.includes("*") || me?.permissions.some((p) => /^(news|activity|staff|resident|research|award|document|event|link|banner|popup|hospital)\./.test(p));
  const shortcuts = ADMIN_NAV.filter((n) => n.to !== "/admin" && (n.perms === "content" ? hasContent : canAny(n.perms)));
  return (
    <div className="page">
      <div className="page-title"><div><h1>{t("admin.title")}</h1><p className="sub">{L(site.data?.site, "name")}</p></div></div>
      <div className="kpis">
        {users.data && <Link to="/admin/users" className="kpi kpi-link"><div className="lab"><Users size={16} /> {t("overview.users")}</div><div className="val">{users.data.total}</div><div className="muted" style={{ fontSize: 13 }}>{pending.data ? t("overview.pending", { n: pending.data }) : " "}</div></Link>}
        {classes.data && <Link to="/learn/classes" className="kpi kpi-link"><div className="lab"><BookOpen size={16} /> {t("overview.classes")}</div><div className="val">{classes.data.length}</div></Link>}
        {storage.data && <Link to="/admin/storage" className="kpi kpi-link"><div className="lab"><HardDrive size={16} /> {t("storage.used")}</div><div className="val">{fmtSize(storage.data.total.bytes)}</div><div className="muted" style={{ fontSize: 13 }}>{t("storage.files", { n: storage.data.total.files })}</div></Link>}
        {storage.data && <Link to="/admin/storage" className="kpi kpi-link"><div className="lab"><DollarSign size={16} /> {t("storage.estimate")}</div><div className="val">${storage.data.cost.total.toFixed(2)}</div></Link>}
      </div>
      <div className="lesson-layout">
        <section className="panel">
          <h2 style={{ fontSize: 18 }}>{t("overview.shortcuts")}</h2>
          <div className="grid grid-2" style={{ gap: 12 }}>
            {shortcuts.map((n) => <Link key={n.to} to={n.to} className="mat"><span className="mi-ic"><n.icon size={20} /></span><b>{t(n.key)}</b></Link>)}
          </div>
        </section>
        {logs.data && (
          <aside className="panel">
            <h2 style={{ fontSize: 18 }}>{t("overview.recent")}</h2>
            <ul className="side-list">
              {logs.data.items.slice(0, 8).map((l) => <li key={l.id} style={{ padding: "8px 0", fontSize: 13 }}><b>{L(l, "name") || "–"}</b> <code>{l.action}</code><small>{fmtDate(l.created_at, { withTime: true })}</small></li>)}
            </ul>
            <Link to="/admin/logs" className="link-more" style={{ fontSize: 14 }}>{t("admin.logs")} →</Link>
          </aside>
        )}
      </div>
    </div>
  );
}
