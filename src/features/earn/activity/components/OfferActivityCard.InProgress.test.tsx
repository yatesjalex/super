import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeEvent, makeOffer } from '@/test/makeOffer';
import { OfferActivityCardInProgress } from './OfferActivityCard.InProgress';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

const TEN_EVENTS = [
  makeEvent({ id: 'e1', display_order: 1, name: 'Install and Open', is_completed: true }),
  makeEvent({ id: 'e2', display_order: 2, name: 'Sort level 10', payout: '0.38' }),
  makeEvent({ id: 'e3', display_order: 3, name: 'Sort level 25', payout: '1.50' }),
  makeEvent({ id: 'e4', display_order: 4, name: 'Sort level 50', payout: '4.00' }),
  makeEvent({ id: 'e5', display_order: 5, name: 'Sort level 75', payout: '7.00' }),
  makeEvent({ id: 'e6', display_order: 6, name: 'Sort level 100', payout: '12.00' }),
  makeEvent({ id: 'e7', display_order: 7, name: 'Sort level 150', payout: '18.00' }),
  makeEvent({ id: 'e8', display_order: 8, name: 'Sort level 200', payout: '25.00' }),
  makeEvent({ id: 'e9', display_order: 9, name: 'Sort level 275', payout: '28.00' }),
  makeEvent({ id: 'e10', display_order: 10, name: 'Sort level 350', payout: '32.00' }),
];

describe('OfferActivityCardInProgress', () => {
  it('renders milestone count and dollar totals from completed events', () => {
    const twoEventsComplete = TEN_EVENTS.map((e) =>
      e.id === 'e1' || e.id === 'e2'
        ? { ...e, is_completed: true, completed_at: NOW.toISOString() }
        : e,
    );
    renderWithTheme(
      <OfferActivityCardInProgress
        offer={makeOffer({ payout: '127.88', events: twoEventsComplete })}
      />,
    );
    expect(
      screen.getByText('2 / 10 missions · $0.38 / $127.88 earned'),
    ).toBeInTheDocument();
  });

  it('surfaces the lowest-display_order incomplete event as "Up next"', () => {
    renderWithTheme(
      <OfferActivityCardInProgress offer={makeOffer({ events: TEN_EVENTS })} />,
    );
    expect(screen.getByText('Up next')).toBeInTheDocument();
    expect(screen.getByText('Sort level 10 · $0.38')).toBeInTheDocument();
  });

  it('skips expired events when picking "Up next"', () => {
    const events = [
      makeEvent({ id: 'a', display_order: 1, is_completed: false, is_expired: true }),
      makeEvent({ id: 'b', display_order: 2, name: 'Real next', payout: '5.00' }),
    ];
    renderWithTheme(<OfferActivityCardInProgress offer={makeOffer({ events })} />);
    expect(screen.getByText('Real next · $5.00')).toBeInTheDocument();
  });

  it('omits "Up next" once every event is complete', () => {
    const allDone = TEN_EVENTS.map((e) => ({ ...e, is_completed: true }));
    renderWithTheme(
      <OfferActivityCardInProgress offer={makeOffer({ events: allDone })} />,
    );
    expect(screen.queryByText('Up next')).not.toBeInTheDocument();
  });

  it('renders Started + Last progress when last_completed_at is set', () => {
    const started = new Date(NOW.getTime() - 2 * 24 * 60 * 60_000).toISOString();
    const lastProgress = new Date(NOW.getTime() - 12 * 60 * 60_000).toISOString();
    renderWithTheme(
      <OfferActivityCardInProgress
        offer={makeOffer({
          started_at: started,
          last_completed_at: lastProgress,
          events: TEN_EVENTS,
        })}
      />,
    );
    expect(screen.getByText(/Started 2 d ago/)).toBeInTheDocument();
    expect(screen.getByText(/Last progress 12 h ago/)).toBeInTheDocument();
  });

  it('omits the Last progress clause when last_completed_at is null', () => {
    const started = new Date(NOW.getTime() - 1 * 60 * 60_000).toISOString();
    renderWithTheme(
      <OfferActivityCardInProgress
        offer={makeOffer({
          started_at: started,
          last_completed_at: null,
          events: TEN_EVENTS,
        })}
      />,
    );
    expect(screen.queryByText(/Last progress/)).not.toBeInTheDocument();
  });
});
