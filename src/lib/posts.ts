import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./api";
import type { ContentModule, Page, Post } from "./types";

export function usePosts(module: ContentModule, opts: { page?: number; limit?: number; category?: string | null; group?: string | null; q?: string; from?: string; to?: string } = {}) {
  const qs = new URLSearchParams({ module, page: String(opts.page ?? 1), limit: String(opts.limit ?? 12) });
  if (opts.category) qs.set("category", opts.category);
  if (opts.group) qs.set("group", opts.group);
  if (opts.q) qs.set("q", opts.q);
  if (opts.from) qs.set("from", opts.from);
  if (opts.to) qs.set("to", opts.to);
  return useQuery({ queryKey: ["posts", qs.toString()], queryFn: () => api<Page<Post>>(`/public/posts?${qs}`), placeholderData: keepPreviousData });
}

export function usePost(id: string | undefined) {
  return useQuery({ queryKey: ["post", id], queryFn: () => api<Post>(`/public/posts/${id}`), enabled: !!id });
}
