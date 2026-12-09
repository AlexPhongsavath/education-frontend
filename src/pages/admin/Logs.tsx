import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Empty, Loading } from "../../components/ui";
import { fmtDate, L, t } from "../../i18n";
import { api } from "../../lib/api";

interface Row { id: string; action?: string; target?: string | null; detail?: string | null; login?: string; ok?: number; method?: string; ip?: string | null; created_at: string; name_la: string | null; name_en: string | null }

export function LogsPage() {
  const [kind, setKind] = useState<"audit" | "logins">("audit");
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ["logs", kind, page], queryFn: () => api<{ items: Row[] }>(`/admin/logs?kind=${kind}&page=${page}`), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  return (
    <div className="page">
      <div className="page-title"><h1>{t("admin.logs")}</h1></div>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={kind === "audit"} onClick={() => (setKind("audit"), setPage(1))}>{t("logs.audit")}</button>
        <button role="tab" aria-selected={kind === "logins"} onClick={() => (setKind("logins"), setPage(1))}>{t("logs.logins")}</button>
      </div>
      {q.isLoading ? <Loading rows={4} height={44} /> : !items.length ? <div className="panel"><Empty /></div> : (
        <div className="table-wrap">
          <table className="t">
            <thead>{kind === "audit"
              ? <tr><th>{t("logs.when")}</th><th>{t("logs.who")}</th><th>{t("logs.action")}</th><th>{t("logs.target")}</th></tr>
              : <tr><th>{t("logs.when")}</th><th>{t("logs.who")}</th><th>{t("logs.result")}</th><th>{t("logs.method")}</th><th>{t("logs.ip")}</th></tr>}
            </thead>
            <tbody>
              {items.map((r) => kind === "audit" ? (
                <tr key={r.id}><td style={{ whiteSpace: "nowrap" }}>{fmtDate(r.created_at, { withTime: true })}</td><td>{L(r, "name") || "–"}</td><td><code>{r.action}</code></td><td style={{ fontSize: 12 }} className="muted">{r.detail && r.detail !== "{}" ? r.detail : r.target}</td></tr>
              ) : (
                <tr key={r.id}><td style={{ whiteSpace: "nowrap" }}>{fmtDate(r.created_at, { withTime: true })}</td><td>{L(r, "name") || r.login}<div className="muted" style={{ fontSize: 12 }}>{r.login}</div></td><td>{r.ok ? <span className="status-pill present">{t("logs.ok")}</span> : <span className="status-pill absent">{t("logs.failed")}</span>}</td><td>{r.method}</td><td style={{ fontFamily: "monospace", fontSize: 12 }}>{r.ip}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="row" style={{ justifyContent: "center", marginTop: 16 }}>
        <button className="btn btn-ghost btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>← {t("logs.newer")}</button>
        <button className="btn btn-ghost btn-sm" disabled={items.length < 100} onClick={() => setPage(page + 1)}>{t("logs.older")} →</button>
      </div>
    </div>
  );
}
