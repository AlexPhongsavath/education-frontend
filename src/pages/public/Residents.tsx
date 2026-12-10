import { ChevronDown, LogIn } from "lucide-react";
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Empty, ErrorState, Loading, PageHead } from "../../components/ui";
import { L, t } from "../../i18n";
import { usePosts } from "../../lib/posts";
import { useSite } from "../../lib/site";
import type { Post, Track } from "../../lib/types";
import { PersonCard } from "./Staff";

/**
 * Everyone on one page, in sections: Residents, then Interns, each split by track in the order of
 * Settings → Groups. Tracks with nobody are left out; people without a listed track come last under "Other".
 */
export function ResidentsPage({ title }: { title: string }) {
  const site = useSite().data;
  const tracks = site?.tracks ?? [];
  const q = usePosts("resident", { limit: 100 });
  const people = q.data?.items ?? [];
  const inTrack = (tr: Track) => people.filter((p) => p.category === tr.id);
  const groups = [
    { id: "resident" as const, label: t("residents.residents") },
    { id: "intern" as const, label: t("residents.interns") },
  ]
    .map((g) => ({ ...g, tracks: tracks.filter((tr) => tr.group === g.id).map((tr) => ({ tr, people: inTrack(tr) })).filter((x) => x.people.length) }))
    .filter((g) => g.tracks.length);
  const listed = new Set(groups.flatMap((g) => g.tracks.map((x) => x.tr.id)));
  const other = people.filter((p) => !p.category || !listed.has(p.category));

  const cards = (list: Post[]) => (
    <div className="grid grid-4">
      {list.map((p, i) => {
        const tr = tracks.find((x) => x.id === p.category);
        const year = p.extra.year as string | undefined;
        const cohort = p.extra.cohort as string | undefined;
        // --i staggers the cards when a section opens (capped, so a long list does not wait).
        return (
          <div key={p.id} className="fold-card" style={{ "--i": Math.min(i, 11) } as CSSProperties}>
            <PersonCard p={p} line1={L(tr, "name")} line2={[year && t("residents.year", { n: year }), cohort && t("residents.cohort", { n: cohort })].filter(Boolean).join(" · ")} />
          </div>
        );
      })}
    </div>
  );
  return (
    <>
      <PageHead title={title} />
      <section className="section">
        <div className="container">
          {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !q.data ? <Loading rows={4} height={240} /> : people.length === 0 ? <Empty /> : (
            <div className="people-groups">
              {groups.map((g) => (
                <Fold key={g.id} level={2} label={g.label} count={g.tracks.reduce((n, x) => n + x.people.length, 0)}>
                  {g.tracks.map(({ tr, people }) => (
                    <Fold key={tr.id} level={3} label={L(tr, "name")} count={people.length}>
                      {cards(people)}
                    </Fold>
                  ))}
                </Fold>
              ))}
              {other.length > 0 && (
                <Fold level={2} label={t("residents.other")} count={other.length}>
                  {cards(other)}
                </Fold>
              )}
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

/** A heading that folds its content away and back, animated. Starts open. */
function Fold({ level, label, count, children }: { level: 2 | 3; label: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const id = useId();
  const H = level === 2 ? "h2" : "h3";
  return (
    <section className={`fold fold-${level}`} data-open={open}>
      <H className="fold-head">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          <span>{label}</span>
          <span className="count">{count}</span>
          <ChevronDown className="fold-icon" size={level === 2 ? 24 : 20} aria-hidden="true" />
        </button>
      </H>
      <div id={id} className="fold-body" inert={!open}>
        <div className="fold-inner">{children}</div>
      </div>
    </section>
  );
}
