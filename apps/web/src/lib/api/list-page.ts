import type { ListMembersQuery } from '@knowledgehub/shared-types';

export function listPageQuery(query: ListMembersQuery = {}): string {
  const params = new URLSearchParams();
  if (query.limit !== undefined) params.set('limit', String(query.limit));
  if (query.cursor) params.set('cursor', query.cursor);
  if (query.q) params.set('q', query.q);
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}
