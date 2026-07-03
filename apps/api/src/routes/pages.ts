/**
 * @file Page CRUD (spec 4.3). Pages hang off projects; access is authorized via
 * the page's owning project. `PUT` implements last-write-wins conflict handling
 * (spec 4.4): the write always applies, but a stale client timestamp is flagged.
 */

import { eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { pages, type Page } from '../db/schema.js';
import { requireAuth, authorizeProject } from '../middleware/guards.js';
import { createPageSchema, updatePageSchema, slugify } from '../lib/validation.js';

/** Load a page and authorize the caller against its project; else send error. */
async function loadPage(
  request: FastifyRequest,
  reply: FastifyReply,
  pageId: string,
  level: 'view' | 'edit',
): Promise<Page | null> {
  const rows = await request.server.db.select().from(pages).where(eq(pages.id, pageId)).limit(1);
  const page = rows[0];
  if (!page) {
    reply.code(404).send({ error: 'Not found' });
    return null;
  }
  const project = await authorizeProject(request, reply, page.projectId, level);
  if (!project) return null;
  return page;
}

export function pageRoutes(app: FastifyInstance, _opts: unknown, done: () => void): void {
  app.addHook('preHandler', requireAuth);

  app.get<{ Params: { id: string } }>('/projects/:id/pages', async (request, reply) => {
    const project = await authorizeProject(request, reply, request.params.id, 'view');
    if (!project) return;
    const list = await app.db.select().from(pages).where(eq(pages.projectId, project.id));
    return { pages: list };
  });

  app.post<{ Params: { id: string } }>('/projects/:id/pages', async (request, reply) => {
    const project = await authorizeProject(request, reply, request.params.id, 'edit');
    if (!project) return;
    const parsed = createPageSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid body' });
    const inserted = await app.db
      .insert(pages)
      .values({
        projectId: project.id,
        name: parsed.data.name,
        slug: parsed.data.slug ?? slugify(parsed.data.name),
        meta: parsed.data.meta ?? {},
        components: parsed.data.components ?? [],
        isHome: parsed.data.isHome ?? false,
      })
      .returning();
    return reply.code(201).send({ page: inserted[0] });
  });

  app.get<{ Params: { id: string } }>('/pages/:id', async (request, reply) => {
    const page = await loadPage(request, reply, request.params.id, 'view');
    if (!page) return;
    return { page };
  });

  app.put<{ Params: { id: string } }>('/pages/:id', async (request, reply) => {
    const page = await loadPage(request, reply, request.params.id, 'edit');
    if (!page) return;
    const parsed = updatePageSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid body' });

    // Last-write-wins: the write always applies; a stale client timestamp is
    // reported so the UI can surface that it overwrote a newer version.
    const { updatedAt: clientUpdatedAt, ...fields } = parsed.data;
    const conflict =
      clientUpdatedAt !== undefined &&
      new Date(clientUpdatedAt).getTime() < page.updatedAt.getTime();

    const updated = await app.db
      .update(pages)
      .set({ ...fields, updatedAt: new Date() })
      .where(eq(pages.id, page.id))
      .returning();
    return { page: updated[0], conflict };
  });

  app.delete<{ Params: { id: string } }>('/pages/:id', async (request, reply) => {
    const page = await loadPage(request, reply, request.params.id, 'edit');
    if (!page) return;
    await app.db.delete(pages).where(eq(pages.id, page.id));
    return { ok: true };
  });

  done();
}
