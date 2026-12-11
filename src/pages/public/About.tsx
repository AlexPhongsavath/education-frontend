import { BookOpenCheck, Eye, History, Target } from "lucide-react";
import { PreviewBar, usePreview } from "../../components/preview";
import { PageHead } from "../../components/ui";
import { L, t, tIn, type Key } from "../../i18n";
import { useSite } from "../../lib/site";

export function AboutPage({ title }: { title: string }) {
  const site = useSite().data;
  const draft = usePreview<Record<string, string>>("about");
  return (
    <>
      {draft && <PreviewBar />}
      <PageHead title={title} sub={L(site?.site, "name")} />
      <AboutBody a={draft ?? site?.about} />
    </>
  );
}

/**
 * The About sections. The editor's preview panel passes `lang` to show one language, whatever the
 * screen language; the public page follows the screen language.
 */
export function AboutBody({ a, lang }: { a?: Record<string, string>; lang?: "la" | "en" }) {
  const text = (k: string) => (lang ? (a?.[`${k}_${lang}`] ?? "") : L(a, k));
  const tr = (k: Key) => (lang ? tIn(lang, k) : t(k));
  const box = (key: string, Icon: typeof Eye, title: Key) => (
    <div className="vm" key={key} lang={lang === "la" ? "lo" : lang}>
      <div className="icon"><Icon size={24} /></div>
      <h3>{tr(title)}</h3>
      <p>{text(key)}</p>
    </div>
  );
  return (
    <section className="section">
      <div className="container stack" style={{ maxWidth: 960 }}>
        {box("history", History, "about.history")}
        <div className="about-grid">
          {box("vision", Eye, "about.vision")}
          {box("mission", Target, "about.mission")}
        </div>
        {box("curriculum", BookOpenCheck, "about.curriculum")}
      </div>
    </section>
  );
}
