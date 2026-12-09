import { ArrowLeft, BookOpen, Check, GraduationCap, IdCard, LogIn, QrCode, Users } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { Alert, errText, PasswordInput, TextInput } from "../../components/form";
import { Pattern } from "../../components/ui";
import { getLocale, L, setLocale, t } from "../../i18n";
import { BrandMark, ThemeToggle } from "../../layouts/PublicLayout";
import { api, ApiError } from "../../lib/api";
import { useSite } from "../../lib/site";
import { useSchoolTheme } from "../../lib/theme";
import type { Me } from "../../lib/types";

type Session = { token: string; user: Me };

export function AuthShell({ children }: { children: ReactNode }) {
  const site = useSite().data;
  useSchoolTheme(site?.theme);
  const s = site?.site;
  const loc = getLocale();
  return (
    <div className="auth">
      <aside className="auth-art">
        <Pattern id="auth" />
        <Link to="/" className="brand" style={{ color: "#fff" }}>
          <BrandMark logo={s?.logo_key} size={64} />
          <span className="brand-text">
            <span className="brand-name" style={{ display: "block" }}>{L(s, "name")}</span>
            <span className="brand-sub" style={{ display: "block" }}>{L(s, "parent")}</span>
          </span>
        </Link>
        <div>
          <h2>{t("home.classroomTitle")}</h2>
          <p>{t("home.classroomText")}</p>
          <div className="feat">
            <div><BookOpen size={20} /> {t("member.classes")}</div>
            <div><QrCode size={20} /> {t("member.scan")}</div>
            <div><Users size={20} /> {t("class.tab.stream")}</div>
          </div>
        </div>
        <small style={{ opacity: 0.6 }}>© {new Date().getFullYear()} {L(s, "name")}</small>
      </aside>
      <main className="auth-main" style={{ position: "relative" }}>
        <div className="auth-top">
          <div className="seg" role="group" aria-label={t("lang.switch")}>
            <button aria-pressed={loc === "lo"} onClick={() => setLocale("lo")}>ລາວ</button>
            <button aria-pressed={loc === "en"} onClick={() => setLocale("en")}>EN</button>
          </div>
          <ThemeToggle />
        </div>
        <div className="auth-card">{children}</div>
      </main>
    </div>
  );
}

function GoogleButton({ clientId, onCredential }: { clientId: string; onCredential: (c: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = "gsi-script";
    const render = () => {
      const g = (window as unknown as { google?: { accounts: { id: { initialize: (o: object) => void; renderButton: (el: HTMLElement, o: object) => void } } } }).google;
      if (!g || !ref.current) return;
      g.accounts.id.initialize({ client_id: clientId, callback: (r: { credential: string }) => onCredential(r.credential) });
      g.accounts.id.renderButton(ref.current, { theme: "outline", size: "large", shape: "pill", width: 360, text: "signin_with", locale: getLocale() === "lo" ? "lo" : "en" });
    };
    if (document.getElementById(id)) return render();
    const s = document.createElement("script");
    s.id = id;
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = render;
    document.head.appendChild(s);
  }, [clientId, onCredential]);
  return <div ref={ref} style={{ display: "flex", justifyContent: "center", minHeight: 44 }} />;
}

export function LoginPage() {
  const { me, signIn } = useAuth();
  const site = useSite().data;
  const nav = useNavigate();
  const loc = useLocation();
  const next = new URLSearchParams(loc.search).get("next") || "/learn";
  const [tab, setTab] = useState<"student" | "staff">("student");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (me) return <Navigate to={me.must_set_email || me.must_change_password ? "/setup" : next} replace />;

  const done = (s: Session) => {
    signIn(s.token, s.user);
    nav(s.user.must_set_email || s.user.must_change_password ? "/setup" : next, { replace: true });
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      done(await api<Session>("/auth/login", { body: { login, password } }));
    } catch (e) {
      setErr(e instanceof ApiError && e.code === "account_locked" ? t("login.locked") : e instanceof ApiError && e.status === 401 ? t("login.wrong") : errText(e));
    } finally {
      setBusy(false);
    }
  };
  const google = async (credential: string) => {
    setErr(null);
    try {
      done(await api<Session>("/auth/google", { body: { credential } }));
    } catch (e) {
      setErr(errText(e));
    }
  };
  return (
    <AuthShell>
      <Link to="/" className="link-more" style={{ marginBottom: 24 }}><ArrowLeft size={16} /> {t("login.backToSite")}</Link>
      <h1>{t("login.title")}</h1>
      <p className="sub">{t("login.sub")}</p>
      <div className="tabs-seg" role="tablist">
        <button role="tab" aria-selected={tab === "student"} onClick={() => (setTab("student"), setErr(null))}><IdCard size={16} /> {t("login.student")}</button>
        <button role="tab" aria-selected={tab === "staff"} onClick={() => (setTab("staff"), setErr(null))}><GraduationCap size={16} /> {t("login.staff")}</button>
      </div>
      <form onSubmit={submit} noValidate>
        {err && <Alert>{err}</Alert>}
        <TextInput
          label={tab === "student" ? t("login.studentId") : t("login.email")}
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          autoComplete="username"
          inputMode={tab === "student" ? "text" : "email"}
          autoCapitalize="none"
          required
          autoFocus
        />
        <PasswordInput
          label={tab === "student" ? t("login.pin") : t("login.password")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          inputMode={tab === "student" ? "numeric" : "text"}
          required
        />
        <button className="btn btn-primary" type="submit" disabled={busy || !login || !password} style={{ width: "100%" }}>
          <LogIn size={18} /> {busy ? t("common.loading") : t("login.submit")}
        </button>
        <Link to="/forgot" style={{ textAlign: "center", fontSize: 14 }}>{t("login.forgot")}</Link>
        {tab === "staff" && site?.auth.google_client_id && (
          <>
            <div className="divider">{t("login.or")}</div>
            <GoogleButton clientId={site.auth.google_client_id} onCredential={google} />
          </>
        )}
      </form>
    </AuthShell>
  );
}

