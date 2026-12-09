/** The site's language: Lao first, English one tap away. Switching reloads so module-level labels rebuild. */
export type Locale = "lo" | "en";
export const LOCALE_KEY = "edu.locale";
export const DEFAULT_LOCALE: Locale = "lo";

function read(): Locale {
  try {
    const v = localStorage.getItem(LOCALE_KEY);
    return v === "en" || v === "lo" ? v : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}
let current: Locale = read();
export const getLocale = (): Locale => current;

export function setLocale(next: Locale): void {
  if (next === current) return;
  try {
    localStorage.setItem(LOCALE_KEY, next);
  } catch {
    /* private window: still applies for this page */
  }
  current = next;
  window.location.reload();
}
