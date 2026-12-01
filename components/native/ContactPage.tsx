"use client";
import { useState } from "react";
import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";

export function ContactPage({ content, config, route }: NativeRouteProps) {
  const common = uiStringsFor(config.language).common;
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSending(true); setStatus(common.contactSending);
    try {
      const data = new FormData(form);
      const response = await fetch("/api/_site/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: data.get("message"), email: data.get("email"), website: data.get("website") }) });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || common.contactError);
      setStatus(common.contactSuccess); form.reset();
    } catch { setStatus(common.contactError); } finally { setSending(false); }
  }
  const sections = content.sections;
  return <><SiteHeader config={config} currentPath={route.path} /><main id="main-content" className="contact-page"><div className="contact-layout container"><div className="contact-intro"><h1>{content.h1}</h1><p className="contact-description">{content.description}</p>{sections.map((section) => <section key={section.id}><h2>{section.title}</h2><p>{section.body}</p></section>)}<p className="contact-address-note">Your message and reply address are stored only so we can respond.</p><a className="text-link" href="/#tool">Return to Audio Equalizer</a></div><form className="contact-form" data-shipsite-contact onSubmit={submit}><div className="contact-form-heading"><span aria-hidden="true">↗</span><h2>Write to us</h2></div><label htmlFor="contact-message">Message</label><textarea id="contact-message" name="message" rows={7} required minLength={10} maxLength={5000} placeholder="What can we help with?" /><label htmlFor="contact-email">Email for our reply</label><input id="contact-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" /><label className="contact-honeypot" aria-hidden="true">Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label><button className="button-primary" type="submit" disabled={sending}>{sending ? common.contactSending : "Send message"}</button><p data-shipsite-status role="status" aria-live="polite">{status}</p></form></div></main><SiteFooter config={config} /></>;
}
