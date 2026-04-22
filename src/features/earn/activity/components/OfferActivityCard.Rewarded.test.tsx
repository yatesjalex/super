import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeOffer } from '@/test/makeOffer';
import { OfferActivityCardRewarded } from './OfferActivityCard.Rewarded';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OfferActivityCardRewarded', () => {
  it('renders the earned payout and the completion timestamp', () => {
    const completed = new Date(NOW.getTime() - 3 * 24 * 60 * 60_000).toISOString();
    renderWithTheme(
      <OfferActivityCardRewarded
        offer={makeOffer({ payout: '50.00', last_completed_at: completed })}
      />,
    );
    expect(screen.getByText('Earned $50.00')).toBeInTheDocument();
    expect(screen.getByText('Completed 3 d ago')).toBeInTheDocument();
  });

  it('falls back to bare "Completed" when last_completed_at is null', () => {
    renderWithTheme(
      <OfferActivityCardRewarded
        offer={makeOffer({ payout: '50.00', last_completed_at: null })}
      />,
    );
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });
});
