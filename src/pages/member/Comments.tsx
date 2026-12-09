import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../auth/auth";
import { errText } from "../../components/form";
import { Avatar, toast } from "../../components/ui";
import { fmtDate, L, t } from "../../i18n";
import { api } from "../../lib/api";
import type { Comment } from "../../lib/classroom";

/** Comment thread with one level of replies. Teachers can hide or delete any comment. */
export function Comments({ type, id, teacher, disabled }: { type: "lesson" | "announcement"; id: string; teacher: boolean; disabled?: boolean }) {
  const { me } = useAuth();
  const qc = useQueryClient();
  const key = ["comments", type, id];
  const q = useQuery({ queryKey: key, queryFn: () => api<Comment[]>(`/comments?type=${type}&id=${id}`) });
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const done = () => void qc.invalidateQueries({ queryKey: key });
  const add = useMutation({ mutationFn: (b: { body: string; parent_id: string | null }) => api("/comments", { body: { target_type: type, target_id: id, ...b } }), onSuccess: () => (done(), setReplyTo(null)), onError: (e) => toast(errText(e), true) });
  const hide = useMutation({ mutationFn: (c: Comment) => api(`/comments/${c.id}`, { method: "PATCH", body: { hidden: !c.hidden } }), onSuccess: done });
  const del = useMutation({ mutationFn: (c: Comment) => api(`/comments/${c.id}`, { method: "DELETE" }), onSuccess: done });

  const all = q.data ?? [];
  const roots = all.filter((c) => !c.parent_id);
  const one = (c: Comment) => (
    <div className="comment" key={c.id}>
      <Avatar name={L(c, "name")} photo={c.photo_key} size={36} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className={`bubble${c.hidden ? " hidden-c" : ""}`}>
          <b>{L(c, "name")}</b> {c.author_role === "teacher" && <span className="badge" style={{ marginLeft: 4 }}>{t("class.teacher")}</span>}
          {c.hidden && <span className="badge muted" style={{ marginLeft: 4 }}>{t("comment.hidden")}</span>}
          <p>{c.body}</p>
        </div>
        <div className="acts">
          <span className="muted">{fmtDate(c.created_at, { withTime: true })}</span>
          {!c.parent_id && !disabled && <button onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>{t("comment.reply")}</button>}
          {teacher && <button onClick={() => hide.mutate(c)}>{c.hidden ? t("comment.unhide") : t("comment.hide")}</button>}
          {(teacher || c.author_id === me?.id) && <button onClick={() => del.mutate(c)}>{t("comment.delete")}</button>}
        </div>
      </div>
    </div>
  );

  return (
    <div className="comments">
      {roots.length === 0 && !q.isLoading && <p className="muted" style={{ margin: 0 }}>{t("comment.empty")}</p>}
      {roots.map((c) => (
        <div key={c.id} className="stack" style={{ display: "grid", gap: 12 }}>
          {one(c)}
          {(all.some((r) => r.parent_id === c.id) || replyTo === c.id) && (
            <div className="replies">
              {all.filter((r) => r.parent_id === c.id).map(one)}
              {replyTo === c.id && <CommentBox autoFocus placeholder={`${t("comment.reply")}…`} busy={add.isPending} onSend={(body) => add.mutate({ body, parent_id: c.id })} />}
            </div>
          )}
        </div>
      ))}
      {disabled ? <p className="muted" style={{ margin: 0 }}>{t("lesson.commentsOff")}</p> : <CommentBox busy={add.isPending} onSend={(body) => add.mutate({ body, parent_id: null })} />}
    </div>
  );
}

function CommentBox({ onSend, busy, placeholder, autoFocus }: { onSend: (b: string) => void; busy: boolean; placeholder?: string; autoFocus?: boolean }) {
  const [v, setV] = useState("");
  return (
    <form className="row" onSubmit={(e) => (e.preventDefault(), v.trim() && (onSend(v.trim()), setV("")))}>
      <input className="input" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder ?? t("comment.placeholder")} aria-label={placeholder ?? t("comment.placeholder")} autoFocus={autoFocus} />
      <button className="icon-btn" disabled={busy || !v.trim()} aria-label={t("comment.send")} style={{ color: "var(--primary)" }}><Send size={20} /></button>
    </form>
  );
}
