import { ChevronRight, GripVertical, Plus, Trash2 } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Alert } from "../../components/form";
import { BiField, LANG_NAME, LangLabel, ReviewDialog, useEditLang } from "../../components/editor";
import { confirmDialog, Modal } from "../../components/ui";
import { t, type Key } from "../../i18n";
import { en } from "../../i18n/en";
import { lo } from "../../i18n/lo";
import { BUILTIN, lookOf } from "../../lib/menu";
import type { Look, MenuItem, MenuSettings, PageLayout } from "../../lib/types";
import { removeItem, treeOrder, useMenuDrag } from "./menuDrag";

const LAYOUTS: PageLayout[] = ["cards", "people", "posts", "text"];
const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
const toSlug = (s: string) => s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 40);

/** Problems that would make the server refuse the menu, or null. */
export function menuProblem(items: MenuItem[]): string | null {
  const ids = new Set<string>();
  for (const x of items) {
    if (!x.label_la.trim() || !x.label_en.trim() || !SLUG.test(x.id) || ids.has(x.id)) return t("menu.invalid");
    ids.add(x.id);
    const g = x.groups ?? [];
    if (g.some((y) => !SLUG.test(y.id) || !y.name_la.trim() || !y.name_en.trim()) || new Set(g.map((y) => y.id)).size !== g.length) return t("menu.invalid");
    if (x.parent !== undefined) {
      const p = items.find((y) => y.id === x.parent);
      if (x.type === "heading" || !p || p === x || p.parent !== undefined) return t("menu.badParent");
    }
  }
  return null;
}

/** Where each built-in page's content is edited: its own page editor, or its section in Website content. */
const OPENS: Record<string, string> = {
  about: "/admin/pages/about", contact: "/admin/pages/contact", staff: "/admin/content/staff", residents: "/admin/content/resident",
  news: "/admin/content/news", activities: "/admin/content/activity", research: "/admin/content/research", calendar: "/admin/content/event",
  downloads: "/admin/content/document", hospitals: "/admin/content/hospital",
};

let headingNo = 0;
export const newHeading = (items: MenuItem[]): MenuItem => {
  let id = "";
  do id = `heading-${++headingNo}`;
  while (items.some((x) => x.id === id));
  return { id, type: "heading", on: true, label_la: "", label_en: "" };
};

/**
 * Settings → Menu & pages: which pages the website menu shows, their names and order, and the school's own pages.
 * A built-in page with no saved name shows its usual name as a placeholder.
 */
