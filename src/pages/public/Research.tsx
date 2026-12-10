import { Award, FlaskConical } from "lucide-react";
import { useState } from "react";
import { Empty, ErrorState, FilterTabs, Loading, PageHead } from "../../components/ui";
import { fmtDate, L, t } from "../../i18n";
import { usePosts } from "../../lib/posts";

export function ResearchPage({ title }: { title: string }) {
  const [tab, setTab] = useState<"research" | "award">("research");
  const q = usePosts(tab, { limit: 50 });
  const Icon = tab === "research" ? FlaskConical : Award;
  return (
    <>
      <PageHead title={title} />
      <section className="section">
        <div className="container" style={{ maxWidth: 960 }}>
          <FilterTabs role="tablist">
            <button className="chip" role="tab" aria-pressed={tab === "research"} aria-selected={tab === "research"} onClick={() => setTab("research")}>
              <FlaskConical size={16} /> {t("research.research")}
            </button>
            <button className="chip" role="tab" aria-pressed={tab === "award"} aria-selected={tab === "award"} onClick={() => setTab("award")}>
              <Award size={16} /> {t("research.awards")}
            </button>
          </FilterTabs>
          {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !q.data ? <Loading rows={3} height={90} /> : q.data.items.length === 0 ? <Empty /> : (
            <div className="rows">
              {q.data.items.map((p) => (
                <div className="rowi" key={p.id}>
                  <span className="ficon"><Icon size={20} /></span>
                  <div className="grow">
                    <h3>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">{L(p, "title")}</a> : L(p, "title")}</h3>
                    <div className="sub">
                      {[p.extra.authors as string | undefined, p.extra.journal as string | undefined, L(p, "summary"), fmtDate(p.date, { noDay: true, month: "long" })].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
