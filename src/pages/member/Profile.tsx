import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, CheckCircle2, LogOut, Mail, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";
import { useAuth } from "../../auth/auth";
import { Alert, errText, PasswordInput, TextInput } from "../../components/form";
import { Avatar, Modal, toast } from "../../components/ui";
import { L, t } from "../../i18n";
import { api, setToken } from "../../lib/api";
import { uploadFile } from "../../lib/classroom";
import { useFileDrop } from "../../components/upload";
import { useSite } from "../../lib/site";
import type { Me } from "../../lib/types";

export function ProfilePage() {
  const { me, refresh, signOut } = useAuth();
  const site = useSite();
  const qc = useQueryClient();
  const [f, setF] = useState({ name_la: me?.name_la ?? "", name_en: me?.name_en ?? "", phone: me?.phone ?? "" });
  const [photo, setPhoto] = useState<string | null>(me?.photo_key ?? null);
  const [pw, setPw] = useState({ current: "", password: "", confirm: "" });
  const [emailOpen, setEmailOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoDrop = useFileDrop(([file]) => void onPhoto(file), { images: true, paste: true, disabled: photoBusy });
  const save = useMutation({ mutationFn: () => api("/me", { method: "PUT", body: { ...f, phone: f.phone || null, photo_key: photo } }), onSuccess: () => (void refresh(), toast(t("profile.saved"))), onError: (e) => toast(errText(e), true) });
  const pass = useMutation({
    mutationFn: () => {
      if (pw.password !== pw.confirm) throw new Error(t("forgot.mismatch"));
      return api<{ token: string; user: Me }>("/me/password", { body: { current: pw.current, password: pw.password } });
    },
    onSuccess: (r) => (setToken(r.token), qc.setQueryData(["me"], r.user), setPw({ current: "", password: "", confirm: "" }), toast(t("profile.saved"))),
  });
  const all = useMutation({ mutationFn: () => api("/me/logout-all", { method: "POST" }), onSuccess: signOut });
  if (!me) return null;
  const track = site.data?.tracks.find((x) => x.id === me.track);
  const onPhoto = async (file?: File) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const info = await uploadFile(file, { visibility: "members" });
      setPhoto(info.id);
    } catch (e) {
      toast(e instanceof Error ? e.message : errText(e), true);
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="page" style={{ maxWidth: 880 }}>
      <div className="page-title"><h1>{t("profile.title")}</h1></div>
      <div className="stack">
        <section className="panel">
          <div className="row" style={{ gap: 20, marginBottom: 20, flexWrap: "wrap" }}>
            <div
              className={`avatar-drop${photoDrop.over ? " drop-on" : ""}${photoBusy ? " busy" : ""}`}
              tabIndex={0}
              aria-label={`${t("profile.changePhoto")}: ${t("upload.hint")}`}
              title={t("upload.hint")}
              {...photoDrop.bind}
            >
              <Avatar name={L(me, "name")} photo={photo} size={96} />
              <button className="icon-btn" onClick={() => fileRef.current?.click()} aria-label={t("profile.changePhoto")} style={{ position: "absolute", right: -4, bottom: -4, background: "var(--primary)", color: "var(--on-primary)", borderRadius: "50%", width: 36, height: 36 }}><Camera size={18} /></button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onPhoto(e.target.files?.[0])} />
            </div>
            <div>
              <h2 style={{ fontSize: 22 }}>{L(me, "name") || me.login_id}</h2>
              <div className="row muted" style={{ fontSize: 14, flexWrap: "wrap" }}>
                {me.login_id && <span>{t("profile.id")}: <b>{me.login_id}</b></span>}
                {track && <span className="badge">{L(track, "name")}</span>}
                {me.cohort && <span className="badge gold">{me.cohort}</span>}
                {me.roles.map((r) => <span key={r} className="badge muted">{r}</span>)}
              </div>
            </div>
          </div>
          <form className="form-grid" onSubmit={(e) => (e.preventDefault(), save.mutate())}>
            <TextInput label={t("profile.nameLa")} value={f.name_la} onChange={(e) => setF({ ...f, name_la: e.target.value })} lang="lo" />
            <TextInput label={t("profile.nameEn")} value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} lang="en" />
            <TextInput label={t("profile.phone")} type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <div className="field">
              <span className="label">{t("profile.email")}</span>
              <div className="row" style={{ minHeight: 48 }}>
                <Mail size={18} className="muted" /> <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>{me.email}</span>
                {me.email_verified && <span className="badge good"><CheckCircle2 size={12} /> {t("profile.verified")}</span>}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEmailOpen(true)}>{t("profile.changeEmail")}</button>
              </div>
            </div>
            <div className="full"><button className="btn btn-primary" disabled={save.isPending}>{save.isPending ? t("act.saving") : t("act.save")}</button></div>
          </form>
        </section>

        <section className="panel">
          <h2 className="row"><ShieldCheck size={20} /> {t("profile.password")}</h2>
          <form className="form-grid" onSubmit={(e) => (e.preventDefault(), pass.mutate())}>
            {pass.isError && <div className="full"><Alert>{pass.error instanceof Error && !(pass.error as { status?: number }).status ? pass.error.message : errText(pass.error)}</Alert></div>}
            <div className="full" style={{ maxWidth: 420 }}><PasswordInput label={t("profile.currentPassword")} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" required /></div>
            <PasswordInput label={t("forgot.newPassword")} hint={t("setup.passwordHint")} value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} autoComplete="new-password" minLength={6} required />
            <PasswordInput label={t("forgot.confirm")} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" required />
            <div className="full"><button className="btn btn-outline" disabled={pass.isPending}>{t("profile.changePassword")}</button></div>
          </form>
        </section>

        <section className="panel row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <div><b>{t("profile.logoutAll")}</b><p className="muted" style={{ margin: 0, fontSize: 14 }}>{t("profile.logoutAllHint")}</p></div>
          <button className="btn btn-outline" style={{ color: "var(--danger)" }} onClick={() => window.confirm(`${t("profile.logoutAll")}?`) && all.mutate()}><LogOut size={18} /> {t("profile.logoutAll")}</button>
        </section>
      </div>
      {emailOpen && <EmailModal onClose={() => setEmailOpen(false)} onDone={() => (void refresh(), setEmailOpen(false), toast(t("profile.saved")))} />}
    </div>
  );
}

function EmailModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const send = useMutation({ mutationFn: () => api("/me/email", { body: { email } }), onSuccess: () => setSent(true) });
  const verify = useMutation({ mutationFn: () => api("/me/email/verify", { body: { code } }), onSuccess: onDone });
  const err = send.error ?? verify.error;
  return (
    <Modal title={t("profile.changeEmail")} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>{t("act.cancel")}</button>{sent ? <button className="btn btn-primary" onClick={() => verify.mutate()} disabled={code.length < 6 || verify.isPending}>{t("act.confirm")}</button> : <button className="btn btn-primary" onClick={() => send.mutate()} disabled={!email || send.isPending}>{t("forgot.send")}</button>}</>}>
      <div className="stack">
        {err && <Alert>{errText(err)}</Alert>}
        {sent ? (
          <>
            <Alert tone="info">{t("forgot.codeSent", { email })}</Alert>
            <TextInput label={t("forgot.code")} className="input code-input" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} autoFocus />
          </>
        ) : (
          <TextInput label={t("profile.email")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} hint={t("setup.emailHint")} autoFocus />
        )}
      </div>
    </Modal>
  );
}
