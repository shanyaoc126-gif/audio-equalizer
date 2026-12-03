import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { InlineCopy } from "./InlineCopy";

export function PrivacyPage({ content, config, route }: NativeRouteProps) {
  return <><SiteHeader config={config} currentPath={route.path} /><main id="main-content" className="legal-page"><header className="legal-hero container"><p className="legal-kicker">The short version</p><h1>{content.h1}</h1><p className="legal-description"><InlineCopy text={content.description ?? ""} /></p><dl className="legal-facts"><div><dt>Audio storage</dt><dd>None</dd></div><div><dt>Accounts</dt><dd>Not required</dd></div><div><dt>Effective</dt><dd><time dateTime={"2026-11-29"}>{"2026-11-29"}</time></dd></div></dl></header><div className="legal-layout container"><aside><p>On this page</p><nav aria-label="Privacy sections">{content.sections.map((section) => <a key={section.id} href={`#${section.id}`}>{section.title}{" "}</a>)}</nav><a className="text-link" href="/contact/">A privacy question? Contact us</a></aside><div className="legal-sections">{content.sections.map((section) => <section id={section.id} key={section.id}><h2>{section.title}</h2><p><InlineCopy text={section.body ?? ""} /></p></section>)}</div></div></main><SiteFooter config={config} /></>;
}
