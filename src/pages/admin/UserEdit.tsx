import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, KeyRound } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { EditorPage, EditorSection, LangLabel, leaveEditor, ReviewDialog, reviewProblem, useDraft, useLang, type ReviewField } from "../../components/editor";
import { errText, TextInput } from "../../components/form";
import { confirmDialog, ErrorState, Loading, notify } from "../../components/ui";
import { L, t } from "../../i18n";
import { api } from "../../lib/api";
import { useSite } from "../../lib/site";
import { useRoles, type AdminUser } from "./Users";

export const newPin = () => String(Math.floor(100000 + Math.random() * 900000));

/** /admin/users/new and /admin/users/:id/edit. */
export function UserEditPage() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ["admin-user", id], queryFn: () => api<AdminUser>(`/admin/users/${id}`), enabled: !!id });
  if (!id) return <UserEditor user={null} />;
  if (q.isLoading) return <div className="page"><Loading rows={2} /></div>;
  if (q.isError || !q.data) return <div className="page"><ErrorState onRetry={() => void q.refetch()} /></div>;
  return <UserEditor user={q.data} />;
}

function UserEditor({ user }: { user: AdminUser | null }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { me } = useAuth();
  const site = useSite();
  const roles = useRoles();
  // The PIN is never kept in the device draft.
  const [pin, setPin] = useState(() => (user ? "" : newPin()));
  const d = useDraft(user ? `user:${user.id}` : "user:new", {
    login_id: user?.login_id ?? "", email: user?.email ?? "", name_la: user?.name_la ?? "", name_en: user?.name_en ?? "",
    roles: user?.roles ?? ["student"], track: user?.track ?? "", cohort: user?.cohort ?? "", phone: user?.phone ?? "",
    status: user?.status ?? "active", quota: user?.storage_quota_bytes != null ? String(+(user.storage_quota_bytes / 1024 ** 3).toFixed(1)) : "",
  });
  const f = d.value;
  const saveDraft = () => d.setSavedAt(d.saveLocal());
  const { lang, switchTo, busy } = useLang(saveDraft);
  const [reviewing, setReviewing] = useState(false);
  const back = "/admin/users";
  const done = () => (void qc.invalidateQueries({ queryKey: ["admin-users"] }), void qc.invalidateQueries({ queryKey: ["admin-user"] }));

  const save = useMutation({
    mutationFn: () => {
      const base = { login_id: f.login_id || null, email: f.email || null, name_la: f.name_la, name_en: f.name_en, roles: f.roles, track: f.track || null, cohort: f.cohort || null, phone: f.phone || null };
      return user ? api(`/admin/users/${user.id}`, { method: "PUT", body: { ...base, status: f.status, storage_quota_gb: f.quota === "" ? null : Number(f.quota) } }) : api("/admin/users", { body: { ...base, pin: pin || null } });
    },
    onSuccess: () => (d.markSaved(), done(), setReviewing(false), notify(user ? t("ed.saved") : t("users.created", { pin }), false, { then: () => nav(back) })),
    onError: (e) => (setReviewing(false), notify(errText(e), true)),
  });
  const reset = useMutation({
    mutationFn: (p: string) => api(`/admin/users/${user!.id}/reset-pin`, { body: { pin: p } }).then(() => p),
    onSuccess: (p) => (done(), notify(`${t("users.pinSet", { pin: p })}\n${t("users.pinOnce")}`)),
    onError: (e) => notify(errText(e), true),
  });
  const del = useMutation({
    mutationFn: () => api(`/admin/users/${user!.id}`, { method: "DELETE" }),
    onSuccess: () => (d.clear(), done(), notify(t("ed.deleted"), false, { then: () => nav(back) })),
    onError: (e) => notify(errText(e), true),
  });
  const toggleRole = (k: string) => d.set("roles", f.roles.includes(k) ? f.roles.filter((r) => r !== k) : [...f.roles, k]);
  const fields: ReviewField[] = [{ label: t("content.name"), la: f.name_la, en: f.name_en, required: "either" }];
  const missingLogin = !f.login_id && !f.email;

  return (
    <>
      <EditorPage
        title={user ? t("users.edit") : t("users.new")}
        onBack={() => void leaveEditor(d.dirty, () => nav(back), false)}
        lang={lang} onSwitch={(l) => void switchTo(l)} langBusy={busy}
        missing={{ la: !f.name_la.trim(), en: !f.name_en.trim() }}
        status={d.savedAt ? t("ed.draftDevice", { time: d.savedAt }) : null}
        restoredAt={d.restoredAt} onDiscard={d.discard}
        onDelete={user && user.id !== me?.id ? () => void confirmDialog(t("users.confirmDelete"), { danger: true, proceed: t("users.delete") }).then((ok) => ok && del.mutate()) : undefined}
        deleteLabel={t("users.delete")}
        onSubmit={() => (missingLogin ? notify(`${t("users.loginId")} / ${t("profile.email")}?`, true) : !f.roles.length ? notify(`${t("users.roles")}?`, true) : setReviewing(true))}
        actions={<>
          <button type="button" className="btn btn-ghost" onClick={() => void leaveEditor(d.dirty, () => nav(back), false)}>{t("act.cancel")}</button>
          <button type="button" className="btn btn-outline" onClick={() => (saveDraft(), notify(t("ed.draftDeviceMsg")))}>{t("ed.saveDraft")}</button>
          <button type="submit" form="editor-form" className="btn btn-primary"><Check size={16} /> {t("act.save")}</button>
        </>}
      >
        <EditorSection title={t("ed.text")} hint={t("ed.textHint")}>
          <div className="full">
            <TextInput key={`n-${lang}`} label={<LangLabel text={t("content.name")} lang={lang} />} value={f[`name_${lang}`]} onChange={(e) => d.set(`name_${lang}`, e.target.value)} lang={lang === "la" ? "lo" : "en"} autoFocus={!user} />
          </div>
        </EditorSection>

        <EditorSection title={t("ed.details")} hint={t("ed.detailsHint")}>
          <TextInput label={t("users.loginId")} value={f.login_id} onChange={(e) => d.set("login_id", e.target.value.toLowerCase())} placeholder="s2026001" style={{ fontFamily: "monospace" }} autoCapitalize="none" />
          <TextInput label={t("profile.email")} type="email" value={f.email} onChange={(e) => d.set("email", e.target.value)} />
          {!user && (
            <div className="field">
              <label htmlFor="pin">{t("users.pin")}</label>
              <div className="row"><input id="pin" className="input" value={pin} onChange={(e) => setPin(e.target.value)} style={{ fontFamily: "monospace", letterSpacing: 2 }} inputMode="numeric" /><button type="button" className="btn btn-outline btn-sm" onClick={() => setPin(newPin())}>{t("users.generate")}</button></div>
              <span className="hint">{t("users.pinHint")}</span>
            </div>
          )}
          <TextInput label={t("profile.phone")} type="tel" value={f.phone} onChange={(e) => d.set("phone", e.target.value)} />
          <div className="field full">
            <span className="label">{t("users.roles")}</span>
            <div className="chips" style={{ marginBottom: 0 }}>{roles.data?.map((r) => <button type="button" key={r.id} className="chip" aria-pressed={f.roles.includes(r.key)} onClick={() => toggleRole(r.key)}>{L(r, "name")}</button>)}</div>
          </div>
          <div className="field">
            <label htmlFor="u-track">{t("content.group")}</label>
            <select id="u-track" className="select" value={f.track} onChange={(e) => d.set("track", e.target.value)}>
              <option value="">–</option>
              {site.data?.tracks.map((x) => <option key={x.id} value={x.id}>{L(x, "name")}</option>)}
            </select>
          </div>
          <TextInput label={t("content.cohort")} value={f.cohort} onChange={(e) => d.set("cohort", e.target.value)} placeholder="2026" />
          {user && (
            <>
              <div className="field">
                <label htmlFor="u-st">{t("users.status")}</label>
                <select id="u-st" className="select" value={f.status} onChange={(e) => d.set("status", e.target.value as "active" | "inactive")}>
                  <option value="active">{t("users.active")}</option>
                  <option value="inactive">{t("users.inactive")}</option>
                </select>
              </div>
              <TextInput label={t("users.quota")} hint={t("users.quotaHint")} type="number" min={0} step={0.5} value={f.quota} onChange={(e) => d.set("quota", e.target.value)} />
              <div className="full panel" style={{ background: "var(--panel-2)", padding: 16 }}>
                <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                  <div><b className="row" style={{ gap: 6 }}><KeyRound size={16} /> {t("users.resetPin")}</b><span className="muted" style={{ fontSize: 13 }}>{t("users.resetPinHint")}</span></div>
                  <button type="button" className="btn btn-outline btn-sm" disabled={reset.isPending}
                    onClick={() => void confirmDialog(`${t("users.resetPin")}?`, { proceed: t("users.resetPin") }).then((ok) => ok && reset.mutate(newPin()))}>{t("users.resetPin")}</button>
                </div>
              </div>
            </>
          )}
        </EditorSection>
      </EditorPage>
      {reviewing && (
        <ReviewDialog
          publishing={false}
          fields={fields}
          details={[
            { label: t("users.loginId"), value: f.login_id },
            { label: t("profile.email"), value: f.email },
            { label: t("users.roles"), value: f.roles.map((k) => L(roles.data?.find((r) => r.key === k), "name") || k).join(", ") },
            { label: t("content.group"), value: L(site.data?.tracks.find((x) => x.id === f.track), "name") },
          ]}
          publishLabel={t("act.save")}
          busy={save.isPending}
          onCancel={() => setReviewing(false)}
          onConfirm={() => (reviewProblem(fields) ? undefined : save.mutate())}
        />
      )}
    </>
  );
}
