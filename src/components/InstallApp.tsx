import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";
import { L, t, type Key } from "../i18n";
import { platform, useInstall, type Platform } from "../lib/install";
import { useSite } from "../lib/site";
import { BrandMark } from "../layouts/PublicLayout";
import { Modal } from "./ui";

/* ---------- drawings: a simple phone or browser, with the control to tap circled by a pulsing ring ---------- */

/** The pulsing ring around the thing to tap. */
function Ring({ x, y, r = 13 }: { x: number; y: number; r?: number }) {
  return (
    <g className="ill-ring" transform={`translate(${x} ${y})`}>
      <circle className="pulse" r={r} />
      <circle className="solid" r={r} />
    </g>
  );
}

/** A finger-free "tap here" label under or beside the ring. */
const Txt = ({ x, y, children, anchor = "start", bold, size = 9 }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; bold?: boolean; size?: number }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={bold ? 700 : 500} className="ill-text">{children}</text>
);

/** Phone outline with a faint page inside. `children` draw on top. */
function Phone({ children }: { children: ReactNode }) {
  return (
    <>
      <rect x="95" y="6" width="130" height="208" rx="20" className="ill-device" />
      <rect x="102" y="13" width="116" height="194" rx="15" className="ill-screen" />
      <rect x="140" y="17" width="40" height="8" rx="4" className="ill-notch" />
      {[44, 56, 68, 92, 104, 116, 128].map((y, i) => <rect key={y} x="112" y={y} width={i % 3 === 2 ? 60 : 96} height="5" rx="2.5" className="ill-line" />)}
      <rect x="112" y="76" width="96" height="10" rx="3" className="ill-line" opacity="0.5" />
      {children}
    </>
  );
}

/** Safari's bottom bar on a recent iPhone: back · address · ⋯ */
const IosBar = () => (
  <>
    <circle cx="117" cy="190" r="9" className="ill-chip" />
    <path d="M119 186l-4 4 4 4" className="ill-stroke" />
    <rect x="130" y="181" width="58" height="18" rx="9" className="ill-chip" />
    <Txt x={159} y={193} anchor="middle" size={7}>school.edu</Txt>
    <circle cx="203" cy="190" r="9" className="ill-chip" />
    {[199, 203, 207].map((x) => <circle key={x} cx={x} cy="190" r="1.3" className="ill-dot" />)}
  </>
);

const ShareIcon = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} className="ill-stroke"><path d="M0 -5v7M-3 -2l3-3 3 3M-4 0v5h8v-5" /></g>
);
const PlusSquare = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} className="ill-stroke"><rect x="-4.5" y="-4.5" width="9" height="9" rx="2" /><path d="M0 -2.5v5M-2.5 0h5" /></g>
);

/** One row of a menu or sheet. */
const Row = ({ x, y, w, label, hi, icon, size }: { x: number; y: number; w: number; label: string; hi?: boolean; icon?: ReactNode; size?: number }) => (
  <>
    {hi && <rect x={x + 2} y={y - 9} width={w - 4} height="14" rx="4" className="ill-hi" />}
    <Txt x={x + 7} y={y + 1} bold={hi} size={size}>{label}</Txt>
    {icon}
  </>
);

function IosScene({ step }: { step: number }) {
  return (
    <Phone>
      <IosBar />
      {step === 0 && <Ring x={203} y={190} />}
      {step === 1 && (
        <>
          <rect x="128" y="104" width="88" height="70" rx="10" className="ill-card" />
          <Row x={128} y={118} w={88} label="Share" hi icon={<ShareIcon x={205} y={116} />} />
          <Row x={128} y={136} w={88} label="Add to Favourites" />
          <Row x={128} y={152} w={88} label="Find on Page" />
          <Row x={128} y={166} w={88} label="Settings" />
          <Ring x={205} y={116} r={11} />
        </>
      )}
      {step === 2 && (
        <>
          <rect x="102" y="84" width="116" height="123" rx="14" className="ill-card" />
          <rect x="146" y="89" width="28" height="3" rx="1.5" className="ill-line" />
          <Row x={104} y={108} w={112} label="Copy" />
          <Row x={104} y={126} w={112} label="Add Bookmark" />
          <Row x={104} y={146} w={112} label="Add to Home Screen" size={8} hi icon={<PlusSquare x={207} y={144} />} />
          <Row x={104} y={166} w={112} label="Find on Page" />
          <Ring x={207} y={144} r={10} />
        </>
      )}
      {step === 3 && (
        <>
          <rect x="102" y="13" width="116" height="194" rx="15" className="ill-screen" />
          <rect x="140" y="17" width="40" height="8" rx="4" className="ill-notch" />
          <Txt x={110} y={42} size={8}>Cancel</Txt>
          <Txt x={210} y={42} anchor="end" bold size={9}>Add</Txt>
          <Txt x={160} y={60} anchor="middle" bold size={8}>Add to Home Screen</Txt>
          <rect x="110" y="68" width="100" height="40" rx="8" className="ill-card" />
          <rect x="116" y="74" width="28" height="28" rx="7" className="ill-app" />
          <path d="M123 87l7-4 7 4-7 4z" className="ill-app-mark" />
          <rect x="150" y="80" width="52" height="5" rx="2.5" className="ill-line" />
          <rect x="150" y="92" width="36" height="5" rx="2.5" className="ill-line" opacity="0.6" />
          <Ring x={202} y={39} r={11} />
        </>
      )}
    </Phone>
  );
}

