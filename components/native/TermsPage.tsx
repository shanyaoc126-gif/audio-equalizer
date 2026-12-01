import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { InlineCopy } from "./InlineCopy";

export function TermsPage({ content, config, route }: NativeRouteProps) {
  return <><SiteHeader config={config} currentPath={route.path} /><main id="main-content" className="terms-page"><header className="terms-hero container"><h1>{content.h1}</h1><div><p><InlineCopy text={content.description ?? ""} /></p><span>Effective <time dateTime={"2026-11-29"}>{"2026-11-29"}</time></span></div></header><div className="terms-sheet container">{content.sections.map((section, index) => <section id={section.id} key={section.id}><span className="terms-index" aria-hidden="true">{index + 1}</span><div><h2>{section.title}</h2><p><InlineCopy text={section.body ?? ""} /></p></div></section>)}<section className="terms-tool-link"><h2>Ready to shape your sound?</h2><p>Use the ten-band equalizer privately in your browser.</p><a className="button-primary" href="/#tool">Open Audio Equalizer</a></section></div></main><SiteFooter config={config} /></>;
}
