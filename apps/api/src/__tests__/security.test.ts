/**
 * @file QG4 security tests: SQL injection (parameterized queries), XSS-safe
 * storage/serialization, CSRF double-submit enforcement, per-IP rate limiting,
 * authorization by role, and baseline security headers (helmet / OWASP).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestApp, TestClient } from './helpers.js';

let app: FastifyInstance;
let client: TestClient;

beforeEach(async () => {
  ({ app } = await createTestApp());
  client = new TestClient(app);
});
afterEach(async () => {
  await app.close();
});

describe('SQL injection', () => {
  it('treats malicious input as literal data, not SQL', async () => {
    await client.loginAs('alice@example.com');
    const evil = "Robert'); DROP TABLE projects; --";
    const res = await client.post('/api/projects', { name: evil });
    expect(res.status).toBe(201);
    expect((res.body as { project: { name: string } }).project.name).toBe(evil);

    // The table still exists and the row is queryable — no injection occurred.
    const list = await client.get('/api/projects');
    expect(list.status).toBe(200);
    expect((list.body as { projects: unknown[] }).projects).toHaveLength(1);
  });
});

describe('XSS', () => {
  it('stores and returns script payloads as inert JSON', async () => {
    await client.loginAs('alice@example.com');
    const payload = '<script>alert(1)</script>';
    const res = await client.post('/api/projects', { name: payload });
    expect(res.status).toBe(201);

    // Response is JSON (not HTML) and the value round-trips as data.
    expect(String(res.headers['content-type'])).toContain('application/json');
    expect((res.body as { project: { name: string } }).project.name).toBe(payload);
    // helmet sets nosniff so browsers won't reinterpret the JSON as HTML.
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('CSRF', () => {
  it('rejects mutating requests without a CSRF token', async () => {
    await client.loginAs('alice@example.com');
    const res = await client.post('/api/projects', { name: 'X' }, { csrf: false });
    expect(res.status).toBe(403);
  });

  it('accepts mutating requests with a valid CSRF token', async () => {
    await client.loginAs('alice@example.com');
    const res = await client.post('/api/projects', { name: 'X' });
    expect(res.status).toBe(201);
  });
});

describe('Rate limiting', () => {
  it('returns 429 once the per-IP limit is exceeded', async () => {
    const rlApp = (await createTestApp({ rateLimitMax: 3 })).app;
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 4; i++) {
        const res = await rlApp.inject({ method: 'GET', url: '/health' });
        statuses.push(res.statusCode);
      }
      expect(statuses.slice(0, 3)).toEqual([200, 200, 200]);
      expect(statuses[3]).toBe(429);
    } finally {
      await rlApp.close();
    }
  });
});

describe('Authorization by role', () => {
  it('lets viewers read but not edit; editors can edit', async () => {
    await client.loginAs('owner@example.com');
    const project = ((await client.post('/api/projects', { name: 'Team Site' })).body as { project: { id: string } }).project;
    await client.post(`/api/projects/${project.id}/members`, { email: 'viewer@example.com', role: 'viewer' });
    await client.post(`/api/projects/${project.id}/members`, { email: 'editor@example.com', role: 'editor' });

    const viewer = new TestClient(app);
    await viewer.loginAs('viewer@example.com');
    expect((await viewer.get(`/api/projects/${project.id}`)).status).toBe(200);
    expect((await viewer.put(`/api/projects/${project.id}`, { name: 'Nope' })).status).toBe(403);

    const editor = new TestClient(app);
    await editor.loginAs('editor@example.com');
    expect((await editor.put(`/api/projects/${project.id}`, { name: 'Renamed' })).status).toBe(200);
    // Only the owner may delete.
    expect((await editor.del(`/api/projects/${project.id}`)).status).toBe(403);
  });
});

describe('Security headers', () => {
  it('sets baseline OWASP headers via helmet', async () => {
    const res = await client.get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
  });
});
