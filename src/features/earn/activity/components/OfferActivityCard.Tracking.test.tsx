import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeOffer } from '@/test/makeOffer';
import { OfferActivityCardTracking } from './OfferActivityCard.Tracking';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OfferActivityCardTracking', () => {
  it('renders the verification copy', () => {
    renderWithTheme(<OfferActivityCardTracking offer={makeOffer()} />);
    expect(
      screen.getByText(/We.re verifying your activity\. This can take up to 1 hour\./),
    ).toBeInTheDocument();
  });

  it('renders "Started N ago" from started_at', () => {
    const started = new Date(NOW.getTime() - 5 * 60_000).toISOString();
    renderWithTheme(
      <OfferActivityCardTracking offer={makeOffer({ started_at: started })} />,
    );
    expect(screen.getByText('Started 5 min ago')).toBeInTheDocument();
  });
});
