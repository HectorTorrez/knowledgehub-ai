import { describe, expect, it } from 'vitest';
import { encodeListCursor } from './list-cursor.js';
import {
  LIST_PAGE_DEFAULT_LIMIT,
  listMembersSchema,
  listPageSchema,
} from './list-page.schema.js';

describe('listPageSchema', () => {
  it('defaults the limit and decodes the cursor', () => {
    const cursor = { createdAt: new Date('2026-01-01T00:00:00.000Z'), id: 'a' };

    expect(listPageSchema.parse({})).toEqual({
      limit: LIST_PAGE_DEFAULT_LIMIT,
    });
    expect(
      listPageSchema.parse({ limit: '10', cursor: encodeListCursor(cursor) }),
    ).toEqual({ limit: 10, cursor });
  });

  it('rejects an out-of-range limit, a forged cursor and unknown keys', () => {
    expect(listPageSchema.safeParse({ limit: '0' }).success).toBe(false);
    expect(listPageSchema.safeParse({ limit: '101' }).success).toBe(false);
    expect(listPageSchema.safeParse({ cursor: 'not-a-cursor' }).success).toBe(
      false,
    );
    expect(
      listPageSchema.safeParse({ organizationId: 'other-tenant' }).success,
    ).toBe(false);
  });
});

describe('listMembersSchema', () => {
  it('trims the search and rejects a blank one', () => {
    expect(listMembersSchema.parse({ q: '  ana ' }).q).toBe('ana');
    expect(listMembersSchema.safeParse({ q: '   ' }).success).toBe(false);
  });
});
