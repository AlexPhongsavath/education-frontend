import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Search, X } from "lucide-react";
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

export function Modal({ title, onClose, children, footer, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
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
      <div className={`modal${wide ? " wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1} ref={ref}>
        <div className="modal-head">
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

/** Small toast messages: toast("Saved"), toast("Failed", true). */
type ToastItem = { id: number; text: string; err: boolean };
let pushToast: ((t: ToastItem) => void) | null = null;
let toastSeq = 0;
export function toast(text: string, err = false) {
  pushToast?.({ id: ++toastSeq, text, err });
}
export function Toasts() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    pushToast = (t) => {
      setItems((xs) => [...xs, t]);
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== t.id)), 3200);
    };
    return () => {
      pushToast = null;
    };
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((x) => (
        <div key={x.id} className={`toast${x.err ? " err" : ""}`}>{x.text}</div>
      ))}
    </div>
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
