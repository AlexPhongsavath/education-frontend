import { initials } from "../../components/content";
import { Empty, ErrorState, Loading, PageHead, SectionHead } from "../../components/ui";
import { L, t, type Key } from "../../i18n";
import { mediaUrl } from "../../lib/api";
import { usePosts } from "../../lib/posts";
import type { Post } from "../../lib/types";

export function PersonCard({ p, line1, line2 }: { p: Post; line1?: string; line2?: string }) {
  const name = L(p, "title");
  return (
    <article className="card person">
      <div className="avatar">{p.image_key ? <img src={mediaUrl(p.image_key)} alt="" loading="lazy" /> : initials(name)}</div>
      <h3>{name}</h3>
      {line1 && <div className="role">{line1}</div>}
      {line2 && <div className="spec">{line2}</div>}
    </article>
  );
}

const GROUPS: { id: string[]; key: Key }[] = [
  { id: ["head", "deputy"], key: "staff.head" },
  { id: ["faculty"], key: "staff.faculty" },
  { id: ["support"], key: "staff.support" },
];

export function StaffPage({ title }: { title: string }) {
  const q = usePosts("staff", { limit: 100 });
  return (
    <>
      <PageHead title={title} />
      <section className="section">
        <div className="container">
          {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !q.data ? <Loading rows={4} height={240} /> : q.data.items.length === 0 ? <Empty /> : (
            GROUPS.map((g) => {
              const items = q.data.items.filter((p) => g.id.includes(p.category ?? "faculty"));
              if (!items.length) return null;
              return (
                <div key={g.key} style={{ marginBottom: 56 }}>
                  <SectionHead title={t(g.key)} />
                  <div className="grid grid-4">
                    {items.map((p) => (
                      <PersonCard key={p.id} p={p} line1={L(p.extra as Record<string, string>, "position")} line2={L(p.extra as Record<string, string>, "specialty")} />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </>
  );
}
