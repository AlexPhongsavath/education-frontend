/**
 * Site Worker for every school: serves the built app (dist/) and forwards /api/* to the backend Worker
 * over the API service binding. The browser's host goes along in x-forwarded-host, which is how the
 * backend knows which school this is (im-nuhs.<base>, or a school's own domain).
 *
 * The page itself (index.html) is the same file for every school, and link previews (WhatsApp, Facebook,
 * LINE) read it without running JavaScript. So each HTML response gets the school's name and logo written
 * into its <title>, og:* tags and apple-touch-icon here.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return env.API.fetch(toApi(request, url));

    const res = await env.ASSETS.fetch(request);
    if (!(res.headers.get("content-type") || "").includes("text/html")) return res;

    const school = await schoolFor(env, url);
    return school ? brand(res, school, url) : res;
  },
};

function toApi(request, url) {
  const headers = new Headers(request.headers);
  headers.set("x-forwarded-host", url.host); // always overwrite: never trust one sent by the browser
  return new Request(request, { headers });
}

/** The school's name, faculty line, brand colour and logo, or null if the API can't say (the page still works). */
async function schoolFor(env, url) {
  try {
    const res = await env.API.fetch(
      new Request(new URL("/api/public/site", url), { headers: { "x-forwarded-host": url.host, accept: "application/json" } }),
    );
    if (!res.ok) return null;
    const { school = {}, site = {}, theme = {} } = await res.json();
    const name = site.name_la || site.name_en || school.name_la || school.name_en || "";
    const imageKey = site.icon_key || site.logo_key; // icon_key: the 512×512 PNG drawn from the logo
    // Second line of the preview: the faculty line, but never a repeat of the title (then the English name).
    const description = [site.parent_la, site.name_en, site.parent_en].find((t) => t && t !== name) || "";
    return {
      name,
      description,
      image: imageKey ? new URL(`/api/media/${encodeURIComponent(imageKey)}`, url).href : null,
      square: Boolean(site.icon_key),
      brand: theme.brand || null,
    };
  } catch {
    return null;
  }
}

function brand(res, s, url) {
  const set = (attr, value) => ({ element: (el) => value != null && el.setAttribute(attr, value) });
  const name = s.name || null;
  let rewriter = new HTMLRewriter()
    .on("title", { element: (el) => name && el.setInnerContent(name) })
    .on('meta[property="og:site_name"]', set("content", name))
    .on('meta[property="og:title"]', set("content", name))
    .on('meta[name="description"]', set("content", s.description))
    .on('meta[property="og:description"]', set("content", s.description))
    .on('meta[property="og:url"]', set("content", url.origin + url.pathname))
    .on('meta[name="theme-color"]', set("content", s.brand));
  if (s.image) {
    rewriter = rewriter
      .on('meta[property="og:image"]', set("content", s.image))
      .on('link[rel="apple-touch-icon"]', set("href", s.image));
    // An old logo (saved before 512×512 icons were made) has unknown size: don't claim 512×512 for it.
    if (!s.square) rewriter = rewriter.on('meta[property^="og:image:"]', { element: (el) => el.remove() });
  } else {
    rewriter = rewriter.on('meta[property="og:image"]', set("content", new URL("/icon-512.png", url).href));
  }
  return rewriter.transform(res);
}