function AndroidScene({ step }: { step: number }) {
  return (
    <Phone>
      <rect x="108" y="28" width="86" height="14" rx="7" className="ill-chip" />
      <Txt x={151} y={38} anchor="middle" size={7}>school.edu</Txt>
      {[31, 35, 39].map((y) => <circle key={y} cx="206" cy={y} r="1.3" className="ill-dot" />)}
      {step === 0 && <Ring x={206} y={35} />}
      {step === 1 && (
        <>
          <rect x="128" y="30" width="86" height="92" rx="8" className="ill-card" />
          <Row x={128} y={46} w={86} label="New tab" />
          <Row x={128} y={64} w={86} label="History" />
          <Row x={128} y={82} w={86} label="Bookmarks" />
          <Row x={128} y={102} w={86} label="Install app" hi icon={<g transform="translate(204 100)" className="ill-stroke"><path d="M0 -4v6M-3 -1l3 3 3-3M-4 4h8" /></g>} />
          <Ring x={204} y={100} r={11} />
        </>
      )}
      {step === 2 && (
        <>
          <rect x="102" y="13" width="116" height="194" rx="15" className="ill-scrim" />
          <rect x="110" y="70" width="100" height="78" rx="10" className="ill-card" />
          <Txt x={118} y={88} bold size={9}>Install app?</Txt>
          <rect x="118" y="96" width="20" height="20" rx="5" className="ill-app" />
          <path d="M123 106l5-3 5 3-5 3z" className="ill-app-mark" />
          <rect x="144" y="102" width="50" height="5" rx="2.5" className="ill-line" />
          <Txt x={150} y={138} anchor="middle" size={8}>Cancel</Txt>
          <Txt x={190} y={138} anchor="middle" bold size={8}>Install</Txt>
          <Ring x={190} y={135} r={12} />
        </>
      )}
    </Phone>
  );
}

function DesktopScene({ step }: { step: number }) {
  if (step === 2) {
    return (
      <>
        <rect x="10" y="14" width="300" height="190" rx="10" className="ill-device" />
        <rect x="10" y="14" width="300" height="16" rx="0" className="ill-chip" />
        <Txt x={22} y={25} bold size={8}>Safari</Txt>
        <Txt x={58} y={25} bold size={8}>File</Txt>
        <Txt x={84} y={25} size={8}>Edit</Txt>
        <Txt x={108} y={25} size={8}>View</Txt>
        <rect x="50" y="17" width="28" height="11" rx="3" className="ill-hi" />
        <rect x="50" y="32" width="120" height="82" rx="8" className="ill-card" />
        <Row x={50} y={48} w={120} label="New Window" />
        <Row x={50} y={66} w={120} label="Open File…" />
        <Row x={50} y={86} w={120} label="Add to Dock…" hi />
        <Row x={50} y={104} w={120} label="Share" />
        <Ring x={150} y={84} r={11} />
      </>
    );
  }
  return (
    <>
      <rect x="10" y="14" width="300" height="190" rx="10" className="ill-device" />
      <rect x="10" y="14" width="300" height="38" rx="10" className="ill-chip" />
      {[22, 32, 42].map((x) => <circle key={x} cx={x} cy="24" r="3" className="ill-line" />)}
      <rect x="54" y="18" width="70" height="12" rx="4" className="ill-screen" />
      <rect x="20" y="34" width="250" height="13" rx="6.5" className="ill-screen" />
      <Txt x={30} y={44} size={7.5}>https://school.edu</Txt>
      <g transform="translate(258 40.5)" className="ill-stroke"><rect x="-5" y="-4" width="10" height="7" rx="1" /><path d="M-2 5h4M0 -2v3M-1.5 0l1.5 1.5 1.5-1.5" /></g>
      {[60, 74, 88, 112, 126, 140, 154].map((y, i) => <rect key={y} x="28" y={y + 10} width={i % 3 === 2 ? 120 : 200} height="6" rx="3" className="ill-line" />)}
      {step === 0 && <Ring x={258} y={40.5} r={11} />}
      {step === 1 && (
        <>
          <rect x="150" y="54" width="140" height="72" rx="10" className="ill-card" />
          <Txt x={160} y={72} bold size={9}>Install app?</Txt>
          <rect x="160" y="80" width="20" height="20" rx="5" className="ill-app" />
          <path d="M165 90l5-3 5 3-5 3z" className="ill-app-mark" />
          <rect x="186" y="86" width="60" height="5" rx="2.5" className="ill-line" />
          <rect x="194" y="106" width="40" height="14" rx="7" className="ill-btn" />
          <Txt x={214} y={116} anchor="middle" bold size={8}>Install</Txt>
          <Txt x={264} y={116} anchor="middle" size={8}>Cancel</Txt>
          <Ring x={214} y={113} r={13} />
        </>
      )}
    </>
  );
}

