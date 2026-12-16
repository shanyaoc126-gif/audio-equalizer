import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { InlineCopy } from "./InlineCopy";
import type { PageSection } from "../../lib/content";
import type { NativeRouteProps } from "./registry";

/**
 * The definition page for "what is an equalizer". Only this page carries the
 * definition and the EQ-vs-bass-boost answer; the how-to lives on the guide
 * page and the reader reaches it through links, not repeated copy.
 */
export function WhatIsEqualizerPage({ route, content, config }: NativeRouteProps) {
  return (
    <main id="main-content" className="ae-editorial guide-page">
      <a className="skip-link" href="#what-is-content">Skip to the guide</a>
      <SiteHeader config={config} currentPath={route.path} />

      <header className="alt-hero">
        <div className="ae-container">
          <h1>{content.h1}</h1>
          <p className="alt-lede"><InlineCopy text={content.heroText} /></p>
          {content.ctas.map((cta, index) =>
            cta.primary ? (
              <a key={cta.href + index} className="alt-cta" href={cta.href}>
                {cta.label} <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <a key={cta.href + index} className="alt-cta-secondary" href={cta.href}>
                {cta.label}
              </a>
            ),
          )}
        </div>
      </header>

      <article id="what-is-content">
        <figure className="alt-figure guide-figure">
          <img
            src="/images/graphic-equalizer.jpg"
            alt="Hardware graphic equalizer with one vertical slider per frequency band"
            width={1632}
            height={1224}
            loading="lazy"
          />
          <figcaption>
            A graphic equalizer: one slider per frequency band — up boosts the band, down cuts it.
            Photo: Rodrigocd via Wikimedia Commons, public domain.
          </figcaption>
        </figure>

        {content.sections.map((section) =>
          section.id === "try-it-now" ? (
            <WhatIsToolSection section={section} key={section.id} />
          ) : (
            <section
              className="alt-section ae-container"
              id={section.id}
              key={section.id}
              aria-labelledby={`${section.id}-title`}
            >
              <div className="alt-section-heading">
                <h2 id={`${section.id}-title`}>{section.title}</h2>
                <p><InlineCopy text={section.body} /></p>
              </div>

              {section.steps?.length ? (
                <ol className="alt-steps">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <h3>{step.title}</h3>
                      <p><InlineCopy text={step.body} /></p>
                    </li>
                  ))}
                </ol>
              ) : null}

              {section.id === "frequency-bands" ? <BandSpectrumMap /> : null}

              {section.items?.length ? (
                <div className="alt-grid">
                  {section.items.map((item) => (
                    <article key={item.title}>
                      <h3>{item.title}</h3>
                      <p><InlineCopy text={item.body} /></p>
                    </article>
                  ))}
                </div>
              ) : null}
            </section>
          ),
        )}

        {content.faq?.length ? (
          <section className="alt-section alt-faq ae-container" aria-labelledby="what-is-faq-title">
            <div className="alt-section-heading">
              <h2 id="what-is-faq-title">Frequently asked questions</h2>
            </div>
            <div className="alt-faq-grid">
              {content.faq.map((item) => (
                <article key={item.question}>
                  <h3>{item.question}</h3>
                  <p><InlineCopy text={item.answer} /></p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <p className="alt-related">
          Put it to work: <a href="/how-to-use-an-equalizer/">How to Use an Equalizer</a>
          {" "}or compare <a href="/audio-equalizer-alternatives/">Audio Equalizer Alternatives</a>.
        </p>
        {route.lastModified ? (
          <p className="page-updated ae-container">
            Last updated <time dateTime={route.lastModified}>{route.lastModified}</time>
          </p>
        ) : null}
      </article>

      <SiteFooter config={config} />
    </main>
  );
}

/** The "try it" section: teaches the concept, then hands the reader to the tool's own page. */
function WhatIsToolSection({ section }: { section: PageSection }) {
  return (
    <section
      className="alt-section ae-container"
      id={section.id}
      aria-labelledby={`${section.id}-title`}
    >
      <div className="alt-section-heading">
        <h2 id={`${section.id}-title`}>{section.title}</h2>
        <p><InlineCopy text={section.body} /></p>
      </div>
      <a className="alt-cta" href="/">Open the equalizer and try it <span aria-hidden="true">↗</span></a>
    </section>
  );
}

/**
 * The band map, drawn in code on a logarithmic 20 Hz – 20 kHz axis: the three
 * everyday regions and what each one carries — the definition angle only.
 */
function BandSpectrumMap() {
  return (
    <figure className="alt-figure band-map-figure">
      <svg
        viewBox="0 0 720 156"
        role="img"
        aria-label="Frequency band map from 20 Hz to 20 kHz: lows, below 250 Hz, carry kick drums, bass guitar and rumble; mids, 250 Hz to 4 kHz, carry vocals, guitars and piano — most of what you hear in a track; highs, above 4 kHz, carry cymbals, crisp s sounds and the sense of air."
      >
        <rect className="band-region band-lows" x="40" y="8" width="232" height="78" rx="4" />
        <rect className="band-region band-mids" x="276" y="8" width="253" height="78" rx="4" />
        <rect className="band-region band-highs" x="533" y="8" width="147" height="78" rx="4" />

        <text className="band-title" x="156" y="32" textAnchor="middle">LOWS · below 250 Hz</text>
        <text className="band-ex" x="156" y="54" textAnchor="middle">kick, bass guitar,</text>
        <text className="band-ex" x="156" y="72" textAnchor="middle">rumble under a voice</text>

        <text className="band-title" x="402" y="32" textAnchor="middle">MIDS · 250 Hz – 4 kHz</text>
        <text className="band-ex" x="402" y="54" textAnchor="middle">vocals, guitar, piano,</text>
        <text className="band-ex" x="402" y="72" textAnchor="middle">snare — most of the song</text>

        <text className="band-title" x="606" y="32" textAnchor="middle">HIGHS · above 4 kHz</text>
        <text className="band-ex" x="606" y="54" textAnchor="middle">cymbals, crisp ‘s’ sounds,</text>
        <text className="band-ex" x="606" y="72" textAnchor="middle">the sense of air</text>

        <line className="band-axis" x1="40" y1="112" x2="680" y2="112" />
        <BandTick x={40} label="20 Hz" />
        <BandTick x={189} label="100" />
        <BandTick x={274} label="250" />
        <BandTick x={403} label="1k" />
        <BandTick x={531} label="4k" />
        <BandTick x={594} label="8k" />
        <BandTick x={680} label="20 kHz" />

        <text className="band-axis-note" x="40" y="98">← more bass</text>
        <text className="band-axis-note" x="680" y="98" textAnchor="end">more treble →</text>
      </svg>
      <figcaption>
        The audible range, 20 Hz to 20 kHz, as an equalizer sees it: three regions, and what each
        one carries. When something sounds wrong, the band that carries it is where the fix lives.
      </figcaption>
    </figure>
  );
}

function BandTick({ x, label }: { x: number; label: string }) {
  return (
    <g>
      <line className="band-tick" x1={x} y1={112} x2={x} y2={118} />
      <text className="band-tick-label" x={x} y={134} textAnchor="middle">{label}</text>
    </g>
  );
}
