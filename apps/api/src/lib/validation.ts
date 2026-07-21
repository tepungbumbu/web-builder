/**
 * @file Zod request schemas (spec 4.3) and small helpers. Every mutating route
 * parses its body through one of these, so malformed input is rejected with a
 * 400 before touching the database.
 */

import { z } from 'zod';

/** A URL-safe slug. */
export const slugSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a lowercase, hyphenated slug');

/** Derive a slug from an arbitrary string. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 255) || 'untitled';
}

export const createProjectSchema = z.object({
  name: z.string().min(1).max(255),
  slug: slugSchema.optional(),
  domain: z.string().max(255).optional(),
  themeConfig: z.record(z.unknown()).optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  domain: z.string().max(255).nullable().optional(),
  themeConfig: z.record(z.unknown()).optional(),
});

export const createPageSchema = z.object({
  name: z.string().min(1).max(255),
  slug: slugSchema.optional(),
  meta: z.record(z.unknown()).optional(),
  components: z.unknown().optional(),
  isHome: z.boolean().optional(),
});

export const updatePageSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  slug: slugSchema.optional(),
  meta: z.record(z.unknown()).optional(),
  components: z.unknown().optional(),
  isHome: z.boolean().optional(),
  /** Client-provided last-known update time for last-write-wins (spec 4.4). */
  updatedAt: z.string().datetime().optional(),
});

export const createCustomComponentSchema = z.object({
  name: z.string().min(1).max(255),
  icon: z.string().min(1).max(16).optional(),
  definition: z.unknown(),
});

export const updateCustomComponentSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  icon: z.string().min(1).max(16).optional(),
  definition: z.unknown().optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(['owner', 'editor', 'viewer']),
});

export const devLoginSchema = z.object({
  email: z.string().email(),
  name: z.string().max(255).optional(),
});
