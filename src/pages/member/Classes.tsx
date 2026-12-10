import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, BookOpen, Copy, LayoutTemplate, Plus, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { BiField } from "../../components/editor";
import { Alert, errText, TextInput } from "../../components/form";
import { Empty, Loading, Modal, toast } from "../../components/ui";
import { L, t } from "../../i18n";
import { api } from "../../lib/api";
import { classBg, isTeacherRole, useClasses, useTemplates, type ClassItem } from "../../lib/classroom";
import { useSite } from "../../lib/site";
import type { Track } from "../../lib/types";

export function ClassCard({ c }: { c: ClassItem }) {
  const teacher = isTeacherRole(c.role);
  const pct = c.lessons ? Math.round((c.done / c.lessons) * 100) : 0;
  return (
    <Link to={`/learn/classes/${c.id}`} className="card class-card" style={{ textDecoration: "none", color: "inherit" }}>
      <div className="band-top" style={{ background: classBg(c) }}>
        <h3>{L(c, "name")}</h3>
        <small>{c.teachers.join(", ") || " "}</small>
      </div>
      <div className="card-body" style={{ gap: 10 }}>
        <div className="row muted" style={{ fontSize: 13, gap: 16 }}>
          <span className="row" style={{ gap: 4 }}><Users size={14} /> {t("class.students", { n: c.students })}</span>
          <span className="row" style={{ gap: 4 }}><BookOpen size={14} /> {t("class.lessons", { n: c.lessons })}</span>
          {teacher && <span className="badge" style={{ marginLeft: "auto" }}>{t("class.youTeach")}</span>}
        </div>
        {!teacher && (
          <>
            <div className="meter good" aria-label={`${pct}%`}><span style={{ width: `${pct}%` }} /></div>
            <small className="muted">{t("progress.completed")}: {c.done} / {c.lessons}</small>
          </>
        )}
      </div>
    </Link>
  );
}

/** "Join a class" for students, "Create class" for teachers. */
export function JoinOrCreate() {
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className="row" style={{ flexWrap: "wrap" }}>
      {can("class.join") && <button className="btn btn-outline" onClick={() => setOpen(true)}><UserPlus size={18} /> {t("class.join")}</button>}
      {(can("class.create") || can("class.manage_all")) && <Link className="btn btn-primary" to="/learn/classes/new"><Plus size={18} /> {t("class.create")}</Link>}
      {open && <JoinModal onClose={() => setOpen(false)} />}
    </div>
  );
}

function JoinModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [code, setCode] = useState("");
  const m = useMutation({
    mutationFn: () => api<ClassItem>("/classes/join", { body: { code } }),
    onSuccess: (c) => {
      void qc.invalidateQueries({ queryKey: ["classes"] });
      toast(t("class.joined", { name: L(c, "name") }));
      nav(`/learn/classes/${c.id}`);
    },
  });
  return (
    <Modal title={t("class.join")} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button><button className="btn btn-primary" form="join-f" disabled={code.length < 4 || m.isPending}>{t("class.joinSubmit")}</button></>}>
      <form id="join-f" className="stack" onSubmit={(e) => (e.preventDefault(), m.mutate())}>
        <TextInput label={t("class.joinCode")} hint={t("dash.joinHint")} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))} className="input code-input" autoFocus autoCapitalize="characters" />
      </form>
    </Modal>
  );
}

export const COLORS = ["#7a1f2e", "#1f4e79", "#2f6b3a", "#8a4b0f", "#5b2a6e", "#0f6b6b", "#374151"];

const NEW_GROUP = "__new";