export function MenuEditor({ value, busy, onSave }: { value: MenuSettings; busy: boolean; onSave: (m: MenuSettings) => void }) {
  const fill = (x: MenuItem): MenuItem => {
    const b = BUILTIN.find((y) => y.id === x.id);
    return x.type === "builtin" && b && !x.label_en ? { ...x, label_la: x.label_la || tIn("lo", b.key), label_en: tIn("en", b.key) } : x;
  };
  const [items, setItems] = useState<MenuItem[]>(() => treeOrder(value.items.map(fill)));
  const [saved] = useState(() => new Set(value.items.filter((x) => x.type === "custom").map((x) => x.id)));
  const [look, setLook] = useState<Look>(() => lookOf(value));
  const [adding, setAdding] = useState<MenuItem | null>(null);
  const [review, setReview] = useState(false);
  const [renaming, setRenaming] = useState<{ i: number; la: string; en: string } | null>(null);
  const lang = useEditLang();
  const lk = `label_${lang}` as const;
  const lo = lang === "la" ? "lo" : "en";
  const upd = (i: number, patch: Partial<MenuItem>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const drag = useMenuDrag(items, setItems);
  const problem = menuProblem(adding ? [...items, adding] : items);
  const navigate = useNavigate();
  const [start] = useState(() => JSON.stringify([items, look]));
  const dirty = JSON.stringify([items, look]) !== start || !!adding;
  /** A page's editor or content list; a page added since the last save has none yet. */
  const target = (x: MenuItem) => (x.type === "builtin" ? OPENS[x.id] : x.type === "custom" && saved.has(x.id) ? `/admin/content/p-${x.id}` : undefined);
  const openPage = async (to: string) => {
    if (dirty && !(await confirmDialog(t("menu.leaveUnsaved"), { proceed: t("ed.leaveBtn") }))) return;
    navigate(to);
  };
  // Tapping a row opens its page (a heading: its name); the grip, the box and the buttons keep their own jobs.
  const rowClick = (x: MenuItem, i: number) => (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("input, button, a, label, select, .menu-grip")) return;
    if (x.type === "heading") return setRenaming({ i, la: x.label_la, en: x.label_en });
    const to = target(x);
    if (to) void openPage(to);
  };
  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>{t("menu.intro")}</p>
      <div className="field" style={{ marginBottom: 16 }}>
        <span className="label">{t("menu.look")}</span>
        <div className="seg" role="group" aria-label={t("menu.look")} style={{ alignSelf: "start" }}>
          {(["medical", "general"] as const).map((l) => <button key={l} type="button" aria-pressed={look === l} onClick={() => setLook(l)}>{t(`menu.look.${l}`)}</button>)}
        </div>
        <span className="hint">{t("menu.lookHint")}</span>
      </div>
      <p className="hint" style={{ marginTop: 0 }}>{t("menu.treeHint")}</p>
      <div className="panel" style={{ padding: 0 }}>
        {drag.list.map((x, i) => (
          <div key={`${x.type}:${x.id}`} ref={drag.rowRef(x.id)} className={`menu-row${x.parent ? " sub" : ""}${drag.dragging(x.id) ? " dragging" : ""}${target(x) || x.type === "heading" ? " opens" : ""}`} style={{ opacity: x.on ? 1 : 0.6 }} onClick={rowClick(x, i)}>
            <div className="row" style={{ gap: 8 }}>
              <span className="menu-grip" {...drag.grip(i)} aria-label={t("menu.drag")} title={t("menu.drag")}><GripVertical size={18} /></span>
              <label className="toggle" style={{ minWidth: 0 }}><input type="checkbox" checked={x.on} onChange={(e) => upd(i, { on: e.target.checked })} aria-label={t("menu.show")} /></label>
              <span className={`menu-name${x[lk] ? "" : " muted"}`} lang={lo}>{x[lk] || (lang === "en" ? x.label_la : x.label_en) || x.id}</span>
              {x.type === "builtin"
                ? <span className="badge muted">{t("menu.builtin")}</span>
                : x.type === "heading"
                  ? <><span className="badge">{t("menu.heading")}</span><button type="button" className="icon-btn" style={{ width: 36, height: 36 }} aria-label={t("menu.removeHeading")} title={t("menu.removeHeading")} onClick={() => setItems((xs) => removeItem(xs, i))}><Trash2 size={16} /></button><button type="button" className="icon-btn menu-open" aria-label={`${t("menu.renameHeading")}: ${x[lk]}`} title={t("menu.renameHeading")} onClick={() => setRenaming({ i, la: x.label_la, en: x.label_en })}><ChevronRight size={20} /></button></>
                  : <span className="badge">{t(`menu.layout.${x.layout ?? "cards"}` as Key)}</span>}
              {x.type === "custom" && (
                <button type="button" className="icon-btn" style={{ width: 36, height: 36 }} aria-label={t("menu.removePage")} title={t("menu.removePage")} onClick={() => void confirmDialog(t("menu.confirmRemove"), { danger: true }).then((ok) => ok && setItems((xs) => removeItem(xs, i)))}><Trash2 size={16} /></button>
              )}
              {x.type !== "heading" && (
                target(x)
                  ? <button type="button" className="icon-btn menu-open" aria-label={`${t("menu.open")}: ${x[lk] || x.id}`} title={t("menu.open")} onClick={() => void openPage(target(x)!)}><ChevronRight size={20} /></button>
                  : <span className="icon-btn menu-open" aria-disabled="true" title={t("menu.saveFirst")} style={{ opacity: 0.35 }}><ChevronRight size={20} /></span>
              )}
            </div>
            {x.type === "custom" && <div className="muted mono menu-addr">/p/{x.id}</div>}
          </div>
        ))}
      </div>

      {adding ? (
        <div className="panel" style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 16, marginTop: 0 }}>{t("menu.newPage")}</h3>
          <div className="form-grid">
            <div className="field"><label htmlFor="np-name"><LangLabel text={t("menu.name")} lang={lang} /></label><input key={lang} id="np-name" className="input" lang={lo} value={adding[lk]} autoFocus
              onChange={(e) => setAdding(lang === "la" ? { ...adding, label_la: e.target.value } : { ...adding, label_en: e.target.value, id: adding.id && adding.id !== toSlug(adding.label_en) ? adding.id : toSlug(e.target.value) })} /></div>
            <div className="field">
              <label htmlFor="np-id">{t("menu.address")}</label>
              <div className="row" style={{ gap: 4 }}><span className="muted mono">/p/</span><input id="np-id" className="input mono" value={adding.id} onChange={(e) => setAdding({ ...adding, id: toSlug(e.target.value) })} /></div>
              <span className="hint">{t("menu.addressHint")}</span>
            </div>
            <div className="field">
              <label htmlFor="np-layout">{t("menu.layout")}</label>
              <select id="np-layout" className="select" value={adding.layout} onChange={(e) => setAdding({ ...adding, layout: e.target.value as PageLayout })}>
                {LAYOUTS.map((l) => <option key={l} value={l}>{t(`menu.layout.${l}` as Key)}</option>)}
              </select>
              <span className="hint">{t(`menu.layoutHint.${adding.layout ?? "cards"}` as Key)}</span>
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setAdding(null)}>{t("act.cancel")}</button>
            <button type="button" className="btn btn-outline" disabled={!!problem} onClick={() => (setItems((xs) => [...xs, adding]), setAdding(null))}><Plus size={16} /> {t("act.add")}</button>
          </div>
        </div>
      ) : (
        <div className="row" style={{ marginTop: 16, gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-outline" onClick={() => setAdding({ id: "", type: "custom", on: true, label_la: "", label_en: "", layout: "cards", groups: [] })}><Plus size={16} /> {t("menu.addPage")}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setItems((xs) => [...xs, newHeading(xs)])}><Plus size={16} /> {t("menu.addHeading")}</button>
        </div>
      )}

      {renaming && (
        <Modal small title={t("menu.renameHeading")} onClose={() => setRenaming(null)}
          footer={<><button type="button" className="btn btn-ghost" onClick={() => setRenaming(null)}>{t("act.cancel")}</button><button type="button" className="btn btn-primary" disabled={!renaming.la.trim()} onClick={() => (upd(renaming.i, { label_la: renaming.la.trim(), label_en: renaming.en.trim() || renaming.la.trim() }), setRenaming(null))}>{t("dlg.ok")}</button></>}>
          <BiField label={t("menu.name")} la={renaming.la} en={renaming.en} required autoFocus onChange={(l, v) => setRenaming({ ...renaming, [l]: v })} />
          <p className="hint" style={{ marginBottom: 0 }}>{t("menu.renameHint")}</p>
        </Modal>
      )}
      {problem && <div style={{ marginTop: 16 }}><Alert tone="warn">{problem}</Alert></div>}
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 16, borderTop: "1px solid var(--line)", paddingTop: 16 }}>
        <button type="button" className="btn btn-primary" disabled={busy || !!problem || !!adding} onClick={() => setReview(true)}>{busy ? t("act.saving") : t("act.save")}</button>
        {review && <ReviewDialog publishing={false} publishLabel={t("act.save")} busy={busy} onCancel={() => setReview(false)} onConfirm={() => (setReview(false), onSave({ ...value, look, items, grouped: true }))}
          fields={items.filter((x) => x.on).map((x) => ({ label: `${t("menu.name")} · /${x.type === "custom" ? `p/${x.id}` : x.id}`, la: x.label_la, en: x.label_en, required: "la" as const }))} />}
      </div>
    </>
  );
}

