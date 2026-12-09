import { z } from 'zod';

export const createVideoSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(150, 'Title must be at most 150 characters'),
  description: z.string().trim().max(2000).optional().default(''),
  hashtags: z.string().optional().default(''),
  musicTitle: z.string().trim().max(150).optional().default('Original Sound - VibeShort'),
  category: z.string().trim().max(50).optional().default('Entertainment'),
  durationSec: z.coerce.number().int().min(0).max(3600).optional().default(0),
  privacy: z.enum(['PUBLIC', 'FOLLOWERS', 'PRIVATE']).optional().default('PUBLIC'),
  allowComments: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === 'true')
    .optional()
    .default(true),
});

export const updateVideoSchema = z.object({
  title: z.string().trim().min(1).max(150).optional(),
  description: z.string().trim().max(2000).optional(),
  hashtags: z.string().optional(),
  category: z.string().trim().max(50).optional(),
  privacy: z.enum(['PUBLIC', 'FOLLOWERS', 'PRIVATE']).optional(),
  allowComments: z.boolean().optional(),
});

export const recordViewSchema = z.object({
  watchSeconds: z.coerce.number().int().min(0).max(3600).optional().default(1),
  sessionKey: z.string().max(64).optional(),
});
