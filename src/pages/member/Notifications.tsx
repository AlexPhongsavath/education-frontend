import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, BookOpen, CheckCheck, Megaphone, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { Empty, Loading } from "../../components/ui";
import { fmtDate, L, t } from "../../i18n";
import { api } from "../../lib/api";
import { useNotifications } from "../../lib/classroom";

export function NotificationsPage() {
  const q = useNotifications();
  const qc = useQueryClient();
  const read = useMutation({ mutationFn: () => api("/notifications", { method: "POST" }), onSuccess: () => void qc.invalidateQueries({ queryKey: ["notifications"] }) });
  const items = q.data?.items ?? [];
  const link = (n: (typeof items)[number]) => (n.kind === "lesson" ? `/learn/lessons/${n.target_id}` : n.kind === "reply" ? `/learn/lessons/${n.target_id}` : `/learn/classes/${n.class_id}`);
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="page-title">
        <h1>{t("member.notifications")}</h1>
        {(q.data?.unread ?? 0) > 0 && <button className="btn btn-outline btn-sm" onClick={() => read.mutate()}><CheckCheck size={16} /> {t("member.markRead")}</button>}
      </div>
      {q.isLoading ? <Loading rows={3} height={64} /> : !items.length ? <div className="panel"><Empty text={t("member.noNotifications")} icon={<Bell size={28} />} /></div> : (
        <div className="stack" style={{ display: "grid", gap: 8 }}>
          {items.map((n) => (
            <Link key={n.id} to={link(n)} className="lesson-row" style={{ background: n.read_at ? "var(--panel)" : "var(--primary-soft)" }}>
              <span className="li" aria-hidden="true">{n.kind === "lesson" ? <BookOpen size={18} /> : n.kind === "reply" ? <MessageSquare size={18} /> : <Megaphone size={18} />}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3 style={{ fontSize: 15 }}>{n.text}</h3>
                <div className="sub"><span>{L({ name_la: n.class_la, name_en: n.class_en }, "name")}</span><span>{fmtDate(n.created_at, { withTime: true })}</span></div>
              </div>
              {!n.read_at && <span className="dot" style={{ minWidth: 10, height: 10, padding: 0 }} aria-label="new" />}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
