import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "../../auth/auth";
import { Alert, errText, TextInput } from "../../components/form";
import { ImagePicker } from "../../components/upload";
import { ErrorState, Loading, toast } from "../../components/ui";
import { getLocale, L, t, type Key } from "../../i18n";
import { api } from "../../lib/api";
import { BRAND_PRESETS, brandVars, contrast, previewSchoolTheme, SURFACES, type Surface } from "../../lib/theme";
import type { MenuSettings, Site, Track } from "../../lib/types";
import { MenuEditor } from "./MenuEditor";
import { BrandMark } from "../../layouts/PublicLayout";

type All = { site: Site["site"]; theme: Site["theme"]; home: Site["home"]; about: Record<string, string>; tracks: Track[]; menu: MenuSettings };
type Tab = "site" | "theme" | "menu" | "pages" | "tracks";

export function SettingsPage() {
  const { can } = useAuth();
  const q = useQuery({ queryKey: ["admin-settings"], queryFn: () => api<All>("/admin/settings") });
  const full = can("settings.manage");
  const residentsOn = q.data?.menu.items.find((x) => x.id === "residents")?.on ?? true;
  const tabs: { id: Tab; key: Key }[] = full
    ? [{ id: "site", key: "settings.tab.site" }, { id: "theme", key: "settings.tab.theme" }, { id: "menu", key: "settings.tab.menu" }, { id: "pages", key: "settings.tab.pages" }, ...(residentsOn ? [{ id: "tracks" as const, key: "settings.tab.tracks" as const }] : [])]
    : [{ id: "pages", key: "settings.tab.pages" }];
  const [tab, setTab] = useState<Tab>(tabs[0]!.id);
  if (q.isLoading) return <div className="page"><Loading rows={3} /></div>;
  if (q.isError || !q.data) return <div className="page"><ErrorState onRetry={() => void q.refetch()} /></div>;
  return (
    <div className="page">
      <div className="page-title"><h1>{t("admin.settings")}</h1></div>
      <div className="tabs" role="tablist">
        {tabs.map((x) => <button key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)}>{t(x.key)}</button>)}
      </div>
      {tab === "site" && <SiteForm value={q.data.site} />}
      {tab === "theme" && <ThemeForm site={q.data.site} theme={q.data.theme} />}
      {tab === "menu" && <MenuForm value={q.data.menu} />}
      {tab === "pages" && <PagesForm home={q.data.home} about={q.data.about} />}
      {tab === "tracks" && <TracksForm value={q.data.tracks} />}
    </div>
  );
}

function useSave<K extends keyof All>(key: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: All[K]) => api(`/admin/settings/${key}`, { method: "PUT", body: v }),
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["admin-settings"] }), void qc.invalidateQueries({ queryKey: ["site"] }), toast(t("settings.saved"))),
    onError: (e) => toast(errText(e), true),
  });
}

function Pair({ label, la, en, area, rows = 3 }: { label: string; la: [string, (v: string) => void]; en: [string, (v: string) => void]; area?: boolean; rows?: number }) {
  const el = (v: [string, (v: string) => void], lang: string) => (area
    ? <textarea className="textarea" style={{ minHeight: rows * 26 }} value={v[0]} onChange={(e) => v[1](e.target.value)} lang={lang} aria-label={`${label} ${lang}`} />
    : <input className="input" value={v[0]} onChange={(e) => v[1](e.target.value)} lang={lang} aria-label={`${label} ${lang}`} />);
  return (
    <div className="lang-pair full">
      <div className="field"><span className="label">{label}<span className="lang-tag">ລາວ</span></span>{el(la, "lo")}</div>
      <div className="field"><span className="label">{label}<span className="lang-tag">EN</span></span>{el(en, "en")}</div>
    </div>
  );
}

function SaveBar({ busy, onSave }: { busy: boolean; onSave: () => void }) {
  return <div className="full row" style={{ justifyContent: "flex-end", borderTop: "1px solid var(--line)", paddingTop: 16 }}><button type="button" className="btn btn-primary" disabled={busy} onClick={onSave}>{busy ? t("act.saving") : t("act.save")}</button></div>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel" style={{ marginBottom: 20 }}><h2 style={{ fontSize: 18 }}>{title}</h2><div className="form-grid">{children}</div></section>;
}

