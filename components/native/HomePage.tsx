import content from "../../content/home.json";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { AudioEqualizer } from "./AudioEqualizer";
import { InlineCopy } from "./InlineCopy";
import { ToolVisitTracker } from "../../lib/first-party-analytics";
import { uiStringsFor } from "../../lib/ui-strings";
import type { NativeRouteProps } from "./registry";

export function HomePage({ config, route }: NativeRouteProps) {
  const clientStrings = uiStringsFor(config.language).audioEqualizer;
  return (
    <main id="main-content" className="ae-editorial">
      <a className="skip-link" href="#tool">{clientStrings.skipToTool}</a>
      <SiteHeader config={config} currentPath={route.path} />
      <section className="ae-hero" aria-labelledby="home-title">
        <div className="ae-hero-inner">
          <h1 id="home-title">{content.h1}</h1>
          <div className="home-tool">
            <ToolVisitTracker />
            <AudioEqualizer strings={clientStrings} />
          </div>
        </div>
      </section>
      <div className="ae-hero-inner">
        <p className="ae-lede"><InlineCopy text={content.heroText} /></p>
      </div>
      <div className="home-content">
        {content.sections.map((section) => (
          <section key={section.id} id={section.id === "tool" ? "tool-overview" : section.id} className={`home-section home-${section.id}`} data-content-section={section.id}>
            <div className="home-section-heading">
              <h2>{section.title}</h2>
              <InlineCopy text={section.body} />
            </div>
            {section.id === "how-it-works" ? (
              <>
                <ol className="home-steps">
                  {section.steps?.map((step) => (
                    <li key={step.title}>
                      <h3>{step.title}</h3>
                      <InlineCopy text={step.body ?? ""} />
                    </li>
                  ))}
                </ol>
                <div className="home-steps-flex">
                  <div className="home-about-grid home-fixes">
                    {section.items?.map((item) => <article key={item.title}><h3>{item.title}</h3><InlineCopy text={item.body ?? ""} /></article>)}
                  </div>
                  <figure className="home-figure">
                    <img src="/images/vocal-recording.png" alt="Recording vocals into a microphone" width={867} height={1300} loading="lazy" />
                    <figcaption>Vocal takes and voice memos are the most common files here — the same ten bands work on a song, a podcast or a memo.</figcaption>
                  </figure>
                </div>
              </>
            ) : section.id === "about-equalizer" || section.id === "tool" ? (
              <>
                <div className="home-about-grid">
                  {section.items?.map((item) => <article key={item.title}><h3>{item.title}</h3><InlineCopy text={item.body ?? ""} /></article>)}
                </div>
              </>
            ) : null}
          </section>
        ))}
        <p className="page-updated">{uiStringsFor(config.language).common.lastUpdated} <time dateTime="2026-12-13" itemProp="dateModified">13 December 2026</time></p>
        <section className="home-faq" aria-labelledby="home-faq-title">
          <div className="home-section-heading">
            <h2 id="home-faq-title">{clientStrings.faqTitle}</h2>
            <p>{clientStrings.faqIntro}</p>
          </div>
          <div className="home-faq-body">
            <div className="home-faq-list">
              {content.faq.map((item) => (
                <article key={item.question}>
                  <h3>{item.question}</h3>
                  <InlineCopy text={item.answer} />
                </article>
              ))}
            </div>
            <figure className="home-figure">
              <img src="/images/podcast-recording.png" alt="Two hosts recording a podcast with microphones" width={1880} height={1253} loading="lazy" />
              <figcaption>Podcast episodes are a common job for a quick EQ pass: quiet voice, louder music bed.</figcaption>
            </figure>
          </div>
          <table className="alt-table home-spec-table">
            <caption>Audio Equalizer at a glance</caption>
            <thead><tr><th scope="col">What</th><th scope="col">What you get</th></tr></thead>
            <tbody>
              <tr><th scope="row">Bands</th><td>Ten sliders from 32 Hz to 16 kHz, each cut or boost ±12 dB</td></tr>
              <tr><th scope="row">Presets</th><td>Ready-made presets for common goals — a tuned starting point you keep adjusting in real time</td></tr>
              <tr><th scope="row">Load</th><td>MP3, WAV, FLAC, OGG or AAC files — or try the built-in sample song</td></tr>
              <tr><th scope="row">Export</th><td>WAV or MP3, saved straight to your device</td></tr>
              <tr><th scope="row">A/B check</th><td>Compare Original with Adjusted at the same spot in the song</td></tr>
              <tr><th scope="row">Privacy</th><td>Runs in your browser — the audio never reaches us</td></tr>
            </tbody>
          </table>
        </section>
        <p className="alt-related">
          Comparing equalizer options first? Read <a href="/audio-equalizer-alternatives/">Audio Equalizer Alternatives</a>.
          {" "}New to EQ? Start with <a href="/how-to-use-an-equalizer/">How to Use an Equalizer</a>.
        </p>
        <section className="home-return" aria-label={clientStrings.returnLabel}>
          <a className="button button-primary" href="#tool">{clientStrings.returnToTool}</a>
        </section>
      </div>
      <SiteFooter config={config} />
    </main>
  );
}
