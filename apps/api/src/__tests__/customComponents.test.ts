/**
 * @file Custom component CRUD tests, mirroring the page CRUD tests in
 * `api.test.ts`: fresh in-memory database per test via `app.inject()`.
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

const sampleDefinition = {
  type: 'builder-components',
  version: '1.0',
  components: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      type: 'Container',
      props: { tag: 'div' },
      styles: { display: 'flex' },
      parentId: null,
      childIds: [],
      order: 0,
    },
  ],
};

describe('Custom components API', () => {
  it('creates a custom component scoped to a project', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } })
      .project;

    const res = await client.post(`/api/projects/${project.id}/custom-components`, {
      name: 'Hero Banner',
      icon: '🎯',
      definition: sampleDefinition,
    });
    expect(res.status).toBe(201);
    const { customComponent } = res.body as { customComponent: { name: string; definition: unknown } };
    expect(customComponent.name).toBe('Hero Banner');
    expect(customComponent.definition).toEqual(sampleDefinition);
  });

  it('lists custom components for a project', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } })
      .project;
    await client.post(`/api/projects/${project.id}/custom-components`, {
      name: 'Hero Banner',
      definition: sampleDefinition,
    });

    const res = await client.get(`/api/projects/${project.id}/custom-components`);
    expect(res.status).toBe(200);
    const { customComponents } = res.body as { customComponents: { name: string }[] };
    expect(customComponents).toHaveLength(1);
    expect(customComponents[0]?.name).toBe('Hero Banner');
  });

  it('deletes a custom component', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } })
      .project;
    const created = (
      await client.post(`/api/projects/${project.id}/custom-components`, {
        name: 'Hero Banner',
        definition: sampleDefinition,
      })
    ).body as { customComponent: { id: string } };

    const del = await client.del(`/api/custom-components/${created.customComponent.id}`);
    expect(del.status).toBe(200);

    const list = (await client.get(`/api/projects/${project.id}/custom-components`)).body as {
      customComponents: unknown[];
    };
    expect(list.customComponents).toHaveLength(0);
  });

  it('updates a custom component\'s name and icon', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } })
      .project;
    const created = (
      await client.post(`/api/projects/${project.id}/custom-components`, {
        name: 'Hero Banner',
        icon: '🎯',
        definition: sampleDefinition,
      })
    ).body as { customComponent: { id: string } };

    const res = await client.put(`/api/custom-components/${created.customComponent.id}`, {
      name: 'Renamed Banner',
      icon: '🚀',
    });
    expect(res.status).toBe(200);
    const { customComponent } = res.body as { customComponent: { name: string; icon: string; definition: unknown } };
    expect(customComponent.name).toBe('Renamed Banner');
    expect(customComponent.icon).toBe('🚀');
    // Omitted from the patch — the saved subtree is left untouched.
    expect(customComponent.definition).toEqual(sampleDefinition);
  });

  it('replaces a custom component\'s saved definition', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } })
      .project;
    const created = (
      await client.post(`/api/projects/${project.id}/custom-components`, {
        name: 'Hero Banner',
        definition: sampleDefinition,
      })
    ).body as { customComponent: { id: string } };

    const newDefinition = { ...sampleDefinition, components: [{ ...sampleDefinition.components[0], type: 'Card' }] };
    const res = await client.put(`/api/custom-components/${created.customComponent.id}`, {
      definition: newDefinition,
    });
    expect(res.status).toBe(200);
    const { customComponent } = res.body as { customComponent: { definition: unknown } };
    expect(customComponent.definition).toEqual(newDefinition);
  });

  it('404s updating a nonexistent custom component', async () => {
    await client.loginAs('alice@example.com');
    const res = await client.put('/api/custom-components/00000000-0000-4000-8000-000000000000', { name: 'X' });
    expect(res.status).toBe(404);
  });

  it('rejects updating another user\'s custom component', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } })
      .project;
    const created = (
      await client.post(`/api/projects/${project.id}/custom-components`, {
        name: 'Hero Banner',
        definition: sampleDefinition,
      })
    ).body as { customComponent: { id: string } };

    client.logoutLocal();
    await client.loginAs('mallory@example.com');
    const res = await client.put(`/api/custom-components/${created.customComponent.id}`, { name: 'Hijacked' });
    expect(res.status).toBe(404);
  });

  it('rejects access to another user\'s project', async () => {
    await client.loginAs('alice@example.com');
    const project = ((await client.post('/api/projects', { name: 'Site' })).body as { project: { id: string } })
      .project;

    client.logoutLocal();
    await client.loginAs('mallory@example.com');
    const res = await client.post(`/api/projects/${project.id}/custom-components`, {
      name: 'Hero Banner',
      definition: sampleDefinition,
    });
    expect(res.status).toBe(404);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await client.get('/api/projects/00000000-0000-4000-8000-000000000000/custom-components');
    expect(res.status).toBe(401);
  });
});
