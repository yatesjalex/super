import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeEvent, makeOffer } from '@/test/makeOffer';
import { OfferActivityCardInProgress } from './OfferActivityCard.InProgress';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

const SMALL_EVENTS = [
  makeEvent({ id: 'e1', display_order: 1, name: 'Install', payout: '1.00', is_completed: true }),
  makeEvent({ id: 'e2', display_order: 2, name: 'Reach 10', payout: '2.00', is_completed: true }),
  makeEvent({ id: 'e3', display_order: 3, name: 'Reach 25', payout: '3.00' }),
  makeEvent({ id: 'e4', display_order: 4, name: 'Reach 50', payout: '4.00' }),
];

describe('OfferActivityCardInProgress', () => {
  it('renders the In progress pill, title, category, and earned/total missions line', () => {
    renderWithTheme(
      <OfferActivityCardInProgress
        offer={makeOffer({
          title: 'DoorDash',
          categories: ['Food & Drink'],
          payout: '10.00',
          events: SMALL_EVENTS,
        })}
      />,
    );
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByText('DoorDash')).toBeInTheDocument();
    expect(screen.getByText('Food & Drink')).toBeInTheDocument();
    expect(screen.getByText(/2\/4 missions/)).toBeInTheDocument();
    expect(screen.getByText(/\$3\.00 \/ \$10\.00/)).toBeInTheDocument();
  });

  it('renders the overlaid payout badge with ${offer.payout}', () => {
    renderWithTheme(
      <OfferActivityCardInProgress
        offer={makeOffer({ payout: '35.00', events: SMALL_EVENTS })}
      />,
    );
    expect(screen.getByText('$35.00')).toBeInTheDocument();
  });

  it('falls back to "Offer" when categories is empty', () => {
    renderWithTheme(
      <OfferActivityCardInProgress
        offer={makeOffer({ categories: [], events: SMALL_EVENTS })}
      />,
    );
    expect(screen.getByText('Offer')).toBeInTheDocument();
  });

  it('renders 0% when no events exist', () => {
    renderWithTheme(
      <OfferActivityCardInProgress offer={makeOffer({ events: [] })} />,
    );
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '0');
  });

  it('fires onClick with the offer when activated', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    const offer = makeOffer({ id: 'ip-1', events: SMALL_EVENTS });
    renderWithTheme(<OfferActivityCardInProgress offer={offer} onClick={onClick} />);
    await user.click(screen.getByRole('button', { name: /in progress/i }));
    expect(onClick).toHaveBeenCalledWith(offer);
  });
});
