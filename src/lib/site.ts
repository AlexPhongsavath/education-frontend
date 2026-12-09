import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import type { Site } from "./types";

/** The school's public settings: names, logo, theme, contact, tracks. Loaded once per visit. */
export function useSite() {
  return useQuery({ queryKey: ["site"], queryFn: () => api<Site>("/public/site"), staleTime: 5 * 60_000 });
}
