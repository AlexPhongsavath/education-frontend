import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CheckCircle2, Clock, Download, ExternalLink, Eye, FileText, FolderPlus, HardDrive, Link2, Pencil, Play, Plus, Trash2, Upload, Video, X, Youtube } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Alert, errText, TextInput } from "../../components/form";
import { Empty, ErrorState, Loading, Modal, toast } from "../../components/ui";
import { useFileDrop } from "../../components/upload";
import { fmtDate, L, t } from "../../i18n";
import { api, mediaUrl } from "../../lib/api";
import { driveEmbed, fmtSize, isTeacherRole, uploadFile, useClass, useLessons, youtubeId, type ClassItem, type Lesson, type Material, type MaterialKind, type Section } from "../../lib/classroom";
import { Comments } from "./Comments";

const matIcon = (m: Material) => (m.kind === "youtube" ? <Youtube size={20} /> : m.kind === "drive" ? <HardDrive size={20} /> : m.kind === "link" ? <Link2 size={20} /> : m.kind === "video" ? <Video size={20} /> : <FileText size={20} />);
const matClass = (m: Material) => (m.kind === "youtube" ? " yt" : m.kind === "drive" ? " dr" : "");
const matTitle = (m: Material) => m.title || m.file?.name || m.url || "";

function StatusBadge({ l }: { l: Lesson }) {
  if (l.status === "draft") return <span className="badge muted">{t("lesson.draft")}</span>;
  if (l.status === "scheduled" && (l.publish_at ?? "") > new Date().toISOString()) return <span className="badge warn"><Clock size={12} /> {t("lesson.scheduled")} · {fmtDate(l.publish_at, { withTime: true })}</span>;
  return null;
}