export function ForgotPage() {
  const { signIn } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api("/auth/forgot", { body: { email } });
      setStep(2);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  const reset = async (e: FormEvent) => {
    e.preventDefault();
    if (pw !== pw2) return setErr(t("forgot.mismatch"));
    setErr(null);
    setBusy(true);
    try {
      const s = await api<Session>("/auth/reset", { body: { email, code, password: pw } });
      signIn(s.token, s.user);
      nav("/learn", { replace: true });
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell>
      <Link to="/login" className="link-more" style={{ marginBottom: 24 }}><ArrowLeft size={16} /> {t("login.title")}</Link>
      <h1>{t("forgot.title")}</h1>
      {step === 1 ? (
        <form onSubmit={send}>
          <p className="sub" style={{ margin: 0 }}>{t("forgot.text")}</p>
          {err && <Alert>{err}</Alert>}
          <TextInput label={t("contact.email")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
          <button className="btn btn-primary" disabled={busy || !email}>{t("forgot.send")}</button>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>{t("forgot.noEmail")}</p>
        </form>
      ) : (
        <form onSubmit={reset}>
          <Alert tone="info">{t("forgot.codeSent", { email })}</Alert>
          {err && <Alert>{err}</Alert>}
          <TextInput label={t("forgot.code")} className="input code-input" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required autoFocus />
          <PasswordInput label={t("forgot.newPassword")} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" hint={t("setup.passwordHint")} required />
          <PasswordInput label={t("forgot.confirm")} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required />
          <button className="btn btn-primary" disabled={busy || code.length < 6 || pw.length < 6}>{t("forgot.save")}</button>
          <button type="button" className="btn btn-ghost" onClick={() => void send()} disabled={busy}>{t("forgot.resend")}</button>
        </form>
      )}
    </AuthShell>
  );
}

/** First login: add + confirm email, then replace the temporary PIN. */
export function SetupPage() {
  const { me, signIn, refresh } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!me) return <Navigate to="/login" replace />;
  if (!me.must_set_email && !me.must_change_password) return <Navigate to="/learn" replace />;
  const step = me.must_set_email ? (sent ? 2 : 1) : 3;
  const run = async (fn: () => Promise<void>) => {
    setErr(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell>
      <h1>{t("setup.title")}</h1>
      <p className="sub">{t("setup.sub")}</p>
      <div className="steps" aria-label="Steps">
        {[t("setup.step1"), t("setup.step2"), t("setup.step3")].map((s, i) => (
          <span key={s} className={`st${step === i + 1 ? " on" : step > i + 1 ? " done" : ""}`} aria-current={step === i + 1 ? "step" : undefined}>
            {step > i + 1 ? <Check size={14} /> : null} {s}
          </span>
        ))}
      </div>
      {err && <div style={{ marginBottom: 16 }}><Alert>{err}</Alert></div>}
      {step === 1 && (
        <form onSubmit={(e) => (e.preventDefault(), void run(async () => (await api("/me/email", { body: { email } }), setSent(true))))}>
          <TextInput label={t("contact.email")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} hint={t("setup.emailHint")} autoComplete="email" required autoFocus />
          <button className="btn btn-primary" disabled={busy || !email}>{t("forgot.send")}</button>
        </form>
      )}
      {step === 2 && (
        <form onSubmit={(e) => (e.preventDefault(), void run(async () => (await api("/me/email/verify", { body: { code } }), void (await refresh()))))}>
          <Alert tone="info">{t("forgot.codeSent", { email })}</Alert>
          <TextInput label={t("forgot.code")} className="input code-input" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required autoFocus />
          <button className="btn btn-primary" disabled={busy || code.length < 6}>{t("setup.next")}</button>
          <button type="button" className="btn btn-ghost" onClick={() => (setSent(false), setCode(""))}>{t("setup.changeEmail")}</button>
        </form>
      )}
      {step === 3 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pw !== pw2) return setErr(t("forgot.mismatch"));
            void run(async () => {
              const s = await api<Session>("/me/password", { body: { password: pw } });
              signIn(s.token, s.user);
              nav("/learn", { replace: true });
            });
          }}
        >
          <PasswordInput label={t("forgot.newPassword")} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" hint={t("setup.passwordHint")} required autoFocus />
          <PasswordInput label={t("forgot.confirm")} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required />
          <button className="btn btn-primary" disabled={busy || pw.length < 6}>{t("act.save")}</button>
        </form>
      )}
    </AuthShell>
  );
}
