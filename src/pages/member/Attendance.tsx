import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Expand, MapPin, Minimize, Pencil, Play, QrCode, Square } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Alert, errText, TextInput } from "../../components/form";
import { Avatar, Empty, ErrorState, Loading, Modal, toast } from "../../components/ui";
import { fmtDate, fmtTime, L, t, type Key } from "../../i18n";
import { api } from "../../lib/api";
import { isTeacherRole, type AttRecord, type AttSession, type AttStatus, type ClassItem } from "../../lib/classroom";
import { exportAttendance, type Report } from "./attendanceExport";

export const STATUS_KEY: Record<AttStatus, Key> = { present: "att.present", late: "att.late", absent: "att.absent", excused: "att.excused" };
export function StatusPill({ s }: { s: AttStatus | null | undefined }) {
  return <span className={`status-pill ${s ?? "none"}`}>{s ? t(STATUS_KEY[s]) : t("att.notYet")}</span>;
}

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const atToday = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  const d = new Date();
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d.getTime();
};

export function AttendanceTab({ c }: { c: ClassItem }) {
  const teacher = isTeacherRole(c.role);
  const q = useQuery({ queryKey: ["att-sessions", c.id], queryFn: () => api<AttSession[]>(`/classes/${c.id}/attendance`), refetchInterval: 15_000 });
  const [start, setStart] = useState(false);
  const [exporting, setExporting] = useState(false);
  if (q.isLoading) return <Loading rows={2} height={72} />;
  if (q.isError) return <ErrorState onRetry={() => void q.refetch()} />;
  const list = q.data ?? [];
  const open = list.find((s) => s.open);

  if (!teacher) {
    const closed = list.filter((s) => !s.open);
    const attended = closed.filter((s) => s.my_status && s.my_status !== "absent").length;
    return (
      <div style={{ maxWidth: 760 }}>
        {open && (
          <div className="live-card" style={{ marginBottom: 20 }}>
            <span className="pulse" aria-hidden="true" />
            <div style={{ flex: 1 }}><b>{t("dash.openSessions")}</b><div className="muted" style={{ fontSize: 14 }}>{open.topic} · {t("att.cutoffAt", { time: fmtTime(open.cutoff_ms) })}</div></div>
            {open.my_status ? <StatusPill s={open.my_status} /> : <Link className="btn btn-primary" to="/learn/scan"><QrCode size={18} /> {t("dash.scanNow")}</Link>}
          </div>
        )}
        <div className="kpis" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
          <div className="kpi"><div className="lab">{t("att.rate")}</div><div className="val">{closed.length ? Math.round((attended / closed.length) * 100) : 0}%</div></div>
          <div className="kpi"><div className="lab">{t("att.late")}</div><div className="val">{closed.filter((s) => s.my_status === "late").length}</div></div>
          <div className="kpi"><div className="lab">{t("att.absent")}</div><div className="val">{closed.filter((s) => s.my_status === "absent").length}</div></div>
        </div>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>{t("att.date")}</th><th>{t("att.topic")}</th><th>{t("att.scanTime")}</th><th>{t("lesson.status")}</th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={4}><Empty text={t("att.noSessions")} /></td></tr>}
              {list.map((s) => <tr key={s.id}><td>{fmtDate(s.date)}</td><td>{s.topic || "–"}</td><td>{s.scanned_ms ? fmtTime(s.scanned_ms) : "–"}</td><td><StatusPill s={s.my_status} /></td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const doExport = async () => {
    setExporting(true);
    try {
      await exportAttendance(await api<Report>(`/classes/${c.id}/attendance/report`), L(c, "name"), c.name_en);
    } catch (e) {
      toast(errText(e), true);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="row" style={{ marginBottom: 20, flexWrap: "wrap" }}>
        {open ? (
          <Link className="btn btn-primary" to={`/learn/attendance/${open.id}`}><QrCode size={18} /> {t("dash.showQr")}</Link>
        ) : (
          <button className="btn btn-primary" onClick={() => setStart(true)}><Play size={18} /> {t("att.start")}</button>
        )}
        <button className="btn btn-outline" onClick={() => void doExport()} disabled={exporting || !list.length}><Download size={18} /> {t("att.exportExcel")}</button>
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>{t("att.date")}</th><th>{t("att.topic")}</th><th className="num">{t("att.present")}</th><th className="num">{t("att.late")}</th><th className="num">{t("att.absent")}</th><th className="num">{t("att.excused")}</th><th className="num">{t("att.rate")}</th><th /></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={8}><Empty text={t("att.noSessions")} /></td></tr>}
            {list.map((s) => {
              const k = s.counts!;
              const rate = k.students ? Math.round(((k.present + k.late + k.excused) / k.students) * 100) : 0;
              return (
                <tr key={s.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{fmtDate(s.date)}<br /><small className="muted">{fmtTime(s.started_ms)}</small></td>
                  <td>{s.topic || "–"} {s.open && <span className="badge danger" style={{ marginLeft: 6 }}>● {t("att.live")}</span>} {s.gps_on && <MapPin size={14} className="muted" aria-label="GPS" />}</td>
                  <td className="num">{k.present}</td><td className="num">{k.late}</td><td className="num">{s.open ? "–" : k.absent}</td><td className="num">{k.excused}</td>
                  <td className="num">{s.open ? "–" : `${rate}%`}</td>
                  <td><Link to={`/learn/attendance/${s.id}`} className="btn btn-ghost btn-sm">{s.open ? t("dash.showQr") : t("att.report")}</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {start && <StartModal c={c} onClose={() => setStart(false)} />}
    </div>
  );
}

function StartModal({ c, onClose }: { c: ClassItem; onClose: () => void }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const now = new Date();
  const [f, setF] = useState({ topic: "", cutoff: hhmm(new Date(now.getTime() + 15 * 60000)), end: hhmm(new Date(now.getTime() + 60 * 60000)), useEnd: true, gps: false, radius: "100" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    setErr(null);
    setBusy(true);
    try {
      let lat: number | null = null;
      let lng: number | null = null;
      if (f.gps) {
        const pos = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 15000 })).catch(() => null);
        if (!pos) throw new Error(t("att.locationNeeded"));
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      }
      const s = await api<AttSession>(`/classes/${c.id}/attendance`, { body: { topic: f.topic, date: today(), cutoff_ms: atToday(f.cutoff), end_ms: f.useEnd ? atToday(f.end) : null, gps_on: f.gps, lat, lng, radius_m: Number(f.radius) || 100 } });
      void qc.invalidateQueries({ queryKey: ["att-sessions", c.id] });
      nav(`/learn/attendance/${s.id}`);
    } catch (e) {
      setErr(e instanceof Error && !(e as { status?: number }).status ? e.message : errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={t("att.start")} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button><button className="btn btn-primary" form="att-f" disabled={busy}><QrCode size={18} /> {t("att.startBtn")}</button></>}>
      <form id="att-f" className="form-grid" onSubmit={(e) => (e.preventDefault(), void submit())}>
        {err && <div className="full"><Alert>{err}</Alert></div>}
        <div className="full"><TextInput label={t("att.topic")} value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} placeholder="Morning report / Ward round" autoFocus /></div>
        <TextInput label={t("att.cutoff")} hint={t("att.cutoffHint")} type="time" value={f.cutoff} onChange={(e) => setF({ ...f, cutoff: e.target.value })} required />
        <div className="field">
          <label className="toggle" style={{ minHeight: 22 }}><input type="checkbox" checked={f.useEnd} onChange={(e) => setF({ ...f, useEnd: e.target.checked })} /> {t("att.end")}</label>
          <input className="input" type="time" value={f.end} disabled={!f.useEnd} onChange={(e) => setF({ ...f, end: e.target.value })} aria-label={t("att.end")} />
          <span className="hint">{t("att.endHint")}</span>
        </div>
        <div className="full panel" style={{ padding: 16, background: "var(--panel-2)" }}>
          <label className="toggle"><input type="checkbox" checked={f.gps} onChange={(e) => setF({ ...f, gps: e.target.checked })} /> <MapPin size={16} /> {t("att.gps")}</label>
          <p className="muted" style={{ fontSize: 13, margin: "6px 0 0 32px" }}>{t("att.gpsHint")}</p>
          {f.gps && <div style={{ marginTop: 12, maxWidth: 220 }}><TextInput label={t("att.radius")} type="number" min={10} max={5000} value={f.radius} onChange={(e) => setF({ ...f, radius: e.target.value })} /></div>}
        </div>
      </form>
    </Modal>
  );
}

/** Teacher's live screen: rotating QR + live list; after the session, the record list with corrections. */
export function AttendanceLivePage() {
  const { sid = "" } = useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["att", sid], queryFn: () => api<{ session: AttSession; class: { id: string; name_la: string; name_en: string }; records?: AttRecord[] }>(`/attendance/${sid}`), refetchInterval: (qq) => (qq.state.data?.session.open ? 3000 : false) });
  const open = !!q.data?.session.open;
  const qr = useQuery({ queryKey: ["att-qr", sid], queryFn: () => api<{ code: string; refresh_in_ms: number }>(`/attendance/${sid}/qr`), enabled: open, refetchInterval: (qq) => Math.max(500, (qq.state.data?.refresh_in_ms ?? 2000) + 150) });
  const [full, setFull] = useState(false);
  const [edit, setEdit] = useState<AttRecord | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const end = useMutation({ mutationFn: () => api(`/attendance/${sid}/end`, { method: "POST" }), onSuccess: () => (void qc.invalidateQueries({ queryKey: ["att", sid] }), setFull(false)) });
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [full]);

  if (q.isLoading) return <div className="page"><Loading rows={2} height={300} /></div>;
  if (q.isError || !q.data) return <div className="page"><ErrorState onRetry={() => void q.refetch()} /></div>;
  const { session: s, records = [] } = q.data;
  const scanned = records.filter((r) => r.scanned_ms);
  const n = (st: AttStatus) => records.filter((r) => r.status === st).length;
  const link = qr.data ? `${location.origin}/learn/scan?t=${encodeURIComponent(qr.data.code)}` : "";
  const leftMs = qr.data ? Math.max(0, qr.data.refresh_in_ms - (now - qr.dataUpdatedAt)) : 0;
  const late = now > s.cutoff_ms;

  const qrBox = (
    <div className="qr-box">
      <h2>{L(q.data.class, "name")}</h2>
      <p style={{ margin: "4px 0 0", color: "#5c4a4c" }}>{s.topic} · {late ? <b style={{ color: "#a15c00" }}>{t("att.late")}</b> : t("att.cutoffAt", { time: fmtTime(s.cutoff_ms) })}{s.end_ms && <> · {t("att.endsAt", { time: fmtTime(s.end_ms) })}</>}</p>
      {link ? <QRCodeSVG value={link} size={512} level="M" marginSize={2} title={t("att.qrTitle")} /> : <div style={{ aspectRatio: 1, maxWidth: 440, margin: "16px auto" }} className="skeleton" />}
      <div className="qr-timer" aria-hidden="true"><span style={{ width: `${(leftMs / 10000) * 100}%` }} /></div>
      <p style={{ color: "#5c4a4c", fontSize: 14, marginTop: 12 }}>{t("att.qrHint")}</p>
    </div>
  );
  const stats = (
    <div className="big-stat">
      <div><b style={{ color: "var(--good)" }}>{n("present")}</b><span>{t("att.present")}</span></div>
      <div><b style={{ color: "var(--warn)" }}>{n("late")}</b><span>{t("att.late")}</span></div>
      <div><b>{records.length - scanned.length}</b><span>{s.open ? t("att.notYet") : t("att.absent")}</span></div>
    </div>
  );
  const liveList = (
    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {scanned.map((r) => (
        <li key={r.user_id} className="row" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
          <Avatar name={L(r, "name")} photo={r.photo_key} size={32} />
          <span style={{ flex: 1, minWidth: 0, fontSize: 14 }}><b>{L(r, "name")}</b><br /><small className="muted">{r.login_id} · {fmtTime(r.scanned_ms!)}{r.distance_m != null && ` · ${r.distance_m} m`}</small></span>
          <StatusPill s={r.status} />
        </li>
      ))}
    </ul>
  );

  if (full && s.open) {
    return (
      <div className="qr-full">
        {qrBox}
        <aside>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
            <b>{t("att.scanned", { n: scanned.length, total: records.length })}</b>
            <button className="btn btn-outline btn-sm" onClick={() => setFull(false)}><Minimize size={16} /> {t("att.exitFullscreen")}</button>
          </div>
          {stats}
          <div style={{ marginTop: 16 }}>{liveList}</div>
        </aside>
      </div>
    );
  }

  return (
    <div className="page">
      <Link to={`/learn/classes/${s.class_id}/attendance`} className="btn btn-ghost btn-sm" style={{ marginBottom: 12, paddingLeft: 8 }}>← {L(q.data.class, "name")}</Link>
      <div className="page-title">
        <div>
          <h1 className="row">{s.open && <span className="pulse" />} {s.topic || t("class.tab.attendance")}</h1>
          <p className="sub">{fmtDate(s.date, { month: "long" })} · {fmtTime(s.started_ms)}{s.closed_ms ? ` – ${fmtTime(s.closed_ms)}` : ""} · {t("att.cutoffAt", { time: fmtTime(s.cutoff_ms) })} {s.gps_on && <><MapPin size={14} style={{ verticalAlign: -2 }} /> GPS {s.radius_m} m</>}</p>
        </div>
        {s.open && (
          <div className="row">
            <button className="btn btn-outline" onClick={() => setFull(true)}><Expand size={18} /> {t("att.fullscreen")}</button>
            <button className="btn btn-danger" onClick={() => window.confirm(t("att.confirmEnd")) && end.mutate()}><Square size={16} /> {t("att.endNow")}</button>
          </div>
        )}
      </div>
      {s.open ? (
        <div className="qr-screen">
          {qrBox}
          <div className="panel">
            <h3>{t("att.scanned", { n: scanned.length, total: records.length })}</h3>
            {stats}
            <div style={{ marginTop: 16 }}>{scanned.length ? liveList : <p className="muted">{t("att.notYet")}…</p>}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="kpis">
            {(["present", "late", "absent", "excused"] as const).map((st) => <div key={st} className="kpi"><div className="lab"><StatusPill s={st} /></div><div className="val">{n(st)}</div></div>)}
          </div>
          <RecordTable records={records} onEdit={setEdit} />
        </>
      )}
      {s.open && records.length > scanned.length && (
        <details style={{ marginTop: 24 }}>
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>{t("att.notYet")} ({records.length - scanned.length})</summary>
          <div style={{ marginTop: 12 }}><RecordTable records={records.filter((r) => !r.scanned_ms)} onEdit={setEdit} /></div>
        </details>
      )}
      {edit && <EditRecord sid={sid} r={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function RecordTable({ records, onEdit }: { records: AttRecord[]; onEdit: (r: AttRecord) => void }) {
  return (
    <div className="table-wrap">
      <table className="t">
        <thead><tr><th>{t("progress.student")}</th><th>{t("profile.id")}</th><th>{t("att.scanTime")}</th><th>{t("lesson.status")}</th><th>{t("att.note")}</th><th /></tr></thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.user_id}>
              <td><div className="row"><Avatar name={L(r, "name")} photo={r.photo_key} size={32} /> <b>{L(r, "name")}</b></div></td>
              <td>{r.login_id}</td>
              <td>{r.scanned_ms ? fmtTime(r.scanned_ms) : "–"}</td>
              <td><StatusPill s={r.status} /></td>
              <td style={{ fontSize: 13 }}>{r.note}{r.edited_at && <><br /><small className="muted"><Pencil size={11} /> {t("att.edited", { name: L({ name_la: r.edited_by_la, name_en: r.edited_by_en }, "name") })}</small></>}</td>
              <td><button className="btn btn-ghost btn-sm" onClick={() => onEdit(r)}>{t("att.edit")}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EditRecord({ sid, r, onClose }: { sid: string; r: AttRecord; onClose: () => void }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<AttStatus>(r.status ?? "present");
  const [note, setNote] = useState(r.note ?? "");
  const m = useMutation({ mutationFn: () => api(`/attendance/${sid}/records/${r.user_id}`, { method: "PUT", body: { status, note: note || null } }), onSuccess: () => (void qc.invalidateQueries({ queryKey: ["att", sid] }), onClose()) });
  return (
    <Modal title={`${t("att.edit")}: ${L(r, "name")}`} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button><button className="btn btn-primary" onClick={() => m.mutate()} disabled={m.isPending}>{t("act.save")}</button></>}>
      <div className="stack">
        {m.isError && <Alert>{errText(m.error)}</Alert>}
        <div className="chips" role="radiogroup" style={{ marginBottom: 0 }}>
          {(["present", "late", "absent", "excused"] as const).map((st) => <button key={st} className="chip" role="radio" aria-checked={status === st} aria-pressed={status === st} onClick={() => setStatus(st)}>{t(STATUS_KEY[st])}</button>)}
        </div>
        <TextInput label={t("att.note")} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Sick leave, letter received…" />
      </div>
    </Modal>
  );
}

