import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { Alert, errText } from "../../components/form";
import { EditorPage, EditorSection, LangLabel, leaveEditor, ReviewDialog, useLang, type Lang, type ReviewField } from "../../components/editor";
import { openPreview } from "../../components/preview";
import { confirmDialog, ErrorState, Loading, notify } from "../../components/ui";
import { fmtDate, getLocale, t, tIn, type Key } from "../../i18n";
import { api } from "../../lib/api";
import type { MenuSettings, Site } from "../../lib/types";
import { AboutBody } from "../public/About";
import { ContactBody, type ContactFields } from "../public/Contact";

type Value = Record<string, string>;
type Field = { key: string; label: Key; bi: boolean; rows?: number; type?: string; hint?: Key; placeholder?: string };
interface PageDef {
  path: string;
  /** Permissions that may open the editor (the server checks the same). */
  perms: string[];
  fields: Field[];
  /** The live text, taken from the settings. */
  live: (s: { site: Site["site"]; about: Value }) => Value;
  body: (v: Value, lang: Lang) => ReactNode;
}

const DEFS: Record<string, PageDef> = {
  about: {
    path: "/about",
    perms: ["pages.edit", "settings.manage"],
    fields: [
      { key: "history", label: "settings.history", bi: true, rows: 8 },
      { key: "vision", label: "settings.vision", bi: true, rows: 3 },
      { key: "mission", label: "settings.mission", bi: true, rows: 4 },
      { key: "curriculum", label: "settings.curriculum", bi: true, rows: 6 },
    ],
    live: ({ about }) => pick(about, ["history_la", "history_en", "vision_la", "vision_en", "mission_la", "mission_en", "curriculum_la", "curriculum_en"]),
    body: (v, lang) => <AboutBody a={v} lang={lang} />,
  },
  contact: {
    path: "/contact",
    perms: ["settings.manage"],
    fields: [
      { key: "address", label: "settings.address", bi: true, rows: 3 },
      { key: "phone", label: "settings.phone", bi: false, type: "tel" },
      { key: "email", label: "settings.email", bi: false, type: "email" },
      { key: "facebook", label: "settings.facebook", bi: false, placeholder: "https://facebook.com/…" },
      { key: "youtube", label: "settings.youtube", bi: false, placeholder: "https://youtube.com/@…" },
      { key: "map_embed_url", label: "settings.map", bi: false, hint: "settings.mapHint", placeholder: "https://www.google.com/maps/embed?pb=…" },
    ],
    live: ({ site }) => pick(site as unknown as Value, ["address_la", "address_en", "phone", "email", "facebook", "youtube", "map_embed_url"]),
    body: (v, lang) => <ContactBody c={v as unknown as ContactFields} lang={lang} />,
  },
};

const pick = (o: Value, keys: string[]): Value => Object.fromEntries(keys.map((k) => [k, String(o[k] ?? "")]));

/** The built-in menu pages that have their own editor (Settings → Menu & pages → tap the page). */
export const EDITABLE_PAGES = Object.keys(DEFS);

/**
 * /admin/pages/<page>: the text of one website page (About, Contact). Save draft keeps it on the server
 * without changing the site; Preview shows it beside the form or in a new tab; Publish makes it live.
 */
export function PageEditPage() {
  const { page = "" } = useParams();
  const def = DEFS[page];
  const { can } = useAuth();
  const settings = useQuery({ queryKey: ["admin-settings"], queryFn: () => api<{ site: Site["site"]; about: Value; menu: MenuSettings }>("/admin/settings") });
  const allowed = !!def && def.perms.some((p) => can(p));
  const draft = useQuery({ queryKey: ["page-draft", page], enabled: allowed, queryFn: () => api<{ draft: Value | null; updated_at: string | null }>(`/admin/page-drafts/${page}`) });
  if (!def) return <div className="page"><Alert>{t("admin.noAccess")}</Alert></div>;
  if (!allowed) return <div className="page"><Alert>{t("admin.noAccess")}</Alert></div>;
  if (settings.isLoading || draft.isLoading) return <div className="page"><Loading rows={3} /></div>;
  if (!settings.data || !draft.data) return <div className="page"><ErrorState onRetry={() => (void settings.refetch(), void draft.refetch())} /></div>;
  // The page's name as the menu has it; a built-in page never renamed shows its usual name.
  const item = settings.data.menu.items.find((x) => x.type === "builtin" && x.id === page);
  const usual = `nav.${page}` as Key;
  const live = { ...def.live(settings.data), label_la: item?.label_la || tIn("la", usual), label_en: item?.label_en || tIn("en", usual) };
  return <PageEditor key={`${page}:${draft.data.updated_at ?? "live"}`} page={page} def={def} live={live} draft={draft.data.draft ? { ...live, ...draft.data.draft } : null} draftAt={draft.data.updated_at} />;
}

