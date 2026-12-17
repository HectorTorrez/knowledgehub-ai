import { z } from 'zod';
import { decodeListCursor } from './list-cursor.js';

export const LIST_PAGE_DEFAULT_LIMIT = 25;
export const LIST_PAGE_MAX_LIMIT = 100;
export const LIST_SEARCH_MAX_CHARS = 254;

export const listPageSchema = z
  .object({
    limit: z.coerce
      .number()
      .int('limit must be a whole number')
      .min(1, 'limit must be at least 1')
      .max(LIST_PAGE_MAX_LIMIT, `limit must be at most ${LIST_PAGE_MAX_LIMIT}`)
      .default(LIST_PAGE_DEFAULT_LIMIT),
    cursor: z
      .string()
      .min(1, 'cursor must not be empty')
      .transform((value, context) => {
        const cursor = decodeListCursor(value);
        if (!cursor) {
          context.addIssue({ code: 'custom', message: 'cursor is not valid' });
          return z.NEVER;
        }
        return cursor;
      })
      .optional(),
  })
  .strict();

export type ListPageInput = z.infer<typeof listPageSchema>;

export const listMembersSchema = listPageSchema
  .extend({
    q: z
      .string()
      .trim()
      .min(1, 'q must not be empty')
      .max(LIST_SEARCH_MAX_CHARS, 'q is too long')
      .optional(),
  })
  .strict();

export type ListMembersInput = z.infer<typeof listMembersSchema>;
