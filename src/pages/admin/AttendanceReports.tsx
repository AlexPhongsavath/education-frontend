import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { errText } from "../../components/form";
import { Empty, Loading, toast } from "../../components/ui";
import { fmtDate, L, t } from "../../i18n";
import { api } from "../../lib/api";
import { useClasses } from "../../lib/classroom";
import { exportAttendance, type Report } from "../member/attendanceExport";

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function AttendanceReportsPage() {
  const classes = useClasses(false, true);
  const [cls, setCls] = useState("");
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 864e5)));
  const [to, setTo] = useState(iso(new Date()));
  const qs = new URLSearchParams({ from, to, ...(cls ? { class_id: cls } : {}) });
  const q = useQuery({ queryKey: ["att-report", qs.toString()], queryFn: () => api<Report>(`/admin/attendance?${qs}`) });
  const r = q.data;
  const stats = (r?.students ?? []).filter((s, i, a) => a.findIndex((x) => x.id === s.id) === i).map((s) => {
    const mine = (r?.records ?? []).filter((x) => x.user_id === s.id);
    const n = (st: string) => mine.filter((x) => x.status === st).length;
    return { s, present: n("present"), late: n("late"), absent: n("absent"), excused: n("excused"), total: mine.length };
  });
  const title = cls ? L(classes.data?.find((c) => c.id === cls), "name") : t("attrep.allClasses");
  return (
    <div className="page">
      <div className="page-title">
        <h1>{t("admin.attendance")}</h1>
        <button className="btn btn-primary" disabled={!r?.sessions.length} onClick={() => void exportAttendance(r!, `${title} ${from} – ${to}`, classes.data?.find((c) => c.id === cls)?.name_en ?? "all").catch((e) => toast(errText(e), true))}><Download size={18} /> {t("att.exportExcel")}</button>
      </div>
      <div className="toolbar">
        <select className="select" style={{ width: "auto" }} value={cls} onChange={(e) => setCls(e.target.value)} aria-label={t("attrep.class")}>
          <option value="">{t("attrep.allClasses")}</option>
          {classes.data?.map((c) => <option key={c.id} value={c.id}>{L(c, "name")}</option>)}
        </select>
        <label className="row" style={{ gap: 6, fontSize: 14 }}>{t("attrep.from")} <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="row" style={{ gap: 6, fontSize: 14 }}>{t("attrep.to")} <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {r && <span className="muted" style={{ fontSize: 14 }}>{t("attrep.sessions", { n: r.sessions.length })}</span>}
      </div>
      {q.isLoading ? <Loading rows={3} height={48} /> : !stats.length ? <div className="panel"><Empty text={t("att.noSessions")} /></div> : (
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>{t("progress.student")}</th><th>{t("profile.id")}</th><th className="num">{t("att.present")}</th><th className="num">{t("att.late")}</th><th className="num">{t("att.absent")}</th><th className="num">{t("att.excused")}</th><th style={{ width: 200 }}>{t("att.rate")}</th></tr></thead>
            <tbody>
              {stats.sort((a, b) => b.absent - a.absent).map(({ s, present, late, absent, excused, total }) => {
                const rate = total ? Math.round(((present + late + excused) / total) * 100) : 0;
                return (
                  <tr key={s.id}>
                    <td><b>{L(s, "name")}</b></td><td style={{ fontFamily: "monospace" }}>{s.login_id}</td>
                    <td className="num">{present}</td><td className="num">{late}</td><td className="num" style={absent ? { color: "var(--danger)", fontWeight: 700 } : undefined}>{absent}</td><td className="num">{excused}</td>
                    <td><div className="row"><div className={`meter${rate < 80 ? " warn" : " good"}`} style={{ flex: 1 }}><span style={{ width: `${rate}%` }} /></div><span style={{ width: 40, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{rate}%</span></div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {r && r.sessions.length > 0 && <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>{r.sessions.map((s) => `${fmtDate(s.date)} ${s.topic}`).join(" · ")}</p>}
    </div>
  );
}
