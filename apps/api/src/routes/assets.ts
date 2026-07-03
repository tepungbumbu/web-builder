/**
 * @file Asset upload/retrieval/deletion (spec 4.3/4.5). Uploads are multipart:
 * a `projectId` field plus the file. Type and size are validated per category
 * before the bytes are written and an `assets` row is created.
 */

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { assets } from '../db/schema.js';
import { requireAuth, authorizeProject } from '../middleware/guards.js';
import { assetDir, deleteAssetFile, saveAsset, validateAsset } from '../lib/storage.js';

export function assetRoutes(app: FastifyInstance, _opts: unknown, done: () => void): void {
  app.addHook('preHandler', requireAuth);

  app.post('/upload', async (request, reply) => {
    // Collect the projectId field and the file from the multipart stream.
    let projectId: string | undefined;
    let fileBuffer: Buffer | undefined;
    let filename = 'upload';
    let mimetype = 'application/octet-stream';

    for await (const part of request.parts()) {
      if (part.type === 'file') {
        fileBuffer = await part.toBuffer();
        filename = part.filename;
        mimetype = part.mimetype;
      } else if (part.fieldname === 'projectId' && typeof part.value === 'string') {
        projectId = part.value;
      }
    }

    if (!projectId) return reply.code(400).send({ error: 'projectId is required' });
    if (!fileBuffer) return reply.code(400).send({ error: 'file is required' });

    const project = await authorizeProject(request, reply, projectId, 'edit');
    if (!project) return;

    const check = validateAsset(mimetype, fileBuffer.length);
    if (!check.ok) return reply.code(400).send({ error: check.error });

    const stored = await saveAsset(assetDir(), filename, fileBuffer);
    const inserted = await app.db
      .insert(assets)
      .values({
        projectId: project.id,
        name: filename,
        type: check.category,
        url: stored.url,
        size: fileBuffer.length,
        metadata: { mimetype, path: stored.path },
      })
      .returning();
    return reply.code(201).send({ asset: inserted[0] });
  });

  app.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const rows = await app.db.select().from(assets).where(eq(assets.id, request.params.id)).limit(1);
    const asset = rows[0];
    if (!asset) return reply.code(404).send({ error: 'Not found' });
    const project = await authorizeProject(request, reply, asset.projectId, 'view');
    if (!project) return;
    return { asset };
  });

  app.delete<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const rows = await app.db.select().from(assets).where(eq(assets.id, request.params.id)).limit(1);
    const asset = rows[0];
    if (!asset) return reply.code(404).send({ error: 'Not found' });
    const project = await authorizeProject(request, reply, asset.projectId, 'edit');
    if (!project) return;
    const meta = asset.metadata as { path?: string };
    if (meta.path) await deleteAssetFile(meta.path);
    await app.db.delete(assets).where(eq(assets.id, asset.id));
    return { ok: true };
  });

  done();
}
