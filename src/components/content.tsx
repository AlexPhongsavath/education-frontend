import { Calendar, Clock, Eye, MapPin, Newspaper, Stethoscope } from "lucide-react";
import { Link } from "react-router-dom";
import { fmtDate, L, monthName, t } from "../i18n";
import { mediaUrl } from "../lib/api";
import type { Post } from "../lib/types";

export function Cover({ id, alt, icon }: { id: string | null; alt: string; icon?: "news" | "activity" }) {
  if (id) return <img src={mediaUrl(id)} alt={alt} loading="lazy" />;
  return (
    <div className="placeholder-art" aria-hidden="true">
      {icon === "activity" ? <Stethoscope size={56} strokeWidth={1.25} /> : <Newspaper size={56} strokeWidth={1.25} />}
    </div>
  );
}

const CATEGORY: Record<string, () => string> = {
  news: () => t("news.category.news"),
  announcement: () => t("news.category.announcement"),
};

export function PostCard({ post, to }: { post: Post; to: string }) {
  const title = L(post, "title");
  return (
    <Link className="card" to={to}>
      <div className="card-media">
        <Cover id={post.image_key} alt="" icon={post.module === "activity" ? "activity" : "news"} />
      </div>
      <div className="card-body">
        {post.category && CATEGORY[post.category] && <span className={`badge${post.category === "announcement" ? " gold" : ""}`} style={{ alignSelf: "flex-start" }}>{CATEGORY[post.category]!()}</span>}
        <h3 className="card-title">{title}</h3>
        {L(post, "summary") && <p className="card-text">{L(post, "summary")}</p>}
        <div className="card-meta">
          <span className="row" style={{ gap: 4 }}>
            <Calendar size={14} /> {fmtDate(post.date)}
          </span>
          {post.views > 0 && (
            <span className="row" style={{ gap: 4 }}>
              <Eye size={14} /> {post.views}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function DateBox({ date }: { date: string | null }) {
  if (!date) return null;
  const d = new Date(`${date}T00:00:00`);
  const month = monthName(d.getMonth(), true);
  return (
    <div className="datebox" aria-hidden="true">
      <div className="m">{month}</div>
      <div className="d">{d.getDate()}</div>
    </div>
  );
}

export function EventItem({ post }: { post: Post }) {
  const place = L(post.extra as Record<string, string>, "place");
  const time = post.extra.time as string | undefined;
  return (
    <article className="event">
      <DateBox date={post.date} />
      <div className="grow">
        <h3>{L(post, "title")}</h3>
        <div className="meta">
          <span>
            <Calendar size={13} /> {fmtDate(post.date)}
            {post.end_date && post.end_date !== post.date ? ` – ${fmtDate(post.end_date)}` : ""}
          </span>
          {time && (
            <span>
              <Clock size={13} /> {time}
            </span>
          )}
          {place && (
            <span>
              <MapPin size={13} /> {place}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

/** Initials for an avatar without a photo (Lao names: first letter of the first two words after a title). */
export function initials(name: string): string {
  const words = name.replace(/^(ຮສ\.|ສ\.|ດຣ\.|ທ່ານ|Assoc\.|Prof\.|Dr\.|Ms\.|Mr\.|Mrs\.)\s*/g, "").replace(/^(ດຣ\.|Dr\.|Prof\.)\s*/g, "").trim().split(/\s+/);
  // Lao words can start with a vowel sign written before the consonant (ເ ແ ໂ ໃ ໄ): use the consonant.
  // A number is kept whole, so "Resident 10" gives R10, not R1.
  const first = (w: string) => /^\d+$/.test(w) ? w : /[\u0E81-\u0EAE\u0EDC-\u0EDF]|[A-Za-z0-9]/.exec(w)?.[0] ?? [...w][0] ?? "";
  return words.slice(0, 2).map(first).join("").toUpperCase();
}
