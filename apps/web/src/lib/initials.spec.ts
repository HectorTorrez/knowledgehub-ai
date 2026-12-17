import { describe, expect, it } from 'vitest';
import { firstGrapheme, initials } from './initials';

describe('initials', () => {
  it('uses the first character of each trimmed name', () => {
    expect(initials(' Ada ', ' Lovelace ')).toBe('AL');
  });

  it('handles missing names and Unicode characters', () => {
    expect(initials('', 'éclair')).toBe('É');
    expect(initials('😀', '')).toBe('😀');
  });

  it('keeps emoji sequences and combining marks whole', () => {
    expect(
      initials('\u{1F469}\u{1F3FD}\u200D\u{1F4BB} Priya', 'Raghunathan'),
    ).toBe('\u{1F469}\u{1F3FD}\u200D\u{1F4BB}R');
    expect(initials('e\u0301mile', 'Zola')).toBe('E\u0301Z');
  });
});

describe('firstGrapheme', () => {
  it('never splits a surrogate pair', () => {
    expect(firstGrapheme('🦊 Fox')).toBe('🦊');
    expect(firstGrapheme('   ')).toBe('');
  });
});
