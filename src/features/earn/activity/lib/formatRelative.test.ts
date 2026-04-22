import { describe, expect, it } from 'vitest';
import { formatRelative } from './formatRelative';

const NOW = new Date('2026-04-21T12:00:00.000Z');
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('formatRelative', () => {
  it('returns "Just now" for anything under one minute', () => {
    expect(formatRelative(ago(30 * SECOND), NOW)).toBe('Just now');
    expect(formatRelative(ago(MINUTE - 1), NOW)).toBe('Just now');
  });

  it('formats the minutes bracket as "N min ago"', () => {
    expect(formatRelative(ago(MINUTE), NOW)).toBe('1 min ago');
    expect(formatRelative(ago(59 * MINUTE), NOW)).toBe('59 min ago');
  });

  it('rolls over to "N h ago" at exactly one hour', () => {
    expect(formatRelative(ago(HOUR), NOW)).toBe('1 h ago');
    expect(formatRelative(ago(DAY - MINUTE), NOW)).toBe('23 h ago');
  });

  it('rolls over to "N d ago" at exactly one day', () => {
    expect(formatRelative(ago(DAY), NOW)).toBe('1 d ago');
    expect(formatRelative(ago(3 * DAY), NOW)).toBe('3 d ago');
  });

  it('falls back to "Just now" for null, undefined, or garbage input', () => {
    expect(formatRelative(null, NOW)).toBe('Just now');
    expect(formatRelative(undefined, NOW)).toBe('Just now');
    expect(formatRelative('not-a-date', NOW)).toBe('Just now');
  });
});
