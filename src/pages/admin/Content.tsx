import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Navigate, NavLink, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { Alert, errText, TextInput } from "../../components/form";
import { FilePicker, ImagePicker } from "../../components/upload";
import { Empty, Loading, Modal, Pager, toast, confirmDialog } from "../../components/ui";
import { fmtDate, L, t, type Key } from "../../i18n";
import { api, mediaUrl } from "../../lib/api";
import { useSite } from "../../lib/site";
import { useMenu } from "../../lib/menu";
import type { ContentModule, MenuItem, Page, Post } from "../../lib/types";

export type ContentField = "summary" | "body" | "image" | "file" | "url" | "date" | "end_date" | "order" | "protected";
type Extra = { key: string; label: Key; bilingual?: boolean };
export interface ModuleDef {
  id: ContentModule;
  key: Key;
  fields: ContentField[];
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
export const modTitle = (d: ModuleDef) => d.label ?? t(d.key);
export const modRoute = (d: ModuleDef) => d.route ?? d.id;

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
  const nav = useNavigate();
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
        {can(`${def.id}.create`) && <button className="btn btn-primary" onClick={() => nav(`/admin/content/${modRoute(def)}/new`)}><Plus size={18} /> {t("content.new")}</button>}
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
                      {can(`${def.id}.edit`) && <button className="icon-btn" aria-label={t("content.edit")} title={t("content.edit")} onClick={() => nav(`/admin/content/${modRoute(def)}/${p.id}/edit`)}><Pencil size={17} /></button>}
                      {can(`${def.id}.delete`) && <button className="icon-btn" aria-label={t("act.delete")} title={t("act.delete")} onClick={() => void confirmDialog(t("content.confirmDelete"), { danger: true }).then((ok) => ok && del.mutate(p.id))}><Trash2 size={17} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data && <Pager page={page} total={list.data.total} limit={20} onPage={setPage} />}
    </>
  );
}
