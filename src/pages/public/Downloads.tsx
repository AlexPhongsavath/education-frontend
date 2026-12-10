import { Download, FileText, Lock } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { Empty, ErrorState, FilterTabs, Loading, PageHead, SearchBox, useDebounced } from "../../components/ui";
import { L, t, type Key } from "../../i18n";
import { api, mediaUrl } from "../../lib/api";
import { usePosts } from "../../lib/posts";
import type { Post } from "../../lib/types";

const CATS: { id: string; key: Key }[] = [
  { id: "textbook", key: "downloads.category.textbook" },
  { id: "form", key: "downloads.category.form" },
  { id: "schedule", key: "downloads.category.schedule" },
  { id: "other", key: "downloads.category.other" },
];

export function DownloadsPage({ title }: { title: string }) {
  const { me } = useAuth();
  const [cat, setCat] = useState<string | null>(null);
  const [text, setText] = useState("");
  const search = useDebounced(text);
  const q = usePosts("document", { limit: 100, category: cat, q: search });
  // Protected files: the public list hides the file; a signed-in member gets it from the admin-free member endpoint.
  const open = async (p: Post) => {
    const full = p.protected ? await api<Post>(`/member/documents/${p.id}`) : p;
    if (full.file_key) window.open(mediaUrl(full.file_key, { protected: p.protected, download: true }), "_blank");
    else if (full.url) window.open(full.url, "_blank", "noopener");
  };
  return (
    <>
      <PageHead title={title}>
        <SearchBox value={text} onChange={setText} />
      </PageHead>
      <section className="section">
        <div className="container" style={{ maxWidth: 960 }}>
          <FilterTabs>
            <button className="chip" aria-pressed={cat === null} onClick={() => setCat(null)}>{t("common.all")}</button>
            {CATS.map((c) => <button key={c.id} className="chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{t(c.key)}</button>)}
          </FilterTabs>
          {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !q.data ? <Loading rows={3} height={80} /> : q.data.items.length === 0 ? <Empty /> : (
            <div className="rows">
              {q.data.items.map((p) => {
                const cat = CATS.find((c) => c.id === p.category);
                return (
                  <div className="rowi" key={p.id}>
                    <span className="ficon"><FileText size={20} /></span>
                    <div className="grow">
                      <h3>{L(p, "title")}</h3>
                      <div className="sub row" style={{ gap: 8 }}>
                        {cat && <span>{t(cat.key)}</span>}
                        {p.file_name && <span>· {p.file_name}</span>}
                        {p.protected && <span className="badge gold"><Lock size={12} /> {t("downloads.protected")}</span>}
                      </div>
                    </div>
                    {p.protected && !me ? (
                      <Link to="/login" className="btn btn-outline btn-sm"><Lock size={16} /> {t("common.signInToDownload")}</Link>
                    ) : (
                      <button className="btn btn-outline btn-sm" onClick={() => void open(p)} disabled={!p.file_key && !p.url && !p.protected}>
                        <Download size={16} /> {t("common.download")}
                      </button>
                    )}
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
