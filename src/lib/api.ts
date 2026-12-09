/** Calls to the backend (/api, same origin: the frontend Worker forwards it). */
const TOKEN_KEY = "edu.token";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage blocked */
  }
}

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export async function api<T>(path: string, init: { method?: string; body?: unknown; raw?: BodyInit; headers?: Record<string, string> } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers ?? {}) };
  const token = getToken();
  if (token) headers.authorization = `Bearer ${token}`;
  let body: BodyInit | undefined = init.raw;
  if (init.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  const res = await fetch(`/api${path}`, { method: init.method ?? (body ? "POST" : "GET"), headers, body });
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as { error?: { code: string; message: string; details?: unknown } } | null;
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    throw new ApiError(res.status, data?.error?.code ?? "error", data?.error?.message ?? `HTTP ${res.status}`, data?.error?.details);
  }
  return data as T;
}

/** URL of an uploaded file. Protected files carry the sign-in token (an <img>/<video> can't send headers). */
export function mediaUrl(id: string | null | undefined, opts: { protected?: boolean; download?: boolean } = {}): string | undefined {
  if (!id) return undefined;
  const q = new URLSearchParams();
  const token = opts.protected ? getToken() : null;
  if (token) q.set("t", token);
  if (opts.download) q.set("download", "1");
  const qs = q.toString();
  return `/api/media/${id}${qs ? `?${qs}` : ""}`;
}
