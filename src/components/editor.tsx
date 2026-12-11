/**
 * Create / edit pages. Every form that writes content opens on its own page (never a pop-up):
 * a LAO | English switch instead of paired boxes, a draft saved before each switch,
 * and a review of every language before the final Publish / Save.
 */
import { AlertTriangle, ArrowLeft, Save, Trash2 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { getLocale, t } from "../i18n";
import { errText } from "./form";
import { confirmDialog, Modal, notify } from "./ui";

export type Lang = "la" | "en";
export const LANG_NAME: Record<Lang, string> = { la: "ລາວ", en: "English" };
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/**
 * Form state with a draft kept on this device (localStorage), so switching language,
 * reloading or leaving never loses typing. `key` names the record ("class:new", "post:abc").
 */
export function useDraft<T extends object>(key: string, initial: T) {
  const storeKey = `edu.draft.${key}`;
  const [stored] = useState(() => {
    try {
      const raw = localStorage.getItem(storeKey);
      return raw ? (JSON.parse(raw) as { at: string; v: Partial<T> }) : null;
    } catch {
      return null;
    }
  });
  const base = useRef(initial);
  const [value, setValue] = useState<T>(() => (stored ? { ...initial, ...stored.v } : initial));
  const [restoredAt, setRestoredAt] = useState<string | null>(() => (stored && JSON.stringify({ ...initial, ...stored.v }) !== JSON.stringify(initial) ? stored.at : null));
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const dirty = JSON.stringify(value) !== JSON.stringify(base.current);

  const saveLocal = useCallback(() => {
    const at = hhmm(new Date());
    try {
      localStorage.setItem(storeKey, JSON.stringify({ at, v: value }));
    } catch {
      /* storage full or private window: the form still holds the text */
    }
    setSavedAt(at);
    return at;
  }, [storeKey, value]);
  const clear = useCallback(() => {
    try {
      localStorage.removeItem(storeKey);
    } catch {
      /* ignore */
    }
  }, [storeKey]);
  const discard = () => (clear(), setValue(base.current), setRestoredAt(null), setSavedAt(null));
  /** After a server save: the saved values become the new starting point. */
  const markSaved = (v: T = value) => {
    base.current = v;
    clear();
  };

  // Typing is also kept on the device a moment after it stops.
  useEffect(() => {
    if (!dirty) return;
    const id = setTimeout(() => {
      try {
        localStorage.setItem(storeKey, JSON.stringify({ at: hhmm(new Date()), v: value }));
      } catch {
        /* ignore */
      }
    }, 800);
    return () => clearTimeout(id);
  }, [dirty, storeKey, value]);

  const set = <K extends keyof T>(k: K, v: T[K]) => setValue((x) => ({ ...x, [k]: v }));
  return { value, setValue, set, dirty, savedAt, setSavedAt, restoredAt, saveLocal, clear, discard, markSaved };
}

/**
 * The language being edited. Switching first runs `saveDraft` (device, and the server where the
 * record has a draft state); a failed server save is reported, and the switch still happens
 * because the device copy is already safe.
 */
export function useLang(saveDraft: () => Promise<unknown> | unknown) {
  const [lang, setLang] = useState<Lang>(getLocale() === "en" ? "en" : "la");
  const [busy, setBusy] = useState(false);
  const switchTo = async (next: Lang) => {
    if (next === lang || busy) return;
    setBusy(true);
    try {
      await saveDraft();
    } catch (e) {
      notify(errText(e), true);
    } finally {
      setBusy(false);
      setLang(next);
    }
  };
  return { lang, switchTo, busy };
}

/** LAO | English switch. A dot marks a language whose required text is still empty. */
export function LangSwitch({ lang, onSwitch, missing = {}, busy }: { lang: Lang; onSwitch: (l: Lang) => void; missing?: Partial<Record<Lang, boolean>>; busy?: boolean }) {
  return (
    <div className="lang-switch" role="tablist" aria-label={t("ed.lang")}>
      {(["la", "en"] as const).map((l) => (
        <button key={l} type="button" role="tab" aria-selected={lang === l} disabled={busy} onClick={() => onSwitch(l)} lang={l === "la" ? "lo" : "en"}>
          {LANG_NAME[l]}
          {missing[l] && <span className="miss-dot" title={t("ed.missing")}><span className="sr-only">{t("ed.missing")}</span></span>}
        </button>
      ))}
    </div>
  );
}

/** Label with the language it belongs to, so it is clear which version is being typed. */
export const LangLabel = ({ text, lang }: { text: string; lang: Lang }) => <>{text}<span className="lang-tag">{lang === "la" ? "ລາວ" : "EN"}</span></>;

/** Hides the phone's bottom tabs while a form is open, so the action bar has the screen edge. */
function useEditingBody() {
  useEffect(() => {
    document.body.classList.add("editing");
    return () => document.body.classList.remove("editing");
  }, []);
}

/**
 * A full page for creating or editing: back button and title, the language switch with the
 * draft status, the form, and an action bar pinned to the bottom of the screen.
 */
export function EditorPage({
  title, onBack, lang, missing, langBusy, onSwitch, status, restoredAt, onDiscard, onDelete, deleteLabel, actions, onSubmit, aside, children,
}: {
  title: string;
  onBack: () => void;
  lang?: Lang;
  missing?: Partial<Record<Lang, boolean>>;
  langBusy?: boolean;
  onSwitch?: (l: Lang) => void;
  status?: string | null;
  restoredAt?: string | null;
  onDiscard?: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  actions: ReactNode;
  onSubmit?: () => void;
  /** Shown beside the form on wide screens (a live preview); on narrower ones an Edit | Preview switch swaps them. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  useEditingBody();
  const [view, setView] = useState<"form" | "aside">("form");
  const form = (
    <form id="editor-form" className="panel editor-body" onSubmit={(e: FormEvent) => (e.preventDefault(), onSubmit?.())} noValidate>
      {children}
    </form>
  );
  return (
    <div className={`page editor-page${aside ? " has-aside" : ""}`}>
      <div className="editor-head">
        <button type="button" className="icon-btn" onClick={onBack} aria-label={t("common.back")}><ArrowLeft size={22} /></button>
        <h1>{title}</h1>
        {onDelete && <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={onDelete}><Trash2 size={16} /> <span className="hide-sm">{deleteLabel ?? t("act.delete")}</span></button>}
      </div>
      {lang && onSwitch && (
        <div className="editor-lang">
          <LangSwitch lang={lang} onSwitch={onSwitch} missing={missing} busy={langBusy} />
          <span className="draft-status" role="status">{langBusy ? t("act.saving") : status ? <><Save size={14} aria-hidden="true" /> {status}</> : ""}</span>
        </div>
      )}
      {restoredAt && (
        <div className="alert info editor-note">
          <span>{t("ed.restored", { time: restoredAt })}</span>
          {onDiscard && <button type="button" className="btn btn-ghost btn-sm" onClick={onDiscard}>{t("ed.discard")}</button>}
        </div>
      )}
      {aside ? (
        <>
          <div className="lang-switch editor-view" role="tablist" aria-label={t("preview.title")}>
            <button type="button" role="tab" aria-selected={view === "form"} onClick={() => setView("form")}>{t("pageEd.edit")}</button>
            <button type="button" role="tab" aria-selected={view === "aside"} onClick={() => setView("aside")}>{t("preview.title")}</button>
          </div>
          <div className={`editor-split show-${view}`}>
            {form}
            <aside className="editor-aside">{aside}</aside>
          </div>
        </>
      ) : form}
      <div className="editor-bar">
        <div className="editor-bar-in">{actions}</div>
      </div>
    </div>
  );
}

/** A group heading inside an editor: separates the text of one language from details both share. */
export const EditorSection = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className="editor-section">
    <header><h2>{title}</h2>{hint && <p>{hint}</p>}</header>
    <div className="form-grid">{children}</div>
  </section>
);

export interface ReviewField {
  label: string;
  la: string;
  en: string;
  long?: boolean;
  /** "la": Lao must be filled; "either": at least one language. */
  required?: "la" | "either";
}

/** Whether a field set can be published: the reason when it can't. */
export function reviewProblem(fields: ReviewField[]): string | null {
  for (const f of fields) {
    if (f.required === "la" && !f.la.trim()) return `${f.label}: ${t("ed.needLa")}`;
    if (f.required === "either" && !f.la.trim() && !f.en.trim()) return `${f.label}: ${t("ed.needOne")}`;
  }
  return null;
}

/** Every language side by side before the final save: missing English is a warning, not a block. */
export function ReviewDialog({ fields, details, publishLabel, busy, onCancel, onConfirm, publishing = true }: {
  fields: ReviewField[];
  details?: { label: string; value: ReactNode }[];
  publishLabel: string;
  busy?: boolean;
  publishing?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const problem = reviewProblem(fields);
  const shown = fields.filter((f) => f.la.trim() || f.en.trim() || f.required);
  return (
    <Modal wide title={publishing ? t("ed.review") : t("ed.reviewSave")} onClose={onCancel}
      footer={<><button type="button" className="btn btn-ghost" onClick={onCancel}>{t("act.cancel")}</button><button type="button" className="btn btn-primary" disabled={!!problem || busy} onClick={onConfirm}>{busy ? t("act.saving") : publishLabel}</button></>}>
      <p className="muted" style={{ marginTop: 0 }}>{t("ed.reviewHint")}</p>
      {problem && <div className="alert danger" role="alert" style={{ marginBottom: 16 }}>{problem}</div>}
      <div className="review">
        {shown.map((f) => (
          <section key={f.label} className="review-field">
            <h3>{f.label}</h3>
            <div className="review-langs">
              {(["la", "en"] as const).map((l) => {
                const v = f[l].trim();
                const other = f[l === "la" ? "en" : "la"].trim();
                return (
                  <div key={l} className={`review-lang${v ? "" : " empty"}`} lang={l === "la" ? "lo" : "en"}>
                    <span className="lang-tag" style={{ marginLeft: 0 }}>{LANG_NAME[l]}</span>
                    {v ? <p className={f.long ? "long" : ""}>{v}</p> : (
                      <p className="warn-line"><AlertTriangle size={14} aria-hidden="true" /> {other ? (l === "en" ? t("ed.noEn") : t("ed.noLa")) : t("ed.empty")}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        {details && details.length > 0 && (
          <dl className="review-details">
            {details.map((d) => <div key={d.label}><dt>{d.label}</dt><dd>{d.value || "–"}</dd></div>)}
          </dl>
        )}
      </div>
    </Modal>
  );
}

/** Back / Cancel on an editor: asks before leaving unsaved changes (the draft stays on the device). */
export async function leaveEditor(dirty: boolean, go: () => void, publishing = true) {
  if (!dirty) return go();
  if (await confirmDialog(publishing ? t("ed.leave") : t("ed.leaveSave"), { proceed: t("ed.leaveBtn") })) go();
}

/** One bilingual text box for a small dialog: a compact LAO | English switch over a single input. */
export function BiField({ label, la, en, onChange, required, autoFocus }: { label: string; la: string; en: string; onChange: (lang: Lang, v: string) => void; required?: boolean; autoFocus?: boolean }) {
  const [lang, setLang] = useState<Lang>(getLocale() === "en" ? "en" : "la");
  const id = `bi-${label.replace(/\W+/g, "")}`;
  const v = lang === "la" ? la : en;
  return (
    <div className="field bi-field">
      <div className="bi-head">
        <label htmlFor={id}><LangLabel text={label} lang={lang} /></label>
        <LangSwitch lang={lang} onSwitch={setLang} missing={{ la: required && !la.trim(), en: !en.trim() }} />
      </div>
      <input key={lang} id={id} className="input" value={v} onChange={(e) => onChange(lang, e.target.value)} lang={lang === "la" ? "lo" : "en"} autoFocus={autoFocus} />
    </div>
  );
}

/** The language a whole page (e.g. Settings) is showing its bilingual fields in. */
export const EditLangCtx = createContext<Lang>("la");
export const useEditLang = () => useContext(EditLangCtx);
