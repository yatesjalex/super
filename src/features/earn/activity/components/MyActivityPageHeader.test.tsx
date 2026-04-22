import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { MyActivityPageHeader } from './MyActivityPageHeader';

const NOW = new Date('2026-04-21T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('MyActivityPageHeader', () => {
  it('renders the "My Activity" h1', () => {
    renderWithTheme(<MyActivityPageHeader lastSyncedAt={NOW} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'My Activity' }),
    ).toBeInTheDocument();
  });

  it('shows the relative timestamp plus tagline when not refreshing', () => {
    const twoMinAgo = new Date(NOW.getTime() - 2 * 60_000);
    renderWithTheme(<MyActivityPageHeader lastSyncedAt={twoMinAgo} />);
    expect(screen.getByText(/Last updated 2 min ago/)).toBeInTheDocument();
    expect(
      screen.getByText(/Rewards pay out as partners confirm your activity/),
    ).toBeInTheDocument();
  });

  it('swaps in "Checking for updates…" copy while refreshing', () => {
    renderWithTheme(
      <MyActivityPageHeader
        lastSyncedAt={NOW}
        onRefresh={() => {}}
        isRefreshing
      />,
    );
    expect(screen.getByText(/Checking for updates/)).toBeInTheDocument();
    expect(screen.queryByText(/Last updated/)).not.toBeInTheDocument();
  });

  it('disables the refresh button when no onRefresh is provided', () => {
    renderWithTheme(<MyActivityPageHeader lastSyncedAt={NOW} />);
    expect(screen.getByRole('button', { name: /refresh/i })).toBeDisabled();
  });

  it('disables the refresh button while already refreshing so clicks do not stack', () => {
    renderWithTheme(
      <MyActivityPageHeader
        lastSyncedAt={NOW}
        onRefresh={() => {}}
        isRefreshing
      />,
    );
    expect(screen.getByRole('button', { name: /refresh/i })).toBeDisabled();
  });

  it('fires onRefresh when the refresh button is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onRefresh = vi.fn();
    renderWithTheme(
      <MyActivityPageHeader lastSyncedAt={NOW} onRefresh={onRefresh} />,
    );
    await user.click(screen.getByRole('button', { name: /refresh/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});
