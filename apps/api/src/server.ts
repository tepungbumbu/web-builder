/**
 * @file Production entry point. Creates a (file-backed) pglite database and
 * starts the Fastify server. Configuration comes from the environment.
 */

import { createDb } from './db/client.js';
import { buildApp } from './app.js';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';
const DATA_DIR = process.env.PGLITE_DIR ?? './.data/pg';

async function main(): Promise<void> {
  const { db } = await createDb(DATA_DIR);
  const app = await buildApp(db, {
    isProduction: process.env.NODE_ENV === 'production',
    rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 100),
  });
  await app.listen({ port: PORT, host: HOST });
  process.stdout.write(`API listening on http://${HOST}:${String(PORT)}\n`);
}

main().catch((err: unknown) => {
  process.stderr.write(`${String(err)}\n`);
  process.exit(1);
});
