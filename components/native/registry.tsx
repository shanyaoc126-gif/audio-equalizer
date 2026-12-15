import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import { HomePage } from "./HomePage";
import { ContactPage } from "./ContactPage";
import { PrivacyPage } from "./PrivacyPage";
import { AlternativesPage } from "./AlternativesPage";
import { EqualizerGuidePage } from "./EqualizerGuidePage";
import { WhatIsEqualizerPage } from "./WhatIsEqualizerPage";
import { TermsPage } from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/audio-equalizer-alternatives/": AlternativesPage,
  "/how-to-use-an-equalizer/": EqualizerGuidePage,
  "/what-is-an-equalizer/": WhatIsEqualizerPage,
  "/contact/": ContactPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
};

