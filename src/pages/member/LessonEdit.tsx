import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, HardDrive, Link2, Send, Upload, Video, X, Youtube } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { EditorPage, EditorSection, LangLabel, leaveEditor, ReviewDialog, reviewProblem, useDraft, useLang, type ReviewField } from "../../components/editor";
import { errText, TextInput } from "../../components/form";
import { confirmDialog, ErrorState, Loading, notify } from "../../components/ui";
import { useFileDrop } from "../../components/upload";
import { fmtDate, L, t } from "../../i18n";
import { api } from "../../lib/api";
import { fmtSize, uploadFile, useClass, useLessons, type ClassItem, type Lesson, type Material, type MaterialKind, type Section } from "../../lib/classroom";
import { matClass, matIcon, matTitle } from "./Lessons";

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

/** /learn/classes/:id/lessons/new and /learn/lessons/:id/edit. */
export function LessonEditPage() {
  const { id = "", lessonId } = useParams();
  const lesson = useQuery({ queryKey: ["lesson", lessonId], queryFn: () => api<Lesson>(`/lessons/${lessonId}`), enabled: !!lessonId });
  const classId = lessonId ? (lesson.data?.class_id ?? "") : id;
  const cls = useClass(classId);
  const lessons = useLessons(classId);
  const q = [cls, lessons, ...(lessonId ? [lesson] : [])];
  if (q.some((x) => x.isLoading) || !classId) return <div className="page"><Loading rows={2} /></div>;
  if (q.some((x) => x.isError) || !cls.data) return <div className="page"><ErrorState onRetry={() => q.forEach((x) => void x.refetch())} /></div>;
  return <LessonEditor c={cls.data} sections={lessons.data?.sections ?? []} lesson={lesson.data ?? null} />;
}

