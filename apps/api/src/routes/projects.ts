/**
 * @file Project CRUD (spec 4.3). Every route requires auth; access to a
 * specific project is authorized by ownership or membership via `authorizeProject`.
 */

import { and, desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { projects, projectMembers } from '../db/schema.js';
import { requireAuth, authorizeProject, currentUser } from '../middleware/guards.js';
import { createProjectSchema, updateProjectSchema, slugify } from '../lib/validation.js';

/** Ensure a slug is unique by appending a short suffix on collision. */
async function uniqueSlug(app: FastifyInstance, base: string): Promise<string> {
  let slug = base;
  for (let i = 0; i < 5; i++) {
    const existing = await app.db.select({ id: projects.id }).from(projects).where(eq(projects.slug, slug)).limit(1);
    if (existing.length === 0) return slug;
    slug = `${base}-${Math.random().toString(16).slice(2, 6)}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export function projectRoutes(app: FastifyInstance, _opts: unknown, done: () => void): void {
  app.addHook('preHandler', requireAuth);

  // List the current user's projects (owned + shared).
  app.get('/', async (request) => {
    const user = currentUser(request);
    const owned = await app.db
      .select()
      .from(projects)
      .where(eq(projects.userId, user.id))
      .orderBy(desc(projects.updatedAt));
    const shared = await app.db
      .select({ project: projects })
      .from(projectMembers)
      .innerJoin(projects, eq(projectMembers.projectId, projects.id))
      .where(eq(projectMembers.userId, user.id));
    return { projects: [...owned, ...shared.map((r) => r.project)] };
  });

  app.post('/', async (request, reply) => {
    const user = currentUser(request);
    const parsed = createProjectSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid body' });
    const slug = await uniqueSlug(app, parsed.data.slug ?? slugify(parsed.data.name));
    const inserted = await app.db
      .insert(projects)
      .values({
        userId: user.id,
        name: parsed.data.name,
        slug,
        domain: parsed.data.domain,
        themeConfig: parsed.data.themeConfig ?? {},
      })
      .returning();
    return reply.code(201).send({ project: inserted[0] });
  });

  app.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const project = await authorizeProject(request, reply, request.params.id, 'view');
    if (!project) return;
    return { project };
  });

  app.put<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const project = await authorizeProject(request, reply, request.params.id, 'edit');
    if (!project) return;
    const parsed = updateProjectSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid body' });
    const updated = await app.db
      .update(projects)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(projects.id, project.id))
      .returning();
    return { project: updated[0] };
  });

  app.delete<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const project = await authorizeProject(request, reply, request.params.id, 'edit');
    if (!project) return;
    // Only the owner may delete a project.
    if (project.userId !== currentUser(request).id) {
      return reply.code(403).send({ error: 'Only the owner can delete a project' });
    }
    await app.db.delete(projects).where(and(eq(projects.id, project.id)));
    return { ok: true };
  });

  done();
}
