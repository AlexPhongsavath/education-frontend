import { useEffect } from "react";
import { mediaUrl } from "./api";

/**
 * The school's logo as the app's icon: the browser tab (favicon), iPhone/iPad "Add to Home Screen"
 * (apple-touch-icon) and, through /api/public/manifest.webmanifest, Android/desktop "Install app".
 *
 * Home-screen icons must be square and opaque (iOS turns see-through corners black), so the logo is
 * drawn centred on a white square. When a logo is saved, Settings makes a 512×512 PNG of it once
 * (site.icon_key) for the manifest and iOS; before that exists the square is drawn here in the browser.
 * Both links are remembered so boot.js can show them before the app loads.
 */

const DEFAULT_FAVICON = "/favicon.svg";
const DEFAULT_TOUCH = "/apple-touch-icon.png";
export const FAVICON_KEY = "edu.icon";
export const TOUCH_KEY = "edu.touchIcon";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => (img.naturalWidth && img.naturalHeight ? resolve(img) : reject(new Error("empty image")));
    img.onerror = () => reject(new Error("image failed to load"));
    img.src = src;
  });
}

/** The logo centred on a white `size`×`size` square, with `pad` (a fraction of the side) kept clear on each edge. */
export async function squareIcon(src: string, size: number, pad = 0.08): Promise<HTMLCanvasElement> {
  const img = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  const room = size * (1 - 2 * pad);
  const scale = Math.min(room / img.naturalWidth, room / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  return canvas;
}

/** The 512×512 PNG Settings uploads beside the logo. */
export async function iconFile(logoSrc: string): Promise<File> {
  const canvas = await squareIcon(logoSrc, 512);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("could not make the icon");
  return new File([blob], "app-icon-512.png", { type: "image/png" });
}

function remember(key: string, value: string | null) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* storage blocked (or full): the icon still changes for this visit */
  }
}

function setLink(rel: string, href: string, type?: string) {
  const link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) return;
  link.href = href;
  // An uploaded logo may be png/jpg/webp, so only the default icon states its type.
  if (type) link.type = type;
  else link.removeAttribute("type");
}

let latest = 0;

/** Follow the school's logo (from /api/public/site). `site` undefined = not loaded yet: leave what boot.js put up. */
export function useSchoolIcon(site: { logo_key: string | null; icon_key?: string | null } | undefined) {
  const known = site !== undefined;
  const logo = site?.logo_key ?? null;
  const icon = site?.icon_key ?? null;
  useEffect(() => {
    if (!known) return;
    const run = ++latest;
    const favicon = logo ? mediaUrl(logo)! : null;
    setLink("icon", favicon ?? DEFAULT_FAVICON, favicon ? undefined : "image/svg+xml");
    remember(FAVICON_KEY, favicon);

    const setTouch = (href: string | null) => {
      if (run !== latest) return; // a newer logo was asked for meanwhile
      setLink("apple-touch-icon", href ?? DEFAULT_TOUCH);
      remember(TOUCH_KEY, href);
    };
    if (icon) setTouch(mediaUrl(icon)!);
    else if (!favicon) setTouch(null);
    else
      squareIcon(favicon, 180)
        .then((c) => setTouch(c.toDataURL("image/png")))
        .catch(() => setTouch(null));
  }, [known, logo, icon]);
}
