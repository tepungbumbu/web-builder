/**
 * @file QG4 API tests + the full-user-journey integration test. Every case runs
 * against a fresh in-memory database via `app.inject()`. OAuth sign-up is
 * exercised through the dev credential login (real provider flow needs secrets).
 */

import { describe, it, expect, beforeEach, afterEach, beforeAll } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { createTestApp, TestClient, buildMultipart } from './helpers.js';

beforeAll(() => {
  // Route asset writes to a throwaway temp dir.
  process.env.ASSET_DIR = mkdtempSync(join(tmpdir(), 'builder-assets-'));
});

let app: FastifyInstance;
let client: TestClient;

beforeEach(async () => {
  ({ app } = await createTestApp());
  client = new TestClient(app);
});
afterEach(async () => {
  await app.close();
});

/** A tiny valid builder document to store as page components. */
const sampleComponents = {
  version: 1,
  rootIds: ['11111111-1111-4111-8111-111111111111'],
  nodes: {
    '11111111-1111-4111-8111-111111111111': {
      id: '11111111-1111-4111-8111-111111111111',
      type: 'Heading',
      props: { text: 'Hello', level: 1 },
      styles: { fontSize: '32px' },
      parentId: null,
      childIds: [],
      order: 0,
    },
  },
};

describe('API', () => {
  it('creates project with auth', async () => {
    await client.loginAs('alice@example.com', 'Alice');
    const res = await client.post('/api/projects', { name: 'My Site' });
    expect(res.status).toBe(201);
    const { project } = res.body as { project: { name: string; slug: string } };
    expect(project.name).toBe('My Site');
    expect(project.slug).toBe('my-site');
  });

  it('rejects unauthenticated requests', async () => {
    const res = await client.get('/api/projects');
    expect(res.status).toBe(401);
  });

  it('saves page with components', async () => {
    await client.loginAs('alice@example.com');
    const created = (await client.post('/api/projects', { name: 'Site' })).body as {
      project: { id: string };
    };
    const res = await client.post(`/api/projects/${created.project.id}/pages`, {
      name: 'Home',
      slug: 'home',
      components: sampleComponents,
      isHome: true,
    });
    expect(res.status).toBe(201);
    const { page } = res.body as { page: { components: typeof sampleComponents } };
    expect(page.components).toEqual(sampleComponents);
  });

  it('loads page with components', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } }).project;
    const page = ((await client.post(`/api/projects/${project.id}/pages`, { name: 'Home', components: sampleComponents }))
      .body as { page: { id: string } }).page;

    const res = await client.get(`/api/pages/${page.id}`);
    expect(res.status).toBe(200);
    const loaded = (res.body as { page: { components: typeof sampleComponents } }).page;
    expect(loaded.components).toEqual(sampleComponents);
  });

  it('uploads and retrieves an asset', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } }).project;

    const multipart = buildMultipart(
      { projectId: project.id },
      { fieldName: 'file', filename: 'logo.png', contentType: 'image/png', data: Buffer.from('fake-png-bytes') },
    );
    const upload = await client.post('/api/assets/upload', undefined, {
      raw: { body: multipart.body, contentType: multipart.contentType },
    });
    expect(upload.status).toBe(201);
    const asset = (upload.body as { asset: { id: string; type: string; url: string } }).asset;
    expect(asset.type).toBe('image');
    expect(asset.url).toMatch(/^\/uploads\//);

    const fetched = await client.get(`/api/assets/${asset.id}`);
    expect(fetched.status).toBe(200);
  });

  it('enforces authorization across users', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Alice Site' })).body as { project: { id: string } }).project;

    // A different user must not see or edit Alice's project.
    const bob = new TestClient(app);
    await bob.loginAs('bob@example.com');
    expect((await bob.get(`/api/projects/${project.id}`)).status).toBe(404);
    expect((await bob.put(`/api/projects/${project.id}`, { name: 'Hacked' })).status).toBe(404);
  });
});

describe('Full user journey', () => {
  it('sign up → project → page → asset → use → save → reload → share', async () => {
    // 1. Sign up (OAuth substituted by dev login).
    const alice = await client.loginAs('alice@example.com', 'Alice');
    expect(alice.email).toBe('alice@example.com');

    // 2. Create a project.
    const project = ((await client.post('/api/projects', { name: 'Launch' })).body as { project: { id: string } }).project;

    // 3. Build a page with components.
    const page = ((await client.post(`/api/projects/${project.id}/pages`, {
      name: 'Home',
      components: sampleComponents,
    })).body as { page: { id: string; updatedAt: string } }).page;

    // 4. Upload an image asset.
    const mp = buildMultipart(
      { projectId: project.id },
      { fieldName: 'file', filename: 'hero.png', contentType: 'image/png', data: Buffer.from('img') },
    );
    const asset = ((await client.post('/api/assets/upload', undefined, {
      raw: { body: mp.body, contentType: mp.contentType },
    })).body as { asset: { url: string } }).asset;

    // 5. Use the image in a component + 6. save the page.
    const withImage = {
      ...sampleComponents,
      nodes: {
        ...sampleComponents.nodes,
        '22222222-2222-4222-8222-222222222222': {
          id: '22222222-2222-4222-8222-222222222222',
          type: 'Image',
          props: { src: asset.url, alt: 'Hero' },
          styles: {},
          parentId: null,
          childIds: [],
          order: 1,
        },
      },
      rootIds: [...sampleComponents.rootIds, '22222222-2222-4222-8222-222222222222'],
    };
    const saved = await client.put(`/api/pages/${page.id}`, { components: withImage });
    expect(saved.status).toBe(200);

    // 7. "Refresh" and verify persisted state.
    const reloaded = (await client.get(`/api/pages/${page.id}`)).body as {
      page: { components: typeof withImage };
    };
    expect(reloaded.page.components.rootIds).toHaveLength(2);
    const imgNode = reloaded.page.components.nodes['22222222-2222-4222-8222-222222222222'];
    expect(imgNode.props.src).toBe(asset.url);

    // 8. Share the project with another user, who can then view it.
    const invite = await client.post(`/api/projects/${project.id}/members`, {
      email: 'bob@example.com',
      role: 'editor',
    });
    expect(invite.status).toBe(201);

    const bob = new TestClient(app);
    await bob.loginAs('bob@example.com');
    expect((await bob.get(`/api/projects/${project.id}`)).status).toBe(200);
  });
});
