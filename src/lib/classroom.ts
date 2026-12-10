/** Classroom and attendance: API types, query hooks and the upload helper. */
import { useQuery } from "@tanstack/react-query";
import { api, getToken } from "./api";

export type ClassRole = "teacher" | "student" | "admin";
export interface ClassItem {
  id: string;
  code: string | null;
  name_la: string;
  name_en: string;
  description_la: string;
  description_en: string;
  cover_key: string | null;
  color: string | null;
  academic_year: string | null;
  track: string | null;
  owner_id: string;
  archived: boolean;
  is_template: boolean;
  template_id: string | null;
  role: ClassRole | null;
  students: number;
  teachers: string[];
  lessons: number;
  done: number;
  /** Every lesson, drafts included (templates count these). */
  all_lessons: number;
  owner_la: string;
  owner_en: string;
  can_edit?: boolean;
}
export interface FileInfo {
  id: string;
  name: string;
  kind: "video" | "image" | "document";
  size: number;
  content_type: string;
}
export type MaterialKind = "file" | "video" | "youtube" | "drive" | "link";
export interface Material {
  id?: string;
  kind: MaterialKind;
  title: string;
  url: string | null;
  file: FileInfo | null;
}
export interface Lesson {
  id: string;
  class_id: string;
  section_id: string | null;
  title_la: string;
  title_en: string;
  body_la: string;
  body_en: string;
  status: "draft" | "published" | "scheduled";
  publish_at: string | null;
  comments_on: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  materials: Material[];
  progress: { opened: boolean; video_watched: boolean; completed: boolean };
}
export interface Section {
  id: string;
  title_la: string;
  title_en: string;
  sort_order: number;
}
export interface Announcement {
  id: string;
  author_id: string;
  body: string;
  attachments: Material[];
  created_at: string;
  name_la: string;
  name_en: string;
  photo_key: string | null;
  comments: number;
}
export interface Person {
  id: string;
  login_id?: string | null;
  email?: string | null;
  name_la: string;
  name_en: string;
  photo_key: string | null;
  track?: string | null;
  role: "teacher" | "student";
}
export interface Comment {
  id: string;
  parent_id: string | null;
  author_id: string;
  body: string;
  hidden: boolean;
  created_at: string;
  name_la: string;
  name_en: string;
  photo_key: string | null;
  author_role: string | null;
}
export type AttStatus = "present" | "late" | "absent" | "excused";
export interface AttSession {
  id: string;
  class_id: string;
  topic: string;
  date: string;
  started_ms: number;
  cutoff_ms: number;
  end_ms: number | null;
  closed_ms: number | null;
  open: boolean;
  gps_on: boolean;
  radius_m: number | null;
  counts?: { present: number; late: number; absent: number; excused: number; students: number };
  my_status?: AttStatus | null;
  scanned_ms?: number | null;
}
export interface AttRecord {
  user_id: string;
  login_id: string | null;
  name_la: string;
  name_en: string;
  photo_key: string | null;
  status: AttStatus | null;
  scanned_ms: number | null;
  distance_m: number | null;
  note: string | null;
  edited_at: string | null;
  edited_by_la: string | null;
  edited_by_en: string | null;
}
export interface Dashboard {
  open_sessions: { id: string; topic: string; cutoff_ms: number; end_ms: number | null; class_id: string; name_la: string; name_en: string; role: string; my_status: AttStatus | null }[];
  announcements: { id: string; body: string; created_at: string; class_id: string; class_la: string; class_en: string; name_la: string; name_en: string }[];
  attendance: { total: number; attended: number; late: number };
  progress: { lessons: number; done: number };
}
export interface Notification {
  id: string;
  kind: string;
  class_id: string | null;
  target_id: string | null;
  text: string;
  read_at: string | null;
  created_at: string;
  class_la: string | null;
  class_en: string | null;
}

export const useClasses = (archived = false, all = false) =>
  useQuery({ queryKey: ["classes", archived, all], queryFn: () => api<ClassItem[]>(`/classes?archived=${archived ? 1 : 0}&all=${all ? 1 : 0}`) });
