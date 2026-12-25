import { z } from 'zod';

export const createMaintenanceWindowSchema = z
  .object({
    name: z.string().min(1, 'Name is required').max(255),
    description: z.string().max(5000).optional(),
    monitorId: z.string().uuid().optional().or(z.literal('')),
    publishToStatusPages: z.boolean(),
    recurrence: z.enum(['once', 'weekly', 'monthly']),
    // One-off window: absolute start/end (datetime-local strings).
    startsAt: z.string(),
    endsAt: z.string(),
    // Recurring window: anchor date + time-of-day range + rule details.
    anchorDate: z.string(),
    startTime: z.string(),
    endTime: z.string(),
    interval: z.number().int().min(1).max(12),
    weekdays: z.array(z.number().int().min(0).max(6)),
    monthDay: z.number().int().min(1).max(31),
  })
  .superRefine((data, ctx) => {
    if (data.recurrence === 'once') {
      const start = new Date(data.startsAt);
      const end = new Date(data.endsAt);
      if (!data.startsAt || Number.isNaN(start.getTime())) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['startsAt'], message: 'Invalid date' });
      }
      if (!data.endsAt || Number.isNaN(end.getTime())) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['endsAt'], message: 'Invalid date' });
      }
      if (start.getTime() >= end.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endsAt'],
          message: 'End must be after start',
        });
      }
      return;
    }

    // Recurring rules.
    if (!data.anchorDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['anchorDate'],
        message: 'Pick a start date',
      });
    }
    if (data.endTime <= data.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time must be after start time',
      });
    }
    if (data.recurrence === 'weekly' && data.weekdays.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['weekdays'],
        message: 'Pick at least one weekday',
      });
    }
  });

export type CreateMaintenanceWindowForm = z.infer<typeof createMaintenanceWindowSchema>;
