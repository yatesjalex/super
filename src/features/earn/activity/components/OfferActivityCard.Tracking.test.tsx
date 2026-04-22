import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeOffer } from '@/test/makeOffer';
import { OfferActivityCardTracking } from './OfferActivityCard.Tracking';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OfferActivityCardTracking', () => {
  it('renders the "Verifying" status label and offer title', () => {
    renderWithTheme(<OfferActivityCardTracking offer={makeOffer({ title: 'Candy Crush' })} />);
    expect(screen.getByText('Verifying')).toBeInTheDocument();
    expect(screen.getByText('Candy Crush')).toBeInTheDocument();
  });

  it('renders "Up to $X · started N ago" from payout and started_at', () => {
    const started = new Date(NOW.getTime() - 5 * 60_000).toISOString();
    renderWithTheme(
      <OfferActivityCardTracking
        offer={makeOffer({ payout: '28.00', started_at: started })}
      />,
    );
    expect(screen.getByText(/Up to/)).toBeInTheDocument();
    expect(screen.getByText('$28.00')).toBeInTheDocument();
    expect(screen.getByText(/started 5 min ago/)).toBeInTheDocument();
  });

  it('fires onClick with the offer when the card is activated', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    const offer = makeOffer({ id: 'tr-1' });
    renderWithTheme(<OfferActivityCardTracking offer={offer} onClick={onClick} />);
    await user.click(screen.getByRole('button', { name: /tracking/i }));
    expect(onClick).toHaveBeenCalledWith(offer);
  });
});
