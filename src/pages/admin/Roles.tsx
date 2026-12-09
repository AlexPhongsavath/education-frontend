import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Shield, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, errText } from "../../components/form";
import { Loading, toast } from "../../components/ui";
import { L, t, type Key } from "../../i18n";
import { api } from "../../lib/api";
import { MODULES } from "./Content";
import { useRoles, type Role } from "./Users";

interface Perms { modules: string[]; actions: string[]; other: string[] }

export function RolesPage() {
  const roles = useRoles();
  const perms = useQuery({ queryKey: ["perm-list"], queryFn: () => api<Perms>("/admin/permissions") });
  const [sel, setSel] = useState<string | "new" | null>(null);
  useEffect(() => {
    if (!sel && roles.data?.length) setSel(roles.data[0]!.id);
  }, [roles.data, sel]);
  if (roles.isLoading || perms.isLoading) return <div className="page"><Loading rows={3} /></div>;
  const role = sel === "new" ? null : roles.data?.find((r) => r.id === sel) ?? null;
  return (
    <div className="page">
      <div className="page-title"><h1>{t("admin.roles")}</h1><button className="btn btn-primary" onClick={() => setSel("new")}><Plus size={18} /> {t("roles.new")}</button></div>
      <div className="two-col" style={{ gridTemplateColumns: "260px minmax(0,1fr)" }}>
        <nav className="panel" style={{ padding: 8 }}>
          {roles.data?.map((r) => (
            <button key={r.id} className={`role-item${sel === r.id ? " on" : ""}`} onClick={() => setSel(r.id)}>
              <Shield size={18} />
              <span style={{ flex: 1, textAlign: "left" }}><b>{L(r, "name")}</b><small>{t("roles.users", { n: r.users })}{r.builtin && ` · ${t("roles.builtin")}`}</small></span>
            </button>
          ))}
        </nav>
        {perms.data && (sel === "new" || role) && <RoleEditor key={sel ?? ""} role={role} perms={perms.data} onSaved={(id) => setSel(id)} />}
      </div>
    </div>
  );
}

function RoleEditor({ role, perms, onSaved }: { role: Role | null; perms: Perms; onSaved: (id: string | null) => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState({ la: role?.name_la ?? "", en: role?.name_en ?? "" });
  const [set, setSet] = useState<Set<string>>(new Set(role?.permissions ?? ["class.join"]));
  const all = set.has("*");
  const isAdmin = role?.key === "admin";
  const has = (p: string) => all || set.has(p);
  const toggle = (p: string) => setSet((s) => { const n = new Set(s); n.delete("*"); if (n.has(p)) n.delete(p); else n.add(p); return n; });
  const toggleRow = (m: string) => {
    const keys = perms.actions.map((a) => `${m}.${a}`);
    const on = keys.every(has);
    setSet((s) => { const n = new Set(s); n.delete("*"); keys.forEach((k) => (on ? n.delete(k) : n.add(k))); return n; });
  };
  const done = () => void qc.invalidateQueries({ queryKey: ["roles"] });
  const save = useMutation({
    mutationFn: () => {
      const body = { name_la: name.la, name_en: name.en, permissions: isAdmin ? ["*"] : [...set] };
      return role ? api(`/admin/roles/${role.id}`, { method: "PUT", body }).then(() => role.id) : api<{ id: string }>("/admin/roles", { body }).then((r) => r.id);
    },
    onSuccess: (id) => (done(), toast(t("profile.saved")), onSaved(id)),
  });
  const del = useMutation({ mutationFn: () => api(`/admin/roles/${role!.id}`, { method: "DELETE" }), onSuccess: () => (done(), onSaved(null)) });
  const modName = (m: string) => { const d = MODULES.find((x) => x.id === m); return d ? t(d.key) : m; };
  return (
    <section className="panel">
      <div className="form-grid" style={{ marginBottom: 20 }}>
        {(save.error || del.error) && <div className="full"><Alert>{errText(save.error ?? del.error)}</Alert></div>}
        <div className="field"><label htmlFor="rn-la">{t("roles.name")}<span className="lang-tag">ລາວ</span></label><input id="rn-la" className="input" value={name.la} onChange={(e) => setName({ ...name, la: e.target.value })} /></div>
        <div className="field"><label htmlFor="rn-en">{t("roles.name")}<span className="lang-tag">EN</span></label><input id="rn-en" className="input" value={name.en} onChange={(e) => setName({ ...name, en: e.target.value })} /></div>
      </div>
      {isAdmin && <Alert tone="info">{t("roles.adminAll")}</Alert>}
      <fieldset disabled={isAdmin} style={{ border: 0, padding: 0, margin: 0 }}>
        <h3 style={{ fontSize: 16, margin: "16px 0 8px" }}>{t("roles.contentPerms")}</h3>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>{t("roles.section")}</th>{perms.actions.map((a) => <th key={a} className="c">{t(`perm.${a}` as Key)}</th>)}<th className="c">✓</th></tr></thead>
            <tbody>
              {perms.modules.map((m) => (
                <tr key={m}>
                  <td><b>{modName(m)}</b></td>
                  {perms.actions.map((a) => <td key={a} className="c"><input type="checkbox" className="cb" checked={has(`${m}.${a}`)} onChange={() => toggle(`${m}.${a}`)} aria-label={`${modName(m)} – ${t(`perm.${a}` as Key)}`} /></td>)}
                  <td className="c"><button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 28 }} onClick={() => toggleRow(m)}>{perms.actions.every((a) => has(`${m}.${a}`)) ? "–" : "+"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 style={{ fontSize: 16, margin: "20px 0 8px" }}>{t("roles.otherPerms")}</h3>
        <div className="perm-grid">
          {perms.other.map((p) => (
            <label key={p} className="toggle perm"><input type="checkbox" checked={has(p)} onChange={() => toggle(p)} /> <span>{t(`perm.${p}` as Key)}<small>{p}</small></span></label>
          ))}
        </div>
      </fieldset>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 20, borderTop: "1px solid var(--line)", paddingTop: 16 }}>
        {role && !role.builtin && <button className="btn btn-ghost" style={{ color: "var(--danger)", marginRight: "auto" }} onClick={() => window.confirm(`${t("roles.delete")}?`) && del.mutate()}><Trash2 size={16} /> {t("roles.delete")}</button>}
        <button className="btn btn-primary" disabled={!name.la || !name.en || save.isPending} onClick={() => save.mutate()}>{save.isPending ? t("act.saving") : t("act.save")}</button>
      </div>
    </section>
  );
}
