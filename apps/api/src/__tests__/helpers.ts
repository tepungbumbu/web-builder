/**
 * @file Test harness: builds an app around an ephemeral in-memory pglite DB and
 * provides a cookie/CSRF-aware client over `app.inject()` (no network), plus a
 * multipart body builder for asset-upload tests.
 */

import type { FastifyInstance } from 'fastify';
import { createDb, type DB } from '../db/client.js';
import { buildApp, type AppConfig } from '../app.js';

/** Spin up an app with a fresh in-memory database. */
export async function createTestApp(
  config?: AppConfig,
): Promise<{ app: FastifyInstance; db: DB }> {
  const { db } = await createDb();
  const app = await buildApp(db, { rateLimitMax: 100000, ...config });
  await app.ready();
  return { app, db };
}

/** A parsed inject response. */
export interface TestResponse {
  status: number;
  body: unknown;
  headers: Record<string, unknown>;
}

/** Cookie/CSRF-aware client bound to one app instance. */
export class TestClient {
  private cookies: Record<string, string> = {};
  private csrf: string | null = null;

  constructor(private readonly app: FastifyInstance) {}

  private absorb(res: { cookies: { name: string; value: string }[] }): void {
    for (const c of res.cookies) this.cookies[c.name] = c.value;
  }

  private parse(res: { statusCode: number; body: string; headers: Record<string, unknown> }): TestResponse {
    let body: unknown = res.body;
    const ct = res.headers['content-type'];
    if (typeof ct === 'string' && ct.includes('application/json') && res.body) {
      body = JSON.parse(res.body);
    }
    return { status: res.statusCode, body, headers: res.headers };
  }

  async get(url: string): Promise<TestResponse> {
    const res = await this.app.inject({ method: 'GET', url, cookies: this.cookies });
    this.absorb(res);
    return this.parse(res);
  }

  /** Ensure a CSRF token is available (fetches one if needed). */
  private async ensureCsrf(): Promise<string> {
    if (this.csrf) return this.csrf;
    const res = await this.app.inject({ method: 'GET', url: '/api/auth/csrf', cookies: this.cookies });
    this.absorb(res);
    this.csrf = (JSON.parse(res.body) as { token: string }).token;
    return this.csrf;
  }

  /** Send a mutating request with the CSRF header attached. */
  async mutate(
    method: 'POST' | 'PUT' | 'DELETE',
    url: string,
    payload?: unknown,
    opts: { csrf?: boolean; raw?: { body: Buffer; contentType: string } } = {},
  ): Promise<TestResponse> {
    const headers: Record<string, string> = {};
    if (opts.csrf !== false) headers['x-csrf-token'] = await this.ensureCsrf();

    const injectOpts = opts.raw
      ? { method, url, cookies: this.cookies, headers: { ...headers, 'content-type': opts.raw.contentType }, payload: opts.raw.body }
      : { method, url, cookies: this.cookies, headers, payload: payload as object | undefined };

    const res = await this.app.inject(injectOpts);
    this.absorb(res);
    return this.parse(res);
  }

  post(url: string, payload?: unknown, opts?: Parameters<TestClient['mutate']>[3]) {
    return this.mutate('POST', url, payload, opts);
  }
  put(url: string, payload?: unknown, opts?: Parameters<TestClient['mutate']>[3]) {
    return this.mutate('PUT', url, payload, opts);
  }
  del(url: string, opts?: Parameters<TestClient['mutate']>[3]) {
    return this.mutate('DELETE', url, undefined, opts);
  }

  /** Log in via the dev credential login, establishing a session cookie. */
  async loginAs(email: string, name?: string): Promise<{ id: string; email: string }> {
    const res = await this.post('/api/auth/login/dev', { email, name });
    return (res.body as { user: { id: string; email: string } }).user;
  }

  /** Clear the session (but keep CSRF), e.g. to test anonymous access. */
  logoutLocal(): void {
    this.cookies = this.csrf ? { builder_csrf: this.cookies.builder_csrf ?? '' } : {};
  }
}

/** Build a multipart/form-data body with fields and a single file. */
export function buildMultipart(
  fields: Record<string, string>,
  file: { fieldName: string; filename: string; contentType: string; data: Buffer },
): { body: Buffer; contentType: string } {
  const boundary = `----test${Math.random().toString(16).slice(2)}`;
  const chunks: Buffer[] = [];
  for (const [name, value] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`),
    );
  }
  chunks.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldName}"; filename="${file.filename}"\r\n` +
        `Content-Type: ${file.contentType}\r\n\r\n`,
    ),
  );
  chunks.push(file.data);
  chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`));
  return { body: Buffer.concat(chunks), contentType: `multipart/form-data; boundary=${boundary}` };
}
