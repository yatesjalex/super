import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { RelativeTimestamp } from './RelativeTimestamp';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('RelativeTimestamp', () => {
  it('renders the formatted label without a prefix', () => {
    const fiveMinAgo = new Date(NOW.getTime() - 5 * 60_000).toISOString();
    renderWithTheme(<RelativeTimestamp iso={fiveMinAgo} />);
    expect(screen.getByText('5 min ago')).toBeInTheDocument();
  });

  it('prepends the provided prefix with a single space', () => {
    const twoHoursAgo = new Date(NOW.getTime() - 2 * 60 * 60_000).toISOString();
    renderWithTheme(<RelativeTimestamp iso={twoHoursAgo} prefix="Started" />);
    expect(screen.getByText('Started 2 h ago')).toBeInTheDocument();
  });

  it('falls back to "Just now" on null input', () => {
    renderWithTheme(<RelativeTimestamp iso={null} />);
    expect(screen.getByText('Just now')).toBeInTheDocument();
  });
});
