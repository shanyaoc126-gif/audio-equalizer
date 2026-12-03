"use client";

import { useState, type FormEvent } from "react";
import type { UIStrings } from "../../lib/ui-strings";

type ContactStrings = UIStrings["contact"];

export function ContactForm({ strings }: { strings: ContactStrings }) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [statusText, setStatusText] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus("submitting");
    setStatusText(strings.sending);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") || ""),
          email: String(data.get("email") || ""),
          message: String(data.get("message") || ""),
          website: String(data.get("website") || ""),
          path: window.location.pathname,
        }),
      });
      const result = await response.json() as { ok?: boolean };
      if (!response.ok || !result.ok) throw new Error("contact_failed");
      form.reset();
      setStatus("success");
      setStatusText(strings.success);
    } catch {
      setStatus("error");
      setStatusText(strings.error);
    }
  }

  return (
    <form className="contact-form" id="contact-form" data-shipsite-contact onSubmit={submit}>
      <div className="contact-form-heading">
        <h2>{strings.formTitle}</h2>
        <p>{strings.formIntro}</p>
      </div>
      <label htmlFor="contact-name">{strings.nameLabel}</label>
      <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={120} />
      <label htmlFor="contact-email">{strings.emailLabel}</label>
      <input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={254} />
      <label htmlFor="contact-message">{strings.messageLabel}</label>
      <textarea id="contact-message" name="message" required minLength={10} maxLength={5000} rows={6} />
      <div className="contact-honeypot" aria-hidden="true">
        <label htmlFor="contact-website">{strings.websiteLabel}</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <button className="button button-primary" type="submit" disabled={status === "submitting"}>
        {status === "submitting" ? strings.sending : strings.submit}
      </button>
      <p className="contact-status" data-shipsite-status data-state={status} role="status" aria-live="polite">{statusText}</p>
    </form>
  );
}
