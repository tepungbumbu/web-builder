/**
 * @file Public types for the static-site renderer.
 */

import type { AnalyticsConfig, BuilderDocument, DataContext } from '@builder/core';

/** Per-page SEO / document metadata (spec 5.5). */
export interface PageMeta {
  title?: string;
  description?: string;
  /** Absolute URL of the Open Graph / social share image. */
  ogImage?: string;
  /** Canonical URL for this page. */
  canonical?: string;
  /** Document language (defaults to `en`). */
  lang?: string;
  /** `robots` directive (e.g. `index,follow`). */
  robots?: string;
}

/** A page to render: its identity, component document, and metadata. */
export interface PageInput {
  name: string;
  slug: string;
  document: BuilderDocument;
  meta?: PageMeta;
}

/** Options affecting output (asset CDN base, absolute site URL, theme). */
export interface RenderOptions {
  /** Prefix applied to root-relative asset URLs (e.g. a CDN origin). */
  assetBaseUrl?: string;
  /** Absolute site origin, used for canonical URLs and structured data. */
  siteUrl?: string;
  /** Theme preset name (spec 6.3); defaults to `Modern`. */
  themePreset?: string;
  /** Colour mode; defaults to `light`. */
  themeMode?: 'light' | 'dark';
  /** Dynamic data context for bindings/templates (spec 7.2). */
  data?: DataContext;
  /** Analytics configuration injected into the page head (spec 7.5). */
  analytics?: AnalyticsConfig;
}

/** A page reference used to auto-generate navigation (spec 7.3). */
export interface SitePage {
  name: string;
  slug: string;
}

/** Separated HTML body + CSS for a page. */
export interface RenderedPage {
  html: string;
  css: string;
}

/** A generated output file (path relative to the site root). */
export interface OutputFile {
  path: string;
  content: string;
}
