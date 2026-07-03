/**
 * @file Full-page assembly. Produces a complete, standalone HTML document with
 * inlined critical CSS (spec 5.2) — no external stylesheet request, which keeps
 * TTFB/LCP low — plus SEO meta and JSON-LD.
 */

import {
  ANIMATION_PRESETS,
  ga4Snippet,
  keyframesForPresets,
  resolveTheme,
  tokensToCssVars,
} from '@builder/core';
import { generateBodyHtml } from './html.js';
import { generateCss } from './css.js';
import { renderJsonLd, renderMetaTags } from './seo.js';
import { escapeAttr } from './html.js';
import type { PageInput, RenderOptions, RenderedPage } from './types.js';

/** Generate the body HTML and CSS for a page (without the document shell). */
export function renderPageParts(page: PageInput, opts: RenderOptions = {}): RenderedPage {
  return { html: generateBodyHtml(page.document, opts), css: generateCss(page.document) };
}

/**
 * Render a complete HTML document for a page.
 *
 * @param page - The page (document + metadata).
 * @param opts - Asset/site options.
 * @returns A full `<!doctype html>` string with inlined CSS.
 */
export function renderPage(page: PageInput, opts: RenderOptions = {}): string {
  const { html, css } = renderPageParts(page, opts);
  const lang = escapeAttr(page.meta?.lang ?? 'en');
  const tokens = resolveTheme(opts.themePreset ?? 'Modern', opts.themeMode ?? 'light');
  // Theme tokens as CSS variables + animation keyframes precede component CSS.
  const head = `${tokensToCssVars(tokens)}\n${keyframesForPresets(ANIMATION_PRESETS)}\n${css}`;
  const analytics = opts.analytics ? ga4Snippet(opts.analytics) : '';
  return `<!doctype html>
<html lang="${lang}">
  <head>
    ${renderMetaTags(page, opts)}
    <style>${head}</style>
    ${analytics}
  </head>
  <body>
    ${html}
    ${renderJsonLd(page, opts)}
  </body>
</html>
`;
}
