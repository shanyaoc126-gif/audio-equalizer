import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { InlineCopy } from "./InlineCopy";
import type { NativeRouteProps } from "./registry";

/** The approved equalizer guide in the site's existing editorial page family. */
const GUIDE_FIGURES: Record<string, { src: string; alt: string; caption: string; width: number; height: number }> = {
  "/how-to-use-an-equalizer/": {
    src: "/images/api-10band-eq-console.jpg",
    alt: "Studio console with an API 560 ten-band graphic equalizer, the hardware counterpart of this tool's ten sliders",
    caption:
      "A ten-band graphic EQ in a studio console — the same band-by-band shaping this guide's steps build, on hardware. Photo: piqsels.com via Wikimedia Commons, CC0.",
    width: 1920,
    height: 1280,
  },
  "/what-is-an-equalizer/": {
    src: "/images/graphic-equalizer.jpg",
    alt: "Hardware graphic equalizer with one vertical slider per frequency band",
    caption:
      "A graphic equalizer: one slider per frequency band — up boosts the band, down cuts it. Photo: Rodrigocd via Wikimedia Commons, public domain.",
    width: 1632,
    height: 1224,
  },
};

export function EqualizerGuidePage({ route, content, config }: NativeRouteProps) {
  const primaryCta = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const guideFigure = GUIDE_FIGURES[route.path];

  return (
    <main id="main-content" className="ae-editorial guide-page">
      <a className="skip-link" href="#guide-content">Skip to guide</a>
      <SiteHeader config={config} currentPath={route.path} />

      <header className="alt-hero">
        <div className="ae-container">
          <h1>{content.h1}</h1>
          <p className="alt-lede">{renderCopy(content.heroText)}</p>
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

      <article id="guide-content">
        {guideFigure ? (
          <figure className="alt-figure guide-figure">
            <img
              src={guideFigure.src}
              alt={guideFigure.alt}
              width={guideFigure.width}
              height={guideFigure.height}
              loading="lazy"
            />
            <figcaption>{guideFigure.caption}</figcaption>
          </figure>
        ) : null}
        {content.sections.map((section) => (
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
              <ol className="guide-steps">
                {section.steps.map((item) => (
                  <li key={item.title}>
                    <h3>{item.title}</h3>
                    <p><InlineCopy text={item.body} /></p>
                  </li>
                ))}
              </ol>
            ) : null}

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
        ))}

        {content.faq?.length ? (
          <section className="alt-section alt-faq ae-container" aria-labelledby="guide-faq-title">
            <div className="alt-section-heading">
              <h2 id="guide-faq-title">Frequently asked questions</h2>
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
          Continue with <a href={primaryCta?.href ?? "/"}>{primaryCta?.label ?? "Open the equalizer"}</a>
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


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
