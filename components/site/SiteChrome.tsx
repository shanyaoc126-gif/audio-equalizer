"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SiteEvents } from "@/components/SiteEvents";
import type { SiteConfig } from "@/lib/site-config";

type ChromeConfig = SiteConfig;

function Logo({ config }: { config: ChromeConfig }) {
  // Wordmark first so the header's opening aligns with the section edge the
  // rest of the page shares; the waveform mark follows as the brand's period.
  return <a className="site-brand" href="/" aria-label={`${config.brandName} home`}>
    <span>{config.brandName}</span>
    <span className="site-logo" aria-hidden="true">{config.brandLogo
      ? <img src={config.brandLogo} alt="" width="30" height="30" />
      : <svg viewBox="0 0 48 48"><path d="M5 25h7l5-12 7 24 6-18 5 10h8" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>
  </a>;
}

export function SiteHeader({ config, action }: { config: ChromeConfig; currentPath?: string; action?: ReactNode }) {
  const currentPath = usePathname();
  return <header className="site-header">
    <div className="site-header-inner">
      <Logo config={config} />
      <nav className="site-nav" aria-label="Main navigation">
        {config.nav.map((item) => <a key={item.href} href={item.href} aria-current={currentPath === item.href ? "page" : undefined}>{item.label}</a>)}
      </nav>
      <div className="site-header-action">{action ?? (currentPath !== "/" ? <a className="site-open-tool" href="/#tool">Open the equalizer</a> : null)}</div>
    </div>
    {/* The measurement kit's mount: page views and the funnel watchers. */}
    <SiteEvents />
  </header>;
}

export function SiteFooter({ config }: { config: ChromeConfig }) {
  return <footer className="site-footer">
    <div className="site-footer-inner">
      <div className="site-footer-main">
        <div className="site-footer-brand"><Logo config={config} /><p>{config.footerNote}</p><a className="site-footer-tool" href="/#tool">Open the equalizer</a></div>
        <div className="site-footer-groups">{(config.footerGroups ?? []).map((group) => <nav key={group.title} aria-label={group.title}><h2>{group.title}</h2>{group.links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}</nav>)}</div>
      </div>
      <div className="site-footer-small"><span>Your file never leaves your device.</span><span>© {new Date().getFullYear()} {config.brandName}. Built for listening, not uploading.</span><a href="https://shipsite.ai" target="_blank" rel="noreferrer">Built with ShipSite</a></div>
    </div>
  </footer>;
}
