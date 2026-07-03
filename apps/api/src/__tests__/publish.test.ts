/**
 * @file QG5 API tests for publish + shareable preview: publishing renders and
 * stores static HTML served at a public URL; preview tokens serve a live render
 * and expire.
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

const doc = {
  version: 1,
  rootIds: ['11111111-1111-4111-8111-111111111111'],
  nodes: {
    '11111111-1111-4111-8111-111111111111': {
      id: '11111111-1111-4111-8111-111111111111',
      type: 'Heading',
      props: { text: 'Published Page', level: 1 },
      styles: { fontSize: '40px' },
      parentId: null,
      childIds: [],
      order: 0,
    },
  },
};

/** Create a project + page and return the page id. */
async function seedPage(): Promise<string> {
  await client.loginAs('alice@example.com');
  const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } }).project;
  const page = ((await client.post(`/api/projects/${project.id}/pages`, {
    name: 'Home',
    slug: 'home',
    components: doc,
    meta: { title: 'Home Page', description: 'Welcome' },
  })).body as { page: { id: string } }).page;
  return page.id;
}

describe('Publish', () => {
  it('publishes a page and serves it at a public URL', async () => {
    const pageId = await seedPage();
    const publish = await client.post(`/api/pages/${pageId}/publish`);
    expect(publish.status).toBe(201);
    const { url } = publish.body as { url: string };
    expect(url).toMatch(/^\/sites\/home-/);

    // Public fetch (no auth needed).
    const anon = new TestClient(app);
    const site = await anon.get(url);
    expect(site.status).toBe(200);
    expect(String(site.headers['content-type'])).toContain('text/html');
    const html = site.body as string;
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('<h1 data-cid=');
    expect(html).toContain('Published Page');
    expect(html).toContain('<title>Home Page</title>');
  });

  it('serves a live preview for a valid token and 404s an invalid one', async () => {
    const pageId = await seedPage();
    const tokenRes = await client.post(`/api/pages/${pageId}/preview-token`);
    expect(tokenRes.status).toBe(201);
    const { url } = tokenRes.body as { url: string };

    const anon = new TestClient(app);
    const preview = await anon.get(url);
    expect(preview.status).toBe(200);
    expect(preview.body as string).toContain('Published Page');

    expect((await anon.get('/preview/not-a-real-token')).status).toBe(404);
  });

  it('requires auth to publish', async () => {
    const pageId = await seedPage();
    const anon = new TestClient(app);
    expect((await anon.post(`/api/pages/${pageId}/publish`)).status).toBe(401);
  });
});
