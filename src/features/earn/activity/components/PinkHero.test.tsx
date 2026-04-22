import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { PinkHero } from './PinkHero';
import type { ActivityTotals } from '../lib/deriveActivityTotals';

function makeTotals(overrides: Partial<ActivityTotals> = {}): ActivityTotals {
  return {
    lifetimeEarned: 0,
    pendingRewards: 0,
    potentialEarnings: 0,
    activeCount: 0,
    rewardedCount: 0,
    needsAttentionCount: 0,
    earnedPercent: 0,
    ...overrides,
  };
}

describe('PinkHero', () => {
  it('exposes a "My Activity summary" landmark for assistive tech', () => {
    renderWithTheme(<PinkHero totals={makeTotals()} />);
    expect(
      screen.getByRole('region', { name: 'My Activity summary' }),
    ).toBeInTheDocument();
  });

  it('uses the singular "completed offer" label when rewardedCount is 1', () => {
    renderWithTheme(<PinkHero totals={makeTotals({ rewardedCount: 1 })} />);
    expect(screen.getByText(/1 completed offer\b/)).toBeInTheDocument();
  });

  it('uses the plural "completed offers" label when rewardedCount !== 1', () => {
    renderWithTheme(<PinkHero totals={makeTotals({ rewardedCount: 5 })} />);
    expect(screen.getByText(/5 completed offers\b/)).toBeInTheDocument();
  });

  it('animates the lifetime earnings to the dollar amount with 2 decimals', async () => {
    renderWithTheme(
      <PinkHero totals={makeTotals({ lifetimeEarned: 127.88 })} />,
    );
    await waitFor(
      () => expect(screen.getByText('$127.88')).toBeInTheDocument(),
      { timeout: 3000 },
    );
  });

  it('fires onRedeemClick when "Redeem rewards" is clicked', async () => {
    const user = userEvent.setup();
    const onRedeemClick = vi.fn();
    renderWithTheme(
      <PinkHero totals={makeTotals()} onRedeemClick={onRedeemClick} />,
    );
    await user.click(screen.getByRole('button', { name: /Redeem rewards/ }));
    expect(onRedeemClick).toHaveBeenCalledTimes(1);
  });

  it('fires onHistoryClick when "View history" is clicked', async () => {
    const user = userEvent.setup();
    const onHistoryClick = vi.fn();
    renderWithTheme(
      <PinkHero totals={makeTotals()} onHistoryClick={onHistoryClick} />,
    );
    await user.click(screen.getByRole('button', { name: /View history/ }));
    expect(onHistoryClick).toHaveBeenCalledTimes(1);
  });
});
