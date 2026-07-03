/**
 * @file Fastify type augmentation: every request carries the DB handle and the
 * authenticated user (or `null`), resolved by the session hook in `app.ts`.
 */

import 'fastify';
import type { DB } from './db/client.js';
import type { User } from './db/schema.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: DB;
  }
  interface FastifyRequest {
    /** The authenticated user, or `null` if the request is anonymous. */
    user: User | null;
  }
}
