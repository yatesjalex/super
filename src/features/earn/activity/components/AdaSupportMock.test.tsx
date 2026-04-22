import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeOffer } from '@/test/makeOffer';
import { AdaSupportMock } from './AdaSupportMock';

describe('AdaSupportMock', () => {
  it('is hidden when open=false', () => {
    renderWithTheme(<AdaSupportMock open={false} payload={null} onClose={() => {}} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders the demo-stub header so no one mistakes it for live support', () => {
    const offer = makeOffer();
    renderWithTheme(
      <AdaSupportMock
        open
        payload={{ offer, derivedStatus: 'needs_attention' }}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText(/Ada support \(demo stub\)/)).toBeInTheDocument();
  });

  it('serializes the offer payload including partner_slug and derived_status', () => {
    const offer = makeOffer({
      id: 'offer-uber',
      title: 'Uber Eats · Order 3 times',
      partner_slug: 'adjoe',
    });
    renderWithTheme(
      <AdaSupportMock
        open
        payload={{ offer, derivedStatus: 'needs_attention' }}
        onClose={() => {}}
      />,
    );

    const pre = screen.getByLabelText('Ada support payload');
    expect(pre.textContent).toContain('"offerId": "offer-uber"');
    expect(pre.textContent).toContain('"title": "Uber Eats \u00B7 Order 3 times"');
    expect(pre.textContent).toContain('"partner_slug": "adjoe"');
    expect(pre.textContent).toContain('"derived_status": "needs_attention"');
  });

  it('falls back to onClose when "Continue in chat" is clicked and no onContinue is provided', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithTheme(
      <AdaSupportMock
        open
        payload={{ offer: makeOffer(), derivedStatus: 'needs_attention' }}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Continue in chat/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('prefers onContinue over onClose when both are provided so the parent can route the intent', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onContinue = vi.fn();
    renderWithTheme(
      <AdaSupportMock
        open
        payload={{ offer: makeOffer(), derivedStatus: 'needs_attention' }}
        onClose={onClose}
        onContinue={onContinue}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Continue in chat/ }));
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
