/**
 * @file QG5 renderer tests: HTML structure + escaping, responsive CSS, SEO
 * (meta/canonical/JSON-LD/sitemap/robots), asset rewriting, and the build
 * pipeline (validation + multi-file site output).
 */

import { describe, it, expect } from 'vitest';
import type { BuilderDocument, ComponentNode } from '@builder/core';
import {
  renderPage,
  generateBodyHtml,
  generateCss,
  renderMetaTags,
  renderJsonLd,
  generateSitemap,
  generateRobots,
  createBuildPipeline,
  type PageInput,
} from '../index.js';

/** Build a node with sensible defaults. */
function node(partial: Partial<ComponentNode> & Pick<ComponentNode, 'id' | 'type'>): ComponentNode {
  return {
    props: {},
    styles: {},
    parentId: null,
    childIds: [],
    order: 0,
    ...partial,
  };
}

/** A container with a heading, paragraph, and image. */
function sampleDoc(): BuilderDocument {
  return {
    version: 1,
    rootIds: ['c'],
    nodes: {
      c: node({
        id: 'c',
        type: 'Container',
        props: { tag: 'section' },
        styles: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' },
        responsive: { mobile: { gridTemplateColumns: '1fr' } },
        childIds: ['h', 't', 'i'],
      }),
      h: node({ id: 'h', type: 'Heading', props: { text: 'Hi <there>', level: 2 }, parentId: 'c', order: 0 }),
      t: node({ id: 't', type: 'Text', props: { text: 'Body copy' }, parentId: 'c', order: 1 }),
      i: node({
        id: 'i',
        type: 'Image',
        props: { src: '/uploads/logo.png', alt: 'Logo' },
        parentId: 'c',
        order: 2,
      }),
    },
  };
}

const page = (): PageInput => ({
  name: 'Home',
  slug: 'index',
  document: sampleDoc(),
  meta: { title: 'My Site', description: 'A great site', ogImage: 'https://cdn/og.png' },
});

describe('HTML generation', () => {
  it('emits semantic, nested markup with data-cid hooks', () => {
    const html = generateBodyHtml(sampleDoc());
    expect(html).toContain('<section data-cid="c">');
    expect(html).toContain('<h2 data-cid="h">');
    expect(html).toContain('<p data-cid="t">Body copy</p>');
    expect(html).toContain('<img data-cid="i"');
    expect(html).toContain('loading="lazy"');
  });

  it('escapes text content to prevent XSS', () => {
    const html = generateBodyHtml(sampleDoc());
    expect(html).toContain('Hi &lt;there&gt;');
    expect(html).not.toContain('<there>');
  });

  it('omits hidden nodes', () => {
    const doc = sampleDoc();
    doc.nodes.h!.props.hidden = true;
    const html = generateBodyHtml(doc);
    expect(html).not.toContain('data-cid="h"');
  });

  it('rewrites asset URLs onto a CDN base', () => {
    const html = generateBodyHtml(sampleDoc(), { assetBaseUrl: 'https://cdn.example.com' });
    expect(html).toContain('src="https://cdn.example.com/uploads/logo.png"');
  });
});

describe('CSS generation', () => {
  it('includes a reset and per-node responsive rules', () => {
    const css = generateCss(sampleDoc());
    expect(css).toContain('box-sizing:border-box');
    expect(css).toMatch(/\[data-cid="c"\] \{[^}]*grid-template-columns: 1fr;/s); // base = mobile
    // With only a mobile override, tablet+ restores the desktop value at 768px.
    expect(css).toContain('@media (min-width: 768px)');
    expect(css).toMatch(/min-width: 768px[^}]*grid-template-columns: 1fr 1fr 1fr;/s);
  });
});

describe('SEO', () => {
  it('renders title, description, canonical, and OG tags', () => {
    const tags = renderMetaTags(page(), { siteUrl: 'https://site.com' });
    expect(tags).toContain('<title>My Site</title>');
    expect(tags).toContain('name="description" content="A great site"');
    expect(tags).toContain('rel="canonical" href="https://site.com/index"');
    expect(tags).toContain('property="og:image" content="https://cdn/og.png"');
  });

  it('renders JSON-LD structured data', () => {
    const jsonld = renderJsonLd(page(), { siteUrl: 'https://site.com' });
    expect(jsonld).toContain('application/ld+json');
    expect(jsonld).toContain('"@type":"WebPage"');
    expect(jsonld).toContain('"name":"My Site"');
  });

  it('generates a sitemap and robots.txt', () => {
    const sitemap = generateSitemap([{ loc: 'https://site.com/' }, { loc: 'https://site.com/about' }]);
    expect(sitemap).toContain('<urlset');
    expect(sitemap).toContain('<loc>https://site.com/about</loc>');
    const robots = generateRobots({ sitemapUrl: 'https://site.com/sitemap.xml' });
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Sitemap: https://site.com/sitemap.xml');
  });
});

describe('renderPage', () => {
  it('produces a complete document with inlined CSS and lang', () => {
    const doc = renderPage(page(), { siteUrl: 'https://site.com' });
    expect(doc.startsWith('<!doctype html>')).toBe(true);
    expect(doc).toContain('<html lang="en">');
    expect(doc).toContain('<style>');
    expect(doc).toContain('<section data-cid="c">');
    expect(doc).toContain('application/ld+json');
  });
});

describe('Build pipeline', () => {
  it('validates referential integrity and image alt text', () => {
    const pipeline = createBuildPipeline();
    expect(pipeline.validate(page()).valid).toBe(true);

    const bad = page();
    bad.document.nodes.i!.props.alt = '';
    const result = pipeline.validate(bad);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('alt text'))).toBe(true);
  });

  it('builds a site with index.html, sitemap, and robots', async () => {
    const pipeline = createBuildPipeline();
    const files = pipeline.buildSite([page()], { siteUrl: 'https://site.com' });
    const paths = files.map((f) => f.path);
    expect(paths).toContain('index.html');
    expect(paths).toContain('sitemap.xml');
    expect(paths).toContain('robots.txt');

    const deploy = await pipeline.deploy(files, { siteUrl: 'https://site.com' });
    expect(deploy.fileCount).toBe(files.length);
    expect(deploy.url).toBe('https://site.com');
  });

  it('optimizeAssets rewrites URLs onto the CDN base', () => {
    const pipeline = createBuildPipeline();
    const out = pipeline.optimizeAssets([{ url: '/uploads/a.png' }], { assetBaseUrl: 'https://cdn' });
    expect(out[0]?.url).toBe('https://cdn/uploads/a.png');
  });
});
