"use client";

import { useEffect } from "react";

// Renders nothing. On a production build only, it reads the owner's
// analyticsTags from lib/site-config.json and appends each configured tag to
// document.head with document.createElement("script") — every vendor's
// bootstrap is ordinary code in this effect, never script text.
export default function AnalyticsLoader({ analyticsTags }: { analyticsTags?: {
    ga4?: string;
    clarity?: string;
    gtm?: string;
    cloudflare?: string;
    plausible?: { src?: string; domain?: string };
  };
}) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    if (!analyticsTags) return;
    const added: HTMLScriptElement[] = [];
    const append = (src: string, attrs: Record<string, string> = {}, defer = true) => {
      // Never add a tag twice.
      if (document.head.querySelector(`script[src="${src}"]`)) return;
      const script = document.createElement("script");
      script.src = src;
      if (defer) script.defer = true;
      else script.async = true;
      for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
      document.head.appendChild(script);
      added.push(script);
    };

    // Google Analytics 4
    if (typeof analyticsTags.ga4 === "string" && analyticsTags.ga4) {
      const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        w.dataLayer!.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", analyticsTags.ga4);
      append(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analyticsTags.ga4)}`, {}, false);
    }

    // Microsoft Clarity
    if (typeof analyticsTags.clarity === "string" && analyticsTags.clarity) {
      const w = window as unknown as { clarity?: ((...args: unknown[]) => void) & { q?: unknown[] } };
      w.clarity = w.clarity || ((...args: unknown[]) => {
        const fn = w.clarity as unknown as { q?: unknown[] };
        (fn.q = fn.q || []).push(args);
      });
      append(`https://www.clarity.ms/tag/${encodeURIComponent(analyticsTags.clarity)}`);
    }

    // Google Tag Manager
    if (typeof analyticsTags.gtm === "string" && analyticsTags.gtm) {
      const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      append(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(analyticsTags.gtm)}`, {}, false);
    }

    // Cloudflare Web Analytics
    if (typeof analyticsTags.cloudflare === "string" && analyticsTags.cloudflare) {
      append("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: analyticsTags.cloudflare }),
      }, false);
    }

    // Plausible
    const plausible = analyticsTags.plausible;
    if (plausible && typeof plausible.src === "string" && plausible.src && typeof plausible.domain === "string" && plausible.domain) {
      try {
        if (new URL(plausible.src).protocol === "https:") {
          append(plausible.src, { "data-domain": plausible.domain });
        }
      } catch {
        // An invalid address is skipped, never loaded.
      }
    }

    return () => {
      for (const script of added) script.remove();
    };
  }, [analyticsTags]);

  return null;
}
