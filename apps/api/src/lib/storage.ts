/**
 * @file Asset validation + storage (spec 4.5). Enforces per-category MIME and
 * size limits, then writes the file to a local directory (S3/MinIO can be
 * swapped in behind the same `saveAsset` interface). Automatic WebP/AVIF
 * transcoding and thumbnailing are deferred (they need `sharp`); the original
 * is stored as-is.
 */

import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { randomUUID } from 'node:crypto';

/** Asset category. */
export type AssetCategory = 'image' | 'video' | 'font';

/** Allowed MIME types per category. */
const MIME: Record<AssetCategory, ReadonlySet<string>> = {
  image: new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/svg+xml']),
  video: new Set(['video/mp4', 'video/webm', 'video/quicktime']),
  font: new Set(['font/woff2', 'font/ttf', 'font/woff', 'application/font-woff2']),
};

/** Max bytes per category (spec: image 10MB, video 100MB). */
export const SIZE_LIMITS: Record<AssetCategory, number> = {
  image: 10 * 1024 * 1024,
  video: 100 * 1024 * 1024,
  font: 5 * 1024 * 1024,
};

/** Classify a MIME type into an asset category, or `null` if unsupported. */
export function classifyMime(mime: string): AssetCategory | null {
  for (const category of Object.keys(MIME) as AssetCategory[]) {
    if (MIME[category].has(mime)) return category;
  }
  return null;
}

/** Result of validating an upload. */
export type AssetValidation =
  | { ok: true; category: AssetCategory }
  | { ok: false; error: string };

/** Validate an upload's MIME type and size against the category limits. */
export function validateAsset(mime: string, size: number): AssetValidation {
  const category = classifyMime(mime);
  if (!category) return { ok: false, error: `Unsupported file type: ${mime}` };
  if (size > SIZE_LIMITS[category]) {
    return { ok: false, error: `File exceeds the ${category} size limit` };
  }
  return { ok: true, category };
}

/** A stored asset's location. */
export interface StoredAsset {
  /** Public URL path. */
  url: string;
  /** Absolute path on disk (for deletion). */
  path: string;
}

/** Resolve the base directory where assets are written. */
export function assetDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.ASSET_DIR ?? join(process.cwd(), 'uploads');
}

/**
 * Persist an uploaded file buffer to disk under a random, collision-free name.
 *
 * @param baseDir - Directory to write into (created if missing).
 * @param originalName - Original filename (used only for its extension).
 * @param data - File contents.
 * @returns The public URL and on-disk path.
 */
export async function saveAsset(
  baseDir: string,
  originalName: string,
  data: Buffer,
): Promise<StoredAsset> {
  await mkdir(baseDir, { recursive: true });
  const ext = extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const filename = `${randomUUID()}${ext}`;
  const path = join(baseDir, filename);
  await writeFile(path, data);
  return { url: `/uploads/${filename}`, path };
}

/** Delete a stored asset file (best-effort). */
export async function deleteAssetFile(path: string): Promise<void> {
  try {
    await unlink(path);
  } catch {
    // Already gone — ignore.
  }
}
