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

  it('renders "Resolve" as a button (not a link) so the parent controls routing', () => {
    renderWithTheme(<OfferActivityCardNeedsAttention offer={makeOffer()} />);

    const resolve = screen.getByRole('button', { name: /Resolve/ });
    expect(resolve).toBeInTheDocument();
    expect(resolve).not.toHaveAttribute('href');
    expect(screen.queryByRole('link', { name: /Resolve/ })).not.toBeInTheDocument();
  });

  it('fires onTryAgainClick with the offer when "Resolve" is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onTryAgainClick = vi.fn();
    const offer = makeOffer({ id: 'offer-77' });
    renderWithTheme(
      <OfferActivityCardNeedsAttention offer={offer} onTryAgainClick={onTryAgainClick} />,
    );
    await user.click(screen.getByRole('button', { name: /Resolve/ }));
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

  it('does not bubble card click when the Resolve button is clicked', async () => {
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
    await user.click(screen.getByRole('button', { name: /Resolve/ }));
    expect(onTryAgainClick).toHaveBeenCalled();
    expect(onSupportClick).not.toHaveBeenCalled();
  });

  it('renders "Why is this stuck?" only when onInvestigateClick is provided', () => {
    const { rerender } = renderWithTheme(
      <OfferActivityCardNeedsAttention offer={makeOffer()} />,
    );
    expect(screen.queryByRole('button', { name: /Why is this stuck/ })).not.toBeInTheDocument();
    rerender(
      <OfferActivityCardNeedsAttention offer={makeOffer()} onInvestigateClick={() => {}} />,
    );
    expect(screen.getByRole('button', { name: /Why is this stuck/ })).toBeInTheDocument();
  });

  it('fires onInvestigateClick without triggering onSupportClick', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onSupportClick = vi.fn();
    const onInvestigateClick = vi.fn();
    const offer = makeOffer({ id: 'offer-99' });
    renderWithTheme(
      <OfferActivityCardNeedsAttention
        offer={offer}
        onSupportClick={onSupportClick}
        onInvestigateClick={onInvestigateClick}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Why is this stuck/ }));
    expect(onInvestigateClick).toHaveBeenCalledWith(offer);
    expect(onSupportClick).not.toHaveBeenCalled();
  });
});
