const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function firstGrapheme(value: string): string {
  const first = segmenter.segment(value.trim())[Symbol.iterator]().next();
  return first.done ? '' : first.value.segment;
}

export function initials(firstName: string, lastName: string): string {
  return [firstName, lastName].map(firstGrapheme).join('').toUpperCase();
}
