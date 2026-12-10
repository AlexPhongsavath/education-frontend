import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Check, Copy, LayoutTemplate, MessageSquare, MoreVertical, Pencil, RefreshCw, Trash2, UserMinus, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { Alert, errText, TextInput } from "../../components/form";
import { Avatar, Empty, ErrorState, Loading, Modal, toast } from "../../components/ui";
import { fmtDate, L, t } from "../../i18n";
import { api } from "../../lib/api";
import { classBg, isTeacherRole, useClass, type Announcement, type ClassItem, type Person } from "../../lib/classroom";
import { AttendanceTab } from "./Attendance";
import { ClassFormModal } from "./Classes";
import { Comments } from "./Comments";
import { LessonsTab } from "./Lessons";
import { ProgressTab } from "./Progress";

export function ClassPage() {
  const { id = "" } = useParams();
  const q = useClass(id);
  if (q.isLoading) return <div className="page"><Loading rows={2} /></div>;
  if (q.isError || !q.data) return <div className="page"><ErrorState onRetry={() => void q.refetch()} /></div>;
  const c = q.data;
  const teacher = isTeacherRole(c.role);
  const base = `/learn/classes/${c.id}`;
  if (c.is_template) return <TemplatePage c={c} base={base} />;
  return (
    <div className="page">
      <div className="class-hero" style={{ background: classBg(c) }}>
        {teacher && c.code && <ClassCode c={c} />}
        <h1>{L(c, "name")}</h1>
        <p>{[c.academic_year, c.teachers.join(", ")].filter(Boolean).join(" · ")}</p>
        {c.archived && <span className="badge gold" style={{ marginTop: 8, alignSelf: "flex-start" }}>{t("class.archived")}</span>}
      </div>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <nav className="tabs" style={{ flex: 1 }}>
          <NavLink to={base} end>{t("class.tab.stream")}</NavLink>
          <NavLink to={`${base}/lessons`}>{t("class.tab.lessons")}</NavLink>
          <NavLink to={`${base}/people`}>{t("class.tab.people")}</NavLink>
          <NavLink to={`${base}/attendance`}>{t("class.tab.attendance")}</NavLink>
          {teacher && <NavLink to={`${base}/progress`}>{t("class.tab.progress")}</NavLink>}
        </nav>
        {teacher && <ClassMenu c={c} />}
      </div>
      <Routes>
        <Route index element={<Stream c={c} />} />
        <Route path="lessons" element={<LessonsTab c={c} />} />
        <Route path="people" element={<People c={c} />} />
        <Route path="attendance" element={<AttendanceTab c={c} />} />
        <Route path="progress" element={teacher ? <ProgressTab c={c} /> : <Navigate to={base} />} />
      </Routes>
    </div>
  );
}

/** A lesson template: built with the normal lesson editor; students never see it, so there is no stream, people or code. */
function TemplatePage({ c, base }: { c: ClassItem; base: string }) {
  return (
    <div className="page">
      <div className="class-hero" style={{ background: classBg(c) }}>
        <span className="badge gold" style={{ alignSelf: "flex-start", marginBottom: 8 }}><LayoutTemplate size={14} /> {t("tpl.badge")}</span>
        <h1>{L(c, "name")}</h1>
        <p>{t("tpl.badgeHint")}</p>
      </div>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <nav className="tabs" style={{ flex: 1 }}>
          <NavLink to={`${base}/lessons`}>{t("class.tab.lessons")}</NavLink>
        </nav>
        <ClassMenu c={c} />
      </div>
      <Routes>
        <Route path="lessons" element={<LessonsTab c={c} />} />
        <Route path="*" element={<Navigate to={`${base}/lessons`} replace />} />
      </Routes>
    </div>
  );
}

function ClassCode({ c }: { c: ClassItem }) {
  const qc = useQueryClient();
  const [copied, setCopied] = useState(false);
  const renew = useMutation({ mutationFn: () => api(`/classes/${c.id}/code`, { method: "POST" }), onSuccess: () => void qc.invalidateQueries({ queryKey: ["class", c.id] }) });
  return (
    <div className="code">
      {t("class.code")}
      <b>{c.code}</b>
      <span className="row" style={{ gap: 4, justifyContent: "flex-end" }}>
        <button className="btn btn-sm btn-onDark" style={{ minHeight: 28, padding: "0 8px" }} onClick={() => void navigator.clipboard?.writeText(c.code ?? "").then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}>
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? t("class.copied") : t("class.copy")}
        </button>
        <button className="btn btn-sm btn-onDark" style={{ minHeight: 28, padding: "0 8px" }} onClick={() => renew.mutate()} aria-label={t("class.newCode")} title={t("class.newCode")}><RefreshCw size={14} /></button>
      </span>
    </div>
  );
}

