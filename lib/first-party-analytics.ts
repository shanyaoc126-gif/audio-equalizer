"use client";
// The site's own first-party visit tracking for the tool page (the growth funnel's own-event
// record). The measurement kit (lib/shipsite-events.ts) reports page_view for every page; this
// reports the site's own "visit" event so a visit to the tool is recorded as a first-party event
// of the site itself, through the same events route (/api/_site/events).
//   - one "visit" event per page load of the tool;
//   - deduped within a session: a reload or a return in the same tab session does not fire again;
//   - a visit that must not be counted carries a "reason" saying why (an automated browser:
//     QA's probes, site agents and bots are nobody's visit — the same rule the kit applies to
//     page_view with its probe: 1 mark).
import { useEffect } from "react";
import { track } from "./shipsite-events";

const SESSION_KEY = "ae_visit_session";

export type VisitProps = Record<string, string | number | boolean>;

/** The visit's reason when it can be excluded; absent for a countable human visit. */
export function visitReason(): string | undefined {
  const nav = typeof navigator === "undefined" ? undefined : (navigator as { webdriver?: boolean } | undefined);
  if (nav?.webdriver === true) return "probe";
  return undefined;
}

/** Fire the site's own "visit" event once per session for the tool page. */
export function recordToolVisit(): void {
  if (typeof window === "undefined") return;
  let seen = false;
  try {
    seen = sessionStorage.getItem(SESSION_KEY) != null;
    if (!seen) sessionStorage.setItem(SESSION_KEY, String(Date.now()));
  } catch {
    // Storage blocked: this page load is still the session's first, so record it.
  }
  if (seen) return;
  const reason = visitReason();
  track("visit", reason ? { reason } : {});
}

/** Mounts nothing: fires the tool page's own visit event once, on the first render. */
export function ToolVisitTracker() {
  useEffect(() => { recordToolVisit(); }, []);
  return null;
}
