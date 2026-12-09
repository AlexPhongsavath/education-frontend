import { useQuery } from "@tanstack/react-query";
import { Check, Eye, Minus } from "lucide-react";
import { Empty, Loading } from "../../components/ui";
import { L, t } from "../../i18n";
import { api } from "../../lib/api";
import type { ClassItem } from "../../lib/classroom";

interface Data {
  students: { id: string; login_id: string | null; name_la: string; name_en: string }[];
  lessons: { id: string; title_la: string; title_en: string }[];
  progress: { lesson_id: string; user_id: string; opened_at: string | null; video_watched: number; completed_at: string | null }[];
}

/** Teacher view: students × lessons. */
export function ProgressTab({ c }: { c: ClassItem }) {
  const q = useQuery({ queryKey: ["progress", c.id], queryFn: () => api<Data>(`/classes/${c.id}/progress`) });
  if (q.isLoading) return <Loading rows={2} />;
  const d = q.data;
  if (!d?.students.length || !d.lessons.length) return <div className="panel"><Empty /></div>;
  const map = new Map(d.progress.map((p) => [`${p.user_id}:${p.lesson_id}`, p]));
  return (
    <>
      <p className="row muted" style={{ fontSize: 13, gap: 16, flexWrap: "wrap" }}>
        <span className="row" style={{ gap: 4 }}><Check size={16} color="var(--good)" /> {t("lesson.done")}</span>
        <span className="row" style={{ gap: 4 }}><Eye size={16} color="var(--warn)" /> {t("lesson.opened")}</span>
        <span className="row" style={{ gap: 4 }}><Minus size={16} color="var(--line-strong)" /> {t("lesson.notDone")}</span>
      </p>
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr>
              <th>{t("progress.student")}</th>
              {d.lessons.map((l, i) => <th key={l.id} className="c" title={L(l, "title")}>{i + 1}</th>)}
              <th className="num">{t("progress.completed")}</th>
            </tr>
          </thead>
          <tbody>
            {d.students.map((s) => {
              const done = d.lessons.filter((l) => map.get(`${s.id}:${l.id}`)?.completed_at).length;
              const pct = Math.round((done / d.lessons.length) * 100);
              return (
                <tr key={s.id}>
                  <td><b>{L(s, "name")}</b><br /><small className="muted">{s.login_id}</small></td>
                  {d.lessons.map((l) => {
                    const p = map.get(`${s.id}:${l.id}`);
                    return (
                      <td key={l.id} className="c">
                        {p?.completed_at ? <Check size={18} color="var(--good)" aria-label={t("lesson.done")} /> : p?.opened_at ? <Eye size={16} color="var(--warn)" aria-label={t("lesson.opened")} /> : <Minus size={16} color="var(--line-strong)" aria-label={t("lesson.notDone")} />}
                      </td>
                    );
                  })}
                  <td className="num" style={{ minWidth: 130 }}>
                    <div className="row" style={{ justifyContent: "flex-end" }}><span>{pct}%</span><div className="meter good" style={{ width: 60 }}><span style={{ width: `${pct}%` }} /></div></div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ol className="muted" style={{ fontSize: 13, marginTop: 12 }}>{d.lessons.map((l) => <li key={l.id}>{L(l, "title")}</li>)}</ol>
    </>
  );
}