function ClassMenu({ c }: { c: ClassItem }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  const [saveAs, setSaveAs] = useState(false);
  const qc = useQueryClient();
  const nav = useNavigate();
  const { me, can } = useAuth();
  const tpl = c.is_template;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const archive = useMutation({
    mutationFn: () => api(`/classes/${c.id}`, { method: "PUT", body: { ...c, archived: !c.archived } }),
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["class", c.id] }), void qc.invalidateQueries({ queryKey: ["classes"] })),
  });
  const del = useMutation({
    mutationFn: () => api(`/classes/${c.id}`, { method: "DELETE" }),
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["classes"] }), void qc.invalidateQueries({ queryKey: ["templates"] }), nav(tpl ? "/learn/classes#templates" : "/learn/classes")),
  });
  return (
    <div className="menu" ref={ref} style={{ marginBottom: 20 }}>
      <button className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={t("class.edit")} onClick={() => setOpen((o) => !o)}><MoreVertical size={20} /></button>
      {open && (
        <div className="menu-pop" role="menu" style={{ right: 0, left: "auto" }}>
          <button className="mi" role="menuitem" onClick={() => (setEdit(true), setOpen(false))}><Pencil size={16} /> {tpl ? t("tpl.edit") : t("class.edit")}</button>
          {!tpl && (can("class.create") || can("class.manage_all")) && <button className="mi" role="menuitem" onClick={() => (setSaveAs(true), setOpen(false))}><LayoutTemplate size={16} /> {t("tpl.saveAs")}</button>}
          {!tpl && <button className="mi" role="menuitem" onClick={() => (archive.mutate(), setOpen(false))}>{c.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />} {c.archived ? t("class.unarchive") : t("class.archive")}</button>}
          {(c.owner_id === me?.id || c.role === "admin") && <button className="mi" role="menuitem" style={{ color: "var(--danger)" }} onClick={() => window.confirm(`${tpl ? t("tpl.delete") : t("class.delete")}?`) && del.mutate()}><Trash2 size={16} /> {tpl ? t("tpl.delete") : t("class.delete")}</button>}
        </div>
      )}
      {edit && <ClassFormModal cls={c} onClose={() => setEdit(false)} />}
      {saveAs && <SaveAsTemplate c={c} onClose={() => setSaveAs(false)} />}
    </div>
  );
}

function SaveAsTemplate({ c, onClose }: { c: ClassItem; onClose: () => void }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [la, setLa] = useState(c.name_la);
  const [en, setEn] = useState(c.name_en);
  const m = useMutation({
    mutationFn: () => api<{ id: string }>(`/classes/${c.id}/template`, { body: { name_la: la, name_en: en } }),
    onSuccess: (r) => (void qc.invalidateQueries({ queryKey: ["templates"] }), toast(t("tpl.saved")), onClose(), nav(`/learn/classes/${r.id}/lessons`)),
  });
  return (
    <Modal title={t("tpl.saveAsTitle")} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button><button className="btn btn-primary" form="tpl-f" disabled={!la.trim() || m.isPending}>{m.isPending ? t("act.saving") : t("tpl.saveAs")}</button></>}>
      <form id="tpl-f" className="stack" onSubmit={(e) => (e.preventDefault(), m.mutate())}>
        {m.isError && <Alert>{errText(m.error)}</Alert>}
        <p className="muted" style={{ margin: 0 }}>{t("tpl.saveAsHint")}</p>
        <TextInput label={`${t("class.name")} (ລາວ)`} value={la} onChange={(e) => setLa(e.target.value)} required lang="lo" />
        <TextInput label={`${t("class.name")} (English)`} value={en} onChange={(e) => setEn(e.target.value)} lang="en" />
      </form>
    </Modal>
  );
}