/** The groups a custom page sorts its items into (edited in the page's own section, Website content). */
export function Groups({ item, onChange }: { item: MenuItem; onChange: (g: NonNullable<MenuItem["groups"]>) => void }) {
  const g = item.groups ?? [];
  const set = (i: number, k: "id" | "name_la" | "name_en", v: string) => onChange(g.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const lang = useEditLang();
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
      <span className="hint">{t("menu.groupsHint")}</span>
      {g.map((x, i) => (
        <div key={i} className="row" style={{ gap: 8 }}>
          <input className="input mono" style={{ maxWidth: 130 }} value={x.id} onChange={(e) => set(i, "id", toSlug(e.target.value))} aria-label={t("settings.trackId")} placeholder={t("settings.trackId")} />
          <input key={lang} className="input" lang={lang === "la" ? "lo" : "en"} value={x[`name_${lang}`]} onChange={(e) => set(i, `name_${lang}`, e.target.value)} aria-label={LANG_NAME[lang]} placeholder={lang === "la" ? "ຊື່ (ລາວ)" : "Name (English)"} />
          <button type="button" className="icon-btn" aria-label={t("act.remove")} onClick={() => onChange(g.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: "start" }} onClick={() => onChange([...g, { id: `group-${g.length + 1}`, name_la: "", name_en: "" }])}><Plus size={14} /> {t("menu.addGroup")}</button>
    </div>
  );
}

/** A built-in name in a given language (the editor shows both, whatever the screen language). */
function tIn(lang: "lo" | "en", key: Key): string {
  return (lang === "lo" ? lo[key] : en[key]) || en[key];
}
