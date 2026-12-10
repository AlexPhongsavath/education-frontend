import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Send } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/auth";
import { EditorPage, EditorSection, LangLabel, leaveEditor, ReviewDialog, reviewProblem, useDraft, useLang, type ReviewField } from "../../components/editor";
import { Alert, errText, TextInput } from "../../components/form";
import { FilePicker, ImagePicker } from "../../components/upload";
import { confirmDialog, ErrorState, Loading, notify } from "../../components/ui";
import { fmtDate, L, t } from "../../i18n";
import { api } from "../../lib/api";
import { useSite } from "../../lib/site";
import type { Post } from "../../lib/types";
import { modRoute, modTitle, useContentModules, type ContentField, type ModuleDef } from "./Content";

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** /admin/content/:module/new and /admin/content/:module/:postId/edit. */
export function PostEditPage() {
  const { module, postId } = useParams();
  const { loaded, mods } = useContentModules();
  const post = useQuery({ queryKey: ["admin-post", postId], queryFn: () => api<Post>(`/admin/posts/${postId}`), enabled: !!postId });
  if (!loaded || post.isLoading) return <div className="page"><Loading rows={2} /></div>;
  const def = mods.find((m) => modRoute(m) === module);
  if (!def) return <div className="page"><Alert>{t("admin.noAccess")}</Alert></div>;
  if (post.isError) return <div className="page"><ErrorState onRetry={() => void post.refetch()} /></div>;
  return <PostEditor def={def} post={post.data ?? null} />;
}

