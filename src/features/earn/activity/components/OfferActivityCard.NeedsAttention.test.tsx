import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeOffer } from '@/test/makeOffer';
import { OfferActivityCardNeedsAttention } from './OfferActivityCard.NeedsAttention';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OfferActivityCardNeedsAttention', () => {
  it('renders the error copy and started timestamp', () => {
    const started = new Date(NOW.getTime() - 3 * 60 * 60_000).toISOString();
    renderWithTheme(
      <OfferActivityCardNeedsAttention offer={makeOffer({ started_at: started })} />,
    );
    expect(
      screen.getByText(
        /We didn.t detect your activity yet\. Try reopening the app, or get help\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Started 3 h ago')).toBeInTheDocument();
  });

  it('fires onSupportClick with the offer when "Get support" is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onSupportClick = vi.fn();
    const offer = makeOffer({ id: 'offer-42', partner_slug: 'adjoe' });

    renderWithTheme(
      <OfferActivityCardNeedsAttention offer={offer} onSupportClick={onSupportClick} />,
    );

    await user.click(screen.getByRole('button', { name: 'Get support' }));
    expect(onSupportClick).toHaveBeenCalledTimes(1);
    expect(onSupportClick).toHaveBeenCalledWith(offer);
  });

  it('renders "Try again" as a new-tab link to redirect_url', () => {
    const offer = makeOffer({ redirect_url: 'https://redirect.example.com/offer-99' });
    renderWithTheme(<OfferActivityCardNeedsAttention offer={offer} />);

    const link = screen.getByRole('link', { name: 'Try again' });
    expect(link).toHaveAttribute('href', 'https://redirect.example.com/offer-99');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('does not throw when onSupportClick is omitted', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithTheme(<OfferActivityCardNeedsAttention offer={makeOffer()} />);
    await user.click(screen.getByRole('button', { name: 'Get support' }));
  });

  it('fires onTryAgainClick with the offer when "Try again" is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onTryAgainClick = vi.fn();
    const offer = makeOffer({ id: 'offer-77' });

    renderWithTheme(
      <OfferActivityCardNeedsAttention offer={offer} onTryAgainClick={onTryAgainClick} />,
    );

    await user.click(screen.getByRole('link', { name: 'Try again' }));
    expect(onTryAgainClick).toHaveBeenCalledWith(offer);
  });
});
