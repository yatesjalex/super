import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { OfferTile } from './OfferTile';

describe('OfferTile', () => {
  it('renders the uppercased first letter of the title', () => {
    renderWithTheme(<OfferTile id="offer-1" title="ball sort" />);
    expect(screen.getByText('B')).toBeInTheDocument();
  });

  it('trims whitespace before picking a letter', () => {
    renderWithTheme(<OfferTile id="offer-1" title="   candy crush" />);
    expect(screen.getByText('C')).toBeInTheDocument();
  });

  it('falls back to "?" for an empty or whitespace-only title', () => {
    renderWithTheme(<OfferTile id="offer-1" title="   " />);
    expect(screen.getByText('?')).toBeInTheDocument();
  });

  it('is decorative (aria-hidden) so screen readers rely on the card title instead', () => {
    const { container } = renderWithTheme(<OfferTile id="offer-1" title="Alpha" />);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });
});
