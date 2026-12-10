import { useEffect, useState } from "react";
import { PostCard } from "../../components/content";
import { Empty, ErrorState, FilterTabs, Loading, PageHead, Pager, SearchBox, useDebounced } from "../../components/ui";
import { t } from "../../i18n";
import { usePosts } from "../../lib/posts";
import type { ContentModule } from "../../lib/types";

const PER_PAGE = 12;

/**
 * News, Activities and custom "posts" pages: card grid with search, categories and paging.
 * A custom page passes its address as `category` and filters by its own groups (`byGroup`).
 */
export function PostListPage({ module, title, base, categories, category: fixed, byGroup }: { module: ContentModule; title: string; base: string; categories?: { id: string; label: string }[]; category?: string; byGroup?: boolean }) {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<string | null>(null);
  const [text, setText] = useState("");
  const q = useDebounced(text);
  useEffect(() => setPage(1), [q]);
  const list = usePosts(module, { page, limit: PER_PAGE, q, ...(byGroup ? { category: fixed, group: category } : { category: fixed ?? category }) });
  return (
    <>
      <PageHead title={title}>
        <SearchBox value={text} onChange={setText} />
      </PageHead>
      <section className="section">
        <div className="container">
          {categories?.length ? (
            <FilterTabs>
              <button className="chip" aria-pressed={category === null} onClick={() => (setCategory(null), setPage(1))}>
                {t("common.all")}
              </button>
              {categories.map((c) => (
                <button key={c.id} className="chip" aria-pressed={category === c.id} onClick={() => (setCategory(c.id), setPage(1))}>
                  {c.label}
                </button>
              ))}
            </FilterTabs>
          ) : null}
          {list.isError ? <ErrorState onRetry={() => list.refetch()} /> : !list.data ? <Loading rows={6} height={320} /> : list.data.items.length === 0 ? <Empty /> : (
            <>
              <div className="grid grid-3">
                {list.data.items.map((p) => (
                  <PostCard key={p.id} post={p} to={`${base}/${p.id}`} />
                ))}
              </div>
              <Pager page={page} total={list.data.total} limit={PER_PAGE} onPage={setPage} />
            </>
          )}
        </div>
      </section>
    </>
  );
}
