import { describe, expect, it } from 'vitest';
import { memberDisplayName } from './member-name';

describe('memberDisplayName', () => {
  it('joins first and last name', () => {
    expect(memberDisplayName({ firstName: 'Ana', lastName: 'Ruiz' })).toBe(
      'Ana Ruiz',
    );
  });

  it('falls back to the email when the name is blank', () => {
    expect(
      memberDisplayName({ firstName: '', lastName: '', email: 'a@b.test' }),
    ).toBe('a@b.test');
  });
});
