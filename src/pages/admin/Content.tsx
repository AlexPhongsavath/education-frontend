import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Award, CalendarDays, ChevronRight, ExternalLink, Eye, FileText, FlaskConical, GalleryHorizontal, GraduationCap, Hospital, Images,
  LayoutGrid, Link2, Lock, MessageSquare, Newspaper, Plus, Trash2, Users, type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { Alert, errText, TextInput } from "../../components/form";
import { FilePicker, ImagePicker } from "../../components/upload";
import { Empty, Loading, Modal, Pager, toast, confirmDialog } from "../../components/ui";
import { fmtDate, L, t, tIn, type Key } from "../../i18n";
import { BiField } from "../../components/editor";
import { api, mediaUrl } from "../../lib/api";
import { useSite } from "../../lib/site";
import { BUILTIN, useMenu } from "../../lib/menu";
import type { ContentModule, MenuItem, MenuSettings, Page, PageLayout, Post } from "../../lib/types";
import { Groups } from "./MenuEditor";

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
  /** Custom pages: how the page shows its items (people, posts, text, cards); picks the section's icon. */
  layout?: string;
}

const ICONS: Record<string, LucideIcon> = {
  news: Newspaper, activity: Images, event: CalendarDays, staff: Users, resident: GraduationCap, research: FlaskConical,
  award: Award, document: FileText, hospital: Hospital, link: Link2, banner: GalleryHorizontal, popup: MessageSquare,
};
const PAGE_ICONS: Record<string, LucideIcon> = { people: Users, posts: Newspaper, text: FileText };
const modIcon = (d: ModuleDef): LucideIcon => (d.page ? PAGE_ICONS[d.layout ?? ""] ?? LayoutGrid : ICONS[d.id] ?? LayoutGrid);
export const modTitle = (d: ModuleDef) => d.label ?? t(d.key);
export const modRoute = (d: ModuleDef) => d.route ?? d.id;

/** The built-in page each module is shown on: its section is hidden while that page is switched off. */
const SHOWN_ON: Partial<Record<ContentModule, string>> = { news: "news", activity: "activities", event: "calendar", staff: "staff", resident: "residents", research: "research", award: "research", document: "downloads", hospital: "hospitals", link: "hospitals" };

