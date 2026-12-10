import { ChevronLeft, ChevronRight, LayoutGrid, List } from "lucide-react";
import { useMemo, useState } from "react";
import { EventItem } from "../../components/content";
import { Empty, ErrorState, Loading, PageHead } from "../../components/ui";
import { L, monthName, t, weekdayName } from "../../i18n";
import { usePosts } from "../../lib/posts";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function CalendarPage({ title }: { title: string }) {
  const [view, setView] = useState<"month" | "list">(() => (matchMedia("(max-width: 640px)").matches ? "list" : "month"));
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const first = new Date(month);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const q = usePosts("event", { limit: 100, from: iso(first), to: iso(last) });
  const days = useMemo(() => {
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7)); // weeks start on Monday
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);
  const dow = Array.from({ length: 7 }, (_, i) => weekdayName((i + 1) % 7, true));
  const today = iso(new Date());
  const events = q.data?.items ?? [];
  const on = (d: string) => events.filter((e) => e.date && e.date <= d && (e.end_date ?? e.date) >= d);
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  return (
    <>
      <PageHead title={title} />
      <section className="section">
        <div className="container">
          <div className="cal-head">
            <button className="icon-btn" onClick={() => shift(-1)} aria-label={t("common.prev")}><ChevronLeft /></button>
            <h2 aria-live="polite">{monthName(month.getMonth())} {month.getFullYear()}</h2>
            <button className="icon-btn" onClick={() => shift(1)} aria-label={t("common.next")}><ChevronRight /></button>
            <button className="btn btn-outline btn-sm" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>{t("calendar.today")}</button>
            <span className="grow" />
            <div className="chips" style={{ margin: 0 }}>
              <button className="chip" aria-pressed={view === "month"} onClick={() => setView("month")}><LayoutGrid size={16} /> {t("calendar.month")}</button>
              <button className="chip" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={16} /> {t("calendar.list")}</button>
            </div>
          </div>
          {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !q.data ? <Loading rows={1} height={520} /> : view === "list" ? (
            events.length === 0 ? <Empty text={t("calendar.noEvents")} /> : <div className="events" style={{ maxWidth: 820 }}>{events.map((e) => <EventItem key={e.id} post={e} />)}</div>
          ) : (
            <div className="cal" role="grid">
              {dow.map((d) => <div className="dow" key={d} role="columnheader">{d}</div>)}
              {days.map((d) => {
                const k = iso(d);
                const evs = on(k);
                return (
                  <div key={k} role="gridcell" className={`day${d.getMonth() !== month.getMonth() ? " out" : ""}${k === today ? " today" : ""}`}>
                    <span className="n">{d.getDate()}</span>
                    {evs.map((e) => <span className="ev" key={e.id} title={L(e, "title")}>{L(e, "title")}</span>)}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
