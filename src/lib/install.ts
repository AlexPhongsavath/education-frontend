import { useSyncExternalStore } from "react";

/**
 * "Install app" (PWA). Chrome and Edge on Android and desktop fire `beforeinstallprompt`: we keep it and
 * open the real install dialog on tap. Safari (iPhone, iPad, Mac) and Firefox never do, so the button opens
 * a short how-to sheet instead. Imported from main.tsx so the event is caught even before the page renders.
 */
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export type Platform = "ios" | "android" | "desktop";

let deferred: InstallEvent | null = null;
const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.matchMedia?.("(display-mode: fullscreen)").matches || (navigator as { standalone?: boolean }).standalone === true;
let installed = isStandalone();
let version = 0;
const subs = new Set<() => void>();
const emit = () => {
  version++;
  subs.forEach((f) => f());
};

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferred = e as InstallEvent;
  emit();
});
window.addEventListener("appinstalled", () => {
  installed = true;
  deferred = null;
  emit();
});

export function platform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch points give it away.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

export function useInstall() {
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => version,
  );
  return {
    /** False once the site runs as an installed app. */
    show: !installed,
    /** The browser has its own install dialog ready. */
    native: deferred !== null,
    /** Opens the browser's install dialog; false if there is none (show the how-to sheet). */
    prompt: async (): Promise<boolean> => {
      const ev = deferred;
      if (!ev) return false;
      deferred = null;
      await ev.prompt();
      const choice = await ev.userChoice.catch(() => null);
      if (choice?.outcome === "accepted") installed = true;
      emit();
      return true;
    },
  };
}
