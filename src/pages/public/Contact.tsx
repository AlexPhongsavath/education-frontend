import { Facebook, Mail, MapPin, Phone, Youtube } from "lucide-react";
import { PageHead } from "../../components/ui";
import { L, t } from "../../i18n";
import { useSite } from "../../lib/site";

export function ContactPage({ title }: { title: string }) {
  const s = useSite().data?.site;
  return (
    <>
      <PageHead title={title} sub={L(s, "name")} />
      <section className="section">
        <div className="container contact-grid">
          <div className="panel">
            {L(s, "address") && <div className="contact-item"><span className="ci"><MapPin size={20} /></span><div><b>{t("contact.address")}</b>{L(s, "address")}</div></div>}
            {s?.phone && <div className="contact-item"><span className="ci"><Phone size={20} /></span><div><b>{t("contact.phone")}</b><a href={`tel:${s.phone.replace(/\s/g, "")}`}>{s.phone}</a></div></div>}
            {s?.email && <div className="contact-item"><span className="ci"><Mail size={20} /></span><div><b>{t("contact.email")}</b><a href={`mailto:${s.email}`}>{s.email}</a></div></div>}
            {(s?.facebook || s?.youtube) && (
              <div className="contact-item">
                <span className="ci"><Facebook size={20} /></span>
                <div>
                  <b>{t("contact.follow")}</b>
                  <div className="row">
                    {s?.facebook && <a href={s.facebook} target="_blank" rel="noreferrer">Facebook</a>}
                    {s?.youtube && <a href={s.youtube} target="_blank" rel="noreferrer"><Youtube size={16} /> YouTube</a>}
                  </div>
                </div>
              </div>
            )}
          </div>
          {s?.map_embed_url ? <iframe className="map" title={t("contact.map")} src={s.map_embed_url} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /> : <div className="map" />}
        </div>
      </section>
    </>
  );
}
