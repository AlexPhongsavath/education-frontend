import { ExternalLink, LayoutGrid } from "lucide-react";
import type { ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Empty, ErrorState, Loading, PageHead, SectionHead } from "../../components/ui";
import { L, t } from "../../i18n";
import { mediaUrl } from "../../lib/api";
import { useMenu } from "../../lib/menu";
import { usePosts } from "../../lib/posts";
import type { MenuItem, Post } from "../../lib/types";
import { PostDetailPage } from "./PostDetail";
import { PostListPage } from "./PostList";
import { PersonCard } from "./Staff";

/** A school's own page (/p/<address>), shown in the layout chosen in Settings → Menu & pages. */
export function CustomPage({ NotFound }: { NotFound: () => ReactNode }) {
  const { slug = "", id } = useParams();
  const menu = useMenu();
  if (!menu.loaded) return <div className="page"><Loading rows={2} /></div>;
  const page = menu.custom(slug);
  if (!page?.on) return <>{NotFound()}</>;
  const title = L(page, "label");
  const base = `/p/${page.id}`;
  const groups = (page.groups ?? []).map((g) => ({ id: g.id, label: L(g, "name") }));
  if (page.layout === "posts") {
    return id
      ? <PostDetailPage module="page" title={title} base={base} category={page.id} />
      : <PostListPage key={page.id} module="page" title={title} base={base} category={page.id} categories={groups} byGroup />;
  }
  if (id) return <>{NotFound()}</>;
  return <ItemsPage key={page.id} page={page} title={title} />;
}

function ItemsPage({ page, title }: { page: MenuItem; title: string }) {
  const q = usePosts("page", { limit: 100, category: page.id });
  const items = q.data?.items ?? [];
  const groups = page.groups ?? [];
  // Items in a group are shown under its heading; the rest come first, without one.
  const sections = [
    { id: "", label: "", items: items.filter((p) => !groups.some((g) => g.id === p.extra.group)) },
    ...groups.map((g) => ({ id: g.id, label: L(g, "name"), items: items.filter((p) => p.extra.group === g.id) })),
  ].filter((s) => s.items.length > 0);
  return (
    <>
      <PageHead title={title} />
      <section className="section">
        <div className="container">
          {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !q.data ? <Loading rows={3} height={200} /> : items.length === 0 ? <Empty /> : (
            page.layout === "text" ? <TextSections items={items} /> : sections.map((s) => (
              <div key={s.id || "_"} style={{ marginBottom: 56 }}>
                {s.label && <SectionHead title={s.label} />}
                {page.layout === "people" ? (
                  <div className="grid grid-4">
                    {s.items.map((p) => <PersonCard key={p.id} p={p} line1={L(p.extra as Record<string, string>, "position")} line2={L(p.extra as Record<string, string>, "detail")} />)}
                  </div>
                ) : (
                  <div className="grid grid-3">{s.items.map((p) => <ItemCard key={p.id} p={p} />)}</div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </>
  );
}

function ItemCard({ p }: { p: Post }) {
  return (
    <article className="card">
      <div className="card-media">
        {p.image_key ? <img src={mediaUrl(p.image_key)} alt="" loading="lazy" /> : <div className="placeholder-art"><LayoutGrid size={56} strokeWidth={1.25} /></div>}
      </div>
      <div className="card-body">
        <h3 className="card-title">{L(p, "title")}</h3>
        {L(p, "summary") && <p className="card-text">{L(p, "summary")}</p>}
        {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="link-more">{t("common.readMore")} <ExternalLink size={14} /></a>}
      </div>
    </article>
  );
}

/** A text page: each item is one section (heading, optional picture, text). */
function TextSections({ items }: { items: Post[] }) {
  return (
    <div className="article-main" style={{ maxWidth: 820 }}>
      {items.map((p) => (
        <section key={p.id} style={{ marginBottom: 40 }}>
          {L(p, "title") && <h2>{L(p, "title")}</h2>}
          {p.image_key && <div className="cover"><img src={mediaUrl(p.image_key)} alt="" loading="lazy" /></div>}
          {L(p, "summary") && <p style={{ fontSize: 19, fontWeight: 500 }}>{L(p, "summary")}</p>}
          <div className="prose">{L(p, "body")}</div>
          {p.url && <p><a href={p.url} target="_blank" rel="noreferrer" className="link-more">{t("common.readMore")} <ExternalLink size={14} /></a></p>}
        </section>
      ))}
    </div>
  );
}
