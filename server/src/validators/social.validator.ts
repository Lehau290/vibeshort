import { z } from 'zod';

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(60).optional(),
  bio: z.string().trim().max(300).optional().nullable(),
});

export const updateSettingsSchema = z.object({
  privateAccount: z.boolean().optional(),
  allowMessagesFromAll: z.boolean().optional(),
  showOnlineStatus: z.boolean().optional(),
  notifyLikes: z.boolean().optional(),
  notifyComments: z.boolean().optional(),
  notifyFollows: z.boolean().optional(),
  notifyMessages: z.boolean().optional(),
});

export const createCommentSchema = z.object({
  content: z.string().trim().min(1, 'Comment cannot be empty').max(1000),
  parentId: z.string().optional().nullable(),
});

export const updateCommentSchema = z.object({
  content: z.string().trim().min(1, 'Comment cannot be empty').max(1000),
});

export const createReportSchema = z.object({
  targetType: z.enum(['VIDEO', 'COMMENT', 'USER']),
  targetId: z.string().min(1),
  category: z.enum([
    'INAPPROPRIATE_VIDEO',
    'SPAM',
    'IMPERSONATION',
    'ABUSIVE_COMMENT',
    'HARASSMENT',
    'OTHER',
  ]),
  reason: z.string().trim().min(5, 'Please provide a reason').max(500),
});

export const createMessageSchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty').max(2000),
  sharedVideoId: z.string().optional().nullable(),
});
