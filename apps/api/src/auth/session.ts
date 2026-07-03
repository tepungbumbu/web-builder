/**
 * @file Session management (spec 4.1). This is the Lucia model implemented
 * directly over Drizzle: a random session token is issued to the client in an
 * HTTP-only cookie, and only its SHA-256 hash is stored server-side, so a
 * database leak never exposes usable tokens.
 */

import { createHash, randomBytes } from 'node:crypto';
import { and, eq, lt } from 'drizzle-orm';
import type { DB } from '../db/client.js';
import { sessions, users, type User } from '../db/schema.js';

/** Session lifetime: 30 days. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Name of the HTTP-only session cookie. */
export const SESSION_COOKIE = 'builder_session';

/** Generate a fresh, high-entropy session token (sent to the client). */
export function generateSessionToken(): string {
  return randomBytes(24).toString('base64url');
}

/** Hash a token to its server-side session id. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** A validated session with its user. */
export interface SessionUser {
  user: User;
  expiresAt: Date;
}

/**
 * Create and persist a session for a user.
 * @returns The token to set as the client cookie.
 */
export async function createSession(db: DB, userId: string): Promise<string> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
  return token;
}

/**
 * Validate a session token, returning its user or `null` if missing/expired.
 * Expired sessions are pruned lazily.
 */
export async function validateSessionToken(db: DB, token: string): Promise<SessionUser | null> {
  const id = hashToken(token);
  const rows = await db
    .select({ user: users, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (row.expiresAt.getTime() <= Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, id));
    return null;
  }
  return { user: row.user, expiresAt: row.expiresAt };
}

/** Invalidate (delete) a session by its token. */
export async function invalidateSession(db: DB, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
}

/** Delete all expired sessions (housekeeping). */
export async function deleteExpiredSessions(db: DB): Promise<void> {
  await db.delete(sessions).where(and(lt(sessions.expiresAt, new Date())));
}
