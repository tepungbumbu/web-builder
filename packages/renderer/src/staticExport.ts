/**
 * @file Deterministic (no AI) multi-file static export. Reuses the exact same
 * HTML/CSS engine as the single-file `renderPage` (used for /publish), but
 * splits the output into a conventional project layout — one HTML file per
 * page, `css/main.css` + `css/components.css` + `css/responsive.css`, a
 * minimal vanilla-JS entry, and a README — instead of one inlined document.
 */

import { ANIMATION_PRESETS, BASE_COMPONENT_CSS, keyframesForPresets, resolveTheme, tokensToCssVars } from '@builder/core';
import { escapeAttr, generateBodyHtml } from './html.js';
import { generateResponsiveCss, RESET_CSS } from './css.js';
import { renderMetaTags, renderJsonLd } from './seo.js';
import { generateNav } from './nav.js';
import type { OutputFile, PageInput, RenderOptions, SitePage } from './types.js';

/** Skip-to-content link (a11y): the first focusable element on every page. */
const SKIP_LINK = '<a href="#main-content" class="skip-link">Skip to main content</a>';

/** Minimal focus-visible + skip-link styles that only make sense alongside real markup (not inlined per-node). */
const A11Y_CSS = `.skip-link{position:absolute;left:-9999px;top:0;background:var(--colors-primary,#2563eb);color:#fff;padding:8px 16px;z-index:100}
.skip-link:focus{left:0}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--colors-primary,#2563eb);outline-offset:2px}`;

/** The HTML filename for a page (`index` slug or the site's first page → `index.html`). */
function pageFilename(page: SitePage, isHome: boolean): string {
  return isHome ? 'index.html' : `${page.slug}.html`;
}

/** Render one page's full HTML document, linking the split stylesheets/scripts. */
function renderPageDocument(page: PageInput, allPages: SitePage[], opts: RenderOptions): string {
  const lang = escapeAttr(page.meta?.lang ?? 'en');
  const nav = allPages.length > 1 ? generateNav(allPages, page.slug) : '';
  const body = generateBodyHtml(page.document, opts);
  return `<!doctype html>
<html lang="${lang}">
  <head>
    ${renderMetaTags(page, opts)}
    <link rel="stylesheet" href="./css/main.css" />
    <link rel="stylesheet" href="./css/components.css" />
    <link rel="stylesheet" href="./css/responsive.css" />
  </head>
  <body>
    ${SKIP_LINK}
    ${nav}
    <main id="main-content">
      ${body}
    </main>
    ${renderJsonLd(page, opts)}
    <script type="module" src="./js/main.js"></script>
  </body>
</html>
`;
}

const MAIN_JS = `// Entry point: runs once the DOM is ready, then wires up any component
// behavior. The export is usable with JavaScript disabled — this only adds
// progressive enhancement.
import { $$ } from './utils.js';

document.addEventListener('DOMContentLoaded', () => {
  // No interactive components in this export need JavaScript today: the
  // Accordion is a native <details>/<summary> disclosure, and Tooltip is
  // pure CSS (:hover). Component scripts land in ./components/ and get
  // imported here as the component library grows richer interactions.
  void $$('[data-cid]');
});
`;

const UTILS_JS = `// Small DOM helpers shared by component scripts.
export function $(selector, root = document) {
  return root.querySelector(selector);
}

export function $$(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}
`;

function readmeContent(sitePages: SitePage[]): string {
  const filenames = sitePages.map((p, i) => pageFilename(p, i === 0));
  const pageList = sitePages.map((p, i) => `- \`${filenames[i]}\` — ${p.name}`).join('\n');
  return `# Static export

A self-contained static site: no build step, no framework, no external
dependencies. Open \`index.html\` directly in a browser, or serve the folder
with any static file server.

## Pages

${pageList}

## Structure

\`\`\`
${filenames.join('\n')}
css/
  main.css          CSS custom properties, reset, base styles
  components.css    shared component styles
  responsive.css    mobile-first, per-component styles + media queries
js/
  main.js           entry point
  utils.js          small DOM helpers
assets/
  images/ icons/ fonts/   for anything you host locally
\`\`\`

## Notes

- All styles cascade mobile-first: the base rule is the mobile layout, with
  \`min-width\` media queries layering on tablet/desktop overrides.
- Every element carries a \`data-cid\` attribute matching the selector its
  styles target in \`responsive.css\`.
`;
}

/**
 * Generate a full static export: one HTML file per page, split CSS, a minimal
 * JS entry, and a README — deterministic, no network/AI call involved.
 *
 * @param pages - Every page in the site, in nav order. The first page becomes `index.html`.
 * @param opts - Theme + asset options (same shape as `renderPage`).
 */
export function generateStaticExport(pages: PageInput[], opts: RenderOptions = {}): OutputFile[] {
  const sitePages: SitePage[] = pages.map((p) => ({ name: p.name, slug: p.slug }));
  const tokens = resolveTheme(opts.themePreset ?? 'Modern', opts.themeMode ?? 'light');

  const files: OutputFile[] = pages.map((page, i) => ({
    path: pageFilename(page, i === 0),
    content: renderPageDocument(page, sitePages, opts),
  }));

  const mainCss = [tokensToCssVars(tokens), keyframesForPresets(ANIMATION_PRESETS), RESET_CSS, A11Y_CSS]
    .filter(Boolean)
    .join('\n\n');
  files.push({ path: 'css/main.css', content: mainCss });
  files.push({ path: 'css/components.css', content: BASE_COMPONENT_CSS.trim() });

  const responsiveCss = pages
    .map((page) => generateResponsiveCss(page.document))
    .filter(Boolean)
    .join('\n\n');
  files.push({ path: 'css/responsive.css', content: responsiveCss });

  files.push({ path: 'js/main.js', content: MAIN_JS });
  files.push({ path: 'js/utils.js', content: UTILS_JS });
  files.push({ path: 'README.md', content: readmeContent(sitePages) });

  return files;
}
