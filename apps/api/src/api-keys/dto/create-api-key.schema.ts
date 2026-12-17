import { z } from 'zod';

export const createApiKeySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name is required')
      .max(80, 'Name must be 80 characters or fewer'),
    expiresInDays: z
      .number()
      .int('Expiration must be a whole number of days')
      .min(1, 'Expiration must be at least 1 day')
      .max(365, 'Expiration must be 365 days or fewer')
      .nullable()
      .optional(),
  })
  .strict();

export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
