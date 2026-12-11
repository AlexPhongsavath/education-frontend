/**
 * "Preview in a new tab" for page editors: the editor leaves the unpublished text on this device and opens
 * the real public page with ?preview, which shows that text under a bar saying it is not published.
 * Nothing is sent to the server, so the preview is only ever seen by the person editing.
 */
import { Eye, X } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { t } from "../i18n";

const storeKey = (page: string) => `edu.preview.${page}`;

export function openPreview(page: string, path: string, value: unknown) {
  try {
    localStorage.setItem(storeKey(page), JSON.stringify(value));
  } catch {
    /* storage full or private window: the tab then shows the published text */
  }
  window.open(`${path}?preview`, "_blank", "noopener");
}

/** The unpublished text when this page was opened as a preview, else null. */
export function usePreview<T>(page: string): T | null {
  const [sp] = useSearchParams();
  const [value] = useState<T | null>(() => {
    if (!sp.has("preview")) return null;
    try {
      const raw = localStorage.getItem(storeKey(page));
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  });
  return value;
}

/** Bar across the top of a preview tab, so it is never mistaken for the live page. */
export function PreviewBar() {
  return (
    <div className="preview-bar" role="status">
      <Eye size={18} aria-hidden="true" />
      <span>{t("preview.bar")}</span>
      <button type="button" className="btn btn-sm" onClick={() => window.close()}><X size={16} /> {t("preview.close")}</button>
    </div>
  );
}
