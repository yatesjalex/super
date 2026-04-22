import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { ConnectionPill } from './ConnectionPill';

describe('ConnectionPill', () => {
  it('shows "Live" when status is open', () => {
    renderWithTheme(<ConnectionPill status="open" lastEventAt={null} />);
    const pill = screen.getByRole('status');
    expect(pill.textContent).toContain('Live');
  });

  it('shows "Reconnecting…" when status is reconnecting', () => {
    renderWithTheme(<ConnectionPill status="reconnecting" lastEventAt={null} />);
    const pill = screen.getByRole('status');
    expect(pill.textContent).toContain('Reconnecting');
  });

  it('shows "Connecting…" when status is connecting', () => {
    renderWithTheme(<ConnectionPill status="connecting" lastEventAt={null} />);
    const pill = screen.getByRole('status');
    expect(pill.textContent).toContain('Connecting');
  });

  it('shows "Offline" when status is offline', () => {
    renderWithTheme(<ConnectionPill status="offline" lastEventAt={null} />);
    const pill = screen.getByRole('status');
    expect(pill.textContent).toContain('Offline');
  });

  it('announces the status via aria-label for assistive tech', () => {
    renderWithTheme(<ConnectionPill status="open" lastEventAt={null} />);
    expect(screen.getByRole('status')).toHaveAttribute(
      'aria-label',
      'Realtime connection: Live',
    );
  });

  it('includes the last event relative time when disconnected', () => {
    const twoMinAgo = Date.now() - 2 * 60_000;
    renderWithTheme(<ConnectionPill status="reconnecting" lastEventAt={twoMinAgo} />);
    expect(screen.getByRole('status').textContent).toMatch(/last event/);
  });

  it('omits the last event line in the live state to avoid jitter', () => {
    const twoMinAgo = Date.now() - 2 * 60_000;
    renderWithTheme(<ConnectionPill status="open" lastEventAt={twoMinAgo} />);
    expect(screen.getByRole('status').textContent).not.toMatch(/last event/);
  });
});
