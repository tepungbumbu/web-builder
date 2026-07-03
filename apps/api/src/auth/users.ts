/**
 * @file User lookup/creation used by both the dev credential login and OAuth
 * sign-in — a user is uniquely identified by email.
 */

import { eq } from 'drizzle-orm';
import type { DB } from '../db/client.js';
import { users, type User } from '../db/schema.js';

/** Profile fields captured on sign-in. */
export interface UserProfile {
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
}

/** Find a user by email, creating one if none exists. */
export async function findOrCreateUser(db: DB, profile: UserProfile): Promise<User> {
  const existing = await db.select().from(users).where(eq(users.email, profile.email)).limit(1);
  if (existing[0]) return existing[0];
  const inserted = await db
    .insert(users)
    .values({ email: profile.email, name: profile.name ?? null, avatarUrl: profile.avatarUrl ?? null })
    .returning();
  const created = inserted[0];
  if (!created) throw new Error('failed to create user');
  return created;
}
