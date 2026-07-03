/**
 * @file SEO output (spec 5.5): document meta tags, canonical URLs, Open Graph
 * tags, JSON-LD structured data, plus sitemap.xml and robots.txt generators.
 */

import { escapeAttr, escapeHtml } from './html.js';
import type { PageInput, RenderOptions } from './types.js';

/** Build the `<head>` meta/link tags for a page. */
export function renderMetaTags(page: PageInput, opts: RenderOptions = {}): string {
  const meta = page.meta ?? {};
  const title = meta.title ?? page.name;
  const tags: string[] = [
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="robots" content="${escapeAttr(meta.robots ?? 'index,follow')}" />`,
  ];
  if (meta.description) {
    tags.push(`<meta name="description" content="${escapeAttr(meta.description)}" />`);
  }

  const canonical = meta.canonical ?? (opts.siteUrl ? `${opts.siteUrl.replace(/\/$/, '')}/${page.slug}` : undefined);
  if (canonical) tags.push(`<link rel="canonical" href="${escapeAttr(canonical)}" />`);

  // Open Graph.
  tags.push(`<meta property="og:title" content="${escapeAttr(title)}" />`);
  tags.push('<meta property="og:type" content="website" />');
  if (meta.description) tags.push(`<meta property="og:description" content="${escapeAttr(meta.description)}" />`);
  if (canonical) tags.push(`<meta property="og:url" content="${escapeAttr(canonical)}" />`);
  if (meta.ogImage) {
    tags.push(`<meta property="og:image" content="${escapeAttr(meta.ogImage)}" />`);
    tags.push('<meta name="twitter:card" content="summary_large_image" />');
  }
  return tags.join('\n    ');
}

/** Build the JSON-LD structured-data object for a page (WebPage). */
export function structuredData(page: PageInput, opts: RenderOptions = {}): Record<string, unknown> {
  const meta = page.meta ?? {};
  const url = meta.canonical ?? (opts.siteUrl ? `${opts.siteUrl.replace(/\/$/, '')}/${page.slug}` : undefined);
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: meta.title ?? page.name,
  };
  if (meta.description) data.description = meta.description;
  if (url) data.url = url;
  return data;
}

/** Render the JSON-LD `<script>` tag for a page. */
export function renderJsonLd(page: PageInput, opts: RenderOptions = {}): string {
  const json = JSON.stringify(structuredData(page, opts)).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

/** A sitemap URL entry. */
export interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

/** Generate a sitemap.xml document from URL entries. */
export function generateSitemap(entries: SitemapEntry[]): string {
  const urls = entries
    .map((e) => {
      const parts = [`    <loc>${escapeHtml(e.loc)}</loc>`];
      if (e.lastmod) parts.push(`    <lastmod>${escapeHtml(e.lastmod)}</lastmod>`);
      return `  <url>\n${parts.join('\n')}\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Generate a robots.txt, optionally pointing at a sitemap. */
export function generateRobots(opts: { sitemapUrl?: string; disallow?: string[] } = {}): string {
  const lines = ['User-agent: *'];
  if (opts.disallow && opts.disallow.length > 0) {
    for (const path of opts.disallow) lines.push(`Disallow: ${path}`);
  } else {
    lines.push('Allow: /');
  }
  if (opts.sitemapUrl) lines.push(`Sitemap: ${opts.sitemapUrl}`);
  return `${lines.join('\n')}\n`;
}
