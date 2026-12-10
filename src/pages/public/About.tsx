import { BookOpenCheck, Eye, History, Target } from "lucide-react";
import { PageHead } from "../../components/ui";
import { L, t } from "../../i18n";
import { useSite } from "../../lib/site";

export function AboutPage({ title }: { title: string }) {
  const site = useSite().data;
  const a = site?.about;
  const items = [
    { key: "vision", icon: Eye, title: t("about.vision") },
    { key: "mission", icon: Target, title: t("about.mission") },
  ];
  return (
    <>
      <PageHead title={title} sub={L(site?.site, "name")} />
      <section className="section">
        <div className="container stack" style={{ maxWidth: 960 }}>
          <div className="vm">
            <div className="icon"><History size={24} /></div>
            <h3>{t("about.history")}</h3>
            <p>{L(a, "history")}</p>
          </div>
          <div className="about-grid">
            {items.map((i) => (
              <div className="vm" key={i.key}>
                <div className="icon"><i.icon size={24} /></div>
                <h3>{i.title}</h3>
                <p>{L(a, i.key)}</p>
              </div>
            ))}
          </div>
          <div className="vm">
            <div className="icon"><BookOpenCheck size={24} /></div>
            <h3>{t("about.curriculum")}</h3>
            <p>{L(a, "curriculum")}</p>
          </div>
        </div>
      </section>
    </>
  );
}
