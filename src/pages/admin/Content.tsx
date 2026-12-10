import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Navigate, NavLink, useParams } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { Alert, errText, TextInput } from "../../components/form";
import { FilePicker, ImagePicker } from "../../components/upload";
import { Empty, Loading, Modal, Pager, toast } from "../../components/ui";
import { fmtDate, L, t, type Key } from "../../i18n";
import { api, mediaUrl } from "../../lib/api";
import { useSite } from "../../lib/site";
import { useMenu } from "../../lib/menu";
import type { ContentModule, MenuItem, Page, Post } from "../../lib/types";

type Field = "summary" | "body" | "image" | "file" | "url" | "date" | "end_date" | "order" | "protected";
type Extra = { key: string; label: Key; bilingual?: boolean };
interface ModuleDef {
  id: ContentModule;
  key: Key;
  fields: Field[];
  extra?: Extra[];
  cats?: { id: string; key: Key }[] | "tracks";
  nameLabel?: boolean;
  publicPath?: string;
  /** Custom pages: its own name and address (/admin/content/p-<id>), items kept under category = page id, groups in extra.group. */
  label?: string;
  route?: string;
  page?: string;
  groups?: { id: string; label: string }[];
}
const modTitle = (d: ModuleDef) => d.label ?? t(d.key);
const modRoute = (d: ModuleDef) => d.route ?? d.id;

/** The built-in page each module is shown on: its section is hidden while that page is switched off. */
const SHOWN_ON: Partial<Record<ContentModule, string>> = { news: "news", activity: "activities", event: "calendar", staff: "staff", resident: "residents", research: "research", award: "research", document: "downloads", hospital: "hospitals", link: "hospitals" };

function customDef(m: MenuItem): ModuleDef {
  const base = { id: "page" as const, key: "mod.page" as const, label: L(m, "label"), route: `p-${m.id}`, page: m.id, groups: (m.groups ?? []).map((g) => ({ id: g.id, label: L(g, "name") })) };
  switch (m.layout) {
    case "people": return { ...base, nameLabel: true, fields: ["image", "order"], extra: [{ key: "position", label: "content.position", bilingual: true }, { key: "detail", label: "content.detail", bilingual: true }] };
    case "posts": return { ...base, fields: ["date", "image", "summary", "body"], publicPath: `/p/${m.id}` };
    case "text": return { ...base, fields: ["image", "summary", "body", "url", "order"], groups: [] };
    default: return { ...base, fields: ["image", "summary", "url", "order"] };
  }
}

export const MODULES: ModuleDef[] = [
  { id: "news", key: "mod.news", fields: ["date", "image", "summary", "body"], cats: [{ id: "news", key: "news.category.news" }, { id: "announcement", key: "news.category.announcement" }], publicPath: "/news" },
  { id: "activity", key: "mod.activity", fields: ["date", "image", "summary", "body"], publicPath: "/activities" },
  { id: "event", key: "mod.event", fields: ["date", "end_date", "summary", "body"], extra: [{ key: "time", label: "content.time" }, { key: "place", label: "content.place", bilingual: true }] },
  { id: "staff", key: "mod.staff", nameLabel: true, fields: ["image", "order"], cats: [{ id: "head", key: "cat.head" }, { id: "faculty", key: "cat.faculty" }, { id: "support", key: "cat.support" }], extra: [{ key: "position", label: "content.position", bilingual: true }, { key: "specialty", label: "content.specialty", bilingual: true }] },
  { id: "resident", key: "mod.resident", nameLabel: true, fields: ["image", "order"], cats: "tracks", extra: [{ key: "year", label: "content.year" }, { key: "cohort", label: "content.cohort" }] },
  { id: "research", key: "mod.research", fields: ["date", "summary", "url"], extra: [{ key: "authors", label: "content.authors" }, { key: "journal", label: "content.journal" }] },
  { id: "award", key: "mod.award", fields: ["date", "image", "summary", "body"] },
  { id: "document", key: "mod.document", fields: ["file", "protected", "order"], cats: [{ id: "textbook", key: "downloads.category.textbook" }, { id: "form", key: "downloads.category.form" }, { id: "schedule", key: "downloads.category.schedule" }, { id: "other", key: "downloads.category.other" }] },
  { id: "hospital", key: "mod.hospital", nameLabel: true, fields: ["image", "summary", "url", "order"] },
  { id: "link", key: "mod.link", fields: ["url", "order"] },
  { id: "banner", key: "mod.banner", fields: ["image", "summary", "url", "order"] },
  { id: "popup", key: "mod.popup", fields: ["image", "summary", "url", "date"] },
  { id: "page", key: "mod.page", fields: [] }, // Roles only: each custom page gets its own section (customDef)
];

