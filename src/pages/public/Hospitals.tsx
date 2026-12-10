import { ExternalLink, Hospital, LayoutGrid, Link2 } from "lucide-react";
import { Empty, Loading, PageHead, SectionHead } from "../../components/ui";
import { L, t } from "../../i18n";
import { mediaUrl } from "../../lib/api";
import { useMenu } from "../../lib/menu";
import { usePosts } from "../../lib/posts";

export function HospitalsPage({ title }: { title: string }) {
  const h = usePosts("hospital", { limit: 50 });
  const links = usePosts("link", { limit: 50 });
  const Icon = useMenu().sector === "medical" ? Hospital : LayoutGrid;
  return (
    <>
      <PageHead title={title} />
      <section className="section">
        <div className="container">
          {!h.data ? <Loading rows={3} height={200} /> : h.data.items.length === 0 ? <Empty /> : (
            <div className="grid grid-3">
              {h.data.items.map((p) => (
                <article className="card" key={p.id}>
                  <div className="card-media">
                    {p.image_key ? <img src={mediaUrl(p.image_key)} alt="" loading="lazy" /> : <div className="placeholder-art"><Icon size={56} strokeWidth={1.25} /></div>}
                  </div>
                  <div className="card-body">
                    <h3 className="card-title">{L(p, "title")}</h3>
                    <p className="card-text">{L(p, "summary")}</p>
                    {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="link-more">{t("common.readMore")} <ExternalLink size={14} /></a>}
                  </div>
                </article>
              ))}
            </div>
          )}
          {links.data && links.data.items.length > 0 && (
            <div style={{ marginTop: 64 }}>
              <SectionHead title={t("hospitals.partners")} />
              <div className="rows">
                {links.data.items.map((p) => (
                  <a className="rowi" key={p.id} href={p.url ?? "#"} target="_blank" rel="noreferrer" style={{ textDecoration: "none", color: "inherit" }}>
                    <span className="ficon"><Link2 size={20} /></span>
                    <div className="grow"><h3>{L(p, "title")}</h3><div className="sub">{p.url}</div></div>
                    <ExternalLink size={18} className="muted" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
