import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { MilestoneProgress } from './MilestoneProgress';

describe('MilestoneProgress', () => {
  it('formats cents as dollars and shows mission counts', () => {
    renderWithTheme(
      <MilestoneProgress completed={1} total={10} earnedCents={0} totalCents={12788} />,
    );
    expect(
      screen.getByText('1 / 10 missions · $0.00 / $127.88 earned'),
    ).toBeInTheDocument();
  });

  it('computes percent and exposes aria-valuenow on the progress bar', () => {
    renderWithTheme(
      <MilestoneProgress completed={3} total={10} earnedCents={500} totalCents={5000} />,
    );
    expect(screen.getByText('30%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
  });

  it('shows 0% when total is 0', () => {
    renderWithTheme(
      <MilestoneProgress completed={0} total={0} earnedCents={0} totalCents={0} />,
    );
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('caps at 100% when overshooting', () => {
    renderWithTheme(
      <MilestoneProgress completed={12} total={10} earnedCents={0} totalCents={0} />,
    );
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });
});
