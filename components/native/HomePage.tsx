import content from "../../content/home.json";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { AudioEqualizer } from "./AudioEqualizer";
import { InlineCopy } from "./InlineCopy";
import { uiStringsFor } from "../../lib/ui-strings";
import type { NativeRouteProps } from "./registry";

export function HomePage({ config, route }: NativeRouteProps) {
  const clientStrings = uiStringsFor(config.language).audioEqualizer;
  return (
    <main id="main-content" className="ae-editorial">
      <a className="skip-link" href="#tool">{clientStrings.skipToTool}</a>
      <SiteHeader config={config} currentPath={route.path} />
      <section className="ae-hero" aria-labelledby="home-title">
        <div className="ae-container ae-hero-grid">
          <div className="ae-intro">
            <h1 id="home-title">{content.h1}</h1>
            <p className="ae-lede"><InlineCopy text={content.heroText} /></p>
          </div>
          <div className="home-tool"><AudioEqualizer strings={clientStrings} /></div>
        </div>
      </section>
      <div className="home-content">
        {content.sections.filter((section) => section.id !== "tool").map((section) => (
          <section key={section.id} id={section.id} className={`home-section home-${section.id}`} data-content-section={section.id}>
            <div className="home-section-heading">
              <h2>{section.title}</h2>
              <InlineCopy text={section.body} />
            </div>
            {section.id === "how-it-works" ? (
              <ol className="home-steps">
                {section.items?.map((item) => <li key={item.title}><h3>{item.title}</h3><InlineCopy text={item.body ?? ""} /></li>)}
              </ol>
            ) : (
              <div className="home-about-grid">
                {section.items?.map((item) => <article key={item.title}><h3>{item.title}</h3><InlineCopy text={item.body ?? ""} /></article>)}
              </div>
            )}
          </section>
        ))}
        <p className="page-updated">{uiStringsFor(config.language).common.lastUpdated} <time dateTime="2026-11-29" itemProp="dateModified">29 November 2026</time></p>
        <section className="home-faq" aria-labelledby="home-faq-title">
          <div className="home-section-heading">
            <h2 id="home-faq-title">{clientStrings.faqTitle}</h2>
            <p>{clientStrings.faqIntro}</p>
          </div>
          <div className="home-faq-list">
            {content.faq.map((item) => (
              <article key={item.question}>
                <h3>{item.question}</h3>
                <InlineCopy text={item.answer} />
              </article>
            ))}
          </div>
        </section>
        <p className="alt-related">Comparing equalizer options first? Read <a href="/audio-equalizer-alternatives/">Audio Equalizer Alternatives</a>.</p>
        <section className="home-return" aria-label={clientStrings.returnLabel}>
          <a className="button button-primary" href="#tool">{clientStrings.returnToTool}</a>
        </section>
      </div>
      <SiteFooter config={config} />
    </main>
  );
}
