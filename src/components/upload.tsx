import { FileText, ImagePlus, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, type ClipboardEvent as ReactClipboardEvent, type DragEvent } from "react";
import { t } from "../i18n";
import { mediaUrl } from "../lib/api";
import { fmtSize, uploadFile, type FileInfo } from "../lib/classroom";
import { toast } from "./ui";

const isImage = (f: File) => f.type.startsWith("image/");
const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
const imageFromClipboard = (d: DataTransfer | null) => Array.from(d?.files ?? []).find(isImage) ?? null;

// Image boxes that take a page-wide Ctrl+V: only when exactly one is on the page, so a paste never guesses.
const pasteTargets = new Set<{ current: (f: File) => void }>();
function onDocumentPaste(e: ClipboardEvent) {
  if (e.defaultPrevented || pasteTargets.size !== 1) return;
  const el = e.target instanceof HTMLElement ? e.target : null;
  if (el?.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
  const f = imageFromClipboard(e.clipboardData);
  if (!f) return;
  e.preventDefault();
  [...pasteTargets][0]!.current(f);
}

/**
 * Drag-and-drop (and, with `paste`, Ctrl+V of a copied image) onto an element.
 * Spread `bind` on the drop target; `over` is true while a file is dragged over it.
 */
export function useFileDrop(onFiles: (files: File[]) => void, { images = false, multiple = false, paste = false, disabled = false } = {}) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const latest = useRef(onFiles);
  latest.current = onFiles;

  const take = (list: File[]) => {
    if (disabled) return;
    let files = images ? list.filter(isImage) : list;
    if (images && list.length && !files.length) return toast(t("upload.notImage"), true);
    if (!multiple) files = files.slice(0, 1);
    if (files.length) latest.current(files);
  };
  const takeRef = useRef(take);
  takeRef.current = take;

  useEffect(() => {
    if (!paste || !images) return;
    const target = { current: (f: File) => takeRef.current([f]) };
    pasteTargets.add(target);
    if (pasteTargets.size === 1) document.addEventListener("paste", onDocumentPaste);
    return () => {
      pasteTargets.delete(target);
      if (!pasteTargets.size) document.removeEventListener("paste", onDocumentPaste);
    };
  }, [paste, images]);

  const bind = {
    onDragEnter: (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); depth.current++; setOver(true); },
    onDragOver: (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = disabled ? "none" : "copy"; },
    onDragLeave: (e: DragEvent) => { if (!hasFiles(e)) return; if (--depth.current <= 0) { depth.current = 0; setOver(false); } },
    onDrop: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setOver(false);
      take(Array.from(e.dataTransfer.files));
    },
    ...(paste && {
      onPaste: (e: ReactClipboardEvent) => {
        const f = imageFromClipboard(e.clipboardData);
        if (!f) return;
        e.preventDefault();
        take([f]);
      },
    }),
  };
  return { over, bind };
}

/** Picture picker: choose, drop or paste a picture; it uploads at once and returns the file id. */
export function ImagePicker({ value, onChange, label, round, visibility = "public" }: { value: string | null; onChange: (id: string | null) => void; label: string; round?: boolean; visibility?: "public" | "members" }) {
  const ref = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const pick = async (f?: File) => {
    if (!f) return;
    setPct(0);
    try {
      onChange((await uploadFile(f, { visibility, onProgress: setPct })).id);
    } catch (e) {
      toast(e instanceof Error ? e.message : t("common.error"), true);
    } finally {
      setPct(null);
      if (ref.current) ref.current.value = "";
    }
  };
  const drop = useFileDrop(([f]) => void pick(f), { images: true, paste: true, disabled: pct !== null });
  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="row" style={{ alignItems: "center", gap: 16 }}>
        <div
          className={`img-pick${drop.over ? " drop-on" : ""}`}
          style={{ borderRadius: round ? "50%" : 12 }}
          tabIndex={0}
          role="button"
          aria-label={`${label}: ${t("upload.hint")}`}
          title={t("upload.hint")}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pct === null && ref.current?.click())}
          {...drop.bind}
        >
          {value ? <img src={mediaUrl(value)} alt="" /> : <ImagePlus size={28} aria-hidden="true" />}
          {pct !== null && <span className="img-pct">{pct}%</span>}
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => ref.current?.click()} disabled={pct !== null}><Upload size={16} /> {t("content.chooseImage")}</button>
            {value && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}><X size={16} /> {t("content.removeImage")}</button>}
          </div>
          <small className="muted">{t("upload.hint")}</small>
        </div>
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}

/** Document picker (PDF, Word, Excel…): choose or drop a file. Returns id and name. */
export function FilePicker({ value, name, onChange, visibility = "public" }: { value: string | null; name: string | null; onChange: (f: FileInfo | null) => void; visibility?: "public" | "members" }) {
  const ref = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [size, setSize] = useState<number | null>(null);
  const pick = async (f?: File) => {
    if (!f) return;
    setPct(0);
    try {
      const info = await uploadFile(f, { visibility, onProgress: setPct });
      setSize(info.size);
      onChange(info);
    } catch (e) {
      toast(e instanceof Error ? e.message : t("common.error"), true);
    } finally {
      setPct(null);
      if (ref.current) ref.current.value = "";
    }
  };
  const drop = useFileDrop(([f]) => void pick(f), { disabled: pct !== null });
  return (
    <div className="field">
      <span className="label">{t("content.file")}</span>
      <div className={`mat${drop.over ? " drop-on" : ""}`} style={{ padding: 10 }} {...drop.bind}>
        <span className="mi-ic"><FileText size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b>{pct !== null ? t("lesson.uploading", { pct }) : name || "–"}</b>
          <small>{size !== null ? fmtSize(size) : t("upload.dropFile")}</small>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => ref.current?.click()} disabled={pct !== null}><Upload size={16} /> {t("content.chooseFile")}</button>
        {value && <button type="button" className="icon-btn" aria-label={t("content.removeImage")} onClick={() => onChange(null)}><X size={18} /></button>}
      </div>
      <input ref={ref} type="file" hidden onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}