export function LessonsTab({ c }: { c: ClassItem }) {
  const teacher = isTeacherRole(c.role);
  const q = useLessons(c.id);
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Lesson | "new" | null>(null);
  const [newSection, setNewSection] = useState(false);
  if (q.isLoading) return <Loading rows={3} height={72} />;
  if (q.isError || !q.data) return <ErrorState onRetry={() => void q.refetch()} />;
  const { sections, lessons } = q.data;
  const groups: { s: Section | null; items: Lesson[] }[] = [
    ...sections.map((s) => ({ s, items: lessons.filter((l) => l.section_id === s.id) })),
    { s: null, items: lessons.filter((l) => !l.section_id || !sections.some((s) => s.id === l.section_id)) },
  ].filter((g) => g.s || g.items.length);
  const done = lessons.filter((l) => l.progress.completed).length;

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap" }}>
        {teacher ? (
          <div className="row">
            <button className="btn btn-primary" onClick={() => setEditing("new")}><Plus size={18} /> {t("lesson.new")}</button>
            <button className="btn btn-outline" onClick={() => setNewSection(true)}><FolderPlus size={18} /> {t("lesson.newSection")}</button>
          </div>
        ) : (
          <div style={{ flex: 1, maxWidth: 360 }}>
            <div className="row" style={{ justifyContent: "space-between", fontSize: 14, marginBottom: 6 }}><b>{t("progress.completed")}</b><span>{done} / {lessons.length}</span></div>
            <div className="meter good"><span style={{ width: `${lessons.length ? (done / lessons.length) * 100 : 0}%` }} /></div>
          </div>
        )}
      </div>
      {!lessons.length && !sections.length && <div className="panel"><Empty text={t("lesson.empty")} /></div>}
      {groups.map((g) => (
        <section key={g.s?.id ?? "none"} className="section-block">
          {g.s && <h2>{L(g.s, "title")}</h2>}
          {g.items.length === 0 && <p className="muted">{t("lesson.empty")}</p>}
          {g.items.map((l) => (
            <Link key={l.id} to={`/learn/lessons/${l.id}`} className="lesson-row">
              <span className={`li${l.progress.completed ? " done" : ""}`} aria-hidden="true">{l.progress.completed ? <Check size={20} /> : l.materials.some((m) => m.kind === "video" || m.kind === "youtube") ? <Play size={18} /> : <FileText size={18} />}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3>{L(l, "title")}</h3>
                <div className="sub">
                  <span>{fmtDate(l.created_at)}</span>
                  {l.materials.length > 0 && <span>{t("lesson.materials")}: {l.materials.length}</span>}
                  <StatusBadge l={l} />
                  {!teacher && (l.progress.completed ? <span className="status-pill present">{t("lesson.done")}</span> : l.progress.opened ? <span className="status-pill none"><Eye size={12} /> {t("lesson.opened")}</span> : null)}
                </div>
              </div>
              {teacher && <button className="icon-btn" aria-label={t("lesson.edit")} onClick={(e) => (e.preventDefault(), setEditing(l))}><Pencil size={18} /></button>}
            </Link>
          ))}
        </section>
      ))}
      {editing && <LessonEditor c={c} sections={sections} lesson={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {newSection && <SectionModal classId={c.id} onClose={() => (setNewSection(false), void qc.invalidateQueries({ queryKey: ["lessons", c.id] }))} />}
    </div>
  );
}

function SectionModal({ classId, onClose }: { classId: string; onClose: () => void }) {
  const [la, setLa] = useState("");
  const [en, setEn] = useState("");
  const m = useMutation({ mutationFn: () => api(`/classes/${classId}/sections`, { body: { title_la: la, title_en: en, sort_order: Date.now() % 100000 } }), onSuccess: onClose });
  return (
    <Modal title={t("lesson.newSection")} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button><button className="btn btn-primary" form="sec-f" disabled={!la || m.isPending}>{t("act.create")}</button></>}>
      <form id="sec-f" className="stack" onSubmit={(e) => (e.preventDefault(), m.mutate())}>
        {m.isError && <Alert>{errText(m.error)}</Alert>}
        <TextInput label={`${t("lesson.sectionName")} (ລາວ)`} value={la} onChange={(e) => setLa(e.target.value)} autoFocus required />
        <TextInput label={`${t("lesson.sectionName")} (English)`} value={en} onChange={(e) => setEn(e.target.value)} />
      </form>
    </Modal>
  );
}

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function LessonEditor({ c, sections, lesson, onClose }: { c: ClassItem; sections: Section[]; lesson: Lesson | null; onClose: () => void }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [f, setF] = useState({
    title_la: lesson?.title_la ?? "",
    title_en: lesson?.title_en ?? "",
    body_la: lesson?.body_la ?? "",
    body_en: lesson?.body_en ?? "",
    section_id: lesson?.section_id ?? "",
    status: lesson?.status ?? "published",
    publish_at: toLocalInput(lesson?.publish_at ?? null),
    comments_on: lesson?.comments_on ?? true,
  });
  const [mats, setMats] = useState<Material[]>(lesson?.materials ?? []);
  const [adding, setAdding] = useState<MaterialKind | null>(null);
  const [url, setUrl] = useState("");
  const [upload, setUpload] = useState<{ name: string; pct: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...f,
        section_id: f.section_id || null,
        publish_at: f.status === "scheduled" && f.publish_at ? new Date(f.publish_at).toISOString() : null,
        sort_order: lesson?.sort_order ?? Math.floor(Date.now() / 1000) % 1_000_000,
        materials: mats.map((m) => ({ kind: m.kind, title: m.title, file_id: m.file?.id ?? null, url: m.url })),
      };
      return lesson ? api(`/lessons/${lesson.id}`, { method: "PUT", body }) : api<{ id: string }>(`/classes/${c.id}/lessons`, { body });
    },
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["lessons", c.id] }), void qc.invalidateQueries({ queryKey: ["lesson"] }), toast(t("profile.saved")), onClose()),
    onError: (e) => setErr(errText(e)),
  });
  const del = useMutation({ mutationFn: () => api(`/lessons/${lesson!.id}`, { method: "DELETE" }), onSuccess: () => (void qc.invalidateQueries({ queryKey: ["lessons", c.id] }), onClose(), nav(`/learn/classes/${c.id}/lessons`)) });

  const pick = (kind: MaterialKind) => {
    setErr(null);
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
      setMats((m) => [...m, { kind: info.kind === "video" ? "video" : "file", title: "", url: null, file: info }]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : errText(e));
    } finally {
      setUpload(null);
      setAdding(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const drop = useFileDrop((files) => void (async () => { for (const file of files) await onFile(file); })(), { multiple: true, disabled: !!upload });
  const addUrl = () => {
    if (!adding) return;
    setMats((m) => [...m, { kind: adding, title: "", url: url.trim(), file: null }]);
    setAdding(null);
    setUrl("");
  };

  return (
    <Modal wide title={lesson ? t("lesson.edit") : t("lesson.new")} onClose={onClose}
      footer={<>
        {lesson && <button className="btn btn-ghost" style={{ color: "var(--danger)", marginRight: "auto" }} onClick={() => window.confirm(t("lesson.confirmDelete")) && del.mutate()}><Trash2 size={16} /> {t("lesson.delete")}</button>}
        <button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button>
        <button className="btn btn-primary" form="lesson-f" disabled={!f.title_la || save.isPending || !!upload}>{save.isPending ? t("act.saving") : t("act.save")}</button>
      </>}>
      <form id="lesson-f" className="form-grid" onSubmit={(e) => (e.preventDefault(), save.mutate())}>
        {err && <div className="full"><Alert>{err}</Alert></div>}
        <TextInput label={`${t("lesson.title")} (ລາວ)`} value={f.title_la} onChange={set("title_la")} required autoFocus />
        <TextInput label={`${t("lesson.title")} (English)`} value={f.title_en} onChange={set("title_en")} />
        <div className="field full"><label htmlFor="lb-la">{t("lesson.body")} (ລາວ)</label><textarea id="lb-la" className="textarea" style={{ minHeight: 90 }} value={f.body_la} onChange={set("body_la")} /></div>
        <div className="field full"><label htmlFor="lb-en">{t("lesson.body")} (English)</label><textarea id="lb-en" className="textarea" style={{ minHeight: 70 }} value={f.body_en} onChange={set("body_en")} /></div>

        <div className={`field full drop-zone${drop.over ? " drop-on" : ""}`} {...drop.bind}>
          <span className="label">{t("lesson.materials")}</span>
          {mats.map((m, i) => (
            <div key={i} className="mat">
              <span className={`mi-ic${matClass(m)}`}>{matIcon(m)}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <input className="input" style={{ minHeight: 36 }} value={m.title} placeholder={matTitle(m)} aria-label={t("lesson.materialTitle")} onChange={(e) => setMats((xs) => xs.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                <small>{m.file ? `${m.file.name} · ${fmtSize(m.file.size)}` : m.url}</small>
              </div>
              <button type="button" className="icon-btn" aria-label={t("act.remove")} onClick={() => setMats((xs) => xs.filter((_, j) => j !== i))}><X size={18} /></button>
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

        <div className="field">
          <label htmlFor="l-sec">{t("lesson.section")}</label>
          <select id="l-sec" className="select" value={f.section_id} onChange={set("section_id")}>
            <option value="">{t("lesson.noSection")}</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{L(s, "title")}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="l-st">{t("lesson.status")}</label>
          <select id="l-st" className="select" value={f.status} onChange={set("status")}>
            <option value="published">{t("lesson.published")}</option>
            <option value="draft">{t("lesson.draft")}</option>
            <option value="scheduled">{t("lesson.scheduled")}</option>
          </select>
        </div>
        {f.status === "scheduled" && <TextInput label={t("lesson.publishAt")} type="datetime-local" value={f.publish_at} onChange={set("publish_at")} required />}
        <label className="toggle full"><input type="checkbox" checked={f.comments_on} onChange={(e) => setF((x) => ({ ...x, comments_on: e.target.checked }))} /> {t("lesson.comments")}</label>
      </form>
    </Modal>
  );
}

/** One lesson: player for the first video, materials list, complete button, comments. */
export function LessonPage() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["lesson", id], queryFn: () => api<Lesson>(`/lessons/${id}`) });
  const cls = useClass(q.data?.class_id ?? "");
  const [editing, setEditing] = useState(false);
  const sections = useLessons(q.data?.class_id ?? "");
  const track = useMutation({
    mutationFn: (event: "open" | "video" | "complete" | "uncomplete") => api(`/lessons/${id}/progress`, { body: { event } }),
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["lesson", id] }), void qc.invalidateQueries({ queryKey: ["lessons"] }), void qc.invalidateQueries({ queryKey: ["classes"] })),
  });
  const opened = useRef(false);
  useEffect(() => {
    if (q.data && !opened.current && !q.data.progress.opened) {
      opened.current = true;
      track.mutate("open");
    }
  }, [q.data, track]);

  if (q.isLoading) return <div className="page"><Loading rows={2} height={240} /></div>;
  if (q.isError || !q.data) return <div className="page"><ErrorState onRetry={() => void q.refetch()} /></div>;
  const l = q.data;
  const teacher = isTeacherRole(cls.data?.role);
  const main = l.materials.find((m) => m.kind === "video" || m.kind === "youtube" || (m.kind === "drive" && driveEmbed(m.url ?? "")));
  const rest = l.materials.filter((m) => m !== main);

  const player = (m: Material) => {
    if (m.kind === "youtube") {
      const v = youtubeId(m.url ?? "");
      return v ? <iframe src={`https://www.youtube-nocookie.com/embed/${v}?rel=0`} title={matTitle(m)} allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /> : null;
    }
    if (m.kind === "drive") return <iframe src={driveEmbed(m.url ?? "")!} title={matTitle(m)} allow="autoplay; fullscreen" allowFullScreen />;
    return <video src={mediaUrl(m.file?.id, { protected: true })} controls preload="metadata" onEnded={() => !l.progress.video_watched && track.mutate("video")} />;
  };

  return (
    <div className="page">
      <Link to={`/learn/classes/${l.class_id}/lessons`} className="btn btn-ghost btn-sm" style={{ marginBottom: 12, paddingLeft: 8 }}><ArrowLeft size={16} /> {L(cls.data, "name") || t("class.tab.lessons")}</Link>
      <div className="lesson-layout">
        <div className="stack">
          {main && <div className="player">{player(main)}</div>}
          <div className="row" style={{ alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
            <div>
              <h1 style={{ fontSize: 26 }}>{L(l, "title")}</h1>
              <div className="row muted" style={{ fontSize: 13, marginTop: 4, flexWrap: "wrap" }}>
                <span>{fmtDate(l.created_at)}</span>
                <StatusBadge l={l} />
              </div>
            </div>
            {teacher && <button className="btn btn-outline btn-sm" onClick={() => setEditing(true)}><Pencil size={16} /> {t("act.edit")}</button>}
          </div>
          {L(l, "body") && <div className="prose" style={{ whiteSpace: "pre-line" }}>{L(l, "body")}</div>}
          {rest.length > 0 && (
            <div>
              <h2 style={{ fontSize: 18, marginBottom: 12 }}>{t("lesson.materials")}</h2>
              {rest.map((m, i) => {
                const href = m.file ? mediaUrl(m.file.id, { protected: true, download: m.kind === "file" && m.file.kind !== "image" && m.file.content_type !== "application/pdf" }) : (m.url ?? "#");
                return (
                  <a key={m.id ?? i} className="mat" href={href} target="_blank" rel="noreferrer">
                    <span className={`mi-ic${matClass(m)}`}>{matIcon(m)}</span>
                    <div style={{ flex: 1, minWidth: 0 }}><b>{matTitle(m)}</b><small>{m.file ? `${m.file.name} · ${fmtSize(m.file.size)}` : m.url}</small></div>
                    {m.file ? <Download size={18} /> : <ExternalLink size={18} />}
                  </a>
                );
              })}
            </div>
          )}
          <section className="panel">
            <h2 style={{ fontSize: 18 }}>{t("comment.title")}</h2>
            <Comments type="lesson" id={l.id} teacher={teacher} disabled={!l.comments_on && !teacher} />
          </section>
        </div>
        <aside className="panel" style={{ position: "sticky", top: 24 }}>
          {teacher ? (
            <>
              <h3>{t("class.tab.progress")}</h3>
              <Link to={`/learn/classes/${l.class_id}/progress`} className="btn btn-outline" style={{ width: "100%" }}>{t("class.tab.progress")}</Link>
            </>
          ) : (
            <>
              <h3>{t("class.tab.progress")}</h3>
              <ul style={{ listStyle: "none", padding: 0, margin: "0 0 16px", display: "grid", gap: 8, fontSize: 14 }}>
                <li className="row"><CheckCircle2 size={18} color={l.progress.opened ? "var(--good)" : "var(--line-strong)"} /> {t("lesson.opened")}</li>
                {l.materials.some((m) => m.kind === "video") && <li className="row"><CheckCircle2 size={18} color={l.progress.video_watched ? "var(--good)" : "var(--line-strong)"} /> {t("lesson.watched")}</li>}
                <li className="row"><CheckCircle2 size={18} color={l.progress.completed ? "var(--good)" : "var(--line-strong)"} /> {t("lesson.done")}</li>
              </ul>
              {l.progress.completed ? (
                <>
                  <div className="alert good" style={{ marginBottom: 8 }}><Check size={16} style={{ verticalAlign: -3 }} /> {t("lesson.done")}</div>
                  <button className="btn btn-ghost btn-sm" style={{ width: "100%" }} onClick={() => track.mutate("uncomplete")}>{t("lesson.undo")}</button>
                </>
              ) : (
                <button className="btn btn-primary" style={{ width: "100%" }} disabled={track.isPending} onClick={() => track.mutate("complete")}><Check size={18} /> {t("lesson.markDone")}</button>
              )}
            </>
          )}
        </aside>
      </div>
      {editing && cls.data && <LessonEditor c={cls.data} sections={sections.data?.sections ?? []} lesson={l} onClose={() => setEditing(false)} />}
    </div>
  );
}
