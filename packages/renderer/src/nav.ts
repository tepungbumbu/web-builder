/**
 * @file Multi-page navigation (spec 7.3): auto-generate a `<nav>` linking every
 * page in a site, with the current page marked. Home (`index`) links to `/`.
 */

import { escapeAttr, escapeHtml } from '@builder/core';
import type { SitePage } from './types.js';

/** The public path for a page slug (`index` → `/`). */
export function pageHref(slug: string): string {
  return slug === 'index' || slug === '' ? '/' : `/${slug}`;
}

/**
 * Generate a navigation bar linking every page.
 *
 * @param pages - Site pages, in order.
 * @param currentSlug - Slug of the page the nav is rendered on (marked current).
 * @returns `<nav>` HTML with one link per page.
 */
export function generateNav(pages: SitePage[], currentSlug?: string): string {
  const links = pages
    .map((page) => {
      const href = escapeAttr(pageHref(page.slug));
      const current = page.slug === currentSlug ? ' aria-current="page"' : '';
      return `<a href="${href}"${current}>${escapeHtml(page.name)}</a>`;
    })
    .join('');
  return `<nav class="bld-site-nav" aria-label="Primary">${links}</nav>`;
}
