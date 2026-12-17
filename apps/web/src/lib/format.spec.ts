import { describe, expect, it } from 'vitest';
import { formatBytes, formatMinorAmount } from './format';

describe('formatBytes', () => {
  it('rolls up to the largest fitting unit', () => {
    expect(formatBytes(0, 'en')).toBe('0 B');
    expect(formatBytes(1_284, 'en')).toBe('1.3 KB');
    expect(formatBytes(2_400_000, 'en')).toBe('2.3 MB');
    expect(formatBytes(1_073_741_824, 'en')).toBe('1.0 GB');
    expect(formatBytes(1_099_511_627_776, 'en')).toBe('1.0 TB');
  });
});

describe('formatMinorAmount', () => {
  it('keeps every digit of amounts beyond float precision', () => {
    expect(formatMinorAmount('9223372036854775807', 'USD', 2, 'en')).toBe(
      '$92,233,720,368,547,758.07',
    );
  });

  it('formats negatives, zero scale and three-decimal currencies', () => {
    expect(formatMinorAmount('-4250', 'EUR', 2, 'en')).toBe('-€42.50');
    expect(formatMinorAmount('-5', 'USD', 2, 'en')).toBe('-$0.05');
    expect(formatMinorAmount('0', 'JPY', 0, 'en')).toBe('¥0');
    expect(formatMinorAmount('1234567890123', 'BHD', 3, 'en')).toBe(
      'BHD\u00a01,234,567,890.123',
    );
  });

  it('falls back to a plain amount for an unknown currency', () => {
    expect(formatMinorAmount('12345', 'XX1', 2, 'en')).toBe('123.45 XX1');
  });
});
