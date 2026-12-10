import { LogIn } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Empty, ErrorState, Loading, PageHead } from "../../components/ui";
import { L, t } from "../../i18n";
import { usePosts } from "../../lib/posts";
import { useSite } from "../../lib/site";
import { PersonCard } from "./Staff";

export function ResidentsPage({ title }: { title: string }) {
  const site = useSite().data;
  const tracks = site?.tracks ?? [];
  const [track, setTrack] = useState<string | null>(null);
  const q = usePosts("resident", { limit: 100, category: track });
  const groups = [
    { id: "resident" as const, label: t("residents.residents") },
    { id: "intern" as const, label: t("residents.interns") },
  ];
  return (
    <>
      <PageHead title={title} />
      <section className="section">
        <div className="container">
          <div className="chips" role="group">
            <button className="chip" aria-pressed={track === null} onClick={() => setTrack(null)}>
              {t("common.all")}
            </button>
            {groups.map((g) => (
              <span key={g.id} className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                <span className="muted" style={{ fontSize: 13, fontWeight: 700, marginLeft: 8 }}>{g.label}:</span>
                {tracks.filter((tr) => tr.group === g.id).map((tr) => (
                  <button key={tr.id} className="chip" aria-pressed={track === tr.id} onClick={() => setTrack(tr.id)}>
                    {L(tr, "name")}
                  </button>
                ))}
              </span>
            ))}
          </div>
          {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !q.data ? <Loading rows={4} height={240} /> : q.data.items.length === 0 ? <Empty /> : (
            <div className="grid grid-4">
              {q.data.items.map((p) => {
                const tr = tracks.find((x) => x.id === p.category);
                const year = p.extra.year as string | undefined;
                const cohort = p.extra.cohort as string | undefined;
                return <PersonCard key={p.id} p={p} line1={L(tr, "name")} line2={[year && t("residents.year", { n: year }), cohort && t("residents.cohort", { n: cohort })].filter(Boolean).join(" · ")} />;
              })}
            </div>
          )}
          <div className="panel row wrap" style={{ marginTop: 48, justifyContent: "space-between" }}>
            <div>
              <h3 style={{ marginBottom: 4 }}>{t("residents.portalTitle")}</h3>
              <p className="muted" style={{ margin: 0 }}>{t("residents.portalText")}</p>
            </div>
            <Link to="/login" className="btn btn-primary">
              <LogIn size={18} /> {t("nav.login")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
