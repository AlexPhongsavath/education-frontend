import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, DollarSign, FileText, HardDrive, Image, RefreshCw, TrendingUp, Video } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../auth/auth";
import { errText, TextInput } from "../../components/form";
import { ErrorState, Loading, toast } from "../../components/ui";
import { fmtDate, L, monthName, t, type Key } from "../../i18n";
import { api } from "../../lib/api";
import { fmtSize } from "../../lib/classroom";

interface Point { month: string; bytes: number; cost: number }
interface Limits { video_mb: number; document_mb: number; image_mb: number; teacher_quota_gb: number }
interface Prices { storage_per_gb: number; class_a_per_million: number; class_b_per_million: number; free_storage_gb: number; free_class_a_million: number; free_class_b_million: number }
interface Alerts { monthly_usd: number | null; storage_gb: number | null; email: string }
interface Data {
  total: { bytes: number; files: number };
  by_kind: { kind: "video" | "document" | "image"; bytes: number; files: number }[];
  by_teacher: { id: string; name_la: string; name_en: string; quota: number | null; bytes: number; files: number }[];
  by_class: { id: string; name_la: string; name_en: string; bytes: number; files: number }[];
  biggest_videos: { id: string; name: string; size: number; created_at: string; owner_la: string | null; owner_en: string | null; class_la: string | null; class_en: string | null }[];
  ops: { classA: number; classB: number } | null;
  cost: { storage: number; class_a: number; class_b: number; total: number };
  history: Point[];
  forecast: Point[];
  alerts: ("cost" | "storage")[];
  settings: { limits: Limits; r2_prices: Prices; alerts: Alerts };
  updated_at: string | null;
}

const GB = 1024 ** 3;
const usd = (n: number) => `$${n.toFixed(2)}`;
const KIND_ICON = { video: Video, document: FileText, image: Image };
const mLabel = (ym: string, short = true) => { const [y, m] = ym.split("-").map(Number); return `${monthName((m ?? 1) - 1, short)}${short ? "" : ` ${y}`}`; };

