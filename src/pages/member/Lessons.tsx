import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CheckCircle2, Clock, Download, ExternalLink, Eye, FileText, FolderPlus, HardDrive, Link2, Pencil, Play, Plus, Trash2, Upload, Video, X, Youtube } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BiField } from "../../components/editor";
import { errText } from "../../components/form";
import { Empty, ErrorState, Loading, Modal, notify } from "../../components/ui";
import { useFileDrop } from "../../components/upload";
import { fmtDate, L, t } from "../../i18n";
import { api, mediaUrl } from "../../lib/api";
import { driveEmbed, fmtSize, isTeacherRole, uploadFile, useClass, useLessons, youtubeId, type ClassItem, type Lesson, type Material, type MaterialKind, type Section } from "../../lib/classroom";
import { Comments } from "./Comments";

export const matIcon = (m: Material) => (m.kind === "youtube" ? <Youtube size={20} /> : m.kind === "drive" ? <HardDrive size={20} /> : m.kind === "link" ? <Link2 size={20} /> : m.kind === "video" ? <Video size={20} /> : <FileText size={20} />);
export const matClass = (m: Material) => (m.kind === "youtube" ? " yt" : m.kind === "drive" ? " dr" : "");
export const matTitle = (m: Material) => m.title || m.file?.name || m.url || "";

function StatusBadge({ l }: { l: Lesson }) {
  if (l.status === "draft") return <span className="badge muted">{t("lesson.draft")}</span>;
  if (l.status === "scheduled" && (l.publish_at ?? "") > new Date().toISOString()) return <span className="badge warn"><Clock size={12} /> {t("lesson.scheduled")} · {fmtDate(l.publish_at, { withTime: true })}</span>;
  return null;
}

export function LessonsTab({ c }: { c: ClassItem }) {
  const teacher = isTeacherRole(c.role);
  const q = useLessons(c.id);
  const qc = useQueryClient();
  const nav = useNavigate();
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
            <button className="btn btn-primary" onClick={() => nav(`/learn/classes/${c.id}/lessons/new`)}><Plus size={18} /> {t("lesson.new")}</button>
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
              {teacher && <button className="icon-btn" aria-label={t("lesson.edit")} onClick={(e) => (e.preventDefault(), nav(`/learn/lessons/${l.id}/edit`))}><Pencil size={18} /></button>}
            </Link>
          ))}
        </section>
      ))}
      {newSection && <SectionModal classId={c.id} onClose={() => (setNewSection(false), void qc.invalidateQueries({ queryKey: ["lessons", c.id] }))} />}
    </div>
  );
}

function SectionModal({ classId, onClose }: { classId: string; onClose: () => void }) {
  const [la, setLa] = useState("");
  const [en, setEn] = useState("");
  const m = useMutation({ mutationFn: () => api(`/classes/${classId}/sections`, { body: { title_la: la, title_en: en, sort_order: Date.now() % 100000 } }), onSuccess: () => notify(t("ed.saved"), false, { then: onClose }), onError: (e) => notify(errText(e), true) });
  return (
    <Modal title={t("lesson.newSection")} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button><button className="btn btn-primary" form="sec-f" disabled={!la || m.isPending}>{t("act.create")}</button></>}>
      <form id="sec-f" className="stack" onSubmit={(e) => (e.preventDefault(), m.mutate())}>
        <BiField label={t("lesson.sectionName")} la={la} en={en} onChange={(l, v) => (l === "la" ? setLa(v) : setEn(v))} required autoFocus />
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
  const nav = useNavigate();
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
            {teacher && <button className="btn btn-outline btn-sm" onClick={() => nav(`/learn/lessons/${l.id}/edit`)}><Pencil size={16} /> {t("act.edit")}</button>}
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
    </div>
  );
}
