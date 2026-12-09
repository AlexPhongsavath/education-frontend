import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, BookOpen, Plus, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { Alert, errText, TextInput } from "../../components/form";
import { Empty, Loading, Modal, toast } from "../../components/ui";
import { L, t } from "../../i18n";
import { api } from "../../lib/api";
import { classBg, isTeacherRole, useClasses, type ClassItem } from "../../lib/classroom";
import { useSite } from "../../lib/site";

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
  const [open, setOpen] = useState<"join" | "create" | null>(null);
  return (
    <div className="row" style={{ flexWrap: "wrap" }}>
      {can("class.join") && <button className="btn btn-outline" onClick={() => setOpen("join")}><UserPlus size={18} /> {t("class.join")}</button>}
      {(can("class.create") || can("class.manage_all")) && <button className="btn btn-primary" onClick={() => setOpen("create")}><Plus size={18} /> {t("class.create")}</button>}
      {open === "join" && <JoinModal onClose={() => setOpen(null)} />}
      {open === "create" && <ClassFormModal onClose={() => setOpen(null)} />}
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
        {m.isError && <Alert>{errText(m.error)}</Alert>}
        <TextInput label={t("class.joinCode")} hint={t("dash.joinHint")} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))} className="input code-input" autoFocus autoCapitalize="characters" />
      </form>
    </Modal>
  );
}

const COLORS = ["#7a1f2e", "#1f4e79", "#2f6b3a", "#8a4b0f", "#5b2a6e", "#0f6b6b", "#374151"];

export function ClassFormModal({ onClose, cls }: { onClose: () => void; cls?: ClassItem }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const site = useSite();
  const [f, setF] = useState({
    name_la: cls?.name_la ?? "",
    name_en: cls?.name_en ?? "",
    description_la: cls?.description_la ?? "",
    description_en: cls?.description_en ?? "",
    academic_year: cls?.academic_year ?? "",
    track: cls?.track ?? "",
    color: cls?.color ?? COLORS[0]!,
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const m = useMutation({
    mutationFn: () => {
      const body = { ...f, academic_year: f.academic_year || null, track: f.track || null, cover_key: cls?.cover_key ?? null };
      return cls ? api(`/classes/${cls.id}`, { method: "PUT", body: { ...body, archived: cls.archived } }) : api<ClassItem>("/classes", { body });
    },
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["classes"] });
      void qc.invalidateQueries({ queryKey: ["class"] });
      toast(t("profile.saved"));
      onClose();
      if (!cls && r) nav(`/learn/classes/${(r as ClassItem).id}`);
    },
  });
  return (
    <Modal wide title={cls ? t("class.edit") : t("class.create")} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button><button className="btn btn-primary" form="class-f" disabled={!f.name_la || m.isPending}>{m.isPending ? t("act.saving") : t("act.save")}</button></>}>
      <form id="class-f" className="form-grid" onSubmit={(e) => (e.preventDefault(), m.mutate())}>
        {m.isError && <div className="full"><Alert>{errText(m.error)}</Alert></div>}
        <TextInput label={`${t("class.name")} (ລາວ)`} value={f.name_la} onChange={set("name_la")} required autoFocus lang="lo" />
        <TextInput label={`${t("class.name")} (English)`} value={f.name_en} onChange={set("name_en")} lang="en" />
        <div className="field full">
          <label htmlFor="cd-la">{t("class.description")} (ລາວ)</label>
          <textarea id="cd-la" className="textarea" style={{ minHeight: 80 }} value={f.description_la} onChange={set("description_la")} lang="lo" />
        </div>
        <TextInput label={t("class.year")} placeholder="2026–2027" value={f.academic_year} onChange={set("academic_year")} />
        <div className="field">
          <label htmlFor="c-track">{t("class.track")}</label>
          <select id="c-track" className="select" value={f.track} onChange={set("track")}>
            <option value="">–</option>
            {site.data?.tracks.map((tr) => <option key={tr.id} value={tr.id}>{L(tr, "name")}</option>)}
          </select>
        </div>
        <div className="field full">
          <span className="label">{t("class.color")}</span>
          <div className="row" role="radiogroup" aria-label={t("class.color")}>
            {COLORS.map((c) => (
              <button type="button" key={c} role="radio" aria-checked={f.color === c} aria-label={c} onClick={() => setF((x) => ({ ...x, color: c }))}
                style={{ width: 36, height: 36, borderRadius: "50%", background: c, border: f.color === c ? "3px solid var(--text)" : "3px solid transparent", outline: "2px solid var(--panel)", outlineOffset: -5, cursor: "pointer" }} />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function ClassesPage() {
  const { can } = useAuth();
  const [archived, setArchived] = useState(false);
  const [all, setAll] = useState(false);
  const q = useClasses(archived, all);
  return (
    <div className="page">
      <div className="page-title">
        <h1>{t("member.classes")}</h1>
        <JoinOrCreate />
      </div>
      <div className="chips">
        <button className="chip" aria-pressed={!archived && !all} onClick={() => (setArchived(false), setAll(false))}>{t("member.classes")}</button>
        <button className="chip" aria-pressed={archived} onClick={() => setArchived((a) => !a)}><Archive size={14} /> {t("class.showArchived")}</button>
        {can("class.manage_all") && <button className="chip" aria-pressed={all} onClick={() => setAll((a) => !a)}>{t("class.all")}</button>}
      </div>
      {q.isLoading ? <Loading rows={2} /> : !q.data?.length ? <div className="panel"><Empty text={`${t("dash.noClasses")} ${t("dash.joinHint")}`} /></div> : <div className="grid grid-3">{q.data.map((c) => <ClassCard key={c.id} c={c} />)}</div>}
    </div>
  );
}
