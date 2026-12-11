import { en, type Key } from "./en";
import { getLocale } from "./locale";
import { lo } from "./lo";

export { getLocale, setLocale, type Locale } from "./locale";
export type { Key };
export type Vars = Record<string, string | number>;

/** `t("key", {n: 3})`: Lao or English; an empty Lao string falls back to English. */
export function t(key: Key, vars?: Vars): string {
  const text = (getLocale() === "lo" ? lo[key] : en[key]) || en[key] || key;
  return vars ? text.replace(/\{(\w+)\}/g, (w, n: string) => (n in vars ? String(vars[n]) : w)) : text;
}

/** A text in a given language, whatever the screen language (editor previews of one language). */
export const tIn = (lang: "la" | "en", key: Key): string => (lang === "la" ? lo[key] : en[key]) || en[key] || key;

/** Picks the Lao or English field of bilingual data: L(post, "title") → post.title_la / post.title_en. */
export function L<T extends object>(obj: T | null | undefined, field: string): string {
  if (!obj) return "";
  const o = obj as Record<string, unknown>;
  const la = (o[`${field}_la`] as string | undefined) ?? "";
  const en = (o[`${field}_en`] as string | undefined) ?? "";
  return getLocale() === "lo" ? la || en : en || la;
}

const LOCALE_TAG = () => (getLocale() === "lo" ? "lo-LA" : "en-GB");

/** Lao month and weekday names: written here because not every browser ships Lao date data. */
export const LAO_MONTHS = ["ມັງກອນ", "ກຸມພາ", "ມີນາ", "ເມສາ", "ພຶດສະພາ", "ມິຖຸນາ", "ກໍລະກົດ", "ສິງຫາ", "ກັນຍາ", "ຕຸລາ", "ພະຈິກ", "ທັນວາ"];
export const LAO_WEEKDAYS = ["ອາທິດ", "ຈັນ", "ອັງຄານ", "ພຸດ", "ພະຫັດ", "ສຸກ", "ເສົາ"]; // Sunday first, like Date.getDay()
const EN_MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const monthName = (m: number, short = false) => (getLocale() === "lo" ? LAO_MONTHS[m]! : short ? EN_MONTHS_SHORT[m]! : new Intl.DateTimeFormat("en-GB", { month: "long" }).format(new Date(2024, m, 1)));
export const weekdayName = (d: number, short = false) => (getLocale() === "lo" ? LAO_WEEKDAYS[d]! : new Intl.DateTimeFormat("en-GB", { weekday: short ? "short" : "long" }).format(new Date(2024, 0, 7 + d)));

const toDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
/** "14 ທັນວາ 2026" / "14 Dec 2026"; withTime adds HH:MM. */
export function fmtDate(iso: string | null | undefined, opts: { month?: "short" | "long"; noDay?: boolean; withTime?: boolean } = {}): string {
  if (!iso) return "";
  const d = toDate(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = [opts.noDay ? "" : String(d.getDate()), monthName(d.getMonth(), opts.month !== "long"), String(d.getFullYear())].filter(Boolean).join(" ");
  return opts.withTime ? `${parts}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : parts;
}
export const fmtTime = (ms: number | string) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
export const fmtNumber = (n: number) => new Intl.NumberFormat(LOCALE_TAG()).format(n);
