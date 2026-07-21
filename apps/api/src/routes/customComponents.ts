/**
 * @file Custom component CRUD (no-code custom components). A custom component
 * is a saved, reusable subtree (same shape as clipboard data) scoped to a
 * project; access is authorized via the owning project, same as pages.
 */

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { customComponents } from '../db/schema.js';
import { requireAuth, authorizeProject } from '../middleware/guards.js';
import { createCustomComponentSchema, updateCustomComponentSchema } from '../lib/validation.js';

/** Load a custom component and authorize the caller against its project. */
async function loadCustomComponent(
  request: Parameters<typeof authorizeProject>[0],
  reply: Parameters<typeof authorizeProject>[1],
  app: FastifyInstance,
  id: string,
) {
  const rows = await app.db.select().from(customComponents).where(eq(customComponents.id, id)).limit(1);
  const row = rows[0];
  if (!row) {
    reply.code(404).send({ error: 'Not found' });
    return null;
  }
  const project = await authorizeProject(request, reply, row.projectId, 'edit');
  if (!project) return null;
  return row;
}

export function customComponentRoutes(app: FastifyInstance, _opts: unknown, done: () => void): void {
  app.addHook('preHandler', requireAuth);

  app.get<{ Params: { id: string } }>('/projects/:id/custom-components', async (request, reply) => {
    const project = await authorizeProject(request, reply, request.params.id, 'view');
    if (!project) return;
    const list = await app.db
      .select()
      .from(customComponents)
      .where(eq(customComponents.projectId, project.id));
    return { customComponents: list };
  });

  app.post<{ Params: { id: string } }>('/projects/:id/custom-components', async (request, reply) => {
    const project = await authorizeProject(request, reply, request.params.id, 'edit');
    if (!project) return;
    const parsed = createCustomComponentSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid body' });
    const inserted = await app.db
      .insert(customComponents)
      .values({
        projectId: project.id,
        name: parsed.data.name,
        icon: parsed.data.icon ?? '⬚',
        definition: parsed.data.definition ?? {},
      })
      .returning();
    return reply.code(201).send({ customComponent: inserted[0] });
  });

  app.put<{ Params: { id: string } }>('/custom-components/:id', async (request, reply) => {
    const row = await loadCustomComponent(request, reply, app, request.params.id);
    if (!row) return;
    const parsed = updateCustomComponentSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid body' });
    const updated = await app.db
      .update(customComponents)
      .set({ ...parsed.data })
      .where(eq(customComponents.id, row.id))
      .returning();
    return { customComponent: updated[0] };
  });

  app.delete<{ Params: { id: string } }>('/custom-components/:id', async (request, reply) => {
    const row = await loadCustomComponent(request, reply, app, request.params.id);
    if (!row) return;
    await app.db.delete(customComponents).where(eq(customComponents.id, row.id));
    return { ok: true };
  });

  done();
}