function PostEditor({ def, post }: { def: ModuleDef; post: Post | null }) {
  const { can } = useAuth();
  const site = useSite();
  const qc = useQueryClient();
  const nav = useNavigate();
  const has = (f: ContentField) => def.fields.includes(f);
  const canPublish = can(`${def.id}.publish`);
  const d = useDraft(post ? `post:${post.id}` : `post:new:${modRoute(def)}`, {
    title_la: post?.title_la ?? "", title_en: post?.title_en ?? "",
    summary_la: post?.summary_la ?? "", summary_en: post?.summary_en ?? "",
    body_la: post?.body_la ?? "", body_en: post?.body_en ?? "",
    image_key: post?.image_key ?? null, file_key: post?.file_key ?? null, file_name: post?.file_name ?? null,
    url: post?.url ?? "", category: post?.category ?? (def.cats && def.cats !== "tracks" ? def.cats[0]!.id : ""),
    date: post?.date ?? (has("date") ? todayIso() : ""), end_date: post?.end_date ?? "",
    sort_order: post?.sort_order ?? 0, protected: post?.protected ?? false,
    extra: { ...(post?.extra ?? {}) } as Record<string, unknown>,
  });
  const p = d.value;
  const ex = (k: string) => String(p.extra[k] ?? "");
  const setEx = (k: string, v: string) => d.setValue((x) => ({ ...x, extra: { ...x.extra, [k]: v } }));
  const [savedId, setSavedId] = useState<string | null>(post?.id ?? null);
  const [serverStatus, setServerStatus] = useState(post?.status ?? null);
  const [where, setWhere] = useState<"device" | "server" | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const back = `/admin/content/${modRoute(def)}`;

  const send = async (status: "draft" | "published") => {
    const body = { ...p, status, module: def.id, url: p.url || null, category: def.page ?? (p.category || null), date: p.date || null, end_date: p.end_date || null, gallery: post?.gallery ?? [] };
    const r = savedId ? await api<Post>(`/admin/posts/${savedId}`, { method: "PUT", body }) : await api<Post>("/admin/posts", { body });
    if (!savedId) {
      setSavedId(r.id);
      window.history.replaceState(window.history.state, "", `${back}/${r.id}/edit`);
    }
    setServerStatus(r.status);
    void qc.invalidateQueries({ queryKey: ["admin-posts"] });
    void qc.invalidateQueries({ queryKey: ["admin-post"] });
    void qc.invalidateQueries({ queryKey: ["posts"] });
    void qc.invalidateQueries({ queryKey: ["home"] });
    return r;
  };
  /** Device always; the server too while the item is not live (switching language never unpublishes it). */
  const saveDraft = async () => {
    const at = d.saveLocal();
    if (serverStatus === "published" || (!p.title_la.trim() && !p.title_en.trim())) return d.setSavedAt(at), "device" as const;
    await send("draft");
    d.markSaved();
    d.setSavedAt(at);
    return "server" as const;
  };
  const { lang, switchTo, busy } = useLang(async () => setWhere(await saveDraft()));
  const draftBtn = useMutation({ mutationFn: saveDraft, onSuccess: (w) => (setWhere(w), notify(w === "server" ? t("ed.draftSavedMsg") : t("ed.draftDeviceMsg"))), onError: (e) => notify(errText(e), true) });
  const publish = useMutation({
    mutationFn: () => send(canPublish ? "published" : "draft"),
    onSuccess: () => (d.markSaved(), setReviewing(false), notify(canPublish ? t("ed.published") : t("ed.draftSavedMsg"), false, { then: () => nav(back) })),
    onError: (e) => (setReviewing(false), notify(errText(e), true)),
  });
  const del = useMutation({
    mutationFn: () => api(`/admin/posts/${savedId}`, { method: "DELETE" }),
    onSuccess: () => (d.clear(), void qc.invalidateQueries({ queryKey: ["admin-posts"] }), notify(t("ed.deleted"), false, { then: () => nav(back) })),
    onError: (e) => notify(errText(e), true),
  });

  const cats = def.cats === "tracks" ? (site.data?.tracks ?? []).map((x) => ({ id: x.id, label: L(x, "name") })) : (def.cats ?? []).map((c) => ({ id: c.id, label: t(c.key) }));
  const groups = def.groups ?? [];
  const nameLabel = def.nameLabel ? t("content.name") : t("content.title");
  const langAttr = lang === "la" ? "lo" : "en";
  const fields: ReviewField[] = [
    { label: nameLabel, la: p.title_la, en: p.title_en, required: "either" },
    ...(def.extra ?? []).filter((x) => x.bilingual).map((x) => ({ label: t(x.label), la: ex(`${x.key}_la`), en: ex(`${x.key}_en`) })),
    ...(has("summary") ? [{ label: t("content.summary"), la: p.summary_la, en: p.summary_en, long: true }] : []),
    ...(has("body") ? [{ label: t("content.body"), la: p.body_la, en: p.body_en, long: true }] : []),
  ];
  const catLabel = def.id === "resident" ? t("content.group") : t("content.category");
  const status = d.savedAt ? (where === "server" ? t("ed.draftServer", { time: d.savedAt }) : t("ed.draftDevice", { time: d.savedAt })) : null;
  const publishLabel = canPublish ? t("ed.publish") : t("act.save");

  return (
    <>
      <EditorPage
        title={`${post ? t("content.edit") : t("content.new")} · ${modTitle(def)}`}
        onBack={() => void leaveEditor(d.dirty, () => nav(back))}
        lang={lang} onSwitch={(l) => void switchTo(l)} langBusy={busy}
        missing={{ la: !p.title_la.trim(), en: !p.title_en.trim() }}
        status={status}
        restoredAt={d.restoredAt} onDiscard={d.discard}
        onDelete={savedId && can(`${def.id}.delete`) ? () => void confirmDialog(t("content.confirmDelete"), { danger: true, proceed: t("act.delete") }).then((ok) => ok && del.mutate()) : undefined}
        onSubmit={() => setReviewing(true)}
        actions={<>
          <button type="button" className="btn btn-ghost" onClick={() => void leaveEditor(d.dirty, () => nav(back))}>{t("act.cancel")}</button>
          <button type="button" className="btn btn-outline" disabled={draftBtn.isPending} onClick={() => draftBtn.mutate()}>{draftBtn.isPending ? t("act.saving") : t("ed.saveDraft")}</button>
          <button type="submit" form="editor-form" className="btn btn-primary"><Send size={16} /> {publishLabel}</button>
        </>}
      >
        {!canPublish && <Alert tone="info">{t("content.noPublish")}</Alert>}
        <EditorSection title={t("ed.text")} hint={t("ed.textHint")}>
          <div className="full">
            <TextInput key={`t-${lang}`} label={<LangLabel text={nameLabel} lang={lang} />} value={p[`title_${lang}`]} onChange={(e) => d.set(`title_${lang}`, e.target.value)} lang={langAttr} autoFocus={!post} />
          </div>
          {def.extra?.filter((x) => x.bilingual).map((x) => (
            <TextInput key={`${x.key}-${lang}`} label={<LangLabel text={t(x.label)} lang={lang} />} value={ex(`${x.key}_${lang}`)} onChange={(e) => setEx(`${x.key}_${lang}`, e.target.value)} lang={langAttr} />
          ))}
          {has("summary") && (
            <div className="field full">
              <label htmlFor={`ps-${lang}`}><LangLabel text={t("content.summary")} lang={lang} /></label>
              <textarea id={`ps-${lang}`} className="textarea" style={{ minHeight: 96 }} value={p[`summary_${lang}`]} onChange={(e) => d.set(`summary_${lang}`, e.target.value)} lang={langAttr} />
            </div>
          )}
          {has("body") && (
            <div className="field full">
              <label htmlFor={`pb-${lang}`}><LangLabel text={t("content.body")} lang={lang} /></label>
              <textarea id={`pb-${lang}`} className="textarea" style={{ minHeight: 240 }} value={p[`body_${lang}`]} onChange={(e) => d.set(`body_${lang}`, e.target.value)} lang={langAttr} />
            </div>
          )}
        </EditorSection>

        <EditorSection title={t("ed.details")} hint={t("ed.detailsHint")}>
          {def.extra?.filter((x) => !x.bilingual).map((x) => <TextInput key={x.key} label={t(x.label)} value={ex(x.key)} onChange={(e) => setEx(x.key, e.target.value)} type={x.key === "time" ? "time" : "text"} />)}
          {cats.length > 0 && (
            <div className="field">
              <label htmlFor="p-cat">{catLabel}</label>
              <select id="p-cat" className="select" value={p.category} onChange={(e) => d.set("category", e.target.value)}>
                {def.cats === "tracks" && <option value="">–</option>}
                {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
          )}
          {groups.length > 0 && (
            <div className="field">
              <label htmlFor="p-grp">{t("content.group")}</label>
              <select id="p-grp" className="select" value={ex("group")} onChange={(e) => setEx("group", e.target.value)}>
                <option value="">–</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
              </select>
            </div>
          )}
          {has("date") && <TextInput label={t("content.date")} type="date" value={p.date} onChange={(e) => d.set("date", e.target.value)} />}
          {has("end_date") && <TextInput label={t("content.endDate")} type="date" value={p.end_date} onChange={(e) => d.set("end_date", e.target.value)} />}
          {has("url") && <div className="full"><TextInput label={t("content.url")} type="url" placeholder="https://…" value={p.url} onChange={(e) => d.set("url", e.target.value)} /></div>}
          {has("image") && <div className="full"><ImagePicker label={def.nameLabel && def.id !== "hospital" ? t("content.photo") : t("content.image")} round={def.id === "staff" || def.id === "resident" || (def.page !== undefined && def.nameLabel === true)} value={p.image_key} onChange={(v) => d.set("image_key", v)} /></div>}
          {has("file") && <div className="full"><FilePicker value={p.file_key} name={p.file_name} visibility={p.protected ? "members" : "public"} onChange={(f) => d.setValue((x) => ({ ...x, file_key: f?.id ?? null, file_name: f?.name ?? null }))} /></div>}
          {has("protected") && <label className="toggle full"><input type="checkbox" checked={p.protected} onChange={(e) => d.set("protected", e.target.checked)} /> <Lock size={16} /> {t("content.protected")} <span className="muted" style={{ fontWeight: 400 }}>· {t("content.protectedHint")}</span></label>}
          {has("order") && <TextInput label={t("content.order")} hint={t("content.orderHint")} type="number" value={p.sort_order} onChange={(e) => d.set("sort_order", Number(e.target.value) || 0)} />}
        </EditorSection>
      </EditorPage>
      {reviewing && (
        <ReviewDialog
          fields={fields}
          details={[
            ...(cats.length ? [{ label: catLabel, value: cats.find((c) => c.id === p.category)?.label ?? "" }] : []),
            ...(has("date") ? [{ label: t("content.date"), value: `${fmtDate(p.date)}${p.end_date ? ` – ${fmtDate(p.end_date)}` : ""}` }] : []),
            ...(has("url") ? [{ label: t("content.url"), value: p.url }] : []),
            ...(has("file") ? [{ label: t("content.file"), value: p.file_name ?? "" }] : []),
          ]}
          publishLabel={publishLabel}
          publishing={canPublish}
          busy={publish.isPending}
          onCancel={() => setReviewing(false)}
          onConfirm={() => (reviewProblem(fields) ? undefined : publish.mutate())}
        />
      )}
    </>
  );
}
