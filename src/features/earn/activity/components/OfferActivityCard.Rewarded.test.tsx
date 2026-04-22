import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeOffer } from '@/test/makeOffer';
import { OfferActivityCardRewarded } from './OfferActivityCard.Rewarded';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OfferActivityCardRewarded', () => {
  it('renders the "Paid" status label, offer title, and "+$X · N ago"', () => {
    const completed = new Date(NOW.getTime() - 3 * 24 * 60 * 60_000).toISOString();
    renderWithTheme(
      <OfferActivityCardRewarded
        offer={makeOffer({ title: 'Coin Master', payout: '50.00', last_completed_at: completed })}
      />,
    );
    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.getByText('Coin Master')).toBeInTheDocument();
    expect(screen.getByText('+$50.00')).toBeInTheDocument();
    expect(screen.getByText(/3 d ago/)).toBeInTheDocument();
  });

  it('omits the time suffix when last_completed_at is null', () => {
    renderWithTheme(
      <OfferActivityCardRewarded
        offer={makeOffer({ payout: '50.00', last_completed_at: null })}
      />,
    );
    expect(screen.getByText('+$50.00')).toBeInTheDocument();
    expect(screen.queryByText(/ ago/)).not.toBeInTheDocument();
  });

  it('fires onClick with the offer when activated', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    const offer = makeOffer({ id: 'rw-1' });
    renderWithTheme(<OfferActivityCardRewarded offer={offer} onClick={onClick} />);
    await user.click(screen.getByRole('button', { name: /rewarded/i }));
    expect(onClick).toHaveBeenCalledWith(offer);
  });
});