function SiteForm({ value }: { value: All["site"] }) {
  const [s, setS] = useState(value);
  const save = useSave("site");
  const f = (k: keyof All["site"]) => [String(s[k] ?? ""), (v: string) => setS((x) => ({ ...x, [k]: v }))] as [string, (v: string) => void];
  return (
    <>
      <Section title={t("settings.tab.site")}>
        <Pair label={t("settings.name")} la={f("name_la")} en={f("name_en")} />
        <Pair label={t("settings.short")} la={f("short_la")} en={f("short_en")} />
        <Pair label={t("settings.parent")} la={f("parent_la")} en={f("parent_en")} />
        <Pair label={t("settings.address")} la={f("address_la")} en={f("address_en")} area rows={2} />
        <TextInput label={t("settings.phone")} value={s.phone} onChange={(e) => setS({ ...s, phone: e.target.value })} type="tel" />
        <TextInput label={t("settings.email")} value={s.email} onChange={(e) => setS({ ...s, email: e.target.value })} type="email" />
        <TextInput label={t("settings.facebook")} value={s.facebook} onChange={(e) => setS({ ...s, facebook: e.target.value })} placeholder="https://facebook.com/…" />
        <TextInput label={t("settings.youtube")} value={s.youtube} onChange={(e) => setS({ ...s, youtube: e.target.value })} placeholder="https://youtube.com/@…" />
        <div className="full"><TextInput label={t("settings.map")} hint={t("settings.mapHint")} value={s.map_embed_url} onChange={(e) => setS({ ...s, map_embed_url: e.target.value })} placeholder="https://www.google.com/maps/embed?pb=…" /></div>
        <Pair label={t("settings.footer")} la={f("footer_la")} en={f("footer_en")} />
        <SaveBar busy={save.isPending} onSave={() => save.mutate(s)} />
      </Section>
    </>
  );
}

const HEX = /^#[0-9a-fA-F]{6}$/;