function LessonEditor({ c, sections, lesson }: { c: ClassItem; sections: Section[]; lesson: Lesson | null }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const d = useDraft(lesson ? `lesson:${lesson.id}` : `lesson:new:${c.id}`, {
    title_la: lesson?.title_la ?? "",
    title_en: lesson?.title_en ?? "",
    body_la: lesson?.body_la ?? "",
    body_en: lesson?.body_en ?? "",
    section_id: lesson?.section_id ?? "",
    when: (lesson?.status === "scheduled" ? "scheduled" : "now") as string,
    publish_at: toLocalInput(lesson?.publish_at ?? null),
    comments_on: lesson?.comments_on ?? true,
    materials: lesson?.materials ?? ([] as Material[]),
  });
  const f = d.value;
  // The record on the server: a new lesson gets one at its first draft save.
  const [savedId, setSavedId] = useState<string | null>(lesson?.id ?? null);
  const [serverStatus, setServerStatus] = useState(lesson?.status ?? null);
  const [reviewing, setReviewing] = useState(false);
  const [adding, setAdding] = useState<MaterialKind | null>(null);
  const [url, setUrl] = useState("");
  const [upload, setUpload] = useState<{ name: string; pct: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const back = lesson ? `/learn/lessons/${lesson.id}` : `/learn/classes/${c.id}/lessons`;
  const live = serverStatus === "published" || serverStatus === "scheduled";

  const body = (status: "draft" | "published" | "scheduled") => ({
    title_la: f.title_la, title_en: f.title_en, body_la: f.body_la, body_en: f.body_en,
    section_id: f.section_id || null,
    status,
    publish_at: status === "scheduled" && f.publish_at ? new Date(f.publish_at).toISOString() : null,
    comments_on: f.comments_on,
    sort_order: lesson?.sort_order ?? Math.floor(Date.now() / 1000) % 1_000_000,
    materials: f.materials.map((m) => ({ kind: m.kind, title: m.title, file_id: m.file?.id ?? null, url: m.url })),
  });
  const send = async (status: "draft" | "published" | "scheduled") => {
    const r = savedId ? await api<{ id: string }>(`/lessons/${savedId}`, { method: "PUT", body: body(status) }) : await api<{ id: string }>(`/classes/${c.id}/lessons`, { body: body(status) });
    const id = savedId ?? r.id;
    if (!savedId) {
      setSavedId(id);
      // The address now names the saved lesson, so a reload opens it (without leaving this page).
      window.history.replaceState(window.history.state, "", `/learn/lessons/${id}/edit`);
    }
    setServerStatus(status);
    void qc.invalidateQueries({ queryKey: ["lessons", c.id] });
    void qc.invalidateQueries({ queryKey: ["lesson"] });
    return id;
  };

  /**
   * Before a language switch, and on Save draft: always on this device; also on the server while the
   * lesson is not live (a published lesson is never pulled back to draft by switching language).
   */
  const saveDraft = async () => {
    const at = d.saveLocal();
    if (live || !f.title_la.trim() || upload) return d.setSavedAt(at), "device" as const;
    await send("draft");
    d.markSaved();
    d.setSavedAt(at);
    return "server" as const;
  };
  const [where, setWhere] = useState<"device" | "server" | null>(null);
  const { lang, switchTo, busy } = useLang(async () => setWhere(await saveDraft()));

  const draftBtn = useMutation({ mutationFn: saveDraft, onSuccess: (w) => (setWhere(w), notify(w === "server" ? t("ed.draftSavedMsg") : t("ed.draftDeviceMsg"))), onError: (e) => notify(errText(e), true) });
  const publish = useMutation({
    mutationFn: () => send(f.when === "scheduled" ? "scheduled" : "published"),
    onSuccess: (id) => (d.markSaved(), setReviewing(false), notify(t("ed.published"), false, { then: () => nav(`/learn/lessons/${id}`) })),
    onError: (e) => (setReviewing(false), notify(errText(e), true)),
  });
  const del = useMutation({
    mutationFn: () => api(`/lessons/${savedId}`, { method: "DELETE" }),
    onSuccess: () => (d.clear(), void qc.invalidateQueries({ queryKey: ["lessons", c.id] }), notify(t("ed.deleted"), false, { then: () => nav(`/learn/classes/${c.id}/lessons`) })),
    onError: (e) => notify(errText(e), true),
  });

  const pick = (kind: MaterialKind) => {
    if (kind === "file" || kind === "video") {
      setAdding(kind);
      setTimeout(() => fileRef.current?.click());
    } else (setAdding(kind), setUrl(""));
  };
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUpload({ name: file.name, pct: 0 });
    try {
      const info = await uploadFile(file, { classId: c.id, onProgress: (pct) => setUpload({ name: file.name, pct }) });
      d.setValue((x) => ({ ...x, materials: [...x.materials, { kind: info.kind === "video" ? "video" : "file", title: "", url: null, file: info }] }));
    } catch (e) {
      notify(e instanceof Error ? e.message : errText(e), true);
    } finally {
      setUpload(null);
      setAdding(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const drop = useFileDrop((files) => void (async () => { for (const file of files) await onFile(file); })(), { multiple: true, disabled: !!upload });
  const addUrl = () => {
    if (!adding) return;
    d.setValue((x) => ({ ...x, materials: [...x.materials, { kind: adding, title: "", url: url.trim(), file: null }] }));
    setAdding(null);
    setUrl("");
  };
  const setMat = (i: number, title: string) => d.setValue((x) => ({ ...x, materials: x.materials.map((m, j) => (j === i ? { ...m, title } : m)) }));

  const fields: ReviewField[] = [
    { label: t("lesson.title"), la: f.title_la, en: f.title_en, required: "la" },
    { label: t("lesson.body"), la: f.body_la, en: f.body_en, long: true },
  ];
  const status = d.savedAt ? (where === "server" ? t("ed.draftServer", { time: d.savedAt }) : t("ed.draftDevice", { time: d.savedAt })) : null;

  return (
    <>
      <EditorPage
        title={lesson ? t("lesson.edit") : t("lesson.new")}
        onBack={() => void leaveEditor(d.dirty, () => nav(back))}
        lang={lang} onSwitch={(l) => void switchTo(l)} langBusy={busy}
        missing={{ la: !f.title_la.trim(), en: !f.title_en.trim() }}
        status={status}
        restoredAt={d.restoredAt} onDiscard={d.discard}
        onDelete={savedId ? () => void confirmDialog(t("lesson.confirmDelete"), { danger: true, proceed: t("lesson.delete") }).then((ok) => ok && del.mutate()) : undefined}
        deleteLabel={t("lesson.delete")}
        onSubmit={() => setReviewing(true)}
        actions={<>
          <button type="button" className="btn btn-ghost" onClick={() => void leaveEditor(d.dirty, () => nav(back))}>{t("act.cancel")}</button>
          <button type="button" className="btn btn-outline" disabled={draftBtn.isPending || !!upload} onClick={() => draftBtn.mutate()}>{draftBtn.isPending ? t("act.saving") : t("ed.saveDraft")}</button>
          <button type="submit" form="editor-form" className="btn btn-primary" disabled={!!upload}><Send size={16} /> {t("ed.publish")}</button>
        </>}
      >
        <EditorSection title={t("ed.text")} hint={t("ed.textHint")}>
          <div className="full">
            <TextInput key={`t-${lang}`} label={<LangLabel text={t("lesson.title")} lang={lang} />} value={f[`title_${lang}`]} onChange={(e) => d.set(`title_${lang}`, e.target.value)} lang={lang === "la" ? "lo" : "en"} required={lang === "la"} autoFocus={!lesson} />
          </div>
          <div className="field full">
            <label htmlFor={`lb-${lang}`}><LangLabel text={t("lesson.body")} lang={lang} /></label>
            <textarea id={`lb-${lang}`} className="textarea" style={{ minHeight: 200 }} value={f[`body_${lang}`]} onChange={(e) => d.set(`body_${lang}`, e.target.value)} lang={lang === "la" ? "lo" : "en"} />
          </div>
        </EditorSection>

        <EditorSection title={t("lesson.materials")} hint={t("ed.detailsHint")}>
          <div className={`field full drop-zone${drop.over ? " drop-on" : ""}`} {...drop.bind}>
            {f.materials.map((m, i) => (
              <div key={i} className="mat">
                <span className={`mi-ic${matClass(m)}`}>{matIcon(m)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <input className="input" style={{ minHeight: 40 }} value={m.title} placeholder={matTitle(m)} aria-label={t("lesson.materialTitle")} onChange={(e) => setMat(i, e.target.value)} />
                  <small>{m.file ? `${m.file.name} · ${fmtSize(m.file.size)}` : m.url}</small>
                </div>
                <button type="button" className="icon-btn" aria-label={t("act.remove")} onClick={() => d.setValue((x) => ({ ...x, materials: x.materials.filter((_, j) => j !== i) }))}><X size={18} /></button>
              </div>
            ))}
            {upload && (
              <div className="mat">
                <span className="mi-ic"><Upload size={20} /></span>
                <div style={{ flex: 1 }}><b>{upload.name}</b><small>{t("lesson.uploading", { pct: upload.pct })}</small><div className="meter" style={{ marginTop: 6 }}><span style={{ width: `${upload.pct}%` }} /></div></div>
              </div>
            )}
            {adding && adding !== "file" && adding !== "video" && (
              <div className="row">
                <input className="input" type="url" autoFocus value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addUrl())}
                  placeholder={adding === "youtube" ? "https://www.youtube.com/watch?v=…" : adding === "drive" ? "https://drive.google.com/file/d/…" : "https://…"}
                  aria-label={adding === "youtube" ? t("lesson.urlYoutube") : adding === "drive" ? t("lesson.urlDrive") : t("lesson.urlLink")} />
                <button type="button" className="btn btn-primary" disabled={!url.trim()} onClick={addUrl}>{t("act.add")}</button>
                <button type="button" className="icon-btn" onClick={() => setAdding(null)} aria-label={t("act.cancel")}><X size={18} /></button>
              </div>
            )}
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="chip" onClick={() => pick("file")} disabled={!!upload}><FileText size={16} /> {t("lesson.addFile")}</button>
              <button type="button" className="chip" onClick={() => pick("video")} disabled={!!upload}><Video size={16} /> {t("lesson.addVideo")}</button>
              <button type="button" className="chip" onClick={() => pick("youtube")}><Youtube size={16} /> {t("lesson.addYoutube")}</button>
              <button type="button" className="chip" onClick={() => pick("drive")}><HardDrive size={16} /> {t("lesson.addDrive")}</button>
              <button type="button" className="chip" onClick={() => pick("link")}><Link2 size={16} /> {t("lesson.addLink")}</button>
            </div>
            <small className="muted">{t("upload.dropFiles")}</small>
            <input ref={fileRef} type="file" hidden accept={adding === "video" ? "video/*" : undefined} onChange={(e) => void onFile(e.target.files?.[0])} />
          </div>
        </EditorSection>

        <EditorSection title={t("ed.details")} hint={t("ed.detailsHint")}>
          <div className="field">
            <label htmlFor="l-sec">{t("lesson.section")}</label>
            <select id="l-sec" className="select" value={f.section_id} onChange={(e) => d.set("section_id", e.target.value)}>
              <option value="">{t("lesson.noSection")}</option>
              {sections.map((s) => <option key={s.id} value={s.id}>{L(s, "title")}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="l-when">{t("lesson.status")}</label>
            <select id="l-when" className="select" value={f.when} onChange={(e) => d.set("when", e.target.value)}>
              <option value="now">{t("lesson.published")}</option>
              <option value="scheduled">{t("lesson.scheduled")}</option>
            </select>
          </div>
          {f.when === "scheduled" && <TextInput label={t("lesson.publishAt")} type="datetime-local" value={f.publish_at} onChange={(e) => d.set("publish_at", e.target.value)} required />}
          <label className="toggle full"><input type="checkbox" checked={f.comments_on} onChange={(e) => d.set("comments_on", e.target.checked)} /> {t("lesson.comments")}</label>
        </EditorSection>
      </EditorPage>
      {reviewing && (
        <ReviewDialog
          fields={fields}
          details={[
            { label: t("lesson.section"), value: L(sections.find((s) => s.id === f.section_id), "title") || t("lesson.noSection") },
            { label: t("lesson.status"), value: f.when === "scheduled" ? `${t("lesson.scheduled")} · ${f.publish_at ? fmtDate(new Date(f.publish_at).toISOString(), { withTime: true }) : "–"}` : t("lesson.published") },
            { label: t("lesson.materials"), value: String(f.materials.length) },
          ]}
          publishLabel={t("ed.publish")}
          busy={publish.isPending}
          onCancel={() => setReviewing(false)}
          onConfirm={() => {
            if (reviewProblem(fields)) return;
            if (f.when === "scheduled" && !f.publish_at) return (setReviewing(false), notify(`${t("lesson.publishAt")}?`, true));
            publish.mutate();
          }}
        />
      )}
    </>
  );
}