export function useContentModules() {
  const { me } = useAuth();
  const menu = useMenu();
  const perms = me?.permissions ?? [];
  const allowed = (m: ModuleDef) => perms.includes("*") || perms.some((p) => p.startsWith(`${m.id}.`));
  // Sections named after a page the school renamed (e.g. Training hospitals → Partners) take that name.
  const renamed: Partial<Record<ContentModule, string>> = { hospital: menu.label("hospitals"), resident: menu.label("residents") };
  const builtins = MODULES.filter((m) => m.id !== "page" && (!SHOWN_ON[m.id] || menu.on(SHOWN_ON[m.id]!))).map((m) => (renamed[m.id] ? { ...m, label: renamed[m.id] } : m));
  const custom = menu.items.filter((x) => x.type === "custom" && x.on).map(customDef);
  return { loaded: menu.loaded, mods: [...custom, ...builtins].filter(allowed) };
}

export function ContentPage() {
  const { module } = useParams();
  const { loaded, mods } = useContentModules();
  if (!loaded) return <div className="page"><Loading rows={3} /></div>;
  const def = mods.find((m) => modRoute(m) === module);
  if (!def) return mods[0] ? <Navigate to={`/admin/content/${modRoute(mods[0])}`} replace /> : <div className="page"><Alert>{t("admin.noAccess")}</Alert></div>;
  return (
    <div className="page">
      <div className="page-title"><h1>{t("admin.content")}</h1></div>
      <nav className="chips" aria-label={t("admin.content")}>
        {mods.map((m) => <NavLink key={modRoute(m)} to={`/admin/content/${modRoute(m)}`} className="chip">{modTitle(m)}</NavLink>)}
      </nav>
      <ContentList key={modRoute(def)} def={def} />
    </div>
  );
}

