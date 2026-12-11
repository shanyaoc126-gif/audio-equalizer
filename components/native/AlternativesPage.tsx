import content from "../../content/audio-equalizer-alternatives.json";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { InlineCopy } from "./InlineCopy";
import { uiStringsFor } from "../../lib/ui-strings";
import Link from "next/link";
import type { NativeRouteProps } from "./registry";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Real exports of this site's own tool, produced by driving it in a browser
// (.cache/make-clips.mjs): a 16-second excerpt of the sample song, exported
// flat, then re-exported with each of the three moves the copy describes.
const CLIP_SOURCE = "/audio/eq-flat.mp3";
const CLIP_AFTER: Record<string, string> = {
  "Bass boost, +6 dB": "/audio/eq-bass-boost.mp3",
  "Midrange cut, −4 dB": "/audio/eq-midrange-cut.mp3",
  "Treble lift, +5 dB": "/audio/eq-treble-lift.mp3",
};

const SAMPLE_CREDIT_HREF = "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100806";

export function AlternativesPage({ config, route }: NativeRouteProps) {
  const strings = uiStringsFor(config.language).audioEqualizer;
  const common = uiStringsFor(config.language).common;
  const [year, month, day] = (route.lastModified ?? "").split("-").map(Number);
  const updated = year && month ? `${day} ${MONTHS[month - 1]} ${year}` : "";
  const mainSections = content.sections.filter((section) => section.id !== "finish-the-task");
  const finalSection = content.sections.find((section) => section.id === "finish-the-task");
  const cta = content.ctas[0];
  return (
    <main id="main-content" className="ae-editorial alt-page">
      <a className="skip-link" href="#main-content">{common.skipToContent}</a>
      <SiteHeader config={config} currentPath={route.path} />
      <section className="alt-hero" aria-labelledby="alt-title">
        <div className="ae-container">
          <h1 id="alt-title">{content.h1}</h1>
          <p className="alt-lede"><InlineCopy text={content.heroText} /></p>
          {cta ? <a className="alt-cta" href={cta.href}>{cta.label}</a> : null}
        </div>
      </section>
      <div className="alt-content">
        {mainSections.map((section) => (
          <section key={section.id} id={section.id} className="alt-section" data-content-section={section.id}>
            <div className="alt-section-heading">
              <h2>{section.title}</h2>
              <InlineCopy text={section.body} />
            </div>
            {section.id === "hear-it" ? (
              <div className="alt-clips">
                <figure className="alt-source">
                  <figcaption className="alt-clip-label">{strings.original} — flat</figcaption>
                  <audio controls preload="none" src={CLIP_SOURCE} aria-label="Original source clip, flat EQ" />
                </figure>
                <div className="alt-clip-grid">
                  {section.items?.map((item) => (
                    <article key={item.title}>
                      <h3>{item.title}</h3>
                      <InlineCopy text={item.body ?? ""} />
                      <p className="alt-clip-label">{strings.equalized}</p>
                      <audio controls preload="none" src={CLIP_AFTER[item.title] ?? CLIP_SOURCE} aria-label={`Equalized clip: ${item.title}`} />
                    </article>
                  ))}
                </div>
                <p className="alt-credit">
                  "Airport Lounge" by Kevin MacLeod (incompetech.com), licensed under CC BY 4.0. Clips are 16-second excerpts of the sample song, equalized and exported in this site's browser tool.{" "}
                  <a href={SAMPLE_CREDIT_HREF} target="_blank" rel="noreferrer">{strings.licence}</a>
                </p>
              </div>
            ) : section.id === "comparison" ? (
              <div>
                <table className="alt-table">
                  <thead>
                    <tr>
                      <th scope="col">Option</th>
                      <th scope="col">The facts for a one-file job</th>
                    </tr>
                  </thead>
                  <tbody>
                    {section.items?.map((item) => (
                      <tr key={item.title}>
                        <th scope="row">{item.title}</th>
                        <td><InlineCopy text={item.body ?? ""} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <figure className="alt-figure">
                  <img src="/images/phone-voice-memo.png" alt="Recording a voice memo on a phone, the kind of file the browser equalizer processes on mobile" width={1880} height={1253} loading="lazy" />
                  <figcaption>On a phone the same three steps run in the browser: load, adjust, download — the render uses the phone's own CPU, no desktop app required.</figcaption>
                </figure>
              </div>
            ) : section.id === "how-it-works" && section.items?.length ? (
              <ol className="alt-steps">
                {section.items?.map((item) => (
                  <li key={item.title}>
                    <h3>{item.title}</h3>
                    <InlineCopy text={item.body ?? ""} />
                  </li>
                ))}
              </ol>
            ) : section.id === "where-rivals-win" ? (
              <div className="alt-rows">
                {section.items?.map((item) => (
                  <article className="alt-row" key={item.title}>
                    <h3>{item.title}</h3>
                    <InlineCopy text={item.body ?? ""} />
                  </article>
                ))}
              </div>
            ) : (
              <div className="alt-grid">
                {section.items?.map((item) => (
                  <article key={item.title}>
                    <h3>{item.title}</h3>
                    <InlineCopy text={item.body ?? ""} />
                  </article>
                ))}
              </div>
            )}
          </section>
        ))}
        {updated ? (
          <p className="page-updated">{common.lastUpdated} <time dateTime={route.lastModified} itemProp="dateModified">{updated}</time></p>
        ) : null}
        <section className="alt-section alt-faq" aria-labelledby="alt-faq-title">
          <p className="alt-related">
            New to EQ? Start with <Link href="/what-is-an-equalizer/">What Is an Equalizer?</Link>, then learn the controls and a practical workflow in <Link href="/how-to-use-an-equalizer/">How to Use an Equalizer</Link>.
          </p>
          <div className="alt-section-heading">
            <h2 id="alt-faq-title">{strings.faqTitle}</h2>
            <p>{strings.faqIntro}</p>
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
        {finalSection ? (
          <section id={finalSection.id} className="alt-section alt-final" data-content-section={finalSection.id}>
            <div className="alt-final-card">
              <h2>{finalSection.title}</h2>
              <InlineCopy text={finalSection.body} />
              {cta ? <a className="alt-cta-invert" href={cta.href}>{cta.label}</a> : null}
            </div>
          </section>
        ) : null}
      </div>
      <SiteFooter config={config} />
    </main>
  );
}
