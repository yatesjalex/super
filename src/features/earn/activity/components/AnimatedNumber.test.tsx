import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { AnimatedNumber } from './AnimatedNumber';

describe('AnimatedNumber', () => {
  it('animates up to the target integer with locale formatting', async () => {
    renderWithTheme(<AnimatedNumber value={1234} duration={50} />);
    await waitFor(() => expect(screen.getByText('1,234')).toBeInTheDocument());
  });

  it('wraps the target with prefix and suffix', async () => {
    renderWithTheme(
      <AnimatedNumber value={42} duration={50} prefix="$" suffix=" USD" />,
    );
    await waitFor(() => expect(screen.getByText('$42 USD')).toBeInTheDocument());
  });

  it('renders decimals when decimals > 0', async () => {
    renderWithTheme(
      <AnimatedNumber value={12.34} duration={50} decimals={2} prefix="$" />,
    );
    await waitFor(() => expect(screen.getByText('$12.34')).toBeInTheDocument());
  });

  it('treats non-finite values as zero so NaN/Infinity never surface as text', () => {
    renderWithTheme(
      <AnimatedNumber value={Number.NaN} duration={50} prefix="$" />,
    );
    expect(screen.getByText('$0')).toBeInTheDocument();
  });
});
