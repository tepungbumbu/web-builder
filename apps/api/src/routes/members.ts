/**
 * @file Team sharing (spec 4.6): list members, invite by email with a role, and
 * remove members. Membership management is restricted to the project owner.
 * Real-time collaboration (WebSocket) and the activity log are deferred.
 */

import { and, eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { projectMembers, users } from '../db/schema.js';
import { requireAuth, authorizeProject, currentUser } from '../middleware/guards.js';
import { findOrCreateUser } from '../auth/users.js';
import { inviteMemberSchema } from '../lib/validation.js';

/** Authorize the caller as the owner of the project, or send an error. */
async function requireOwner(
  request: FastifyRequest,
  reply: FastifyReply,
  projectId: string,
): Promise<boolean> {
  const project = await authorizeProject(request, reply, projectId, 'edit');
  if (!project) return false;
  if (project.userId !== currentUser(request).id) {
    reply.code(403).send({ error: 'Only the owner can manage members' });
    return false;
  }
  return true;
}

export function memberRoutes(app: FastifyInstance, _opts: unknown, done: () => void): void {
  app.addHook('preHandler', requireAuth);

  app.get<{ Params: { id: string } }>('/:id/members', async (request, reply) => {
    const project = await authorizeProject(request, reply, request.params.id, 'view');
    if (!project) return;
    const rows = await app.db
      .select({
        userId: projectMembers.userId,
        role: projectMembers.role,
        email: users.email,
        name: users.name,
      })
      .from(projectMembers)
      .innerJoin(users, eq(projectMembers.userId, users.id))
      .where(eq(projectMembers.projectId, project.id));
    return { members: rows };
  });

  app.post<{ Params: { id: string } }>('/:id/members', async (request, reply) => {
    if (!(await requireOwner(request, reply, request.params.id))) return;
    const parsed = inviteMemberSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid body' });

    const invitee = await findOrCreateUser(app.db, { email: parsed.data.email });
    if (invitee.id === currentUser(request).id) {
      return reply.code(400).send({ error: 'You already own this project' });
    }
    const inserted = await app.db
      .insert(projectMembers)
      .values({ projectId: request.params.id, userId: invitee.id, role: parsed.data.role })
      .onConflictDoUpdate({
        target: [projectMembers.projectId, projectMembers.userId],
        set: { role: parsed.data.role },
      })
      .returning();
    return reply.code(201).send({ member: inserted[0] });
  });

  app.delete<{ Params: { id: string; userId: string } }>(
    '/:id/members/:userId',
    async (request, reply) => {
      if (!(await requireOwner(request, reply, request.params.id))) return;
      await app.db
        .delete(projectMembers)
        .where(
          and(
            eq(projectMembers.projectId, request.params.id),
            eq(projectMembers.userId, request.params.userId),
          ),
        );
      return { ok: true };
    },
  );

  done();
}
