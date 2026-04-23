import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubscriptionStatus } from '@/lib/realtime/useActivitySubscription';
import { eventsTailStore } from '@/lib/telemetry/eventsTail';
import { latencyStore } from '@/lib/telemetry/histogram';
import { renderWithTheme } from '@/test/renderWithTheme';
import { LiveOpsConsole } from './LiveOpsConsole';

vi.mock('@/lib/telemetry/webVitals', async () => {
  const actual = await vi.importActual<typeof import('@/lib/telemetry/webVitals')>(
    '@/lib/telemetry/webVitals',
  );
  return {
    ...actual,
    startVitalsObservers: vi.fn().mockResolvedValue(undefined),
  };
});

function baseSubscription(): {
  status: SubscriptionStatus;
  role: 'leader' | 'follower' | null;
  lastEventAt: number | null;
  eventsReceived: number;
} {
  return { status: 'open', role: 'leader', lastEventAt: null, eventsReceived: 0 };
}

beforeEach(() => {
  sessionStorage.clear();
  latencyStore.reset();
  eventsTailStore.reset();
});

afterEach(() => {
  sessionStorage.clear();
});

describe('LiveOpsConsole', () => {
  it('renders a dockbar and the console is closed by default', () => {
    renderWithTheme(<LiveOpsConsole subscription={baseSubscription()} />);
    expect(screen.getByTestId('live-ops-dockbar')).toBeInTheDocument();
    expect(screen.queryByTestId('live-ops-console')).not.toBeVisible();
  });

  it('toggles open when the Cmd+Shift+D shortcut fires', async () => {
    renderWithTheme(<LiveOpsConsole subscription={baseSubscription()} />);

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { metaKey: true, shiftKey: true, key: 'D' }),
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('live-ops-console')).toBeVisible();
    });
  });

  it('opens on clicking the dockbar', async () => {
    renderWithTheme(<LiveOpsConsole subscription={baseSubscription()} />);
    fireEvent.click(screen.getByTestId('live-ops-dockbar'));
    await waitFor(() => {
      expect(screen.getByTestId('live-ops-console')).toBeVisible();
    });
  });

  it('shows the last sample instead of repeated percentiles when fewer than 5 samples are recorded', async () => {
    renderWithTheme(<LiveOpsConsole subscription={baseSubscription()} />);
    act(() => {
      fireEvent.click(screen.getByTestId('live-ops-dockbar'));
    });
    act(() => {
      fireEvent.click(screen.getByTestId('live-ops-tab-latency'));
    });
    act(() => {
      latencyStore.record('deals.getActivityOfferPlacements', 1182);
    });

    await waitFor(() => {
      const text = screen.getByTestId(
        'latency-row-deals.getActivityOfferPlacements',
      ).textContent;
      expect(text).toMatch(/n=1/);
      expect(text).toMatch(/last 1182 ms/);
      expect(text).not.toMatch(/p50/);
    });
  });

  it('shows p50/p95/p99 once at least 5 samples are recorded', async () => {
    renderWithTheme(<LiveOpsConsole subscription={baseSubscription()} />);
    act(() => {
      fireEvent.click(screen.getByTestId('live-ops-dockbar'));
    });
    act(() => {
      fireEvent.click(screen.getByTestId('live-ops-tab-latency'));
    });
    act(() => {
      for (const ms of [10, 20, 30, 40, 50]) {
        latencyStore.record('deals.getActivityOfferPlacements', ms);
      }
    });

    await waitFor(() => {
      const text = screen.getByTestId(
        'latency-row-deals.getActivityOfferPlacements',
      ).textContent;
      expect(text).toMatch(/n=5/);
      expect(text).toMatch(/p50/);
      expect(text).toMatch(/p95/);
      expect(text).toMatch(/p99/);
    });
  });

  it('shows the event log tail when events flow in', async () => {
    renderWithTheme(<LiveOpsConsole subscription={baseSubscription()} />);
    act(() => {
      fireEvent.click(screen.getByTestId('live-ops-dockbar'));
    });
    act(() => {
      fireEvent.click(screen.getByTestId('live-ops-tab-events'));
    });
    act(() => {
      eventsTailStore.push({
        seq: 9,
        kind: 'partner_webhook_received',
        at: '2026-04-22T00:00:00Z',
        actor: { kind: 'partner', slug: 'gokart' },
        offer_id: 'o-1',
        event_name: 'attribution_verified',
        idempotency_key: 'evt-1',
      });
    });

    await waitFor(() => {
      expect(screen.getByText('partner_webhook_received')).toBeInTheDocument();
      expect(screen.getByText('partner:gokart')).toBeInTheDocument();
    });
  });
});