function PageEditor({ page, def, live, draft, draftAt }: { page: string; def: PageDef; live: Value; draft: Value | null; draftAt: string | null }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [v, setV] = useState<Value>(draft ?? live);
  const [base, setBase] = useState<Value>(draft ?? live);
  const [hasDraft, setHasDraft] = useState(!!draft);
  const [status, setStatus] = useState<string | null>(draft ? t("pageEd.draftAt", { time: fmtDate(draftAt, { withTime: true }) }) : t("pageEd.live"));
  const [review, setReview] = useState(false);
  const dirty = JSON.stringify(v) !== JSON.stringify(base);
  const title = (lang: Lang) => v[`label_${lang}`] || base[`label_${lang}`] || "";

  const saveDraft = useMutation({
    mutationFn: (x: Value) => api(`/admin/page-drafts/${page}`, { method: "PUT", body: x }),
    onSuccess: (_, x) => {
      setBase(x);
      setHasDraft(true);
      setStatus(t("pageEd.draftAt", { time: fmtDate(new Date().toISOString(), { withTime: true }) }));
      void qc.invalidateQueries({ queryKey: ["page-draft", page], refetchType: "none" });
    },
  });
  const publish = useMutation({
    mutationFn: (x: Value) => api(`/admin/page-drafts/${page}/publish`, { method: "POST", body: x }),
    onSuccess: (_, x) => {
      setBase(x);
      setHasDraft(false);
      setStatus(t("pageEd.live"));
      void qc.invalidateQueries({ queryKey: ["admin-settings"] });
      void qc.invalidateQueries({ queryKey: ["site"] });
      void qc.invalidateQueries({ queryKey: ["page-draft", page], refetchType: "none" });
      notify(t("ed.published"));
    },
    onError: (e) => notify(errText(e), true),
  });
  const discard = useMutation({
    mutationFn: () => api(`/admin/page-drafts/${page}`, { method: "DELETE" }),
    onSuccess: () => {
      setV(live);
      setBase(live);
      setHasDraft(false);
      setStatus(t("pageEd.live"));
      void qc.invalidateQueries({ queryKey: ["page-draft", page], refetchType: "none" });
    },
    onError: (e) => notify(errText(e), true),
  });

  // Switching language saves the draft first when something changed (rule: never lose typing).
  const { lang, switchTo, busy: langBusy } = useLang(() => (dirty ? saveDraft.mutateAsync(v) : undefined));
  const set = (k: string, x: string) => setV((o) => ({ ...o, [k]: x }));
  const missing = (l: Lang) => !v[`label_${l}`]?.trim() || def.fields.some((f) => f.bi && !v[`${f.key}_${l}`]?.trim() && !!v[`${f.key}_${l === "la" ? "en" : "la"}`]?.trim());
  const reviewFields: ReviewField[] = [{ label: t("pageEd.name"), la: v.label_la ?? "", en: v.label_en ?? "", required: "la" as const }, ...def.fields.filter((f) => f.bi).map((f) => {
    const la = v[`${f.key}_la`] ?? "";
    const en = v[`${f.key}_en`] ?? "";
    return { label: t(f.label), la, en, long: (f.rows ?? 0) > 2, required: la.trim() || en.trim() ? ("la" as const) : undefined };
  })];
  // A page needs a name in both languages; an English name still empty takes the Lao one.
  const ready = (x: Value): Value => ({ ...x, label_la: x.label_la!.trim(), label_en: x.label_en?.trim() || x.label_la!.trim() });
  const back = () => void leaveEditor(dirty, () => (location.key !== "default" ? navigate(-1) : navigate("/admin/settings?tab=menu")), true);
  const busy = saveDraft.isPending || publish.isPending || discard.isPending;

  return (
    <EditorPage
      title={title(getLocale() === "en" ? "en" : "la")}
      onBack={back}
      lang={lang}
      onSwitch={(l) => void switchTo(l)}
      langBusy={langBusy}
      missing={{ la: missing("la"), en: missing("en") }}
      status={saveDraft.isPending ? t("act.saving") : status}
      aside={
        <div className="page-preview">
          <div className="page-preview-head">
            <b>{t("preview.title")} · {lang === "la" ? "ລາວ" : "English"}</b>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => openPreview(page, def.path, v)}><ExternalLink size={16} /> {t("preview.newTab")}</button>
          </div>
          <div className="page-preview-frame" aria-label={t("preview.title")}>
            <header className="page-head"><div className="container"><h1 lang={lang === "la" ? "lo" : "en"}>{v[`label_${lang}`]}</h1></div></header>
            {def.body(v, lang)}
          </div>
        </div>
      }
      actions={
        <>
          <button type="button" className="btn btn-ghost" onClick={back}>{t("act.cancel")}</button>
          <button type="button" className="btn btn-outline" disabled={busy || !dirty} onClick={() => saveDraft.mutate(v, { onSuccess: () => notify(t("ed.draftSavedMsg")), onError: (e) => notify(errText(e), true) })}>{t("ed.saveDraft")}</button>
          <button type="button" className="btn btn-primary" disabled={busy || (!dirty && !hasDraft)} onClick={() => setReview(true)}>{publish.isPending ? t("act.saving") : t("ed.publish")}</button>
        </>
      }
    >
      {hasDraft && (
        <div className="alert info" style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <span>{t("pageEd.draftNote")}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void confirmDialog(t("pageEd.discardConfirm"), { danger: true, proceed: t("ed.discard") }).then((ok) => ok && discard.mutate())}>{t("ed.discard")}</button>
        </div>
      )}
      <EditorSection title={t("pageEd.section")}>
        <div className="field full">
          <label htmlFor="pe-name"><LangLabel text={t("pageEd.name")} lang={lang} /></label>
          <input key={lang} id="pe-name" className="input input-title" lang={lang === "la" ? "lo" : "en"} maxLength={80} value={v[`label_${lang}`] ?? ""} onChange={(e) => set(`label_${lang}`, e.target.value)} />
          <span className="hint">{t("pageEd.nameHint")}</span>
        </div>
        {def.fields.map((f) => {
          const k = f.bi ? `${f.key}_${lang}` : f.key;
          const id = `pe-${k}`;
          const lo = f.bi ? (lang === "la" ? "lo" : "en") : undefined;
          return (
            <div className="field full" key={f.bi ? `${f.key}-${lang}` : f.key}>
              <label htmlFor={id}>{f.bi ? <LangLabel text={t(f.label)} lang={lang} /> : t(f.label)}</label>
              {f.rows
                ? <textarea id={id} className="textarea" style={{ minHeight: f.rows * 28 }} lang={lo} value={v[k] ?? ""} onChange={(e) => set(k, e.target.value)} />
                : <input id={id} className="input" type={f.type ?? "text"} lang={lo} value={v[k] ?? ""} placeholder={f.placeholder} onChange={(e) => set(k, e.target.value)} />}
              {f.hint && <span className="hint">{t(f.hint)}</span>}
            </div>
          );
        })}
      </EditorSection>
      {review && (
        <ReviewDialog fields={reviewFields} publishLabel={t("ed.publish")} busy={publish.isPending}
          details={def.fields.filter((f) => !f.bi).map((f) => ({ label: t(f.label), value: v[f.key] }))}
          onCancel={() => setReview(false)} onConfirm={() => (setReview(false), publish.mutate(ready(v)))} />
      )}
    </EditorPage>
  );
}
