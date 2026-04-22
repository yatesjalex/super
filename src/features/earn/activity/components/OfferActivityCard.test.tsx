import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeEvent, makeOffer } from '@/test/makeOffer';
import { OfferActivityCard } from './OfferActivityCard';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OfferActivityCard', () => {
  it('renders the title, partner, and status pill in the shell', () => {
    renderWithTheme(
      <OfferActivityCard
        status="tracking"
        offer={makeOffer({ title: 'Animals & Coins', partner_slug: 'gokart' })}
      />,
    );
    expect(screen.getByText('Animals & Coins')).toBeInTheDocument();
    expect(screen.getByText('via gokart')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Tracking');
  });

  it('delegates to the Tracking body for status="tracking"', () => {
    renderWithTheme(<OfferActivityCard status="tracking" offer={makeOffer()} />);
    expect(
      screen.getByText(/We.re verifying your activity\. This can take up to 1 hour\./),
    ).toBeInTheDocument();
  });

  it('delegates to the InProgress body for status="in_progress"', () => {
    const events = [
      makeEvent({ id: 'a', display_order: 1, is_completed: true }),
      makeEvent({ id: 'b', display_order: 2, name: 'Next mission', payout: '3.00' }),
    ];
    renderWithTheme(
      <OfferActivityCard
        status="in_progress"
        offer={makeOffer({ payout: '10.00', events })}
      />,
    );
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText('Up next')).toBeInTheDocument();
  });

  it('delegates to the Rewarded body for status="rewarded"', () => {
    renderWithTheme(
      <OfferActivityCard
        status="rewarded"
        offer={makeOffer({ payout: '25.00', last_completed_at: NOW.toISOString() })}
      />,
    );
    expect(screen.getByText('Earned $25.00')).toBeInTheDocument();
  });

  it('delegates to the NeedsAttention body with both CTAs', () => {
    renderWithTheme(<OfferActivityCard status="needs_attention" offer={makeOffer()} />);
    expect(screen.getByRole('button', { name: 'Get support' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Try again' })).toBeInTheDocument();
  });

  it('fires onCardClick for the in_progress variant', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onCardClick = vi.fn();
    const offer = makeOffer({ id: 'ip-1' });

    renderWithTheme(
      <OfferActivityCard status="in_progress" offer={offer} onCardClick={onCardClick} />,
    );

    await user.click(screen.getByRole('button'));
    expect(onCardClick).toHaveBeenCalledWith(offer);
  });

  it('fires onCardClick for the rewarded variant', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onCardClick = vi.fn();
    const offer = makeOffer({ id: 'r-1' });

    renderWithTheme(
      <OfferActivityCard status="rewarded" offer={offer} onCardClick={onCardClick} />,
    );

    await user.click(screen.getByRole('button'));
    expect(onCardClick).toHaveBeenCalledWith(offer);
  });

  it('does not wrap Tracking in a card-level button', () => {
    renderWithTheme(<OfferActivityCard status="tracking" offer={makeOffer()} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('does not wrap NeedsAttention in a card-level button (CTAs own clicks)', () => {
    renderWithTheme(<OfferActivityCard status="needs_attention" offer={makeOffer()} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveTextContent('Get support');
  });
});