/** The class's group. Whoever may manage settings can add a group right here (Settings → Groups has the full list). */
export function GroupSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { can } = useAuth();
  const qc = useQueryClient();
  const site = useSite();
  const tracks = site.data?.tracks ?? [];
  const [adding, setAdding] = useState(false);
  const [la, setLa] = useState("");
  const [en, setEn] = useState("");
  const add = useMutation({
    mutationFn: async () => {
      const slug = en.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
      let id = slug || `g-${Math.random().toString(36).slice(2, 8)}`;
      if (tracks.some((x) => x.id === id)) id = `${id.slice(0, 33)}-${Math.random().toString(36).slice(2, 6)}`;
      const next: Track[] = [...tracks, { id, group: null, name_la: la.trim(), name_en: en.trim() || la.trim() }];
      await api("/admin/settings/tracks", { method: "PUT", body: next });
      return id;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["site"] });
      void qc.invalidateQueries({ queryKey: ["admin-settings"] });
      onChange(id);
      setAdding(false);
      setLa("");
      setEn("");
    },
    onError: (e) => toast(errText(e), true),
  });
  return (
    <div className="field">
      <label htmlFor="c-track">{t("class.track")}</label>
      <select id="c-track" className="select" value={adding ? NEW_GROUP : value} onChange={(e) => (e.target.value === NEW_GROUP ? setAdding(true) : (setAdding(false), onChange(e.target.value)))}>
        <option value="">–</option>
        {tracks.map((tr) => <option key={tr.id} value={tr.id}>{L(tr, "name")}</option>)}
        {can("settings.manage") && <option value={NEW_GROUP}>+ {t("group.new")}…</option>}
      </select>
      {adding && (
        <div className="stack" style={{ gap: 8, marginTop: 8, padding: 12, border: "1px solid var(--line)", borderRadius: 12 }}>
          <BiField label={t("group.new")} la={la} en={en} onChange={(l, v) => (l === "la" ? setLa(v) : setEn(v))} required autoFocus />
          <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(false)}>{t("act.cancel")}</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={!la.trim() || add.isPending} onClick={() => add.mutate()}><Plus size={16} /> {t("group.add")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function TemplateCard({ c, onUse }: { c: ClassItem; onUse: () => void }) {
  const head = (
    <div className="band-top" style={{ background: classBg(c) }}>
      <h3>{L(c, "name")}</h3>
      <small>{t("tpl.by", { name: L(c, "owner") || "–" })}</small>
    </div>
  );
  return (
    <div className="card class-card">
      {c.can_edit ? <Link to={`/learn/classes/${c.id}/lessons`} style={{ textDecoration: "none", color: "inherit" }}>{head}</Link> : head}
      <div className="card-body" style={{ gap: 12 }}>
        <div className="row muted" style={{ fontSize: 13, gap: 16 }}>
          <span className="row" style={{ gap: 4 }}><BookOpen size={14} /> {t("tpl.lessons", { n: c.all_lessons })}</span>
          {c.role === "teacher" && <span className="badge" style={{ marginLeft: "auto" }}>{t("tpl.mine")}</span>}
        </div>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-primary btn-sm" onClick={onUse}><Copy size={16} /> {t("tpl.use")}</button>
          {c.can_edit && <Link className="btn btn-outline btn-sm" to={`/learn/classes/${c.id}/lessons`}>{t("tpl.open")}</Link>}
        </div>
      </div>
    </div>
  );
}

function TemplatesView() {
  const q = useTemplates();
  const nav = useNavigate();
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap", marginBottom: 16 }}>
        <p className="muted" style={{ margin: 0, maxWidth: 640 }}>{t("tpl.hint")}</p>
        <Link className="btn btn-outline" to="/learn/classes/new?template=1"><Plus size={18} /> {t("tpl.new")}</Link>
      </div>
      {q.isLoading ? <Loading rows={2} /> : !q.data?.length ? <div className="panel"><Empty text={t("tpl.empty")} /></div> : <div className="grid grid-3">{q.data.map((c) => <TemplateCard key={c.id} c={c} onUse={() => nav(`/learn/classes/new?from=${c.id}`)} />)}</div>}
    </>
  );
}

export function ClassesPage() {
  const { can } = useAuth();
  const [archived, setArchived] = useState(false);
  const [all, setAll] = useState(false);
  const [templates, setTemplates] = useState(() => location.hash === "#templates");
  const showTemplates = (on: boolean) => (setTemplates(on), history.replaceState(null, "", on ? "#templates" : location.pathname));
  const creator = can("class.create") || can("class.manage_all");
  const q = useClasses(archived, all);
  return (
    <div className="page">
      <div className="page-title">
        <h1>{t("member.classes")}</h1>
        <JoinOrCreate />
      </div>
      <div className="chips">
        <button className="chip" aria-pressed={!templates && !archived && !all} onClick={() => (showTemplates(false), setArchived(false), setAll(false))}>{t("member.classes")}</button>
        <button className="chip" aria-pressed={!templates && archived} onClick={() => (showTemplates(false), setArchived((a) => !a))}><Archive size={14} /> {t("class.showArchived")}</button>
        {can("class.manage_all") && <button className="chip" aria-pressed={!templates && all} onClick={() => (showTemplates(false), setAll((a) => !a))}>{t("class.all")}</button>}
        {creator && <button className="chip" aria-pressed={templates} onClick={() => showTemplates(!templates)}><LayoutTemplate size={14} /> {t("tpl.title")}</button>}
      </div>
      {templates && creator ? <TemplatesView /> : q.isLoading ? <Loading rows={2} /> : !q.data?.length ? <div className="panel"><Empty text={`${t("dash.noClasses")} ${t("dash.joinHint")}`} /></div> : <div className="grid grid-3">{q.data.map((c) => <ClassCard key={c.id} c={c} />)}</div>}
    </div>
  );
}
