import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { createReportSchema } from '../validators/social.validator';

export async function createReport(req: Request, res: Response) {
  const data = createReportSchema.parse(req.body);

  const report = await prisma.report.create({
    data: {
      reporterId: req.user!.id,
      targetType: data.targetType,
      targetId: data.targetId,
      category: data.category,
      reason: data.reason,
    },
  });

  res.status(201).json({
    success: true,
    data: report,
    message: 'Report submitted. Our moderation team will review it shortly.',
  });
}
