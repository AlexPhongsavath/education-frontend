export type ContentModule = "news" | "activity" | "staff" | "resident" | "research" | "award" | "document" | "event" | "link" | "banner" | "popup" | "hospital" | "page";

export interface Post {
  id: string;
  module: ContentModule;
  title_la: string;
  title_en: string;
  summary_la: string;
  summary_en: string;
  body_la: string;
  body_en: string;
  image_key: string | null;
  gallery: string[];
  file_key: string | null;
  file_name: string | null;
  url: string | null;
  category: string | null;
  date: string | null;
  end_date: string | null;
  extra: Record<string, unknown>;
  sort_order: number;
  status: "draft" | "published";
  protected: boolean;
  views: number;
  created_at: string;
  updated_at: string;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
export interface Track {
  id: string;
  group: "resident" | "intern" | null;
  name_la: string;
  name_en: string;
}
export type PageLayout = "cards" | "people" | "posts" | "text";
export interface PageGroup {
  id: string;
  name_la: string;
  name_en: string;
}
/** One page of the public menu: a built-in page, or one of the school's own (/p/<id>). */
export interface MenuItem {
  id: string;
  type: "builtin" | "custom" | "heading";
  on: boolean;
  label_la: string;
  label_en: string;
  layout?: PageLayout;
  groups?: PageGroup[];
  /** The menu-bar item this page sits under (its dropdown). */
  parent?: string;
}
export type Look = "medical" | "general";
export interface MenuSettings {
  sector: string;
  look?: Look;
  items: MenuItem[];
  grouped?: boolean;
}
export interface Site {
  school: { id: string; slug: string; name_la: string; name_en: string };
  site: {
    name_la: string;
    name_en: string;
    short_la: string;
    short_en: string;
    parent_la: string;
    parent_en: string;
    logo_key: string | null;
    icon_key?: string | null;
    address_la: string;
    address_en: string;
    phone: string;
    email: string;
    facebook: string;
    youtube: string;
    map_embed_url: string;
    footer_la: string;
    footer_en: string;
  };
  theme: { brand: string; surface: "cream" | "white" | "stone" };
  home: { intro_title_la: string; intro_title_en: string; intro_la: string; intro_en: string; counters: { label_la: string; label_en: string; value: string }[] };
  about: Record<string, string>;
  tracks: Track[];
  menu?: MenuSettings;
  auth: { google_client_id: string | null };
}
export interface Home {
  banners: Post[];
  news: Post[];
  events: Post[];
  activities: Post[];
  popup: Post | null;
  visitors: { today: number; total: number };
  counts: { staff: number; residents: number };
}
export interface Me {
  id: string;
  login_id: string | null;
  email: string | null;
  email_verified: boolean;
  name_la: string;
  name_en: string;
  phone: string | null;
  photo_key: string | null;
  track: string | null;
  cohort: string | null;
  google_linked: boolean;
  roles: string[];
  permissions: string[];
  must_set_email: boolean;
  must_change_password: boolean;
}
