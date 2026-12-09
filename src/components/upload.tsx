import { FileText, ImagePlus, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { t } from "../i18n";
import { mediaUrl } from "../lib/api";
import { fmtSize, uploadFile, type FileInfo } from "../lib/classroom";
import { toast } from "./ui";

/** Picture picker: uploads at once and returns the file id. */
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
  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="row" style={{ alignItems: "center", gap: 16 }}>
        <div className="img-pick" style={{ borderRadius: round ? "50%" : 12 }}>
          {value ? <img src={mediaUrl(value)} alt="" /> : <ImagePlus size={28} aria-hidden="true" />}
          {pct !== null && <span className="img-pct">{pct}%</span>}
        </div>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => ref.current?.click()} disabled={pct !== null}><Upload size={16} /> {t("content.chooseImage")}</button>
          {value && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}><X size={16} /> {t("content.removeImage")}</button>}
        </div>
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}

/** Document picker (PDF, Word, Excel…). Returns id and name. */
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
  return (
    <div className="field">
      <span className="label">{t("content.file")}</span>
      <div className="mat" style={{ padding: 10 }}>
        <span className="mi-ic"><FileText size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b>{pct !== null ? t("lesson.uploading", { pct }) : name || "–"}</b>
          {size !== null && <small>{fmtSize(size)}</small>}
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => ref.current?.click()} disabled={pct !== null}><Upload size={16} /> {t("content.chooseFile")}</button>
        {value && <button type="button" className="icon-btn" aria-label={t("content.removeImage")} onClick={() => onChange(null)}><X size={18} /></button>}
      </div>
      <input ref={ref} type="file" hidden onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}
