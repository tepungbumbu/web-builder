/**
 * @file Route guards. `requireAuth` rejects anonymous requests; the project
 * guards enforce ownership/membership authorization (spec 4.1/4.6).
 */

import { and, eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { projects, projectMembers, type Project, type User } from '../db/schema.js';

/**
 * Return the authenticated user, asserting it exists. Safe to call from any
 * handler mounted behind {@link requireAuth}, which guarantees `request.user`.
 */
export function currentUser(request: FastifyRequest): User {
  if (!request.user) throw new Error('currentUser called without authentication');
  return request.user;
}

/**
 * preHandler that 401s unless a valid session resolved a user.
 *
 * Must be `async` (promise-returning): a synchronous Fastify hook that neither
 * calls `done` nor sends a reply would hang the request. Returning a promise
 * lets Fastify await it and proceed on the authorized path.
 */
export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!request.user) {
    await reply.code(401).send({ error: 'Unauthorized' });
  }
}

/** Roles that may edit a project (owner via `projects.userId`, or member). */
const EDITOR_ROLES = new Set(['owner', 'editor']);

/**
 * Load a project and verify the current user may access it at the required
 * level. Returns the project, or sends 404/403 and returns `null`.
 *
 * @param request - The request (must be authenticated).
 * @param reply - The reply (used to send errors).
 * @param projectId - Project id from the route.
 * @param level - `'view'` allows any member; `'edit'` requires owner/editor.
 */
export async function authorizeProject(
  request: FastifyRequest,
  reply: FastifyReply,
  projectId: string,
  level: 'view' | 'edit',
): Promise<Project | null> {
  const user = request.user;
  if (!user) {
    reply.code(401).send({ error: 'Unauthorized' });
    return null;
  }
  const rows = await request.server.db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  const project = rows[0];
  if (!project) {
    reply.code(404).send({ error: 'Not found' });
    return null;
  }
  // Owner always has full access.
  if (project.userId === user.id) return project;

  // Otherwise consult membership.
  const member = await request.server.db
    .select()
    .from(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, user.id)))
    .limit(1);
  const role = member[0]?.role;
  if (!role) {
    reply.code(404).send({ error: 'Not found' });
    return null;
  }
  if (level === 'edit' && !EDITOR_ROLES.has(role)) {
    reply.code(403).send({ error: 'Forbidden' });
    return null;
  }
  return project;
}
