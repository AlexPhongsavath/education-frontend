import { useEffect, useState } from "react";

/** Whole-app full screen (kiosk tablets), like the POS. Targets <html>, so it stays on across route changes. */
export function useFullscreen() {
  const [on, setOn] = useState(() => Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setOn(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggle = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => undefined));
  // iPhone Safari has no element full screen: the button is hidden there.
  return { on, toggle, supported: typeof document.documentElement.requestFullscreen === "function" && document.fullscreenEnabled !== false };
}