function Stream({ c }: { c: ClassItem }) {
  const teacher = isTeacherRole(c.role);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["announcements", c.id], queryFn: () => api<Announcement[]>(`/classes/${c.id}/announcements`) });
  const [body, setBody] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const post = useMutation({
    mutationFn: () => api(`/classes/${c.id}/announcements`, { body: { body } }),
    onSuccess: () => (setBody(""), void qc.invalidateQueries({ queryKey: ["announcements", c.id] })),
    onError: (e) => toast(errText(e), true),
  });
  const del = useMutation({ mutationFn: (id: string) => api(`/announcements/${id}`, { method: "DELETE" }), onSuccess: () => void qc.invalidateQueries({ queryKey: ["announcements", c.id] }) });
  return (
    <div className="two-col">
      <aside className="panel" style={{ fontSize: 14 }}>
        <h3>{t("class.description")}</h3>
        <p className="muted" style={{ margin: 0, whiteSpace: "pre-line" }}>{L(c, "description") || "–"}</p>
      </aside>
      <div>
        {teacher && (
          <form className="composer" onSubmit={(e) => (e.preventDefault(), body.trim() && post.mutate())}>
            <textarea className="textarea" style={{ minHeight: 80 }} placeholder={t("stream.placeholder")} aria-label={t("stream.placeholder")} value={body} onChange={(e) => setBody(e.target.value)} />
            <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn btn-primary" disabled={!body.trim() || post.isPending}>{t("stream.post")}</button></div>
          </form>
        )}
        {q.isLoading ? <Loading rows={2} /> : !q.data?.length ? <div className="panel"><Empty text={t("stream.empty")} /></div> : q.data.map((a) => (
          <article key={a.id} className="post">
            <div className="post-head">
              <Avatar name={L(a, "name")} photo={a.photo_key} />
              <div style={{ flex: 1 }}><b>{L(a, "name")}</b><small>{fmtDate(a.created_at, { withTime: true })}</small></div>
              {teacher && <button className="icon-btn" aria-label={t("act.delete")} onClick={() => window.confirm(`${t("act.delete")}?`) && del.mutate(a.id)}><Trash2 size={16} /></button>}
            </div>
            <div className="post-body">{a.body}</div>
            <div style={{ borderTop: "1px solid var(--line)", marginTop: 16, paddingTop: 12 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setOpen(open === a.id ? null : a.id)} aria-expanded={open === a.id}><MessageSquare size={16} /> {t("stream.comments", { n: a.comments })}</button>
              {open === a.id && <div style={{ marginTop: 12 }}><Comments type="announcement" id={a.id} teacher={teacher} /></div>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function People({ c }: { c: ClassItem }) {
  const teacher = isTeacherRole(c.role);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["people", c.id], queryFn: () => api<Person[]>(`/classes/${c.id}/people`) });
  const [adding, setAdding] = useState(false);
  const remove = useMutation({ mutationFn: (uid: string) => api(`/classes/${c.id}/people/${uid}`, { method: "DELETE" }), onSuccess: () => void qc.invalidateQueries({ queryKey: ["people", c.id] }), onError: (e) => toast(errText(e), true) });
  if (q.isLoading) return <Loading rows={2} />;
  const list = q.data ?? [];
  const group = (role: "teacher" | "student", title: string) => {
    const ps = list.filter((p) => p.role === role);
    return (
      <section className="section-block">
        <h2 style={{ justifyContent: "space-between" }}>
          <span>{title} <small className="muted" style={{ fontSize: 14 }}>({ps.length})</small></span>
          {teacher && role === "student" && <button className="btn btn-outline btn-sm" onClick={() => setAdding(true)}><UserPlus size={16} /> {t("people.add")}</button>}
        </h2>
        {ps.map((p) => (
          <div key={p.id} className="row" style={{ padding: "10px 4px", borderBottom: "1px solid var(--line)" }}>
            <Avatar name={L(p, "name")} photo={p.photo_key} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ display: "block" }}>{L(p, "name")}</b>
              {teacher && <small className="muted">{[p.login_id, p.email].filter(Boolean).join(" · ")}</small>}
            </div>
            {teacher && p.id !== c.owner_id && <button className="icon-btn" aria-label={t("people.remove")} title={t("people.remove")} onClick={() => window.confirm(`${t("people.remove")}?`) && remove.mutate(p.id)}><UserMinus size={18} /></button>}
          </div>
        ))}
      </section>
    );
  };
  return (
    <div style={{ maxWidth: 760 }}>
      {group("teacher", t("people.teachers"))}
      {group("student", t("people.students"))}
      {adding && <AddPeople c={c} existing={new Set(list.map((p) => p.id))} onClose={() => setAdding(false)} />}
    </div>
  );
}

interface UserLite { id: string; login_id: string | null; email: string | null; name_la: string; name_en: string; track: string | null }

function AddPeople({ c, existing, onClose }: { c: ClassItem; existing: Set<string>; onClose: () => void }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const users = useQuery({ queryKey: ["user-search", search], queryFn: () => api<{ items: UserLite[] }>(`/admin/users?limit=50&q=${encodeURIComponent(search)}`) });
  const add = useMutation({
    mutationFn: () => api<{ added: number }>(`/classes/${c.id}/people`, { body: { user_ids: [...picked], role } }),
    onSuccess: (r) => (toast(t("people.added", { n: r.added })), void qc.invalidateQueries({ queryKey: ["people", c.id] }), onClose()),
  });
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <Modal title={t("people.add")} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button><button className="btn btn-primary" disabled={!picked.size || add.isPending} onClick={() => add.mutate()}>{t("act.add")} ({picked.size})</button></>}>
      <div className="stack">
        {users.isError && <Alert tone="info">{t("dash.joinHint")} · {t("class.code")}: <b>{c.code}</b></Alert>}
        <input className="input" placeholder={t("people.search")} aria-label={t("people.search")} value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
        <div className="row"><span className="label">{t("people.addAs")}</span>
          <button className="chip" aria-pressed={role === "student"} onClick={() => setRole("student")}>{t("people.students")}</button>
          <button className="chip" aria-pressed={role === "teacher"} onClick={() => setRole("teacher")}>{t("people.teachers")}</button>
        </div>
        <div style={{ maxHeight: 320, overflow: "auto" }}>
          {(users.data?.items ?? []).filter((u) => !existing.has(u.id)).map((u) => (
            <label key={u.id} className="toggle" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
              <input type="checkbox" checked={picked.has(u.id)} onChange={() => toggle(u.id)} />
              <span>{L(u, "name")} <small className="muted">{u.login_id ?? u.email}</small></span>
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
}
