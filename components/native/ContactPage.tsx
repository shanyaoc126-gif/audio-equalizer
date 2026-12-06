import content from "../../content/contact.json";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { InlineCopy } from "./InlineCopy";
import { ContactForm } from "./ContactForm";
import { uiStringsFor } from "../../lib/ui-strings";
import type { NativeRouteProps } from "./registry";

export function ContactPage({ config, route }: NativeRouteProps) {
  const strings = uiStringsFor(config.language).contact;
  return (
    <main id="main-content" className="contact-page">
      <a className="skip-link" href="#contact-form">{strings.skipToForm}</a>
      <SiteHeader config={config} currentPath={route.path} />
      <div className="contact-shell">
        <section className="contact-hero">
          <div className="contact-intro">
            <h1>{content.h1}</h1>
            <p className="contact-lede"><InlineCopy text={content.heroText} /></p>
            <p className="page-updated">{uiStringsFor(config.language).common.lastUpdated} <time dateTime={route.lastModified ?? "2026-11-29"} itemProp="dateModified">29 November 2026</time></p>
            <a className="contact-guide-link" href="#what-to-write">{content.ctas[0].label}</a>
          </div>
          <ContactForm strings={strings} />
        </section>
        {content.sections.map((section) => (
          <section key={section.id} id={section.id} className="contact-section" data-content-section={section.id}>
            <div className="contact-section-heading">
              <h2>{section.title}</h2>
              <InlineCopy text={section.body} />
            </div>
            {section.items ? (
              <table className="contact-table">
                <thead><tr><th scope="col">Reason</th><th scope="col">Good to include</th></tr></thead>
                <tbody>
                  {section.items.map((item) => (
                    <tr key={item.title}><th scope="row">{item.title}</th><td><InlineCopy text={item.body ?? ""} /></td></tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </section>
        ))}
      </div>
      <SiteFooter config={config} />
    </main>
  );
}