function ThemeForm({ site, theme }: { site: All["site"]; theme: All["theme"] }) {
  const [brand, setBrand] = useState(theme.brand);
  const [surface, setSurface] = useState<Surface>(theme.surface);
  const [logo, setLogo] = useState(site.logo_key);
  const [hexText, setHexText] = useState(theme.brand);
  const saveTheme = useSave("theme");
  const saveSite = useSave("site");
  const lo = getLocale() === "lo";
  // Live preview while choosing; put the saved colours back when leaving unsaved.
  useEffect(() => previewSchoolTheme(brand, surface), [brand, surface]);
  useEffect(() => () => previewSchoolTheme(theme.brand, theme.surface), [theme.brand, theme.surface]);
  const vars = brandVars(HEX.test(brand) ? brand : theme.brand);
  const readable = contrast(vars["--brand-l"]!, vars["--brand-l-on"]!) >= 4.5 && vars["--brand-l-on"] === "#ffffff";
  return (
    <div className="lesson-layout" style={{ alignItems: "start" }}>
      <div>
        <Section title={t("settings.logo")}>
          <div className="full">
            <ImagePicker label={t("settings.logo")} value={logo} onChange={setLogo} round />
            <p className="muted" style={{ fontSize: 13, margin: "8px 0 0" }}>{t("settings.logoHint")}</p>
          </div>
          <SaveBar busy={saveSite.isPending} onSave={() => saveSite.mutate({ ...site, logo_key: logo })} />
        </Section>
        <Section title={t("settings.brand")}>
          <div className="full swatches" role="radiogroup" aria-label={t("settings.brand")}>
            {BRAND_PRESETS.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={brand.toLowerCase() === p.hex} className="swatch" onClick={() => (setBrand(p.hex), setHexText(p.hex))}>
                <span style={{ background: p.hex }}>{brand.toLowerCase() === p.hex && <Check size={18} color="#fff" />}</span>
                {lo ? p.la : p.en}
              </button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="hex">{t("settings.custom")}</label>
            <div className="row">
              <input type="color" value={HEX.test(brand) ? brand : "#000000"} onChange={(e) => (setBrand(e.target.value), setHexText(e.target.value))} aria-label={t("settings.custom")} style={{ width: 52, height: 48, border: "1px solid var(--line-strong)", borderRadius: 10, padding: 4, background: "var(--panel)" }} />
              <input id="hex" className="input" value={hexText} onChange={(e) => (setHexText(e.target.value), HEX.test(e.target.value) && setBrand(e.target.value))} style={{ maxWidth: 140, fontFamily: "monospace" }} />
            </div>
            <span className="hint">{readable ? t("settings.contrastOk") : t("settings.contrastLow")}</span>
          </div>
          <div className="field">
            <span className="label">{t("settings.surface")}</span>
            <div className="row" role="radiogroup" aria-label={t("settings.surface")}>
              {SURFACES.map((s) => (
                <button key={s.id} type="button" role="radio" aria-checked={surface === s.id} className="chip" aria-pressed={surface === s.id} onClick={() => setSurface(s.id)}>
                  <span style={{ width: 16, height: 16, borderRadius: 4, background: s.swatch, border: "1px solid var(--line-strong)" }} /> {lo ? s.la : s.en}
                </button>
              ))}
            </div>
          </div>
          <SaveBar busy={saveTheme.isPending} onSave={() => saveTheme.mutate({ brand, surface })} />
        </Section>
      </div>
      <aside style={{ position: "sticky", top: 24 }}>
        <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "12px 16px", fontWeight: 700, fontSize: 13, color: "var(--muted)" }}>{t("settings.preview")}</div>
          <div style={{ background: "var(--panel)", borderTop: "1px solid var(--line)", padding: 16, display: "flex", gap: 12, alignItems: "center" }}>
            <BrandMark logo={logo} size={44} />
            <div style={{ minWidth: 0 }}><div className="brand-name" style={{ fontSize: 15 }}>{L(site, "short") || L(site, "name")}</div><div className="brand-sub">{L(site, "parent")}</div></div>
          </div>
          <div style={{ background: "var(--primary)", color: "var(--on-primary)", padding: "28px 16px" }}>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 20 }}>{L(site, "name")}</div>
            <div style={{ opacity: 0.85, fontSize: 13 }}>{t("settings.previewText")}</div>
          </div>
          <div style={{ padding: 16, background: "var(--bg)", display: "grid", gap: 12 }}>
            <div className="row"><button className="btn btn-primary btn-sm" type="button">{t("login.submit")}</button><button className="btn btn-outline btn-sm" type="button">{t("act.cancel")}</button></div>
            <div className="row"><span className="badge">{t("content.published")}</span><a href="#preview" onClick={(e) => e.preventDefault()}>{t("common.readMore")}</a></div>
          </div>
        </div>
      </aside>
    </div>
  );
}

