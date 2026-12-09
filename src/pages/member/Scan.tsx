import jsQR from "jsqr";
import { Camera, CheckCircle2, Clock, Keyboard, MapPin } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Alert, errText } from "../../components/form";
import { fmtTime, L, t } from "../../i18n";
import { api, ApiError } from "../../lib/api";

interface ScanResult { status: "present" | "late"; scanned_ms: number; already: boolean; topic: string; class: { name_la: string; name_en: string } | null }

const getPos = () => new Promise<GeolocationPosition | null>((res) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition(res, () => res(null), { enableHighAccuracy: true, timeout: 12000 }) : res(null)));

/** Student check-in: camera scanner (jsQR) or a code typed by hand. A QR opened with the phone camera lands here with ?t=. */
export function ScanPage() {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState<ScanResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<"" | "sending" | "locating">("");
  const [camera, setCamera] = useState(false);
  const [manual, setManual] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sent = useRef<string | null>(null);

  const stop = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCamera(false);
  };

  const submit = useCallback(async (raw: string) => {
    const code = (() => {
      try {
        return new URL(raw).searchParams.get("t") ?? raw;
      } catch {
        return raw;
      }
    })().trim();
    if (!code || sent.current === code) return;
    sent.current = code;
    stop();
    setErr(null);
    setBusy("sending");
    const send = (lat: number | null, lng: number | null) => api<ScanResult>("/attendance/scan", { body: { code, lat, lng } });
    try {
      let r: ScanResult;
      try {
        r = await send(null, null);
      } catch (e) {
        if (!(e instanceof ApiError && (e.details as { needLocation?: boolean } | undefined)?.needLocation)) throw e;
        setBusy("locating");
        const pos = await getPos();
        if (!pos) throw new Error(t("att.locationNeeded"));
        setBusy("sending");
        r = await send(pos.coords.latitude, pos.coords.longitude);
      }
      setResult(r);
    } catch (e) {
      sent.current = null;
      setErr(e instanceof ApiError && (e.details as { expired?: boolean } | undefined)?.expired ? t("scan.expired") : e instanceof ApiError ? errText(e) : e instanceof Error ? e.message : errText(e));
    } finally {
      setBusy("");
      if (params.get("t")) setParams({}, { replace: true });
    }
  }, [params, setParams]);

  useEffect(() => {
    const code = params.get("t");
    if (code) void submit(code);
  }, [params, submit]);

  const start = async () => {
    setErr(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      setCamera(true);
      requestAnimationFrame(() => {
        const v = videoRef.current;
        if (v) (v.srcObject = stream), void v.play();
      });
    } catch {
      setErr(t("scan.noCamera"));
    }
  };

  useEffect(() => {
    if (!camera) return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let raf = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v && ctx && v.readyState >= 2) {
        const w = 480;
        const h = Math.round((v.videoHeight / v.videoWidth) * w) || 480;
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(v, 0, 0, w, h);
        const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
        if (found?.data) return void submit(found.data);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [camera, submit]);
  useEffect(() => () => stop(), []);

  if (result) {
    const late = result.status === "late";
    return (
      <div className="page">
        <div className="scan-view">
          <div className={`result ${result.status}`} role="status">
            <div className="big-ic">{late ? <Clock size={44} /> : <CheckCircle2 size={44} />}</div>
            <h2>{result.already ? t("scan.already") : late ? t("scan.late") : t("scan.present")}</h2>
            <p style={{ margin: 0, fontWeight: 600 }}>{L(result.class, "name")}{result.topic && ` · ${result.topic}`}</p>
            <p style={{ margin: "4px 0 0" }}>{t("scan.at", { time: fmtTime(result.scanned_ms) })}</p>
          </div>
          <div className="row" style={{ justifyContent: "center", marginTop: 24 }}>
            <Link to="/learn" className="btn btn-primary">{t("member.dashboard")}</Link>
            <button className="btn btn-ghost" onClick={() => (setResult(null), (sent.current = null))}>{t("scan.again")}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="scan-view">
        <h1>{t("scan.title")}</h1>
        <p className="muted">{t("scan.text")}</p>
        {err && <Alert>{err}</Alert>}
        {busy === "locating" && <Alert tone="info"><MapPin size={14} style={{ verticalAlign: -2 }} /> {t("scan.locating")}</Alert>}
        <div className="camera">
          {camera ? (
            <>
              <video ref={videoRef} playsInline muted />
              <div className="frame" aria-hidden="true" />
            </>
          ) : (
            <button className="btn btn-light" style={{ position: "absolute", inset: 0, margin: "auto", width: 200, height: 56 }} onClick={() => void start()} disabled={!!busy}>
              <Camera size={20} /> {t("scan.start")}
            </button>
          )}
        </div>
        <form className="row" onSubmit={(e) => (e.preventDefault(), void submit(manual))}>
          <Keyboard size={20} className="muted" aria-hidden="true" />
          <input className="input" placeholder={t("scan.typeCode")} aria-label={t("scan.typeCode")} value={manual} onChange={(e) => setManual(e.target.value)} />
          <button className="btn btn-primary" disabled={!manual.trim() || !!busy}>{t("scan.submit")}</button>
        </form>
      </div>
    </div>
  );
}
