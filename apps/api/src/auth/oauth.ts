/**
 * @file OAuth 2.0 sign-in for GitHub and Google (spec 4.1). Provider secrets
 * come from env; the authorization-URL builders are pure and unit-tested, while
 * `exchangeCode` performs the live token+profile exchange used by the callback
 * route. Without configured secrets the provider is simply unavailable.
 */

import type { UserProfile } from './users.js';

/** Supported OAuth providers. */
export const OAUTH_PROVIDERS = ['github', 'google'] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

/** Per-provider client configuration. */
export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** Read a provider's config from environment variables, or `null` if unset. */
export function getOAuthConfig(
  provider: OAuthProvider,
  env: NodeJS.ProcessEnv = process.env,
): OAuthConfig | null {
  const prefix = provider.toUpperCase();
  const clientId = env[`${prefix}_CLIENT_ID`];
  const clientSecret = env[`${prefix}_CLIENT_SECRET`];
  const redirectUri = env[`${prefix}_REDIRECT_URI`];
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

/** Build the provider authorization URL to redirect the user to. */
export function buildAuthorizationUrl(
  provider: OAuthProvider,
  config: OAuthConfig,
  state: string,
): string {
  if (provider === 'github') {
    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      scope: 'read:user user:email',
      state,
    });
    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/**
 * Exchange an authorization code for the user's profile (live network calls).
 * Only invoked from the OAuth callback route with real provider secrets.
 */
export async function exchangeCode(
  provider: OAuthProvider,
  config: OAuthConfig,
  code: string,
): Promise<UserProfile> {
  if (provider === 'github') {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        code,
      }),
    });
    const token = (await tokenRes.json()) as { access_token?: string };
    const profileRes = await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${token.access_token ?? ''}`, 'User-Agent': 'web-builder' },
    });
    const profile = (await profileRes.json()) as { email?: string; login?: string; name?: string; avatar_url?: string };
    return {
      email: profile.email ?? `${profile.login ?? 'user'}@users.noreply.github.com`,
      name: profile.name ?? profile.login ?? null,
      avatarUrl: profile.avatar_url ?? null,
    };
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
      code,
    }),
  });
  const token = (await tokenRes.json()) as { access_token?: string };
  const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${token.access_token ?? ''}` },
  });
  const profile = (await profileRes.json()) as { email?: string; name?: string; picture?: string };
  return { email: profile.email ?? '', name: profile.name ?? null, avatarUrl: profile.picture ?? null };
}
