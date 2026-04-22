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
  it('renders title and the generic fallback reason copy', () => {
    renderWithTheme(
      <OfferActivityCardNeedsAttention offer={makeOffer({ title: 'Instacart' })} />,
    );
    expect(screen.getByText('Instacart')).toBeInTheDocument();
    expect(
      screen.getByText(/Activity not detected — try again or get help\./),
    ).toBeInTheDocument();
  });

  it('renders "Resolve" as a new-tab link to redirect_url', () => {
    const offer = makeOffer({ redirect_url: 'https://redirect.example.com/offer-99' });
    renderWithTheme(<OfferActivityCardNeedsAttention offer={offer} />);

    const link = screen.getByRole('link', { name: /Resolve/ });
    expect(link).toHaveAttribute('href', 'https://redirect.example.com/offer-99');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('fires onTryAgainClick with the offer when "Resolve" is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onTryAgainClick = vi.fn();
    const offer = makeOffer({ id: 'offer-77' });
    renderWithTheme(
      <OfferActivityCardNeedsAttention offer={offer} onTryAgainClick={onTryAgainClick} />,
    );
    await user.click(screen.getByRole('link', { name: /Resolve/ }));
    expect(onTryAgainClick).toHaveBeenCalledWith(offer);
  });

  it('fires onSupportClick when the card body is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onSupportClick = vi.fn();
    const offer = makeOffer({ id: 'offer-42' });
    renderWithTheme(
      <OfferActivityCardNeedsAttention offer={offer} onSupportClick={onSupportClick} />,
    );
    await user.click(screen.getByRole('button', { name: /needs attention/i }));
    expect(onSupportClick).toHaveBeenCalledWith(offer);
  });

  it('does not bubble card click when the Resolve link is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onSupportClick = vi.fn();
    const onTryAgainClick = vi.fn();
    const offer = makeOffer();
    renderWithTheme(
      <OfferActivityCardNeedsAttention
        offer={offer}
        onSupportClick={onSupportClick}
        onTryAgainClick={onTryAgainClick}
      />,
    );
    await user.click(screen.getByRole('link', { name: /Resolve/ }));
    expect(onTryAgainClick).toHaveBeenCalled();
    expect(onSupportClick).not.toHaveBeenCalled();
  });
});