function customDef(m: MenuItem): ModuleDef {
  const base = { id: "page" as const, key: "mod.page" as const, layout: m.layout, label: L(m, "label"), route: `p-${m.id}`, page: m.id, groups: (m.groups ?? []).map((g) => ({ id: g.id, label: L(g, "name") })) };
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

/**
 * Two pages: /admin/content lists the sections (news, staff, the school's own pages…); picking one opens
 * /admin/content/<section> with that section's items and a back arrow to the list.
 */
export function ContentPage() {
  const { module } = useParams();
  const { loaded, mods } = useContentModules();
  if (!loaded) return <div className="page"><Loading rows={3} /></div>;
  if (!mods.length) return <div className="page"><Alert>{t("admin.noAccess")}</Alert></div>;
  if (!module) {
    // Someone who may edit only one section goes straight to it: a list of one is an extra tap.
    if (mods.length === 1) return <Navigate to={`/admin/content/${modRoute(mods[0]!)}`} replace />;
    return (
      <div className="page">
        <div className="page-title">
          <div>
            <h1>{t("admin.content")}</h1>
            <p className="sub">{t("admin.contentPick")}</p>
          </div>
        </div>
        <SectionCards mods={mods} />
      </div>
    );
  }
  const def = mods.find((m) => modRoute(m) === module);
  if (!def) return <Navigate to="/admin/content" replace />;
  return (
    <div className="page">
      {mods.length > 1 && (
        <Link to="/admin/content" className="btn btn-ghost btn-sm" style={{ marginBottom: 12, paddingLeft: 8 }}>
          <ArrowLeft size={16} aria-hidden /> {t("admin.content")}
        </Link>
      )}
      <div className="page-title"><h1>{modTitle(def)}</h1></div>
      {(def.page || OWN_PAGE[def.id]) && <PageSettings key={modRoute(def)} slug={def.page ?? OWN_PAGE[def.id]!} custom={!!def.page} />}
      <ContentList key={modRoute(def)} def={def} />
    </div>
  );
}

const LAYOUTS: PageLayout[] = ["cards", "people", "posts", "text"];
/** The built-in page a section fills (Award and Links share a page with Research and Hospitals, which name it). */
const OWN_PAGE: Partial<Record<ContentModule, string>> = { news: "news", activity: "activities", event: "calendar", staff: "staff", resident: "residents", research: "research", document: "downloads", hospital: "hospitals" };

/**
 * A school's own page: how it shows its items and its groups (once in the Menu & pages list). Saved into
 * the menu setting, so only someone who may change the menu sees it.
 */
function PageSettings({ slug, custom }: { slug: string; custom: boolean }) {
  const { can } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-settings"], queryFn: () => api<{ menu: MenuSettings }>("/admin/settings"), enabled: can("settings.manage") });
  const type = custom ? "custom" : "builtin";
  const found = q.data?.menu.items.find((x) => x.type === type && x.id === slug);
  const usual = BUILTIN.find((b) => b.id === slug)?.key;
  // A built-in page never renamed shows its usual name.
  const saved = found && usual ? { ...found, label_la: found.label_la || tIn("la", usual), label_en: found.label_en || tIn("en", usual) } : found;
  const [item, setItem] = useState<MenuItem | null>(null);
  const [open, setOpen] = useState(false);
  const save = useMutation({
    mutationFn: (x: MenuItem) => api("/admin/settings/menu", { method: "PUT", body: { ...q.data!.menu, items: q.data!.menu.items.map((y) => (y.type === type && y.id === slug ? { ...x, label_la: x.label_la.trim(), label_en: x.label_en.trim() || x.label_la.trim() } : y)) } }),
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["admin-settings"] }), void qc.invalidateQueries({ queryKey: ["site"] }), setItem(null), toast(t("settings.saved"))),
    onError: (e) => toast(errText(e), true),
  });
  if (!can("settings.manage") || !saved) return null;
  const x = item ?? saved;
  const bad = !x.label_la.trim() || (x.groups ?? []).some((g) => !g.id || !g.name_la.trim() || !g.name_en.trim()) || new Set((x.groups ?? []).map((g) => g.id)).size !== (x.groups ?? []).length;
  return (
    <section className="panel" style={{ marginBottom: 20 }}>
      <button type="button" className="fold-head-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span><b>{t("menu.pageSettings")}</b><span className="muted"> · {t("pageEd.name")}{custom && <> · {t(`menu.layout.${x.layout ?? "cards"}` as Key)} · {t("menu.groups")} {x.groups?.length ?? 0}</>}</span></span>
        <ChevronRight size={18} style={{ transform: open ? "rotate(90deg)" : undefined, transition: "transform 150ms" }} aria-hidden />
      </button>
      {open && (
        <div style={{ display: "grid", gap: 16, marginTop: 12 }}>
          <div>
            <BiField label={t("pageEd.name")} la={x.label_la} en={x.label_en} required onChange={(l, val) => setItem({ ...x, [`label_${l}`]: val })} />
            <span className="hint">{t("pageEd.nameHint")}</span>
          </div>
          {custom && <p className="hint" style={{ margin: 0 }}>{t("menu.pageSettingsHint")}</p>}
          {custom && <div className="field">
            <label htmlFor="ps-layout">{t("menu.layout")}</label>
            <select id="ps-layout" className="select" value={x.layout ?? "cards"} onChange={(e) => setItem({ ...x, layout: e.target.value as PageLayout })}>
              {LAYOUTS.map((l) => <option key={l} value={l}>{t(`menu.layout.${l}` as Key)}</option>)}
            </select>
            <span className="hint">{t(`menu.layoutHint.${x.layout ?? "cards"}` as Key)}</span>
          </div>}
          {custom && x.layout !== "text" && <div className="field"><span className="label">{t("menu.groups")}</span><Groups item={x} onChange={(groups) => setItem({ ...x, groups })} /></div>}
          {bad && <Alert tone="warn">{t("menu.invalid")}</Alert>}
          <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn btn-ghost" disabled={!item} onClick={() => setItem(null)}>{t("act.cancel")}</button>
            <button type="button" className="btn btn-primary" disabled={!item || bad || save.isPending} onClick={() => save.mutate(x)}>{save.isPending ? t("act.saving") : t("act.save")}</button>
          </div>
        </div>
      )}
    </section>
  );
}

