/**
 * Site Worker for every school: serves the built app (dist/) and forwards /api/* to the backend Worker
 * over the API service binding. The browser's host goes along in x-forwarded-host, which is how the
 * backend knows which school this is (im-nuhs.<base>, or a school's own domain).
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const headers = new Headers(request.headers);
      headers.set("x-forwarded-host", url.host); // always overwrite: never trust one sent by the browser
      return env.API.fetch(new Request(request, { headers }));
    }
    return env.ASSETS.fetch(request);
  },
};
