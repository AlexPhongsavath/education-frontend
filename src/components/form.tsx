import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { t } from "../i18n";
import { ApiError } from "../lib/api";

export function Field({ label, hint, error, children, id }: { label: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode; id: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      {error && <span className="err" role="alert" id={`${id}-err`}>{error}</span>}
    </div>
  );
}

export function TextInput({ label, hint, error, ...rest }: { label: ReactNode; hint?: ReactNode; error?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined} {...rest} />
    </Field>
  );
}

export function PasswordInput({ label, hint, error, ...rest }: { label: ReactNode; hint?: ReactNode; error?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      <div style={{ position: "relative" }}>
        <input id={id} className="input" type={show ? "text" : "password"} aria-invalid={!!error} style={{ paddingRight: 48 }} {...rest} />
        <button type="button" className="icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? t("login.hidePassword") : t("login.showPassword")} style={{ position: "absolute", right: 0, top: 0 }}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </Field>
  );
}

/** Human message for an API error (the server's message is already in plain English; Lao UI shows the generic line). */
export function errText(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return t("common.error");
}

export function Alert({ tone = "danger", children }: { tone?: "danger" | "good" | "info" | "warn"; children: ReactNode }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`alert ${tone}`}>
      {children}
    </div>
  );
}
