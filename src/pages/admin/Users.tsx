import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, KeyRound, Lock, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useAuth } from "../../auth/auth";
import { Alert, errText, TextInput } from "../../components/form";
import { Avatar, Empty, Loading, Modal, Pager, toast } from "../../components/ui";
import { useFileDrop } from "../../components/upload";
import { fmtDate, L, t } from "../../i18n";
import { api, ApiError } from "../../lib/api";
import { useSite } from "../../lib/site";

export interface AdminUser {
  id: string;
  login_id: string | null;
  email: string | null;
  email_verified: boolean;
  name_la: string;
  name_en: string;
  status: "active" | "inactive";
  track: string | null;
  cohort: string | null;
  phone: string | null;
  photo_key: string | null;
  pending_setup: boolean;
  storage_quota_bytes: number | null;
  last_login_at: string | null;
  created_at: string;
  locked: boolean;
  roles: string[];
}
export interface Role { id: string; key: string; name_la: string; name_en: string; builtin: boolean; permissions: string[]; users: number }

export const useRoles = () => useQuery({ queryKey: ["roles"], queryFn: () => api<Role[]>("/admin/roles") });
const newPin = () => String(Math.floor(100000 + Math.random() * 900000));

export function UsersPage() {
  const qc = useQueryClient();
  const site = useSite();
  const roles = useRoles();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [edit, setEdit] = useState<AdminUser | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const qs = new URLSearchParams({ page: String(page), limit: "25", ...(q ? { q } : {}), ...(role ? { role } : {}) });
  const list = useQuery({ queryKey: ["admin-users", qs.toString()], queryFn: () => api<{ items: AdminUser[]; total: number }>(`/admin/users?${qs}`), placeholderData: keepPreviousData });
  const roleName = (k: string) => L(roles.data?.find((r) => r.key === k), "name") || k;
  const track = (id: string | null) => (id ? L(site.data?.tracks.find((x) => x.id === id), "name") || id : "");
  return (
    <div className="page">
      <div className="page-title">
        <div><h1>{t("admin.users")}</h1>{list.data && <p className="sub">{t("users.total", { n: list.data.total })}</p>}</div>
        <div className="row">
          <button className="btn btn-outline" onClick={() => setImporting(true)}><FileSpreadsheet size={18} /> {t("users.import")}</button>
          <button className="btn btn-primary" onClick={() => setEdit("new")}><Plus size={18} /> {t("users.new")}</button>
        </div>
      </div>
      <div className="toolbar">
        <input className="input" style={{ maxWidth: 320 }} placeholder={t("users.search")} aria-label={t("users.search")} value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
        <select className="select" style={{ width: "auto" }} value={role} onChange={(e) => (setRole(e.target.value), setPage(1))} aria-label={t("users.roles")}>
          <option value="">{t("users.allRoles")}</option>
          {roles.data?.map((r) => <option key={r.id} value={r.key}>{L(r, "name")}</option>)}
        </select>
      </div>
      {list.isLoading ? <Loading rows={4} height={56} /> : !list.data?.items.length ? <div className="panel"><Empty /></div> : (
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>{t("content.name")}</th><th>{t("users.loginId")}</th><th>{t("users.roles")}</th><th>{t("content.group")}</th><th>{t("users.status")}</th><th>{t("users.lastLogin")}</th><th /></tr></thead>
            <tbody>
              {list.data.items.map((u) => (
                <tr key={u.id} style={u.status === "inactive" ? { opacity: 0.6 } : undefined}>
                  <td><div className="row"><Avatar name={L(u, "name") || u.login_id || "?"} photo={u.photo_key} size={36} /><div><b>{L(u, "name") || "–"}</b><div className="muted" style={{ fontSize: 12 }}>{u.email}</div></div></div></td>
                  <td style={{ fontFamily: "monospace" }}>{u.login_id}</td>
                  <td>{u.roles.map((r) => <span key={r} className={`badge${r === "admin" ? " gold" : ""}`} style={{ marginRight: 4 }}>{roleName(r)}</span>)}</td>
                  <td style={{ fontSize: 13 }}>{track(u.track)}{u.cohort && <span className="muted"> · {u.cohort}</span>}</td>
                  <td>
                    {u.status === "inactive" ? <span className="status-pill none">{t("users.inactive")}</span>
                      : u.locked ? <span className="status-pill absent"><Lock size={12} /> {t("users.locked")}</span>
                      : u.pending_setup ? <span className="status-pill late">{t("users.pending")}</span>
                      : <span className="status-pill present">{t("users.active")}</span>}
                  </td>
                  <td style={{ fontSize: 13, whiteSpace: "nowrap" }}>{u.last_login_at ? fmtDate(u.last_login_at, { withTime: true }) : <span className="muted">{t("users.never")}</span>}</td>
                  <td><button className="icon-btn" aria-label={t("users.edit")} title={t("users.edit")} onClick={() => setEdit(u)}><Pencil size={17} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data && <Pager page={page} total={list.data.total} limit={25} onPage={setPage} />}
      {edit && <UserModal user={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
      {importing && <ImportModal onClose={() => (setImporting(false), void qc.invalidateQueries({ queryKey: ["admin-users"] }))} />}
    </div>
  );
}

function UserModal({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { me } = useAuth();
  const site = useSite();
  const roles = useRoles();
  const [f, setF] = useState({
    login_id: user?.login_id ?? "", email: user?.email ?? "", name_la: user?.name_la ?? "", name_en: user?.name_en ?? "",
    roles: user?.roles ?? ["student"], track: user?.track ?? "", cohort: user?.cohort ?? "", phone: user?.phone ?? "",
    status: user?.status ?? "active", quota: user?.storage_quota_bytes != null ? String(+(user.storage_quota_bytes / 1024 ** 3).toFixed(1)) : "", pin: user ? "" : newPin(),
  });
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const done = () => void qc.invalidateQueries({ queryKey: ["admin-users"] });
  const save = useMutation({
    mutationFn: () => {
      const base = { login_id: f.login_id || null, email: f.email || null, name_la: f.name_la, name_en: f.name_en, roles: f.roles, track: f.track || null, cohort: f.cohort || null, phone: f.phone || null };
      return user ? api(`/admin/users/${user.id}`, { method: "PUT", body: { ...base, status: f.status, storage_quota_gb: f.quota === "" ? null : Number(f.quota) } }) : api("/admin/users", { body: { ...base, pin: f.pin || null } });
    },
    onSuccess: () => (done(), toast(user ? t("profile.saved") : t("users.created", { pin: f.pin })), onClose()),
  });
  const reset = useMutation({ mutationFn: (pin: string) => api(`/admin/users/${user!.id}/reset-pin`, { body: { pin } }).then(() => pin), onSuccess: (pin) => (done(), setPinMsg(pin)) });
  const del = useMutation({ mutationFn: () => api(`/admin/users/${user!.id}`, { method: "DELETE" }), onSuccess: () => (done(), onClose()) });
  const toggleRole = (k: string) => setF((x) => ({ ...x, roles: x.roles.includes(k) ? x.roles.filter((r) => r !== k) : [...x.roles, k] }));
  const err = save.error ?? reset.error ?? del.error;
  return (
    <Modal wide title={user ? t("users.edit") : t("users.new")} onClose={onClose}
      footer={<>
        {user && user.id !== me?.id && <button className="btn btn-ghost" style={{ color: "var(--danger)", marginRight: "auto" }} onClick={() => window.confirm(t("users.confirmDelete")) && del.mutate()}><Trash2 size={16} /> {t("users.delete")}</button>}
        <button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button>
        <button className="btn btn-primary" form="user-f" disabled={save.isPending || !f.roles.length || (!f.login_id && !f.email)}>{save.isPending ? t("act.saving") : t("act.save")}</button>
      </>}>
      <form id="user-f" className="form-grid" onSubmit={(e) => (e.preventDefault(), save.mutate())}>
        {err && <div className="full"><Alert>{errText(err)}</Alert></div>}
        {pinMsg && <div className="full"><Alert tone="good">{t("users.pinSet", { pin: pinMsg })} · {t("users.pinOnce")}</Alert></div>}
        <TextInput label={t("profile.nameLa")} value={f.name_la} onChange={(e) => setF({ ...f, name_la: e.target.value })} lang="lo" autoFocus />
        <TextInput label={t("profile.nameEn")} value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} lang="en" />
        <TextInput label={t("users.loginId")} value={f.login_id} onChange={(e) => setF({ ...f, login_id: e.target.value.toLowerCase() })} placeholder="s2026001" style={{ fontFamily: "monospace" }} />
        <TextInput label={t("profile.email")} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        {!user && (
          <div className="field">
            <label htmlFor="pin">{t("users.pin")}</label>
            <div className="row"><input id="pin" className="input" value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value })} style={{ fontFamily: "monospace", letterSpacing: 2 }} /><button type="button" className="btn btn-outline btn-sm" onClick={() => setF({ ...f, pin: newPin() })}>{t("users.generate")}</button></div>
            <span className="hint">{t("users.pinHint")}</span>
          </div>
        )}
        <TextInput label={t("profile.phone")} type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <div className="field full">
          <span className="label">{t("users.roles")}</span>
          <div className="chips" style={{ marginBottom: 0 }}>{roles.data?.map((r) => <button type="button" key={r.id} className="chip" aria-pressed={f.roles.includes(r.key)} onClick={() => toggleRole(r.key)}>{L(r, "name")}</button>)}</div>
        </div>
        <div className="field">
          <label htmlFor="u-track">{t("content.group")}</label>
          <select id="u-track" className="select" value={f.track} onChange={(e) => setF({ ...f, track: e.target.value })}>
            <option value="">–</option>
            {site.data?.tracks.map((x) => <option key={x.id} value={x.id}>{L(x, "name")}</option>)}
          </select>
        </div>
        <TextInput label={t("content.cohort")} value={f.cohort} onChange={(e) => setF({ ...f, cohort: e.target.value })} placeholder="2026" />
        {user && (
          <>
            <div className="field">
              <label htmlFor="u-st">{t("users.status")}</label>
              <select id="u-st" className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as "active" | "inactive" })}>
                <option value="active">{t("users.active")}</option>
                <option value="inactive">{t("users.inactive")}</option>
              </select>
            </div>
            <TextInput label={t("users.quota")} hint={t("users.quotaHint")} type="number" min={0} step={0.5} value={f.quota} onChange={(e) => setF({ ...f, quota: e.target.value })} />
            <div className="full panel" style={{ background: "var(--panel-2)", padding: 16 }}>
              <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                <div><b className="row" style={{ gap: 6 }}><KeyRound size={16} /> {t("users.resetPin")}</b><span className="muted" style={{ fontSize: 13 }}>{t("users.resetPinHint")}</span></div>
                <button type="button" className="btn btn-outline btn-sm" disabled={reset.isPending} onClick={() => reset.mutate(newPin())}>{t("users.resetPin")}</button>
              </div>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}

const COLS = ["login_id", "name_la", "name_en", "email", "pin", "role", "track", "cohort", "phone"] as const;

function ImportModal({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const template = async () => {
    const { default: ExcelJS } = await import("exceljs");
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("users");
    ws.addRow([...COLS]).font = { bold: true };
    ws.addRow(["s2026001", "ສົມສັກ ໄຊຍະວົງ", "Somsack Xayavong", "", "123456", "student", "intern-1", "2026", ""]);
    ws.addRow(["t.keo", "ດຣ. ແກ້ວ ພົມມະ", "Dr. Keo Phomma", "keo@example.com", "654321", "teacher", "", "", "020 5555 1234"]);
    COLS.forEach((_, i) => (ws.getColumn(i + 1).width = 18));
    const buf = await wb.xlsx.writeBuffer();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([buf]));
    a.download = "users-template.xlsx";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const read = async (file?: File) => {
    if (!file) return;
    setErrors([]);
    setMsg(null);
    const { default: ExcelJS } = await import("exceljs");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets[0];
    if (!ws) return setRows([]);
    const head = (ws.getRow(1).values as unknown[]).map((v) => String(v ?? "").trim().toLowerCase());
    const out: Record<string, unknown>[] = [];
    ws.eachRow((row, n) => {
      if (n === 1) return;
      const r: Record<string, unknown> = {};
      head.forEach((h, i) => {
        if (!h) return;
        const v = row.getCell(i).text.trim();
        if (v) r[h] = v;
      });
      if (!Object.keys(r).length) return;
      out.push({ login_id: r.login_id ?? null, name_la: r.name_la ?? "", name_en: r.name_en ?? "", email: r.email ?? null, pin: r.pin ?? null, roles: [String(r.role ?? "student")], track: r.track ?? null, cohort: r.cohort ?? null, phone: r.phone ?? null });
    });
    setRows(out);
  };
  const sheetDrop = useFileDrop(([file]) => {
    if (!file?.name.toLowerCase().endsWith(".xlsx")) return toast(t("upload.notSheet"), true);
    void read(file);
  });
  const imp = useMutation({
    mutationFn: () => api<{ imported: number }>("/admin/users/import", { body: { rows } }),
    onSuccess: (r) => (setMsg(t("users.imported", { n: r.imported })), setRows(null)),
    onError: (e) => setErrors(e instanceof ApiError && Array.isArray(e.details) ? (e.details as { row: number; message: string }[]) : [{ row: 0, message: errText(e) }]),
  });
  return (
    <Modal wide title={t("users.import")} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("common.close")}</button>{rows && rows.length > 0 && <button className="btn btn-primary" disabled={imp.isPending} onClick={() => imp.mutate()}><Upload size={16} /> {t("users.importNow", { n: rows.length })}</button>}</>}>
      <div className="stack">
        <p className="muted" style={{ margin: 0 }}>{t("users.importHint")}</p>
        <div className={`row drop-zone${sheetDrop.over ? " drop-on" : ""}`} style={{ flexWrap: "wrap" }} {...sheetDrop.bind}>
          <button className="btn btn-outline" onClick={() => void template()}><Download size={18} /> {t("users.template")}</button>
          <button className="btn btn-primary" onClick={() => ref.current?.click()}><FileSpreadsheet size={18} /> {t("users.chooseSheet")}</button>
          <input ref={ref} type="file" hidden accept=".xlsx" onChange={(e) => void read(e.target.files?.[0])} />
          <small className="muted">{t("upload.dropFile")}</small>
        </div>
        {msg && <Alert tone="good">{msg}</Alert>}
        {rows && rows.length === 0 && <Alert tone="warn">{t("users.noRows")}</Alert>}
        {errors.length > 0 && <Alert>{errors.map((e) => <div key={e.row}>{e.row ? `${t("users.row", { n: e.row })}: ` : ""}{e.message}</div>)}</Alert>}
        {rows && rows.length > 0 && (
          <>
            <b>{t("users.rowsFound", { n: rows.length })}</b>
            <div className="table-wrap" style={{ maxHeight: 280, overflow: "auto" }}>
              <table className="t"><thead><tr><th>#</th><th>{t("users.loginId")}</th><th>{t("content.name")}</th><th>{t("profile.email")}</th><th>{t("users.roles")}</th><th>{t("content.group")}</th></tr></thead>
                <tbody>{rows.map((r, i) => <tr key={i}><td className="muted">{i + 2}</td><td>{String(r.login_id ?? "")}</td><td>{String(r.name_la || r.name_en)}</td><td>{String(r.email ?? "")}</td><td>{(r.roles as string[]).join(", ")}</td><td>{String(r.track ?? "")}</td></tr>)}</tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
