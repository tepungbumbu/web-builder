/**
 * @file Unit tests for the pure helpers: OAuth URL building/config, asset
 * validation, and slug utilities.
 */

import { describe, it, expect } from 'vitest';
import { buildAuthorizationUrl, getOAuthConfig } from '../auth/oauth.js';
import { classifyMime, validateAsset, SIZE_LIMITS } from '../lib/storage.js';
import { slugify } from '../lib/validation.js';

describe('OAuth', () => {
  it('builds a GitHub authorization URL', () => {
    const url = buildAuthorizationUrl(
      'github',
      { clientId: 'id', clientSecret: 's', redirectUri: 'https://app/cb' },
      'state123',
    );
    expect(url).toContain('https://github.com/login/oauth/authorize?');
    expect(url).toContain('client_id=id');
    expect(url).toContain('state=state123');
  });

  it('builds a Google authorization URL with response_type=code', () => {
    const url = buildAuthorizationUrl(
      'google',
      { clientId: 'gid', clientSecret: 's', redirectUri: 'https://app/cb' },
      'st',
    );
    expect(url).toContain('accounts.google.com/o/oauth2/v2/auth?');
    expect(url).toContain('response_type=code');
  });

  it('reads provider config from env, or null when unset', () => {
    expect(getOAuthConfig('github', {})).toBeNull();
    const cfg = getOAuthConfig('github', {
      GITHUB_CLIENT_ID: 'a',
      GITHUB_CLIENT_SECRET: 'b',
      GITHUB_REDIRECT_URI: 'https://app/cb',
    });
    expect(cfg).toEqual({ clientId: 'a', clientSecret: 'b', redirectUri: 'https://app/cb' });
  });
});

describe('asset validation', () => {
  it('classifies MIME types', () => {
    expect(classifyMime('image/png')).toBe('image');
    expect(classifyMime('video/mp4')).toBe('video');
    expect(classifyMime('font/woff2')).toBe('font');
    expect(classifyMime('application/x-msdownload')).toBeNull();
  });

  it('rejects unsupported types and oversize files', () => {
    expect(validateAsset('application/x-msdownload', 10)).toEqual({
      ok: false,
      error: 'Unsupported file type: application/x-msdownload',
    });
    const tooBig = validateAsset('image/png', SIZE_LIMITS.image + 1);
    expect(tooBig.ok).toBe(false);
    expect(validateAsset('image/png', 1024)).toEqual({ ok: true, category: 'image' });
  });
});

describe('slugify', () => {
  it('produces url-safe slugs', () => {
    expect(slugify('My Cool Site!')).toBe('my-cool-site');
    expect(slugify('  Trim  --Me  ')).toBe('trim-me');
    expect(slugify('')).toBe('untitled');
  });
});