/** The first page: one card per section (icon, name, what it holds, how many items, ›). The whole card is the link. */
function SectionCards({ mods }: { mods: ModuleDef[] }) {
  // How many items each section has: the list API's total, asking for one row per section.
  const counts = useQueries({
    queries: mods.map((m) => {
      const qs = new URLSearchParams({ module: m.id, page: "1", limit: "1", status: "all", ...(m.page ? { category: m.page } : {}) });
      return { queryKey: ["admin-posts", qs.toString()], queryFn: () => api<Page<Post>>(`/admin/posts?${qs}`), staleTime: 30_000 };
    }),
  });
  return (
    <nav className="section-cards" aria-label={t("admin.content")}>
      {mods.map((m, i) => {
        const Icon = modIcon(m);
        const total = counts[i]?.data?.total;
        return (
          <Link key={modRoute(m)} to={`/admin/content/${modRoute(m)}`} className="section-card">
            <span className="section-card-icon" aria-hidden><Icon size={26} strokeWidth={1.75} /></span>
            <span className="section-card-text">
              <b>{modTitle(m)}</b>
              <span>{t(`content.about.${m.id}` as Key)}</span>
            </span>
            {!!total && <span className="section-card-count">{total}</span>}
            <ChevronRight className="section-card-chev" size={20} aria-hidden />
          </Link>
        );
      })}
    </nav>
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
  const canEdit = can(`${def.id}.edit`);
  const showViews = def.id === "news" || def.id === "activity";
  const editPath = (id: string) => `/admin/content/${modRoute(def)}/${id}/edit`;
  /** The small buttons on each item: view on the website, delete. Opening the item is a tap on it (no ✏️). */
  const actions = (p: Post) => (
    <>
      {def.publicPath && p.status === "published" && <a className="icon-btn" href={`${def.publicPath}/${p.id}`} target="_blank" rel="noreferrer" aria-label={t("content.viewOnSite")} title={t("content.viewOnSite")}><ExternalLink size={17} /></a>}
      {can(`${def.id}.delete`) && <button className="icon-btn" aria-label={t("act.delete")} title={t("act.delete")} onClick={() => void confirmDialog(t("content.confirmDelete"), { danger: true }).then((ok) => ok && del.mutate(p.id))}><Trash2 size={17} /></button>}
    </>
  );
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
        <>
        {/* Phones: one card per item; the whole card opens it (the title is the link, stretched over the card). */}
        <ul className="item-cards">
          {list.data.items.map((p) => {
            const c = catName(hasGroups ? String(p.extra.group ?? "") : p.category);
            const date = def.fields.includes("date") && p.date ? `${fmtDate(p.date)}${p.end_date ? ` – ${fmtDate(p.end_date)}` : ""}` : "";
            return (
              <li key={p.id} className={`item-card${canEdit ? " link" : ""}`}>
                {hasImg && (p.image_key ? <img className="item-card-img" src={mediaUrl(p.image_key)} alt="" /> : <span className="item-card-img" />)}
                <div className="item-card-body">
                  {canEdit ? <Link to={editPath(p.id)} className="item-card-title">{L(p, "title")}</Link> : <b className="item-card-title">{L(p, "title")}</b>}
                  {p.protected && <Lock size={13} className="muted" aria-label={t("content.protected")} />}
                  {(c || date) && <div className="item-card-meta">{c && <span className="badge">{c}</span>}{date && <span>{date}</span>}</div>}
                  <div className="item-card-meta">
                    {p.status === "published" ? <span className="status-pill present">{t("content.published")}</span> : <span className="status-pill none">{t("content.draft")}</span>}
                    {showViews && <span className="row" style={{ gap: 4 }}><Eye size={14} aria-hidden /> {p.views}</span>}
                  </div>
                </div>
                <div className="item-card-actions">
                  {actions(p)}
                  {canEdit && <ChevronRight size={20} className="item-card-chev" aria-hidden />}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="table-wrap item-table">
          <table className="t">
            <thead>
              <tr>
                {hasImg && <th style={{ width: 64 }} />}
                <th>{def.nameLabel ? t("content.name") : t("content.title")}</th>
                {(def.cats || hasGroups) && <th>{def.id === "resident" || hasGroups ? t("content.group") : t("content.category")}</th>}
                {def.fields.includes("date") && <th>{t("content.date")}</th>}
                <th>{t("content.status")}</th>
                {showViews && <th className="num">{t("content.views")}</th>}
                <th style={{ width: 96 }} />
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((p) => (
                // A click anywhere on the row opens the item; the title is the real link (keyboard, open in new tab).
                <tr key={p.id} className={canEdit ? "row-link" : undefined} onClick={canEdit ? (e) => !(e.target as HTMLElement).closest("a, button") && nav(editPath(p.id)) : undefined}>
                  {hasImg && <td>{p.image_key ? <img className="thumb" src={mediaUrl(p.image_key)} alt="" /> : <span className="thumb" />}</td>}
                  <td>
                    {canEdit ? <Link to={editPath(p.id)} className="row-title"><b>{L(p, "title")}</b></Link> : <b>{L(p, "title")}</b>} {p.protected && <Lock size={13} className="muted" aria-label={t("content.protected")} />}
                    <div className="muted" style={{ fontSize: 12 }}>{p.title_en && p.title_la ? (L(p, "title") === p.title_la ? p.title_en : p.title_la) : ""}</div>
                  </td>
                  {(def.cats || hasGroups) && <td>{(() => { const c = catName(hasGroups ? String(p.extra.group ?? "") : p.category); return c && <span className="badge">{c}</span>; })()}</td>}
                  {def.fields.includes("date") && <td style={{ whiteSpace: "nowrap" }}>{fmtDate(p.date)}{p.end_date && ` – ${fmtDate(p.end_date)}`}</td>}
                  <td>{p.status === "published" ? <span className="status-pill present">{t("content.published")}</span> : <span className="status-pill none">{t("content.draft")}</span>}</td>
                  {showViews && <td className="num">{p.views}</td>}
                  <td>
                    <div className="row" style={{ gap: 2, justifyContent: "flex-end" }}>{actions(p)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
      {list.data && <Pager page={page} total={list.data.total} limit={20} onPage={setPage} />}
    </>
  );
}
