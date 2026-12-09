import { z } from 'zod';

export const adminUpdateUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'LOCKED', 'SUSPENDED']).optional(),
  role: z.enum(['USER', 'ADMIN']).optional(),
});

export const adminUpdateVideoStatusSchema = z.object({
  status: z.enum(['READY', 'HIDDEN', 'FAILED']),
});

export const adminResolveReportSchema = z.object({
  status: z.enum(['REVIEWED', 'RESOLVED', 'DISMISSED']),
  resolutionNote: z.string().trim().max(500).optional().default(''),
});

export const adminSystemConfigSchema = z.object({
  maxVideoSizeMb: z.coerce.number().int().min(5).max(500),
  allowedMimeTypes: z.string().trim().min(3).max(255),
});
