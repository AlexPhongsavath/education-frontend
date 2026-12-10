import { ArrowLeft, Calendar, Eye, Share2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Cover } from "../../components/content";
import { ErrorState, Loading, PageHead } from "../../components/ui";
import { fmtDate, L, t } from "../../i18n";
import { mediaUrl } from "../../lib/api";
import { usePost, usePosts } from "../../lib/posts";
import type { ContentModule } from "../../lib/types";

export function PostDetailPage({ module, title, base, category }: { module: ContentModule; title: string; base: string; category?: string }) {
  const { id } = useParams();
  const q = usePost(id);
  const more = usePosts(module, { limit: 6, category });
  const p = q.data;
  const share = () => {
    const data = { title: L(p, "title"), url: location.href };
    if (navigator.share) void navigator.share(data).catch(() => undefined);
    else void navigator.clipboard?.writeText(location.href);
  };
  return (
    <>
      <PageHead title={title} crumbs={<><Link to="/">{t("nav.home")}</Link> / <Link to={base}>{title}</Link></>} />
      <section className="section">
        <div className="container">
          {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !p ? <Loading rows={1} height={480} /> : (
            <div className="article">
              <article className="article-main">
                <Link to={base} className="link-more">
                  <ArrowLeft size={16} /> {t("common.back")}
                </Link>
                <h1>{L(p, "title")}</h1>
                <div className="card-meta" style={{ paddingTop: 0 }}>
                  <span className="row" style={{ gap: 4 }}><Calendar size={14} /> {fmtDate(p.date)}</span>
                  <span className="row" style={{ gap: 4 }}><Eye size={14} /> {t("common.views", { n: p.views + 1 })}</span>
                  <button className="btn btn-ghost btn-sm" onClick={share} style={{ marginLeft: "auto" }}><Share2 size={16} /> {t("common.share")}</button>
                </div>
                <div className="cover"><Cover id={p.image_key} alt="" icon={module === "activity" ? "activity" : "news"} /></div>
                {L(p, "summary") && <p style={{ fontSize: 20, fontWeight: 500 }}>{L(p, "summary")}</p>}
                <div className="prose">{L(p, "body")}</div>
                {p.gallery.length > 0 && (
                  <div className="gallery">
                    {p.gallery.map((g) => (
                      <a key={g} href={mediaUrl(g)} target="_blank" rel="noreferrer"><img src={mediaUrl(g)} alt="" loading="lazy" /></a>
                    ))}
                  </div>
                )}
              </article>
              <aside>
                <div className="panel">
                  <h2>{title}</h2>
                  <ul className="side-list">
                    {more.data?.items.filter((x) => x.id !== p.id).slice(0, 5).map((x) => (
                      <li key={x.id}>
                        <Link to={`${base}/${x.id}`}>
                          {L(x, "title")}
                          <small>{fmtDate(x.date)}</small>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
