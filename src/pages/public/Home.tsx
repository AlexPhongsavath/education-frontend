import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, CalendarDays, GraduationCap, Hospital, LayoutGrid, QrCode } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { EventItem, PostCard } from "../../components/content";
import { Empty, ErrorState, Loading, Pattern, SectionHead } from "../../components/ui";
import { L, t } from "../../i18n";
import { api, mediaUrl } from "../../lib/api";
import { useMenu } from "../../lib/menu";
import { usePosts } from "../../lib/posts";
import { useSite } from "../../lib/site";
import type { Home as HomeData } from "../../lib/types";

const HERO_MS = 5000;

/** The first ~280 characters of a text, cut at a word or sentence break. */
function clip(text: string, max = 280): string {
  const s = text.trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const at = Math.max(cut.lastIndexOf(" "), cut.lastIndexOf("."));
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).trimEnd()}…`;
}

function Hero({ data }: { data: HomeData }) {
  const site = useSite().data;
  const slides = data.banners.length
    ? data.banners
    : [{ id: "x", title_la: site?.site.name_la ?? "", title_en: site?.site.name_en ?? "", summary_la: site?.site.parent_la ?? "", summary_en: site?.site.parent_en ?? "", image_key: null, url: null }];
  const count = slides.length;
  const [{ i, prev, dir }, setPos] = useState({ i: 0, prev: -1, dir: 1 });
  const [paused, setPaused] = useState(false);
  const go = (n: number, d: number) => setPos((p) => (n === p.i ? p : { i: n, prev: p.i, dir: d }));
  const next = () => go((i + 1) % count, 1);
  const back = () => go((i - 1 + count) % count, -1);

  // Auto-advance every HERO_MS; hovering pauses and resumes with the time that was left.
  const remaining = useRef(HERO_MS);
  const shownI = useRef(i);
  useEffect(() => {
    if (shownI.current !== i) { shownI.current = i; remaining.current = HERO_MS; }
    if (count < 2 || paused) return;
    const start = Date.now();
    const id = setTimeout(() => setPos((p) => ({ i: (p.i + 1) % count, prev: p.i, dir: 1 })), remaining.current);
    return () => { clearTimeout(id); remaining.current = Math.max(0, remaining.current - (Date.now() - start)); };
  }, [i, paused, count]);

  const touchX = useRef<number | null>(null);
  const slideClass = (n: number) =>
    n === i ? (prev < 0 ? " on" : dir > 0 ? " on in-next" : " on in-prev")
    : n === prev ? (dir > 0 ? " out-next" : " out-prev") : "";
  return (
    <section
      className={`hero${paused ? " paused" : ""}`}
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
      onTouchEnd={(e) => {
        if (touchX.current == null || count < 2) return;
        const x = e.changedTouches[0]?.clientX;
        if (x == null) return;
        const dx = x - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) (dx < 0 ? next : back)();
      }}
    >
      {slides.map((b, n) => (
        <div key={b.id} className={`hero-slide${slideClass(n)}`} aria-hidden={n !== i} role="group" aria-roledescription="slide">
          <div className={`hero-bg${b.image_key ? " has-img" : ""}`}>{b.image_key && <img src={mediaUrl(b.image_key)} alt="" />}</div>
          {!b.image_key && <Pattern id={`hp${n}`} />}
          <div className="container">
            <div className="hero-inner">
              <span className="hero-kicker">{L(site?.site, "parent")}</span>
              <h1>{L(b, "title")}</h1>
              {L(b, "summary") && <p>{L(b, "summary")}</p>}
              <div className="row wrap">
                <Link to={b.url || "/about"} className="btn btn-light" tabIndex={n === i ? 0 : -1}>
                  {t("common.readMore")} <ArrowRight size={18} />
                </Link>
                <Link to="/learn" className="btn btn-onDark" tabIndex={n === i ? 0 : -1}>
                  <BookOpen size={18} /> {t("home.classroomTitle")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      ))}
      {count > 1 && (
        <>
          <div className="hero-dots">
            <div className="container">
              {slides.map((b, n) => (
                <button key={b.id} type="button" aria-label={`${n + 1} / ${count}`} aria-current={n === i} onClick={() => go(n, n > i ? 1 : -1)} />
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export function HomePage() {
  const site = useSite().data;
  const q = useQuery({ queryKey: ["home"], queryFn: () => api<HomeData>("/public/home") });
  const menu = useMenu();
  const hospitals = usePosts("hospital", { limit: 8 });
  const medical = menu.medical;
  const showNews = menu.on("news");
  const showEvents = menu.on("calendar");
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  const d = q.data;
  const h = site?.home;
  // A school that hasn't written its home intro yet: greet with its name and the start of its About history.
  const introTitle = L(h, "intro_title") || (site ? t("home.welcome", { name: L(site.site, "name") }) : "");
  const introText = L(h, "intro") || clip(L(site?.about, "history")) || L(site?.site, "parent");
  return (
    <>
      {d ? <Hero data={d} /> : <div className="hero" style={{ minHeight: 440 }} />}

      <section className="section">
        <div className="container intro">
          <div>
            <span className="eyebrow">{menu.label("about")}</span>
            <h2>{introTitle}</h2>
            {introText && <p>{introText}</p>}
            {menu.on("about") && (
              <Link to="/about" className="link-more">
                {t("common.readMore")} <ArrowRight size={16} />
              </Link>
            )}
          </div>
          {h && h.counters.length > 0 && (
            <div className="stats">
              {h.counters.map((c, i) => (
                <div className="stat" key={i}>
                  <b>{c.value}</b>
                  <span>{L(c, "label")}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {(showNews || showEvents) && <section className="section alt">
        <div className={showNews && showEvents ? "container news-layout" : "container"}>
          {showNews && <div>
            <SectionHead
              eyebrow={menu.label("news")}
              title={t("home.latestNews")}
              action={
                <Link to="/news" className="link-more">
                  {t("common.viewAll")} <ArrowRight size={16} />
                </Link>
              }
            />
            {!d ? <Loading rows={2} height={300} /> : d.news.length === 0 ? <Empty /> : (
              <div className="grid grid-2">
                {d.news.slice(0, 4).map((p) => (
                  <PostCard key={p.id} post={p} to={`/news/${p.id}`} />
                ))}
              </div>
            )}
          </div>}
          {showEvents && <aside>
            <SectionHead eyebrow={menu.label("calendar")} title={t("home.upcoming")} />
            {!d ? <Loading rows={3} height={80} /> : d.events.length === 0 ? <Empty text={t("home.noEvents")} icon={<CalendarDays size={40} />} /> : (
              <div className="events">
                {d.events.map((e) => (
                  <EventItem key={e.id} post={e} />
                ))}
              </div>
            )}
            <Link to="/calendar" className="link-more" style={{ marginTop: 16 }}>
              {menu.label("calendar")} <ArrowRight size={16} />
            </Link>
          </aside>}
        </div>
      </section>}

      {menu.on("activities") && <section className="section">
        <div className="container">
          <SectionHead
            eyebrow={menu.label("activities")}
            title={t("home.activities")}
            action={
              <Link to="/activities" className="link-more">
                {t("common.viewAll")} <ArrowRight size={16} />
              </Link>
            }
          />
          {!d ? <Loading rows={3} height={280} /> : d.activities.length === 0 ? <Empty /> : (
            <div className="grid grid-3">
              {d.activities.slice(0, 3).map((p) => (
                <PostCard key={p.id} post={p} to={`/activities/${p.id}`} />
              ))}
            </div>
          )}
        </div>
      </section>}

      <section className="section tight">
        <div className="container">
          <div className="band">
            {medical ? (
              <svg className="band-art" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" strokeWidth="3" />
                <path d="M40 18h20v22h22v20H60v22H40V60H18V40h22z" fill="currentColor" />
              </svg>
            ) : <GraduationCap className="band-art" strokeWidth={1.25} aria-hidden="true" />}
            <div>
              <h2>{t("home.classroomTitle")}</h2>
              <p>{t("home.classroomText")}</p>
            </div>
            <div className="cta">
              <Link to="/learn" className="btn btn-light">
                <BookOpen size={18} /> {t("home.classroomCta")}
              </Link>
              <Link to="/learn/scan" className="btn btn-onDark">
                <QrCode size={18} /> QR
              </Link>
            </div>
          </div>
        </div>
      </section>

      {menu.on("hospitals") && hospitals.data && hospitals.data.items.length > 0 && (
        <section className="section tight">
          <div className="container">
            <SectionHead eyebrow={menu.label("hospitals")} title={menu.label("hospitals")} />
            <div className="grid grid-3">
              {hospitals.data.items.map((p) => (
                <div key={p.id} className="card" style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: 20 }}>
                  <span className="ficon" style={{ width: 48, height: 48, borderRadius: 12, display: "grid", placeItems: "center", background: "var(--primary-soft)", color: "var(--primary)", flex: "none" }}>
                    {medical ? <Hospital size={24} /> : <LayoutGrid size={24} />}
                  </span>
                  <div>
                    <strong style={{ display: "block", lineHeight: 1.4 }}>{L(p, "title")}</strong>
                    <span className="muted" style={{ fontSize: 13 }}>{L(p, "summary")}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
