import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { PostCard } from "../../components/content";
import { Empty, ErrorState, Loading, PageHead, Pager } from "../../components/ui";
import { t } from "../../i18n";
import { usePosts } from "../../lib/posts";
import type { ContentModule } from "../../lib/types";

/**
 * News, Activities and custom "posts" pages: card grid with search, categories and paging.
 * A custom page passes its address as `category` and filters by its own groups (`byGroup`).
 */
export function PostListPage({ module, title, base, categories, category: fixed, byGroup }: { module: ContentModule; title: string; base: string; categories?: { id: string; label: string }[]; category?: string; byGroup?: boolean }) {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const id = setTimeout(() => (setQ(text.trim()), setPage(1)), 300);
    return () => clearTimeout(id);
  }, [text]);
  const list = usePosts(module, { page, limit: 9, q, ...(byGroup ? { category: fixed, group: category } : { category: fixed ?? category }) });
  return (
    <>
      <PageHead title={title} />
      <section className="section">
        <div className="container">
          <div className="row wrap" style={{ justifyContent: "space-between", marginBottom: 24 }}>
            {categories?.length ? (
              <div className="chips" style={{ margin: 0 }}>
                <button className="chip" aria-pressed={category === null} onClick={() => (setCategory(null), setPage(1))}>
                  {t("common.all")}
                </button>
                {categories.map((c) => (
                  <button key={c.id} className="chip" aria-pressed={category === c.id} onClick={() => (setCategory(c.id), setPage(1))}>
                    {c.label}
                  </button>
                ))}
              </div>
            ) : <span />}
            <label className="search">
              <span className="sr-only">{t("common.search")}</span>
              <Search size={18} />
              <input className="input" type="search" placeholder={t("common.searchPlaceholder")} value={text} onChange={(e) => setText(e.target.value)} />
            </label>
          </div>
          {list.isError ? <ErrorState onRetry={() => list.refetch()} /> : !list.data ? <Loading rows={6} height={320} /> : list.data.items.length === 0 ? <Empty /> : (
            <>
              <div className="grid grid-3">
                {list.data.items.map((p) => (
                  <PostCard key={p.id} post={p} to={`${base}/${p.id}`} />
                ))}
              </div>
              <Pager page={page} total={list.data.total} limit={9} onPage={setPage} />
            </>
          )}
        </div>
      </section>
    </>
  );
}
