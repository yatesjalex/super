import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeOffer } from '@/test/makeOffer';
import { OfferActivityCard } from './OfferActivityCard';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OfferActivityCard dispatcher', () => {
  it('renders the Tracking variant (Verifying label) for status="tracking"', () => {
    renderWithTheme(
      <OfferActivityCard status="tracking" offer={makeOffer({ title: 'Animals & Coins' })} />,
    );
    expect(screen.getByText('Animals & Coins')).toBeInTheDocument();
    expect(screen.getByText('Verifying')).toBeInTheDocument();
  });

  it('renders the InProgress variant (status pill + progress bar) for status="in_progress"', () => {
    renderWithTheme(
      <OfferActivityCard status="in_progress" offer={makeOffer({ payout: '10.00' })} />,
    );
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('renders the Rewarded variant (Paid label) for status="rewarded"', () => {
    renderWithTheme(
      <OfferActivityCard
        status="rewarded"
        offer={makeOffer({ payout: '25.00', last_completed_at: NOW.toISOString() })}
      />,
    );
    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.getByText('+$25.00')).toBeInTheDocument();
  });

  it('renders the NeedsAttention variant (Resolve button)', () => {
    renderWithTheme(
      <OfferActivityCard status="needs_attention" offer={makeOffer()} />,
    );
    expect(screen.getByRole('button', { name: /Resolve/ })).toBeInTheDocument();
  });

  it('fires onCardClick for in_progress cards when activated', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onCardClick = vi.fn();
    const offer = makeOffer({ id: 'ip-1' });
    renderWithTheme(
      <OfferActivityCard status="in_progress" offer={offer} onCardClick={onCardClick} />,
    );
    await user.click(screen.getByRole('button', { name: /in progress/i }));
    expect(onCardClick).toHaveBeenCalledWith(offer);
  });

  it('fires onCardClick for rewarded cards when activated', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onCardClick = vi.fn();
    const offer = makeOffer({ id: 'r-1' });
    renderWithTheme(
      <OfferActivityCard status="rewarded" offer={offer} onCardClick={onCardClick} />,
    );
    await user.click(screen.getByRole('button', { name: /rewarded/i }));
    expect(onCardClick).toHaveBeenCalledWith(offer);
  });
});
