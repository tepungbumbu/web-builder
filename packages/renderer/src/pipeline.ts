/**
 * @file The build pipeline (spec 5.3): validate → optimize assets → generate
 * HTML/CSS → assemble output files → deploy. Deployment is abstracted behind a
 * `Deployer` so Vercel/Netlify adapters (or a local writer) can be injected;
 * the default deployer is a pure no-op suitable for tests.
 */

import type { BuilderDocument } from '@builder/core';
import { renderPage } from './page.js';
import { generateCss } from './css.js';
import { rewriteAssetUrl } from './html.js';
import { generateRobots, generateSitemap } from './seo.js';
import type { OutputFile, PageInput, RenderOptions } from './types.js';

/** Result of validating a page before build. */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/** An asset reference to (potentially) optimize. */
export interface AssetRef {
  url: string;
  type?: string;
}

/** An asset after optimization/rewriting. */
export interface OptimizedAsset {
  original: string;
  url: string;
}

/** Outcome of a deployment. */
export interface DeployResult {
  url: string;
  fileCount: number;
}

/** Pluggable deployment target (Vercel/Netlify/local). */
export interface Deployer {
  deploy(files: OutputFile[], opts: RenderOptions): Promise<DeployResult>;
}

/** The build pipeline surface (spec 5.3). */
export interface BuildPipeline {
  validate(page: PageInput): ValidationResult;
  optimizeAssets(assets: AssetRef[], opts?: RenderOptions): OptimizedAsset[];
  generateHTML(page: PageInput, opts?: RenderOptions): string;
  generateCSS(page: PageInput): string;
  buildSite(pages: PageInput[], opts?: RenderOptions): OutputFile[];
  deploy(files: OutputFile[], opts?: RenderOptions): Promise<DeployResult>;
}

/** Verify a document's referential integrity (root/child/parent links). */
function validateDocument(doc: BuilderDocument): string[] {
  const errors: string[] = [];
  for (const id of doc.rootIds) {
    if (!doc.nodes[id]) errors.push(`root id ${id} has no node`);
  }
  for (const [id, node] of Object.entries(doc.nodes)) {
    for (const child of node.childIds) {
      if (!doc.nodes[child]) errors.push(`node ${id} references missing child ${child}`);
    }
    // Images must have alt text (accessibility / SEO).
    const alt = typeof node.props.alt === 'string' ? node.props.alt.trim() : '';
    if (node.type === 'Image' && alt === '') {
      errors.push(`image ${id} is missing alt text`);
    }
  }
  return errors;
}

/** The default deployer: reports what would be deployed without any I/O. */
const noopDeployer: Deployer = {
  deploy(files, opts) {
    return Promise.resolve({ url: opts.siteUrl ?? 'local://preview', fileCount: files.length });
  },
};

/** Path for a page's HTML file (home → index.html). */
function pagePath(page: PageInput): string {
  const isHome = page.meta?.canonical === undefined && page.slug === 'index';
  return isHome || page.slug === '' ? 'index.html' : `${page.slug}.html`;
}

/**
 * Create a build pipeline.
 *
 * @param deployer - Optional deployment target; defaults to a pure no-op.
 */
export function createBuildPipeline(deployer: Deployer = noopDeployer): BuildPipeline {
  return {
    validate(page) {
      const errors = validateDocument(page.document);
      return { valid: errors.length === 0, errors };
    },

    optimizeAssets(assets, opts = {}) {
      // WebP/AVIF transcoding is deferred; we rewrite URLs onto the CDN base.
      return assets.map((a) => ({ original: a.url, url: rewriteAssetUrl(a.url, opts.assetBaseUrl) }));
    },

    generateHTML(page, opts = {}) {
      return renderPage(page, opts);
    },

    generateCSS(page) {
      return generateCss(page.document);
    },

    buildSite(pages, opts = {}) {
      const files: OutputFile[] = pages.map((page) => ({
        path: pagePath(page),
        content: renderPage(page, opts),
      }));

      if (opts.siteUrl) {
        const base = opts.siteUrl.replace(/\/$/, '');
        files.push({
          path: 'sitemap.xml',
          content: generateSitemap(
            pages.map((p) => ({ loc: `${base}/${p.slug === 'index' ? '' : p.slug}` })),
          ),
        });
        files.push({ path: 'robots.txt', content: generateRobots({ sitemapUrl: `${base}/sitemap.xml` }) });
      }
      return files;
    },

    deploy(files, opts = {}) {
      return deployer.deploy(files, opts);
    },
  };
}
