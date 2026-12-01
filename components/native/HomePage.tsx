import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "@/lib/ui-strings";
import { AudioEqualizer } from "./AudioEqualizer";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

export function HomePage({ content, config, route }: NativeRouteProps) {
  const strings = uiStringsFor(config.language).audioEqualizer;
  const clientStrings = { ...strings, presetApplied: strings.presetApplied("{preset}"), channelCount: strings.channelCount(0).replace("0", "{count}") };
  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <SiteHeader config={config} currentPath={route.path} />
    <main id="main-content">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-inner">
          <div className="home-heading">
            <h1 id="home-title">Audio equalizer<br /><span>for cleaner sound.</span></h1>
            <p>{content.heroText}</p>
          </div>
          <div id="tool" className="home-tool"><AudioEqualizer strings={clientStrings} /></div>
          <p className="home-privacy"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="8" width="12" height="9" rx="2" /><path d="M7 8V5a3 3 0 0 1 6 0v3" /></svg>Your file never leaves your device.</p>
        </div>
      </section>
      <div className="home-content">
        {content.sections.map((section) => <section className={`copy-section copy-${section.id}`} id={section.id} key={section.id} aria-labelledby={`section-${section.id}`}>
          <div className="section-heading"><h2 id={`section-${section.id}`}>{section.title}</h2><p>{section.body}</p></div>
          {section.id === "faq" ? <div className="faq-list">{section.items?.map((item) => <details key={item.title}><summary>{item.title}</summary><p>{item.body}</p></details>)}</div> : null}
          {section.id === "how-it-works" ? <ol className="how-steps">{section.steps?.map((step) => <li key={step.title}><span className="step-copy"><strong>{step.title}</strong><p>{step.body}</p></span></li>)}</ol> : null}
          {section.id === "use-cases" || section.id === "headline" || section.id === "tool" ? <div className="copy-points">{section.items?.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.body}</p></article>)}</div> : null}
          {section.id === "supported" ? <div className="format-ledger">{section.items?.map((item) => <div className="format-row" key={item.title}><h3>{item.title}</h3><p>{item.body}</p></div>)}</div> : null}
          {section.id === "cta" ? <a className="button-primary copy-cta" href="#tool">Adjust your audio free</a> : null}
        </section>)}
      </div>
    </main>
    <SiteFooter config={config} />
  </>;
}