export const useClass = (id: string) => useQuery({ queryKey: ["class", id], queryFn: () => api<ClassItem>(`/classes/${id}`) });
/** The school's shared lesson-template library (teachers and admins). */
export const useTemplates = (enabled = true) => useQuery({ queryKey: ["templates"], queryFn: () => api<ClassItem[]>("/templates"), enabled });
export const useLessons = (id: string) => useQuery({ queryKey: ["lessons", id], queryFn: () => api<{ sections: Section[]; lessons: Lesson[] }>(`/classes/${id}/lessons`) });
export const useNotifications = () => useQuery({ queryKey: ["notifications"], queryFn: () => api<{ items: Notification[]; unread: number }>("/notifications"), refetchInterval: 60_000 });

/** Class colour: its own, else one picked from its id so cards differ. */
const CLASS_COLORS = ["#7a1f2e", "#1f4e79", "#2f6b3a", "#8a4b0f", "#5b2a6e", "#0f6b6b", "#7a3b1f", "#374151"];
export function classColor(c: Pick<ClassItem, "id" | "color">): string {
  if (c.color) return c.color;
  let h = 0;
  for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CLASS_COLORS[h % CLASS_COLORS.length]!;
}
export const classBg = (c: Pick<ClassItem, "id" | "color">) => {
  const col = classColor(c);
  return `linear-gradient(135deg, ${col}, color-mix(in srgb, ${col} 70%, #000))`;
};

export const isTeacherRole = (r: ClassRole | null | undefined) => r === "teacher" || r === "admin";

/** YouTube / Drive links → embeddable URLs. */
export function youtubeId(url: string): string | null {
  const m = /(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/.exec(url);
  return m?.[1] ?? null;
}
export function driveEmbed(url: string): string | null {
  const m = /\/d\/([\w-]{10,})/.exec(url) ?? /[?&]id=([\w-]{10,})/.exec(url);
  return m ? `https://drive.google.com/file/d/${m[1]}/preview` : null;
}

export const fmtSize = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

const SINGLE_MAX = 90 * 1024 * 1024;

/** Uploads a file: in one request when small, in 20 MB parts when large (videos up to the school's limit). */
export async function uploadFile(file: File, opts: { classId?: string | null; visibility?: "public" | "members" | "class"; onProgress?: (pct: number) => void; signal?: AbortSignal } = {}): Promise<FileInfo> {
  const visibility = opts.visibility ?? (opts.classId ? "class" : "public");
  if (file.size <= SINGLE_MAX) {
    const form = new FormData();
    form.set("file", file);
    form.set("visibility", visibility);
    if (opts.classId) form.set("class_id", opts.classId);
    return xhrUpload("POST", "/api/files", form, (p) => opts.onProgress?.(p), opts.signal).then((r) => r as FileInfo);
  }
  const start = await api<{ id: string; partSize: number; parts: number }>("/files/multipart", { body: { name: file.name, type: file.type || "application/octet-stream", size: file.size, visibility, class_id: opts.classId ?? null } });
  const parts: { partNumber: number; etag: string }[] = [];
  try {
    for (let n = 1; n <= start.parts; n++) {
      const blob = file.slice((n - 1) * start.partSize, n * start.partSize);
      const done = (n - 1) * start.partSize;
      const r = (await xhrUpload("PUT", `/api/files/multipart/${start.id}/${n}`, blob, (p) => opts.onProgress?.(Math.round(((done + (p / 100) * blob.size) / file.size) * 100)), opts.signal)) as { partNumber: number; etag: string };
      parts.push(r);
    }
    return await api<FileInfo>(`/files/multipart/${start.id}/done`, { body: { parts } });
  } catch (e) {
    await api(`/files/multipart/${start.id}`, { method: "DELETE" }).catch(() => undefined);
    throw e;
  }
}

function xhrUpload(method: string, url: string, body: Blob | FormData, onProgress: (pct: number) => void, signal?: AbortSignal): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open(method, url);
    const token = getToken();
    if (token) x.setRequestHeader("authorization", `Bearer ${token}`);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => {
      const data = (() => {
        try {
          return JSON.parse(x.responseText) as unknown;
        } catch {
          return null;
        }
      })();
      if (x.status >= 200 && x.status < 300) resolve(data);
      else reject(new Error((data as { error?: { message?: string } } | null)?.error?.message ?? `HTTP ${x.status}`));
    };
    x.onerror = () => reject(new Error("Network error"));
    signal?.addEventListener("abort", () => x.abort());
    x.send(body);
  });
}
