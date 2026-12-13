import { describe, expect, it } from 'vitest';
import { daysSince, formatINR } from './format';

describe('formatINR', () => {
  it('uses Indian digit grouping and the rupee sign', () => {
    expect(formatINR('120000')).toBe('₹1,20,000');
    expect(formatINR(72000)).toBe('₹72,000');
  });

  it('returns the raw value when it is not a number', () => {
    expect(formatINR('abc')).toBe('abc');
  });
});

describe('daysSince', () => {
  it('counts whole days and never goes negative', () => {
    const now = new Date('2026-12-13T12:00:00Z');
    expect(daysSince('2026-12-03T12:00:00Z', now)).toBe(10);
    expect(daysSince('2026-12-14T12:00:00Z', now)).toBe(0);
  });
});
