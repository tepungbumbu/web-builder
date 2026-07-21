/**
 * @file Fastify application factory. Assembles security middleware (helmet,
 * rate limiting, CSRF), resolves the session cookie into `request.user`, and
 * registers the REST routes. Kept as a factory so tests can build an app
 * around an ephemeral pglite database and drive it with `app.inject()`.
 */

import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import type { DB } from './db/client.js';
import { SESSION_COOKIE, validateSessionToken } from './auth/session.js';
import { authRoutes } from './routes/auth.js';
import { projectRoutes } from './routes/projects.js';
import { pageRoutes } from './routes/pages.js';
import { customComponentRoutes } from './routes/customComponents.js';
import { assetRoutes } from './routes/assets.js';
import { memberRoutes } from './routes/members.js';
import { publishRoutes } from './routes/publish.js';

/** Options controlling app behavior (mostly for tests). */
export interface AppConfig {
  /** Rate-limit ceiling per IP per minute (spec: 100). */
  rateLimitMax?: number;
  /** Whether to run behind HTTPS (sets Secure cookies). */
  isProduction?: boolean;
  /** Max multipart upload size in bytes (spec: images 10MB, video 100MB). */
  maxUploadBytes?: number;
}

/** Name of the (JS-readable) CSRF double-submit cookie. */
export const CSRF_COOKIE = 'builder_csrf';
/** Header carrying the CSRF token on mutating requests. */
export const CSRF_HEADER = 'x-csrf-token';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Build a configured Fastify instance around an existing database handle.
 *
 * @param db - Drizzle database handle (pglite).
 * @param config - Optional behavior overrides.
 */
export async function buildApp(db: DB, config: AppConfig = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  const isProd = config.isProduction ?? false;

  app.decorate('db', db);
  app.decorateRequest('user', null);

  await app.register(helmet, { contentSecurityPolicy: isProd });
  await app.register(cookie);
  await app.register(rateLimit, {
    max: config.rateLimitMax ?? 100,
    timeWindow: '1 minute',
  });
  await app.register(multipart, {
    limits: { fileSize: config.maxUploadBytes ?? 100 * 1024 * 1024 },
  });

  // Resolve the session cookie into request.user for every request.
  app.addHook('onRequest', async (request) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) {
      const session = await validateSessionToken(db, token);
      request.user = session?.user ?? null;
    }
  });

  // CSRF: double-submit cookie. Mutating requests must echo the cookie value
  // in the CSRF header. GET /api/auth/csrf issues the pair.
  app.addHook('onRequest', async (request, reply) => {
    if (!MUTATING.has(request.method)) return;
    const cookieToken = request.cookies[CSRF_COOKIE];
    const headerToken = request.headers[CSRF_HEADER];
    if (!cookieToken || cookieToken !== headerToken) {
      await reply.code(403).send({ error: 'CSRF token missing or invalid' });
    }
  });

  app.get('/health', () => ({ ok: true }));

  await app.register(authRoutes, { prefix: '/api/auth', isProd });
  await app.register(projectRoutes, { prefix: '/api/projects' });
  await app.register(pageRoutes, { prefix: '/api' });
  await app.register(customComponentRoutes, { prefix: '/api' });
  await app.register(assetRoutes, { prefix: '/api/assets' });
  await app.register(memberRoutes, { prefix: '/api/projects' });
  await app.register(publishRoutes);

  return app;
}
