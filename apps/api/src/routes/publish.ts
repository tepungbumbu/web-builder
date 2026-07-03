/**
 * @file Preview & publish (spec 5.1/5.2). Authenticated editors publish a page
 * (rendered to static HTML by `@builder/renderer` and stored) or mint a
 * temporary shareable preview token. The generated site and token previews are
 * served at public GET routes (no auth, no CSRF — they are read-only).
 */

import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { BuilderDocument } from '@builder/core';
import { renderPage, type PageInput, type PageMeta } from '@builder/renderer';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { pages, projects, publications, previewTokens, type Page } from '../db/schema.js';
import { requireAuth, authorizeProject } from '../middleware/guards.js';

/** How long a shareable preview token stays valid. */
const PREVIEW_TTL_MS = 60 * 60 * 1000;

/** Load a page and authorize the caller against its project (edit). */
async function loadEditablePage(
  request: FastifyRequest,
  reply: FastifyReply,
  pageId: string,
): Promise<Page | null> {
  const rows = await request.server.db.select().from(pages).where(eq(pages.id, pageId)).limit(1);
  const page = rows[0];
  if (!page) {
    reply.code(404).send({ error: 'Not found' });
    return null;
  }
  const project = await authorizeProject(request, reply, page.projectId, 'edit');
  return project ? page : null;
}

/** Convert a stored page row into renderer input. */
function toPageInput(page: Page): PageInput {
  return {
    name: page.name,
    slug: page.slug,
    document: page.components as BuilderDocument,
    meta: page.meta as PageMeta,
  };
}

export function publishRoutes(app: FastifyInstance, _opts: unknown, done: () => void): void {
  const siteUrl = process.env.PUBLIC_SITE_URL;
  const assetBaseUrl = process.env.ASSET_BASE_URL;

  // Publish: render to static HTML, store it, mark the project published.
  app.post<{ Params: { id: string } }>(
    '/api/pages/:id/publish',
    { preHandler: requireAuth },
    async (request, reply) => {
      const page = await loadEditablePage(request, reply, request.params.id);
      if (!page) return;

      const slug = `${page.slug}-${page.id.slice(0, 8)}`;
      const html = renderPage(toPageInput(page), { siteUrl, assetBaseUrl });

      await app.db
        .insert(publications)
        .values({ pageId: page.id, slug, html })
        .onConflictDoUpdate({
          target: publications.pageId,
          set: { slug, html, publishedAt: new Date() },
        });
      await app.db.update(projects).set({ publishedAt: new Date() }).where(eq(projects.id, page.projectId));

      return reply.code(201).send({ slug, url: `/sites/${slug}` });
    },
  );

  // Mint a temporary shareable preview token.
  app.post<{ Params: { id: string } }>(
    '/api/pages/:id/preview-token',
    { preHandler: requireAuth },
    async (request, reply) => {
      const page = await loadEditablePage(request, reply, request.params.id);
      if (!page) return;
      const token = randomBytes(24).toString('base64url');
      await app.db
        .insert(previewTokens)
        .values({ token, pageId: page.id, expiresAt: new Date(Date.now() + PREVIEW_TTL_MS) });
      return reply.code(201).send({ token, url: `/preview/${token}` });
    },
  );

  // Public: serve a published site.
  app.get<{ Params: { slug: string } }>('/sites/:slug', async (request, reply) => {
    const rows = await app.db
      .select()
      .from(publications)
      .where(eq(publications.slug, request.params.slug))
      .limit(1);
    const pub = rows[0];
    if (!pub) return reply.code(404).type('text/html').send('<h1>404 — not found</h1>');
    return reply.type('text/html').send(pub.html);
  });

  // Public: serve a live preview for a valid, unexpired token.
  app.get<{ Params: { token: string } }>('/preview/:token', async (request, reply) => {
    const rows = await app.db
      .select()
      .from(previewTokens)
      .where(eq(previewTokens.token, request.params.token))
      .limit(1);
    const tokenRow = rows[0];
    if (!tokenRow || tokenRow.expiresAt.getTime() <= Date.now()) {
      return reply.code(404).type('text/html').send('<h1>Preview expired</h1>');
    }
    const pageRows = await app.db.select().from(pages).where(eq(pages.id, tokenRow.pageId)).limit(1);
    const page = pageRows[0];
    if (!page) return reply.code(404).type('text/html').send('<h1>404</h1>');
    return reply.type('text/html').send(renderPage(toPageInput(page), { siteUrl, assetBaseUrl }));
  });

  done();
}