export function StoragePage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-storage"], queryFn: () => api<Data>("/admin/storage") });
  const refresh = useMutation({ mutationFn: () => api("/admin/storage/refresh", { method: "POST" }), onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-storage"] }), onError: (e) => toast(errText(e), true) });
  if (q.isLoading) return <div className="page"><Loading rows={3} /></div>;
  if (q.isError || !q.data) return <div className="page"><ErrorState onRetry={() => void q.refetch()} /></div>;
  const d = q.data;
  const p = d.settings.r2_prices;
  const next = d.forecast[d.forecast.length - 1];
  const kinds = (["video", "document", "image"] as const).map((k) => d.by_kind.find((x) => x.kind === k) ?? { kind: k, bytes: 0, files: 0 });
  const maxKind = Math.max(1, ...kinds.map((k) => k.bytes));
  return (
    <div className="page">
      <div className="page-title">
        <div><h1>{t("admin.storage")}</h1><p className="sub">{d.updated_at ? t("storage.updated", { date: fmtDate(d.updated_at) }) : t("storage.noOps")}</p></div>
        {can("storage.manage") && <button className="btn btn-outline" onClick={() => refresh.mutate()} disabled={refresh.isPending}><RefreshCw size={18} className={refresh.isPending ? "spin" : ""} /> {t("storage.refresh")}</button>}
      </div>
      {d.alerts.length > 0 && (
        <div className="stack" style={{ marginBottom: 20 }}>
          {d.alerts.map((a) => <div key={a} className="alert warn row"><AlertTriangle size={18} /> {a === "cost" ? t("storage.overCost") : t("storage.overStorage")}</div>)}
        </div>
      )}
      <div className="kpis" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        <div className="kpi">
          <div className="lab"><HardDrive size={16} /> {t("storage.used")}</div>
          <div className="val">{fmtSize(d.total.bytes)}</div>
          <div className="muted" style={{ fontSize: 13 }}>{t("storage.files", { n: d.total.files })} · {t("storage.free", { gb: p.free_storage_gb })}</div>
        </div>
        <div className="kpi">
          <div className="lab"><DollarSign size={16} /> {t("storage.estimate")}</div>
          <div className="val">{usd(d.cost.total)}</div>
          <div className="muted" style={{ fontSize: 13 }}>{t("storage.costSplit", { s: usd(d.cost.storage), a: usd(d.cost.class_a), b: usd(d.cost.class_b) })}</div>
        </div>
        <div className="kpi">
          <div className="lab"><TrendingUp size={16} /> {t("storage.forecast")}</div>
          <div className="val">{next ? fmtSize(next.bytes) : "–"}</div>
          <div className="muted" style={{ fontSize: 13 }}>{next ? `≈ ${usd(next.cost)} · ` : ""}{t("storage.forecastHint")}</div>
        </div>
      </div>

      <section className="panel" style={{ marginBottom: 20 }}>
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", marginBottom: 8 }}>
          <h2 style={{ fontSize: 18, margin: 0 }}>{t("storage.history")}</h2>
          <div className="legend">
            <span><i className="lg-solid" /> {t("storage.actual")}</span>
            <span><i className="lg-dash" /> {t("storage.predicted")}</span>
          </div>
        </div>
        <HistoryChart history={d.history} forecast={d.forecast} />
        <details style={{ marginTop: 8 }}>
          <summary className="muted" style={{ cursor: "pointer", fontSize: 13 }}>{t("storage.month")} · {t("storage.used")} · {t("storage.costCol")}</summary>
          <table className="t" style={{ marginTop: 8 }}>
            <thead><tr><th>{t("storage.month")}</th><th className="num">{t("storage.used")}</th><th className="num">{t("storage.costCol")}</th></tr></thead>
            <tbody>{[...d.history, ...d.forecast].map((m, i) => <tr key={m.month}><td>{mLabel(m.month, false)}{i >= d.history.length && <span className="badge muted" style={{ marginLeft: 6 }}>{t("storage.predicted")}</span>}</td><td className="num">{fmtSize(m.bytes)}</td><td className="num">{usd(m.cost)}</td></tr>)}</tbody>
          </table>
        </details>
      </section>

      <div className="grid grid-2" style={{ marginBottom: 20, alignItems: "start" }}>
        <section className="panel">
          <h2 style={{ fontSize: 18 }}>{t("storage.byKind")}</h2>
          <div style={{ display: "grid", gap: 14 }}>
            {kinds.map((k) => {
              const Icon = KIND_ICON[k.kind];
              return (
                <div key={k.kind}>
                  <div className="row" style={{ justifyContent: "space-between", fontSize: 14, marginBottom: 6 }}>
                    <span className="row" style={{ gap: 6 }}><Icon size={16} /> <b>{t(`storage.kind.${k.kind}` as Key)}</b> <span className="muted">· {t("storage.files", { n: k.files })}</span></span>
                    <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmtSize(k.bytes)}</span>
                  </div>
                  <div className="bar" title={fmtSize(k.bytes)}><span style={{ width: `${(k.bytes / maxKind) * 100}%` }} /></div>
                </div>
              );
            })}
          </div>
        </section>
        <section className="panel">
          <h2 style={{ fontSize: 18 }}>{t("storage.byTeacher")}</h2>
          {d.by_teacher.length === 0 ? <p className="muted">–</p> : (
            <div style={{ display: "grid", gap: 12 }}>
              {d.by_teacher.slice(0, 6).map((u) => {
                const quota = u.quota ?? d.settings.limits.teacher_quota_gb * GB;
                const pct = Math.min(100, (u.bytes / quota) * 100);
                return (
                  <div key={u.id}>
                    <div className="row" style={{ justifyContent: "space-between", fontSize: 14, marginBottom: 6 }}><b>{L(u, "name")}</b><span className="muted" style={{ fontVariantNumeric: "tabular-nums" }}>{fmtSize(u.bytes)} {t("storage.quotaOf", { gb: +(quota / GB).toFixed(1) })}</span></div>
                    <div className={`meter${pct > 90 ? " warn" : ""}`}><span style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-2" style={{ marginBottom: 20, alignItems: "start" }}>
        <section className="panel">
          <h2 style={{ fontSize: 18 }}>{t("storage.biggest")}</h2>
          {d.biggest_videos.length === 0 ? <p className="muted">–</p> : (
            <table className="t"><thead><tr><th>{t("content.file")}</th><th>{t("storage.owner")}</th><th className="num">{t("storage.size")}</th></tr></thead>
              <tbody>{d.biggest_videos.map((v) => <tr key={v.id}><td><b style={{ fontSize: 13 }}>{v.name}</b><div className="muted" style={{ fontSize: 12 }}>{L({ name_la: v.class_la, name_en: v.class_en }, "name")}</div></td><td style={{ fontSize: 13 }}>{L({ name_la: v.owner_la, name_en: v.owner_en }, "name")}</td><td className="num">{fmtSize(v.size)}</td></tr>)}</tbody>
            </table>
          )}
        </section>
        <section className="panel">
          <h2 style={{ fontSize: 18 }}>{t("storage.byClass")}</h2>
          {d.by_class.length === 0 ? <p className="muted">–</p> : (
            <table className="t"><thead><tr><th>{t("attrep.class")}</th><th className="num">{t("storage.files", { n: "" }).trim()}</th><th className="num">{t("storage.size")}</th></tr></thead>
              <tbody>{d.by_class.map((c) => <tr key={c.id}><td>{L(c, "name")}</td><td className="num">{c.files}</td><td className="num">{fmtSize(c.bytes)}</td></tr>)}</tbody>
            </table>
          )}
        </section>
      </div>

      {can("storage.manage") ? <LimitsForm s={d.settings} /> : null}
    </div>
  );
}

/** One series (space used), forecast dashed; hover/focus a month for its numbers. */
function HistoryChart({ history, forecast }: { history: Point[]; forecast: Point[] }) {
  const all = [...history, ...forecast];
  const [hover, setHover] = useState<number | null>(null);
  const W = 760, H = 240, PL = 56, PR = 16, PT = 16, PB = 32;
  const max = Math.max(GB, ...all.map((p) => p.bytes)) * 1.1;
  const step = all.length > 1 ? (W - PL - PR) / (all.length - 1) : 0;
  const x = (i: number) => PL + i * step;
  const y = (b: number) => PT + (H - PT - PB) * (1 - b / max);
  const line = (pts: { p: Point; i: number }[]) => pts.map(({ p, i }, k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(p.bytes).toFixed(1)}`).join(" ");
  const hist = history.map((p, i) => ({ p, i }));
  const fc = history.length ? [{ p: history[history.length - 1]!, i: history.length - 1 }, ...forecast.map((p, k) => ({ p, i: history.length + k }))] : [];
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const area = hist.length ? `${line(hist)} L${x(hist[hist.length - 1]!.i)},${y(0)} L${x(0)},${y(0)} Z` : "";
  const h = hover !== null ? all[hover] : null;
  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={t("storage.history")} onMouseLeave={() => setHover(null)} style={{ display: "block", overflow: "visible" }}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PL} x2={W - PR} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
            <text x={PL - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--muted)">{v === 0 ? "0" : fmtSize(v).replace(".0 ", " ")}</text>
          </g>
        ))}
        {area && <path d={area} fill="var(--primary)" opacity={0.1} />}
        {hist.length > 0 && <path d={line(hist)} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
        {fc.length > 1 && <path d={line(fc)} fill="none" stroke="var(--primary)" strokeWidth={2} strokeDasharray="5 5" opacity={0.7} />}
        {all.map((p, i) => (
          <g key={p.month}>
            <text x={x(i)} y={H - 10} textAnchor="middle" fontSize={11} fill="var(--muted)">{mLabel(p.month)}</text>
            {hover === i && <line x1={x(i)} x2={x(i)} y1={PT} y2={y(0)} stroke="var(--line-strong)" strokeWidth={1} />}
            <circle cx={x(i)} cy={y(p.bytes)} r={hover === i ? 5 : 4} fill={i < history.length ? "var(--primary)" : "var(--panel)"} stroke={i < history.length ? "var(--panel)" : "var(--primary)"} strokeWidth={2} />
            <rect x={x(i) - Math.max(step, 24) / 2} y={PT} width={Math.max(step, 24)} height={H - PT - PB} fill="transparent" tabIndex={0} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} aria-label={`${mLabel(p.month, false)}: ${fmtSize(p.bytes)}, ${usd(p.cost)}`} />
          </g>
        ))}
      </svg>
      {h && hover !== null && (
        <div className="tip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h.bytes) / H) * 100}%` }}>
          <b>{mLabel(h.month, false)}</b>{hover >= history.length && <span className="muted"> · {t("storage.predicted")}</span>}
          <div>{fmtSize(h.bytes)} · {usd(h.cost)}</div>
        </div>
      )}
    </div>
  );
}

function LimitsForm({ s }: { s: Data["settings"] }) {
  const qc = useQueryClient();
  const [lim, setLim] = useState(s.limits);
  const [pr, setPr] = useState(s.r2_prices);
  const [al, setAl] = useState(s.alerts);
  const put = (key: string, v: unknown) => api(`/admin/settings/${key}`, { method: "PUT", body: v });
  const save = useMutation({
    mutationFn: async () => { await put("limits", lim); await put("r2_prices", pr); await put("alerts", al); },
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["admin-storage"] }), toast(t("settings.saved"))),
    onError: (e) => toast(errText(e), true),
  });
  const num = <T extends object>(obj: T, setObj: (v: T) => void, k: keyof T, label: Key, stepV = 1) => (
    <TextInput key={String(k)} label={t(label)} type="number" min={0} step={stepV} value={obj[k] == null ? "" : String(obj[k])} onChange={(e) => setObj({ ...obj, [k]: e.target.value === "" ? null : Number(e.target.value) })} />
  );
  return (
    <section className="panel">
      <h2 style={{ fontSize: 18 }}>{t("storage.limits")}</h2>
      <div className="form-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
        {num(lim, setLim, "video_mb", "storage.videoMb", 50)}
        {num(lim, setLim, "document_mb", "storage.documentMb", 10)}
        {num(lim, setLim, "image_mb", "storage.imageMb")}
        {num(lim, setLim, "teacher_quota_gb", "storage.teacherQuota")}
      </div>
      <h2 style={{ fontSize: 18, marginTop: 24 }}>{t("storage.prices")}</h2>
      <div className="form-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
        {num(pr, setPr, "storage_per_gb", "storage.pricePerGb", 0.0001)}
        {num(pr, setPr, "class_a_per_million", "storage.priceA", 0.01)}
        {num(pr, setPr, "class_b_per_million", "storage.priceB", 0.01)}
        {num(pr, setPr, "free_storage_gb", "storage.freeGb")}
        {num(pr, setPr, "free_class_a_million", "storage.freeA")}
        {num(pr, setPr, "free_class_b_million", "storage.freeB")}
      </div>
      <h2 style={{ fontSize: 18, marginTop: 24 }}>{t("storage.alerts")}</h2>
      <div className="form-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
        {num(al, setAl, "monthly_usd", "storage.alertCost")}
        {num(al, setAl, "storage_gb", "storage.alertStorage", 10)}
        <TextInput label={t("storage.alertEmail")} type="email" value={al.email} onChange={(e) => setAl({ ...al, email: e.target.value })} />
      </div>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 20 }}><button className="btn btn-primary" disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? t("act.saving") : t("act.save")}</button></div>
    </section>
  );
}
