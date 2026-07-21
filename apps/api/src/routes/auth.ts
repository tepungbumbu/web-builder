/**
 * @file Auth routes (spec 4.1): CSRF token issuance, a dev credential login
 * (enabled outside production for local dev + tests), logout, the current-user
 * endpoint, and OAuth start/callback for GitHub & Google.
 */

import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { CSRF_COOKIE } from '../app.js';
import { SESSION_COOKIE, SESSION_TTL_MS, createSession, invalidateSession } from '../auth/session.js';
import { findOrCreateUser } from '../auth/users.js';
import {
  OAUTH_PROVIDERS,
  buildAuthorizationUrl,
  exchangeCode,
  getOAuthConfig,
  type OAuthProvider,
} from '../auth/oauth.js';
import { devLoginSchema } from '../lib/validation.js';

/** Register auth routes. `isProd` gates the dev login and Secure cookies. */
export function authRoutes(
  app: FastifyInstance,
  opts: { isProd: boolean },
  done: () => void,
): void {
  const cookieBase = { path: '/', sameSite: 'lax' as const, secure: opts.isProd };

  const setSession = (reply: import('fastify').FastifyReply, token: string) => {
    reply.setCookie(SESSION_COOKIE, token, {
      ...cookieBase,
      httpOnly: true,
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });
  };

  // Issue a CSRF double-submit token (JS-readable cookie + body). Reuses an
  // existing cookie's token if present, rather than minting a new one every
  // call — otherwise concurrent tabs/clients on the same origin each
  // overwrite the shared cookie with their own token, invalidating one
  // another's cached copy and causing spurious 403s.
  app.get('/csrf', (request, reply) => {
    const token = request.cookies[CSRF_COOKIE] ?? randomBytes(18).toString('base64url');
    reply.setCookie(CSRF_COOKIE, token, { ...cookieBase, httpOnly: false });
    return { token };
  });

  // Dev credential login — disabled in production.
  app.post('/login/dev', async (request, reply) => {
    if (opts.isProd) return reply.code(404).send({ error: 'Not found' });
    const parsed = devLoginSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid body' });
    const user = await findOrCreateUser(app.db, parsed.data);
    const token = await createSession(app.db, user.id);
    setSession(reply, token);
    return reply.code(200).send({ user });
  });

  app.post('/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await invalidateSession(app.db, token);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/me', (request, reply) => {
    if (!request.user) return reply.code(401).send({ error: 'Unauthorized' });
    return { user: request.user };
  });

  // OAuth start: redirect to the provider (if configured).
  app.get<{ Params: { provider: string } }>('/:provider', (request, reply) => {
    const provider = request.params.provider as OAuthProvider;
    if (!OAUTH_PROVIDERS.includes(provider)) return reply.code(404).send({ error: 'Unknown provider' });
    const config = getOAuthConfig(provider);
    if (!config) return reply.code(503).send({ error: `${provider} OAuth is not configured` });
    const state = randomBytes(16).toString('base64url');
    reply.setCookie('oauth_state', state, { ...cookieBase, httpOnly: true, maxAge: 600 });
    return reply.redirect(buildAuthorizationUrl(provider, config, state));
  });

  // OAuth callback: verify state, exchange code, upsert user, start session.
  app.get<{ Params: { provider: string }; Querystring: { code?: string; state?: string } }>(
    '/:provider/callback',
    async (request, reply) => {
      const provider = request.params.provider as OAuthProvider;
      if (!OAUTH_PROVIDERS.includes(provider)) return reply.code(404).send({ error: 'Unknown provider' });
      const config = getOAuthConfig(provider);
      if (!config) return reply.code(503).send({ error: `${provider} OAuth is not configured` });
      const { code, state } = request.query;
      if (!code || !state || state !== request.cookies.oauth_state) {
        return reply.code(400).send({ error: 'Invalid OAuth state' });
      }
      const profile = await exchangeCode(provider, config, code);
      if (!profile.email) return reply.code(400).send({ error: 'No email from provider' });
      const user = await findOrCreateUser(app.db, profile);
      const token = await createSession(app.db, user.id);
      setSession(reply, token);
      return reply.redirect('/');
    },
  );

  done();
}
