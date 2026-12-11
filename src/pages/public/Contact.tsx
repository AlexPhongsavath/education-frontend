import { Facebook, Mail, MapPin, Phone, Youtube } from "lucide-react";
import { PreviewBar, usePreview } from "../../components/preview";
import { PageHead } from "../../components/ui";
import { L, t, tIn, type Key } from "../../i18n";
import { useSite } from "../../lib/site";
import type { Site } from "../../lib/types";

export type ContactFields = Pick<Site["site"], "address_la" | "address_en" | "phone" | "email" | "facebook" | "youtube" | "map_embed_url">;

export function ContactPage({ title }: { title: string }) {
  const s = useSite().data?.site;
  const draft = usePreview<ContactFields>("contact");
  return (
    <>
      {draft && <PreviewBar />}
      <PageHead title={title} sub={L(s, "name")} />
      <ContactBody c={draft ?? s} />
    </>
  );
}

/** The contact details and map; the editor's preview panel passes `lang` to show one language. */
export function ContactBody({ c, lang }: { c?: ContactFields; lang?: "la" | "en" }) {
  const tr = (k: Key) => (lang ? tIn(lang, k) : t(k));
  const address = lang ? (c?.[`address_${lang}`] ?? "") : L(c, "address");
  return (
    <section className="section">
      <div className="container contact-grid" lang={lang === "la" ? "lo" : lang}>
        <div className="panel">
          {address && <div className="contact-item"><span className="ci"><MapPin size={20} /></span><div><b>{tr("contact.address")}</b>{address}</div></div>}
          {c?.phone && <div className="contact-item"><span className="ci"><Phone size={20} /></span><div><b>{tr("contact.phone")}</b><a href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a></div></div>}
          {c?.email && <div className="contact-item"><span className="ci"><Mail size={20} /></span><div><b>{tr("contact.email")}</b><a href={`mailto:${c.email}`}>{c.email}</a></div></div>}
          {(c?.facebook || c?.youtube) && (
            <div className="contact-item">
              <span className="ci"><Facebook size={20} /></span>
              <div>
                <b>{tr("contact.follow")}</b>
                <div className="row">
                  {c?.facebook && <a href={c.facebook} target="_blank" rel="noreferrer">Facebook</a>}
                  {c?.youtube && <a href={c.youtube} target="_blank" rel="noreferrer"><Youtube size={16} /> YouTube</a>}
                </div>
              </div>
            </div>
          )}
        </div>
        {c?.map_embed_url ? <iframe className="map" title={tr("contact.map")} src={c.map_embed_url} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /> : <div className="map" />}
      </div>
    </section>
  );
}
