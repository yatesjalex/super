import { describe, expect, it } from 'vitest';
import { tileColorForId, tileLetterForTitle } from './tileColor';

describe('tileColorForId', () => {
  it('is deterministic for the same id', () => {
    const a = tileColorForId('abc123');
    const b = tileColorForId('abc123');
    expect(a).toEqual(b);
  });

  it('returns a color from the 4-color brand palette', () => {
    const palette = ['#EC1E79', '#7C3AED', '#2563EB', '#141416'];
    for (const id of ['a', 'b', 'c', 'd', 'some-offer-id', '9f1e2a67']) {
      expect(palette).toContain(tileColorForId(id).bg);
      expect(tileColorForId(id).fg).toBe('#FFFFFF');
    }
  });

  it('spreads ids across at least two palette slots', () => {
    const slots = new Set<string>();
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      slots.add(tileColorForId(id).bg);
    }
    expect(slots.size).toBeGreaterThan(1);
  });
});

describe('tileLetterForTitle', () => {
  it('returns the first character uppercased', () => {
    expect(tileLetterForTitle('coin master')).toBe('C');
  });

  it('falls back to ? for empty or whitespace-only titles', () => {
    expect(tileLetterForTitle('')).toBe('?');
    expect(tileLetterForTitle('   ')).toBe('?');
  });
});
