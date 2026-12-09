import { useQuery } from "@tanstack/react-query";
import { BookOpen, CalendarCheck, CheckCircle2, Megaphone, QrCode } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { Empty, ErrorState, Loading } from "../../components/ui";
import { fmtDate, fmtTime, L, t } from "../../i18n";
import { api } from "../../lib/api";
import { useClasses, type Dashboard } from "../../lib/classroom";
import { ClassCard, JoinOrCreate } from "./Classes";

export function DashboardPage() {
  const { me } = useAuth();
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dashboard>("/me/dashboard"), refetchInterval: 30_000 });
  const classes = useClasses();
  const d = dash.data;
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const studying = (classes.data ?? []).some((c) => c.role === "student");

  return (
    <div className="page">
      <div className="page-title">
        <div>
          <h1>{t("member.hello", { name: L(me, "name") || me?.login_id || "" })}</h1>
          <p className="sub">{fmtDate(new Date().toISOString(), { month: "long" })}</p>
        </div>
        <JoinOrCreate />
      </div>

      {d && d.open_sessions.length > 0 && (
        <div className="stack" style={{ marginBottom: 24 }}>
          {d.open_sessions.map((s) => (
            <div key={s.id} className="live-card">
              <span className="pulse" aria-hidden="true" />
              <div style={{ flex: 1, minWidth: 200 }}>
                <b>{t("dash.openSessions")}: {L(s, "name")}</b>
                <div className="muted" style={{ fontSize: 14 }}>
                  {s.topic && <>{s.topic} · </>}
                  {t("att.cutoffAt", { time: fmtTime(s.cutoff_ms) })}
                  {s.end_ms && <> · {t("att.endsAt", { time: fmtTime(s.end_ms) })}</>}
                </div>
              </div>
              {s.role === "student" ? (
                s.my_status ? (
                  <span className={`status-pill ${s.my_status}`}><CheckCircle2 size={14} /> {t("dash.checkedIn")}</span>
                ) : (
                  <Link className="btn btn-primary" to="/learn/scan"><QrCode size={18} /> {t("dash.scanNow")}</Link>
                )
              ) : (
                <Link className="btn btn-primary" to={`/learn/attendance/${s.id}`}><QrCode size={18} /> {t("dash.showQr")}</Link>
              )}
            </div>
          ))}
        </div>
      )}

      {dash.isLoading ? (
        <Loading rows={1} height={110} />
      ) : dash.isError ? (
        <ErrorState onRetry={() => void dash.refetch()} />
      ) : d && studying ? (
        <div className="kpis">
          <div className="kpi">
            <div className="lab"><BookOpen size={16} /> {t("dash.progress")}</div>
            <div className="val">{d.progress.done}<small> / {d.progress.lessons}</small></div>
            <div className="meter good"><span style={{ width: `${pct(d.progress.done, d.progress.lessons)}%` }} /></div>
          </div>
          <div className="kpi">
            <div className="lab"><CalendarCheck size={16} /> {t("dash.attendanceRate")}</div>
            <div className="val">{d.attendance.total ? `${pct(d.attendance.attended, d.attendance.total)}%` : "–"}</div>
            <div className="muted" style={{ fontSize: 13 }}>{d.attendance.attended} / {d.attendance.total} · {t("dash.late", { n: d.attendance.late })}</div>
          </div>
          <div className="kpi">
            <div className="lab"><BookOpen size={16} /> {t("dash.myClasses")}</div>
            <div className="val">{classes.data?.length ?? 0}</div>
          </div>
          <div className="kpi">
            <div className="lab"><Megaphone size={16} /> {t("dash.announcements")}</div>
            <div className="val">{d.announcements.length}</div>
          </div>
        </div>
      ) : null}

      <div className="lesson-layout">
        <section>
          <h2 style={{ fontSize: 20, marginBottom: 16 }}>{t("dash.myClasses")}</h2>
          {classes.isLoading ? (
            <Loading rows={2} />
          ) : !classes.data?.length ? (
            <div className="panel"><Empty text={`${t("dash.noClasses")} ${t("dash.joinHint")}`} icon={<BookOpen size={28} />} /></div>
          ) : (
            <div className="grid grid-2">{classes.data.map((c) => <ClassCard key={c.id} c={c} />)}</div>
          )}
        </section>
        <aside className="panel">
          <h2 className="row"><Megaphone size={18} /> {t("dash.announcements")}</h2>
          {!d?.announcements.length ? (
            <p className="muted">{t("stream.empty")}</p>
          ) : (
            <ul className="side-list">
              {d.announcements.map((a) => (
                <li key={a.id}>
                  <Link to={`/learn/classes/${a.class_id}`}>
                    <small>{L({ name_la: a.class_la, name_en: a.class_en }, "name")} · {fmtDate(a.created_at)}</small>
                    <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{a.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
