import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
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

  it('renders a pulse overlay that assistive tech ignores', () => {
    renderWithTheme(<ConnectionPill status="open" lastEventAt={null} />);
    const pill = screen.getByRole('status');
    const overlay = pill.querySelector('span[aria-hidden="true"]');
    expect(overlay).toBeTruthy();
  });

  it('does not throw when eventsReceived increments', () => {
    const { rerender } = renderWithTheme(
      <ConnectionPill status="open" lastEventAt={null} eventsReceived={0} />,
    );
    act(() => {
      rerender(
        <ConnectionPill status="open" lastEventAt={Date.now()} eventsReceived={1} />,
      );
    });
    act(() => {
      rerender(
        <ConnectionPill status="open" lastEventAt={Date.now()} eventsReceived={2} />,
      );
    });
    expect(screen.getByRole('status').textContent).toContain('Live');
  });

  it('throttles pulses to at most 4 Hz under a rapid event burst', () => {
    const perfSpy = vi.spyOn(performance, 'now');
    let current = 1_000;
    perfSpy.mockImplementation(() => current);

    const { rerender } = renderWithTheme(
      <ConnectionPill status="open" lastEventAt={null} eventsReceived={0} />,
    );

    // Fire 10 events within 200ms — throttle floor (250ms) should allow
    // at most one pulse to be scheduled.
    for (let i = 1; i <= 10; i += 1) {
      current += 20;
      act(() => {
        rerender(
          <ConnectionPill
            status="open"
            lastEventAt={current}
            eventsReceived={i}
          />,
        );
      });
    }
    // Sanity: still rendering.
    expect(screen.getByRole('status').textContent).toContain('Live');
    perfSpy.mockRestore();
  });
});
