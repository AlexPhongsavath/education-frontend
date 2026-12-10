import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { EditorPage, EditorSection, LangLabel, leaveEditor, ReviewDialog, reviewProblem, useDraft, useLang, type ReviewField } from "../../components/editor";
import { errText, TextInput } from "../../components/form";
import { ErrorState, Loading, notify } from "../../components/ui";
import { L, t } from "../../i18n";
import { api } from "../../lib/api";
import { useClass, useTemplates, type ClassItem } from "../../lib/classroom";
import { useSite } from "../../lib/site";
import { COLORS, GroupSelect } from "./Classes";

/** /learn/classes/new (?template=1 for a lesson template, ?from=<template id> to copy one) and /learn/classes/:id/edit. */
export function ClassEditPage() {
  const { id } = useParams();
  const q = useClass(id ?? "");
  if (!id) return <ClassEditor />;
  if (q.isLoading) return <div className="page"><Loading rows={2} /></div>;
  if (q.isError || !q.data) return <div className="page"><ErrorState onRetry={() => void q.refetch()} /></div>;
  return <ClassEditor cls={q.data} />;
}

function ClassEditor({ cls }: { cls?: ClassItem }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const site = useSite();
  const [params] = useSearchParams();
  const isTemplate = params.get("template") === "1" || !!cls?.is_template;
  const pickTemplate = !cls && !isTemplate;
  const templates = useTemplates(pickTemplate);
  const d = useDraft(cls ? `class:${cls.id}` : isTemplate ? "template:new" : "class:new", {
    name_la: cls?.name_la ?? "",
    name_en: cls?.name_en ?? "",
    description_la: cls?.description_la ?? "",
    description_en: cls?.description_en ?? "",
    academic_year: cls?.academic_year ?? "",
    track: cls?.track ?? "",
    color: cls?.color ?? COLORS[0]!,
    template_id: params.get("from") ?? "",
  });
  const f = d.value;
  // Classes have no draft state on the server: the draft lives on this device until Save.
  const saveDraft = () => d.setSavedAt(d.saveLocal());
  const { lang, switchTo, busy } = useLang(saveDraft);
  const [reviewing, setReviewing] = useState(false);
  const back = cls ? `/learn/classes/${cls.id}${cls.is_template ? "/lessons" : ""}` : isTemplate ? "/learn/classes#templates" : "/learn/classes";

  const save = useMutation({
    mutationFn: () => {
      const { template_id, ...rest } = f;
      const body = { ...rest, academic_year: f.academic_year || null, track: f.track || null, cover_key: cls?.cover_key ?? null };
      if (cls) return api<{ id: string }>(`/classes/${cls.id}`, { method: "PUT", body: { ...body, archived: cls.archived } });
      if (isTemplate) return api<{ id: string }>("/templates", { body });
      return api<{ id: string }>("/classes", { body: { ...body, template_id: template_id || null } });
    },
    onSuccess: (r) => {
      d.markSaved();
      setReviewing(false);
      void qc.invalidateQueries({ queryKey: ["classes"] });
      void qc.invalidateQueries({ queryKey: ["class"] });
      void qc.invalidateQueries({ queryKey: ["templates"] });
      // A template opens on its lessons, where it is built; so does a class copied from one.
      const to = cls ? back : `/learn/classes/${r.id}${isTemplate || f.template_id ? "/lessons" : ""}`;
      notify(t("ed.saved"), false, { then: () => nav(to) });
    },
    onError: (e) => (setReviewing(false), notify(errText(e), true)),
  });

  const fields: ReviewField[] = [
    { label: t("class.name"), la: f.name_la, en: f.name_en, required: "la" },
    { label: t("class.description"), la: f.description_la, en: f.description_en, long: true },
  ];
  const trackName = L(site.data?.tracks.find((x) => x.id === f.track), "name");
  const title = isTemplate ? (cls ? t("tpl.edit") : t("tpl.new")) : cls ? t("class.edit") : t("class.create");

  return (
    <>
      <EditorPage
        title={title}
        onBack={() => void leaveEditor(d.dirty, () => nav(back), false)}
        lang={lang} onSwitch={(l) => void switchTo(l)} langBusy={busy}
        missing={{ la: !f.name_la.trim(), en: !f.name_en.trim() }}
        status={d.savedAt ? t("ed.draftDevice", { time: d.savedAt }) : null}
        restoredAt={d.restoredAt} onDiscard={d.discard}
        onSubmit={() => setReviewing(true)}
        actions={<>
          <button type="button" className="btn btn-ghost" onClick={() => void leaveEditor(d.dirty, () => nav(back), false)}>{t("act.cancel")}</button>
          <button type="button" className="btn btn-outline" onClick={() => (saveDraft(), notify(t("ed.draftDeviceMsg")))}>{t("ed.saveDraft")}</button>
          <button type="submit" form="editor-form" className="btn btn-primary"><Check size={16} /> {t("act.save")}</button>
        </>}
      >
        <EditorSection title={t("ed.text")} hint={t("ed.textHint")}>
          <div className="full">
            <TextInput key={`n-${lang}`} label={<LangLabel text={t("class.name")} lang={lang} />} value={f[`name_${lang}`]} onChange={(e) => d.set(`name_${lang}`, e.target.value)} lang={lang === "la" ? "lo" : "en"} required={lang === "la"} autoFocus={!cls} />
          </div>
          <div className="field full">
            <label htmlFor={`cd-${lang}`}><LangLabel text={t("class.description")} lang={lang} /></label>
            <textarea id={`cd-${lang}`} className="textarea" style={{ minHeight: 140 }} value={f[`description_${lang}`]} onChange={(e) => d.set(`description_${lang}`, e.target.value)} lang={lang === "la" ? "lo" : "en"} />
          </div>
        </EditorSection>

        <EditorSection title={t("ed.details")} hint={t("ed.detailsHint")}>
          {pickTemplate && (templates.data?.length ?? 0) > 0 && (
            <div className="field full">
              <label htmlFor="c-tpl">{t("tpl.start")}</label>
              <select id="c-tpl" className="select" value={f.template_id} onChange={(e) => d.set("template_id", e.target.value)}>
                <option value="">{t("tpl.none")}</option>
                {templates.data!.map((x) => <option key={x.id} value={x.id}>{L(x, "name")} · {t("tpl.lessons", { n: x.all_lessons })}</option>)}
              </select>
              {f.template_id && <span className="hint">{t("tpl.startHint")}</span>}
            </div>
          )}
          {!isTemplate && (
            <>
              <TextInput label={t("class.year")} placeholder="2026–2027" value={f.academic_year} onChange={(e) => d.set("academic_year", e.target.value)} />
              <GroupSelect value={f.track} onChange={(v) => d.set("track", v)} />
            </>
          )}
          <div className="field full">
            <span className="label">{t("class.color")}</span>
            <div className="row" role="radiogroup" aria-label={t("class.color")} style={{ flexWrap: "wrap" }}>
              {COLORS.map((c) => (
                <button type="button" key={c} role="radio" aria-checked={f.color === c} aria-label={c} onClick={() => d.set("color", c)}
                  style={{ width: 44, height: 44, borderRadius: "50%", background: c, border: f.color === c ? "3px solid var(--text)" : "3px solid transparent", outline: "2px solid var(--panel)", outlineOffset: -6, cursor: "pointer" }} />
              ))}
            </div>
          </div>
        </EditorSection>
      </EditorPage>
      {reviewing && (
        <ReviewDialog
          publishing={false}
          fields={fields}
          details={isTemplate ? [] : [{ label: t("class.year"), value: f.academic_year }, { label: t("class.track"), value: trackName }]}
          publishLabel={t("act.save")}
          busy={save.isPending}
          onCancel={() => setReviewing(false)}
          onConfirm={() => (reviewProblem(fields) ? undefined : save.mutate())}
        />
      )}
    </>
  );
}