function ContentList({ def }: { def: ModuleDef }) {
  const { can } = useAuth();
  const site = useSite();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "draft" | "published">("all");
  const [editing, setEditing] = useState<Post | "new" | null>(null);
  const qs = new URLSearchParams({ module: def.id, page: String(page), limit: "20", status, ...(q ? { q } : {}), ...(def.page ? { category: def.page } : {}) });
  const list = useQuery({ queryKey: ["admin-posts", qs.toString()], queryFn: () => api<Page<Post>>(`/admin/posts?${qs}`), placeholderData: keepPreviousData });
  const del = useMutation({ mutationFn: (id: string) => api(`/admin/posts/${id}`, { method: "DELETE" }), onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-posts"] }), onError: (e) => toast(errText(e), true) });
  const hasGroups = !!def.groups?.length;
  const catName = (id: string | null) => {
    if (hasGroups) return def.groups!.find((g) => g.id === id)?.label ?? "";
    if (!id || !def.cats) return "";
    if (def.cats === "tracks") return L(site.data?.tracks.find((x) => x.id === id), "name") || id;
    const c = def.cats.find((x) => x.id === id);
    return c ? t(c.key) : id;
  };
  const hasImg = def.fields.includes("image");
  return (
    <>
      <div className="toolbar">
        {can(`${def.id}.create`) && <button className="btn btn-primary" onClick={() => setEditing("new")}><Plus size={18} /> {t("content.new")}</button>}
        <input className="input" style={{ maxWidth: 280 }} placeholder={t("content.search")} aria-label={t("content.search")} value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
        <select className="select" style={{ width: "auto" }} value={status} onChange={(e) => (setStatus(e.target.value as typeof status), setPage(1))} aria-label={t("content.status")}>
          <option value="all">{t("content.status")}: –</option>
          <option value="published">{t("content.published")}</option>
          <option value="draft">{t("content.draft")}</option>
        </select>
        <span className="muted" style={{ marginLeft: "auto", fontSize: 14 }}>{list.data ? `${list.data.total}` : ""}</span>
      </div>
      {list.isLoading ? <Loading rows={3} height={56} /> : !list.data?.items.length ? <div className="panel"><Empty text={t("content.empty")} /></div> : (
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                {hasImg && <th style={{ width: 64 }} />}
                <th>{def.nameLabel ? t("content.name") : t("content.title")}</th>
                {(def.cats || hasGroups) && <th>{def.id === "resident" || hasGroups ? t("content.group") : t("content.category")}</th>}
                {def.fields.includes("date") && <th>{t("content.date")}</th>}
                <th>{t("content.status")}</th>
                {(def.id === "news" || def.id === "activity") && <th className="num">{t("content.views")}</th>}
                <th style={{ width: 130 }} />
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((p) => (
                <tr key={p.id}>
                  {hasImg && <td>{p.image_key ? <img className="thumb" src={mediaUrl(p.image_key)} alt="" /> : <span className="thumb" />}</td>}
                  <td>
                    <b>{L(p, "title")}</b> {p.protected && <Lock size={13} className="muted" aria-label={t("content.protected")} />}
                    <div className="muted" style={{ fontSize: 12 }}>{p.title_en && p.title_la ? (L(p, "title") === p.title_la ? p.title_en : p.title_la) : ""}</div>
                  </td>
                  {(def.cats || hasGroups) && <td>{(() => { const c = catName(hasGroups ? String(p.extra.group ?? "") : p.category); return c && <span className="badge">{c}</span>; })()}</td>}
                  {def.fields.includes("date") && <td style={{ whiteSpace: "nowrap" }}>{fmtDate(p.date)}{p.end_date && ` – ${fmtDate(p.end_date)}`}</td>}
                  <td>{p.status === "published" ? <span className="status-pill present">{t("content.published")}</span> : <span className="status-pill none">{t("content.draft")}</span>}</td>
                  {(def.id === "news" || def.id === "activity") && <td className="num">{p.views}</td>}
                  <td>
                    <div className="row" style={{ gap: 2, justifyContent: "flex-end" }}>
                      {def.publicPath && p.status === "published" && <a className="icon-btn" href={`${def.publicPath}/${p.id}`} target="_blank" rel="noreferrer" aria-label={t("content.viewOnSite")} title={t("content.viewOnSite")}><ExternalLink size={17} /></a>}
                      {can(`${def.id}.edit`) && <button className="icon-btn" aria-label={t("content.edit")} title={t("content.edit")} onClick={() => setEditing(p)}><Pencil size={17} /></button>}
                      {can(`${def.id}.delete`) && <button className="icon-btn" aria-label={t("act.delete")} title={t("act.delete")} onClick={() => window.confirm(t("content.confirmDelete")) && del.mutate(p.id)}><Trash2 size={17} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data && <Pager page={page} total={list.data.total} limit={20} onPage={setPage} />}
      {editing && <PostEditor def={def} post={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function PostEditor({ def, post, onClose }: { def: ModuleDef; post: Post | null; onClose: () => void }) {
  const { can } = useAuth();
  const site = useSite();
  const qc = useQueryClient();
  const has = (f: Field) => def.fields.includes(f);
  const [p, setP] = useState(() => ({
    title_la: post?.title_la ?? "", title_en: post?.title_en ?? "",
    summary_la: post?.summary_la ?? "", summary_en: post?.summary_en ?? "",
    body_la: post?.body_la ?? "", body_en: post?.body_en ?? "",
    image_key: post?.image_key ?? null, file_key: post?.file_key ?? null, file_name: post?.file_name ?? null,
    url: post?.url ?? "", category: post?.category ?? (def.cats && def.cats !== "tracks" ? def.cats[0]!.id : ""),
    date: post?.date ?? (has("date") ? todayIso() : ""), end_date: post?.end_date ?? "",
    sort_order: post?.sort_order ?? 0, status: post?.status ?? (can(`${def.id}.publish`) ? "published" : "draft"),
    protected: post?.protected ?? false, extra: { ...(post?.extra ?? {}) } as Record<string, unknown>,
  }));
  const set = <K extends keyof typeof p>(k: K, v: (typeof p)[K]) => setP((x) => ({ ...x, [k]: v }));
  const ex = (k: string) => String(p.extra[k] ?? "");
  const setEx = (k: string, v: string) => setP((x) => ({ ...x, extra: { ...x.extra, [k]: v } }));
  const save = useMutation({
    mutationFn: () => {
      const body = { ...p, module: def.id, url: p.url || null, category: def.page ?? (p.category || null), date: p.date || null, end_date: p.end_date || null, gallery: post?.gallery ?? [] };
      return post ? api(`/admin/posts/${post.id}`, { method: "PUT", body }) : api("/admin/posts", { body });
    },
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["admin-posts"] }), void qc.invalidateQueries({ queryKey: ["posts"] }), void qc.invalidateQueries({ queryKey: ["home"] }), toast(t("profile.saved")), onClose()),
  });
  const pair = (label: string, la: ReactNode, en: ReactNode) => (
    <div className="full">
      <div className="lang-pair">
        <div className="field"><span className="label">{label}<span className="lang-tag">ລາວ</span></span>{la}</div>
        <div className="field"><span className="label">{label}<span className="lang-tag">EN</span></span>{en}</div>
      </div>
    </div>
  );
  const ta = (k: "summary_la" | "summary_en" | "body_la" | "body_en", rows: number) => <textarea className="textarea" style={{ minHeight: rows * 24 }} value={p[k]} onChange={(e) => set(k, e.target.value)} aria-label={k} />;
  const cats = def.cats === "tracks" ? (site.data?.tracks ?? []).map((x) => ({ id: x.id, label: L(x, "name") })) : (def.cats ?? []).map((c) => ({ id: c.id, label: t(c.key) }));
  const groups = def.groups ?? [];

  return (
    <Modal wide title={`${post ? t("content.edit") : t("content.new")} · ${modTitle(def)}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button><button className="btn btn-primary" form="post-f" disabled={(!p.title_la && !p.title_en) || save.isPending}>{save.isPending ? t("act.saving") : t("act.save")}</button></>}>
      <form id="post-f" className="form-grid" onSubmit={(e) => (e.preventDefault(), save.mutate())}>
        {save.isError && <div className="full"><Alert>{errText(save.error)}</Alert></div>}
        {pair(def.nameLabel ? t("content.name") : t("content.title"),
          <input className="input" value={p.title_la} onChange={(e) => set("title_la", e.target.value)} lang="lo" autoFocus aria-label="title_la" />,
          <input className="input" value={p.title_en} onChange={(e) => set("title_en", e.target.value)} lang="en" aria-label="title_en" />)}
        {def.extra?.map((x) => x.bilingual
          ? <div key={x.key} className="full" style={{ display: "contents" }}>{pair(t(x.label), <input className="input" value={ex(`${x.key}_la`)} onChange={(e) => setEx(`${x.key}_la`, e.target.value)} aria-label={`${x.key}_la`} />, <input className="input" value={ex(`${x.key}_en`)} onChange={(e) => setEx(`${x.key}_en`, e.target.value)} aria-label={`${x.key}_en`} />)}</div>
          : <TextInput key={x.key} label={t(x.label)} value={ex(x.key)} onChange={(e) => setEx(x.key, e.target.value)} type={x.key === "time" ? "time" : "text"} />)}
        {cats.length > 0 && (
          <div className="field">
            <label htmlFor="p-cat">{def.id === "resident" ? t("content.group") : t("content.category")}</label>
            <select id="p-cat" className="select" value={p.category} onChange={(e) => set("category", e.target.value)}>
              {def.cats === "tracks" && <option value="">–</option>}
              {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
        )}
        {groups.length > 0 && (
          <div className="field">
            <label htmlFor="p-grp">{t("content.group")}</label>
            <select id="p-grp" className="select" value={ex("group")} onChange={(e) => setEx("group", e.target.value)}>
              <option value="">–</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
            </select>
          </div>
        )}
        {has("date") && <TextInput label={t("content.date")} type="date" value={p.date} onChange={(e) => set("date", e.target.value)} />}
        {has("end_date") && <TextInput label={t("content.endDate")} type="date" value={p.end_date} onChange={(e) => set("end_date", e.target.value)} />}
        {has("url") && <div className="full"><TextInput label={t("content.url")} type="url" placeholder="https://…" value={p.url} onChange={(e) => set("url", e.target.value)} /></div>}
        {has("image") && <div className="full"><ImagePicker label={def.nameLabel && def.id !== "hospital" ? t("content.photo") : t("content.image")} round={def.id === "staff" || def.id === "resident" || (def.page !== undefined && def.nameLabel === true)} value={p.image_key} onChange={(v) => set("image_key", v)} /></div>}
        {has("file") && <div className="full"><FilePicker value={p.file_key} name={p.file_name} visibility={p.protected ? "members" : "public"} onChange={(f) => setP((x) => ({ ...x, file_key: f?.id ?? null, file_name: f?.name ?? null }))} /></div>}
        {has("protected") && <label className="toggle full"><input type="checkbox" checked={p.protected} onChange={(e) => set("protected", e.target.checked)} /> <Lock size={16} /> {t("content.protected")} <span className="muted" style={{ fontWeight: 400 }}>· {t("content.protectedHint")}</span></label>}
        {has("summary") && pair(t("content.summary"), ta("summary_la", 3), ta("summary_en", 3))}
        {has("body") && pair(t("content.body"), ta("body_la", 7), ta("body_en", 7))}
        {has("order") && <TextInput label={t("content.order")} hint={t("content.orderHint")} type="number" value={p.sort_order} onChange={(e) => set("sort_order", Number(e.target.value) || 0)} />}
        <div className="field">
          <label htmlFor="p-st">{t("content.status")}</label>
          <select id="p-st" className="select" value={p.status} onChange={(e) => set("status", e.target.value as "draft" | "published")} disabled={!can(`${def.id}.publish`)}>
            <option value="published">{t("content.published")}</option>
            <option value="draft">{t("content.draft")}</option>
          </select>
          {!can(`${def.id}.publish`) && <span className="hint">{t("content.noPublish")}</span>}
        </div>
      </form>
    </Modal>
  );
}