const SCENES: Record<Platform, (p: { step: number }) => ReactNode> = { ios: IosScene, android: AndroidScene, desktop: DesktopScene };
const STEPS: Record<Platform, Key[]> = {
  ios: ["install.ios.1", "install.ios.2", "install.ios.3", "install.ios.4"],
  android: ["install.android.1", "install.android.2", "install.android.3"],
  desktop: ["install.desktop.1", "install.desktop.2", "install.desktop.3"],
};
const TABS: { id: Platform; key: Key }[] = [
  { id: "ios", key: "install.tab.ios" },
  { id: "android", key: "install.tab.android" },
  { id: "desktop", key: "install.tab.desktop" },
];

/** Step-by-step slides for browsers with no install dialog of their own (Safari on iPhone/iPad/Mac, Firefox, …). */
function InstallSheet({ onClose }: { onClose: () => void }) {
  const s = useSite().data?.site;
  const name = L(s, "short") || L(s, "name");
  const [plat, setPlat] = useState<Platform>(platform);
  const [step, setStep] = useState(0);
  const steps = STEPS[plat];
  const last = step === steps.length - 1;
  const Scene = SCENES[plat];
  const pick = (p: Platform) => {
    setPlat(p);
    setStep(0);
  };
  return (
    <Modal
      title={t("install.title")}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={() => setStep(step - 1)} disabled={step === 0} style={{ marginRight: "auto" }}>
            <ChevronLeft size={18} aria-hidden /> {t("install.back")}
          </button>
          {last ? (
            <button className="btn btn-primary" onClick={onClose}>{t("install.done")}</button>
          ) : (
            <button className="btn btn-primary" onClick={() => setStep(step + 1)}>
              {t("install.next")} <ChevronRight size={18} aria-hidden />
            </button>
          )}
        </>
      }
    >
      <div className="install-app">
        <BrandMark logo={s?.icon_key ?? s?.logo_key} size={48} />
        <div>
          <b>{name}</b>
          <p>{t("install.why")}</p>
        </div>
      </div>
      <div className="install-tabs" role="tablist" aria-label={t("install.title")}>
        {TABS.map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={plat === tb.id} onClick={() => pick(tb.id)}>{t(tb.key)}</button>
        ))}
      </div>
      <div className="install-ill">
        <svg viewBox="0 0 320 220" role="img" aria-label={t(steps[step]!)}>
          <Scene step={step} />
        </svg>
      </div>
      <div className="install-dots" role="tablist" aria-label={t("install.title")}>
        {steps.map((k, i) => (
          <button key={k} type="button" role="tab" aria-selected={i === step} aria-label={t("install.stepOf", { n: i + 1, total: steps.length })} onClick={() => setStep(i)}>
            {i + 1}
          </button>
        ))}
      </div>
      <p className="install-text" aria-live="polite">{t(steps[step]!)}</p>
    </Modal>
  );
}

/**
 * Install: the browser's own dialog where it has one (Chrome, Edge), otherwise the how-to slides.
 * `sheet` must be rendered by the caller. `show` is false once the site runs as an installed app.
 */
export function useInstallFlow() {
  const install = useInstall();
  const [sheet, setSheet] = useState(false);
  const close = useCallback(() => setSheet(false), []);
  const start = async () => {
    if (!(await install.prompt())) setSheet(true);
  };
  return { show: install.show, start, sheet: sheet ? <InstallSheet onClose={close} /> : null };
}

/** The "Install app" button. `tool`: icon-only, inside the screen-tools pill; otherwise a full-width row (menu drawer). */
export function InstallButton({ tool, className = "" }: { tool?: boolean; className?: string }) {
  const flow = useInstallFlow();
  if (!flow.show) return null;
  const label = t("install.button");
  return (
    <>
      {tool ? (
        <button type="button" className={`screen-tool ${className}`.trim()} onClick={flow.start} aria-label={label} title={label}>
          <Download size={18} aria-hidden />
        </button>
      ) : (
        <button type="button" className={`btn btn-outline install-row ${className}`.trim()} onClick={flow.start}>
          <Download size={18} aria-hidden /> {label}
        </button>
      )}
      {flow.sheet}
    </>
  );
}
