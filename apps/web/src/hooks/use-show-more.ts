import { useState } from 'react';

export const SHOW_MORE_PAGE_SIZE = 25;

export function useShowMore<T>(items: readonly T[] | undefined) {
  const [limit, setLimit] = useState(SHOW_MORE_PAGE_SIZE);
  const all = items ?? [];

  return {
    visible: all.slice(0, limit),
    remaining: Math.max(0, all.length - limit),
    showMore: () => setLimit((current) => current + SHOW_MORE_PAGE_SIZE),
  };
}
