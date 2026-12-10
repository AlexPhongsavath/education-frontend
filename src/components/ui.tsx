import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Inbox, Search, X, XCircle } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { t } from "../i18n";
import { initials } from "./content";
import { lookOf } from "../lib/menu";
import { useSite } from "../lib/site";

export function Loading({ rows = 3, height = 120 }: { rows?: number; height?: number }) {
  return (
    <div className="grid grid-3" aria-busy="true" aria-label={t("common.loading")}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" style={{ height }} />
      ))}
    </div>
  );
}

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="state" role="alert">
      <AlertTriangle size={40} />
      <p>{t("common.error")}</p>
      {onRetry && (
        <button className="btn btn-outline" onClick={onRetry}>
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}

export function Empty({ text, icon }: { text?: string; icon?: ReactNode }) {
  return (
    <div className="state">
      {icon ?? <Inbox size={40} />}
      <p>{text ?? t("common.empty")}</p>
    </div>
  );
}

export function Pager({ page, total, limit, onPage }: { page: number; total: number; limit: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pagination">
      <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={16} /> {t("common.prev")}
      </button>
      <span className="muted">{t("common.pageOf", { page, pages })}</span>
      <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {t("common.next")} <ChevronRight size={16} />
      </button>
    </nav>
  );
}

export function Modal({ title, onClose, children, footer, wide, small }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; small?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus();
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? " wide" : ""}${small ? " small" : ""}`} role="dialog" aria-modal="true" aria-labelledby={title ? "modal-title" : undefined} tabIndex={-1} ref={ref}>
        <div className={`modal-head${title ? "" : " bare"}`}>
          <h2 id="modal-title">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t("common.close")}>
            <X size={20} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Background art: a cross and a heartbeat for the medical look, an open book and dots for the general look. */
export function Pattern({ id = "p" }: { id?: string }) {
  const medical = lookOf(useSite().data?.menu) === "medical";
  return (
    <svg className="hero-pattern" aria-hidden="true" width="100%" height="100%">
      <defs>
        <pattern id={id} width="120" height="120" patternUnits="userSpaceOnUse">
          {medical ? (
            <>
              <path d="M54 20h12v14h14v12H66v14H54V46H40V34h14z" fill="none" stroke="#fff" strokeWidth="1.2" />
              <path d="M0 96h30l6-12 8 24 8-30 6 18h62" fill="none" stroke="#fff" strokeWidth="1.2" />
            </>
          ) : (
            <>
              <path d="M40 30c8-4 14-4 20 0v26c-6-4-12-4-20 0zM60 30c6-4 12-4 20 0v26c-8-4-14-4-20 0z" fill="none" stroke="#fff" strokeWidth="1.2" />
              <path d="M0 96h120" fill="none" stroke="#fff" strokeWidth="1.2" strokeDasharray="2 10" />
            </>
          )}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export function PageHead({ title, sub, crumbs, children }: { title: string; sub?: string; crumbs?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <Pattern id="ph" />
      <div className="container">
        {crumbs && <div className="crumbs">{crumbs}</div>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
        {children}
      </div>
    </header>
  );
}

export function SectionHead({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <div className="section-head">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        <div className="rule" />
      </div>
      {action}
    </div>
  );
}

/**
 * Feedback the user acknowledges: notify("Saved") shows a success dialog with OK,
 * notify(reason, true) a failure dialog that says why. `toast` is the old name of the same thing.
 */
type Ack = { kind: "ack"; id: number; text: string; err: boolean; title?: string; then?: () => void };
type Ask = { kind: "ask"; id: number; text: string; title?: string; proceed?: string; danger?: boolean; resolve: (ok: boolean) => void };
type DialogItem = Ack | Ask;
let pushDialog: ((d: DialogItem) => void) | null = null;
let dialogSeq = 0;
export function notify(text: string, err = false, opts: { title?: string; then?: () => void } = {}) {
  if (!pushDialog) return opts.then?.();
  pushDialog({ kind: "ack", id: ++dialogSeq, text, err, ...opts });
}
export const toast = (text: string, err = false) => notify(text, err);
/** A question that needs a decision: resolves true on Proceed, false on Cancel. */
export function confirmDialog(text: string, opts: { title?: string; proceed?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    if (!pushDialog) return resolve(window.confirm(text));
    pushDialog({ kind: "ask", id: ++dialogSeq, text, ...opts, resolve });
  });
}

/** Mounted once at the root: shows queued dialogs one at a time. */
export function Dialogs() {
  const [items, setItems] = useState<DialogItem[]>([]);
  useEffect(() => {
    pushDialog = (d) => setItems((xs) => [...xs, d]);
    return () => {
      pushDialog = null;
    };
  }, []);
  const cur = items[0];
  if (!cur) return null;
  const close = (ok: boolean) => {
    setItems((xs) => xs.slice(1));
    if (cur.kind === "ask") cur.resolve(ok);
    else cur.then?.();
  };
  if (cur.kind === "ask")
    return (
      <Modal key={cur.id} small title={cur.title ?? t("dlg.confirmTitle")} onClose={() => close(false)}
        footer={<><button className="btn btn-ghost" onClick={() => close(false)}>{t("act.cancel")}</button><button className={`btn ${cur.danger ? "btn-danger" : "btn-primary"}`} onClick={() => close(true)} autoFocus>{cur.proceed ?? t("dlg.proceed")}</button></>}>
        <p className="dlg-text">{cur.text}</p>
      </Modal>
    );
  return (
    <Modal key={cur.id} small title="" onClose={() => close(true)} footer={<button className="btn btn-primary dlg-ok" onClick={() => close(true)} autoFocus>{t("dlg.ok")}</button>}>
      <div className={`ack ${cur.err ? "err" : "ok"}`} role={cur.err ? "alert" : "status"}>
        <span className="ack-ic" aria-hidden="true">{cur.err ? <XCircle size={40} /> : <CheckCircle2 size={40} />}</span>
        <h3>{cur.title ?? (cur.err ? t("dlg.failed") : t("dlg.done"))}</h3>
        <p className="dlg-text">{cur.text}</p>
      </div>
    </Modal>
  );
}

/** Round photo or initials. */
export function Avatar({ name, photo, size = 40 }: { name: string; photo?: string | null; size?: number }) {
  return (
    <span className="avatar sm" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden="true">
      {photo ? <img src={`/api/media/${photo}`} alt="" /> : initials(name)}
    </span>
  );
}

/** The text typed in a search box, trimmed and settled for `ms` (so each key press doesn't fetch). */
export function useDebounced(text: string, ms = 300): string {
  const [v, setV] = useState(text.trim());
  useEffect(() => {
    const id = setTimeout(() => setV(text.trim()), ms);
    return () => clearTimeout(id);
  }, [text, ms]);
  return v;
}

/** The search box of a list page; it goes in the page head (PageHead children). */
export function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="search head-search">
      <span className="sr-only">{t("common.search")}</span>
      <Search size={18} />
      <input className="input" type="search" placeholder={t("common.searchPlaceholder")} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Filter chips shown as underlined tabs, centred over a full-width line. */
export function FilterTabs({ children, role = "group" }: { children: ReactNode; role?: string }) {
  return <div className="tabs-bar" role={role}>{children}</div>;
}