function PagesForm({ home, about }: { home: All["home"]; about: Record<string, string> }) {
  const [h, setH] = useState(home);
  const [a, setA] = useState(about);
  const saveHome = useSave("home");
  const saveAbout = useSave("about");
  const hf = (k: "intro_title_la" | "intro_title_en" | "intro_la" | "intro_en") => [h[k], (v: string) => setH((x) => ({ ...x, [k]: v }))] as [string, (v: string) => void];
  const af = (k: string) => [a[k] ?? "", (v: string) => setA((x) => ({ ...x, [k]: v }))] as [string, (v: string) => void];
  const setCounter = (i: number, k: "label_la" | "label_en" | "value", v: string) => setH((x) => ({ ...x, counters: x.counters.map((c, j) => (j === i ? { ...c, [k]: v } : c)) }));
  return (
    <>
      <Section title={t("nav.home")}>
        <Pair label={t("settings.introTitle")} la={hf("intro_title_la")} en={hf("intro_title_en")} />
        <Pair label={t("settings.intro")} la={hf("intro_la")} en={hf("intro_en")} area rows={4} />
        <div className="full field">
          <span className="label">{t("settings.counters")}</span>
          {h.counters.map((c, i) => (
            <div key={i} className="row" style={{ gap: 8 }}>
              <input className="input" style={{ maxWidth: 110 }} value={c.value} onChange={(e) => setCounter(i, "value", e.target.value)} aria-label={t("settings.counterValue")} placeholder="25+" />
              <input className="input" value={c.label_la} onChange={(e) => setCounter(i, "label_la", e.target.value)} aria-label={`${t("settings.counterLabel")} ລາວ`} placeholder={`${t("settings.counterLabel")} (ລາວ)`} />
              <input className="input" value={c.label_en} onChange={(e) => setCounter(i, "label_en", e.target.value)} aria-label={`${t("settings.counterLabel")} EN`} placeholder={`${t("settings.counterLabel")} (EN)`} />
              <button type="button" className="icon-btn" aria-label={t("act.remove")} onClick={() => setH((x) => ({ ...x, counters: x.counters.filter((_, j) => j !== i) }))}><Trash2 size={18} /></button>
            </div>
          ))}
          {h.counters.length < 6 && <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setH((x) => ({ ...x, counters: [...x.counters, { label_la: "", label_en: "", value: "" }] }))}><Plus size={16} /> {t("act.add")}</button>}
        </div>
        <SaveBar busy={saveHome.isPending} onSave={() => saveHome.mutate(h)} />
      </Section>
      <Section title={t("nav.about")}>
        <Pair label={t("settings.history")} la={af("history_la")} en={af("history_en")} area rows={5} />
        <Pair label={t("settings.vision")} la={af("vision_la")} en={af("vision_en")} area rows={2} />
        <Pair label={t("settings.mission")} la={af("mission_la")} en={af("mission_en")} area rows={3} />
        <Pair label={t("settings.curriculum")} la={af("curriculum_la")} en={af("curriculum_en")} area rows={4} />
        <SaveBar busy={saveAbout.isPending} onSave={() => saveAbout.mutate(a)} />
      </Section>
    </>
  );
}

function MenuForm({ value }: { value: MenuSettings }) {
  const save = useSave("menu");
  return <MenuEditor key={JSON.stringify(value)} value={value} busy={save.isPending} onSave={(m) => save.mutate(m)} />;
}

function TracksForm({ value }: { value: Track[] }) {
  const [list, setList] = useState(value);
  const save = useSave("tracks");
  const upd = (i: number, k: keyof Track, v: string) => setList((x) => x.map((tr, j) => (j === i ? { ...tr, [k]: v } : tr)));
  const group = (g: Track["group"], title: string) => (
    <Section title={title}>
      <div className="full" style={{ display: "grid", gap: 8 }}>
        {list.map((tr, i) => tr.group !== g ? null : (
          <div key={i} className="row" style={{ gap: 8 }}>
            <input className="input" style={{ maxWidth: 150, fontFamily: "monospace" }} value={tr.id} onChange={(e) => upd(i, "id", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} aria-label={t("settings.trackId")} placeholder={t("settings.trackId")} />
            <input className="input" value={tr.name_la} onChange={(e) => upd(i, "name_la", e.target.value)} aria-label="ລາວ" placeholder="ຊື່ (ລາວ)" />
            <input className="input" value={tr.name_en} onChange={(e) => upd(i, "name_en", e.target.value)} aria-label="English" placeholder="Name (English)" />
            <button type="button" className="icon-btn" aria-label={t("act.remove")} onClick={() => setList((x) => x.filter((_, j) => j !== i))}><Trash2 size={18} /></button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: "start" }} onClick={() => setList((x) => [...x, { id: "", group: g, name_la: "", name_en: "" }])}><Plus size={16} /> {t("settings.addTrack")}</button>
      </div>
    </Section>
  );
  const bad = list.some((x) => !x.id || !x.name_la) || new Set(list.map((x) => x.id)).size !== list.length;
  return (
    <>
      {group("resident", t("settings.trackResident"))}
      {group("intern", t("settings.trackIntern"))}
      {bad && <Alert tone="warn">{t("settings.trackInvalid")}</Alert>}
      <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn btn-primary" disabled={bad || save.isPending} onClick={() => save.mutate(list)}>{t("act.save")}</button></div>
    </>
  );
}
