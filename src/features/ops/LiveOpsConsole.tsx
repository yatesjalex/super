'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore, useState } from 'react';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import {
  PROCEDURE_LABELS,
  latencyStore,
  type LatencySnapshot,
  type LatencySummary,
} from '@/lib/telemetry/histogram';
import { eventsTailStore } from '@/lib/telemetry/eventsTail';
import {
  colorForRating,
  formatVitalValue,
  startVitalsObservers,
  vitalsStore,
  type VitalName,
} from '@/lib/telemetry/webVitals';
import type { SubscriptionStatus } from '@/lib/realtime/useActivitySubscription';
import { formatActor, formatEventSummary } from './formatEventSummary';
import { isLiveOpsShortcut } from './liveOpsShortcut';

const CONSOLE_HEIGHT = 320;
export const DOCKBAR_HEIGHT = 40;
const SESSION_OPEN_KEY = 'super-ops-console-open';
const VITAL_ORDER: VitalName[] = ['LCP', 'INP', 'CLS'];

function useLatencySnapshot(): LatencySnapshot {
  return useSyncExternalStore(
    latencyStore.subscribe,
    latencyStore.getSnapshot,
    latencyStore.getSnapshot,
  );
}

function useEventsTail() {
  return useSyncExternalStore(
    eventsTailStore.subscribe,
    eventsTailStore.getSnapshot,
    eventsTailStore.getSnapshot,
  );
}

function useVitalsSnapshot() {
  return useSyncExternalStore(
    vitalsStore.subscribe,
    vitalsStore.getSnapshot,
    vitalsStore.getSnapshot,
  );
}

function formatMs(ms: number): string {
  if (ms < 1) return '<1 ms';
  if (ms < 10) return `${ms.toFixed(1)} ms`;
  return `${Math.round(ms)} ms`;
}

function readStoredOpen(): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  try {
    return sessionStorage.getItem(SESSION_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredOpen(open: boolean): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(SESSION_OPEN_KEY, open ? '1' : '0');
  } catch {
    // ignore
  }
}

type SubscriptionSummary = {
  status: SubscriptionStatus;
  role: 'leader' | 'follower' | null;
  lastEventAt: number | null;
  eventsReceived: number;
  reconnectCount?: number;
};

type Props = {
  subscription: SubscriptionSummary;
};

type TabKey = 'sse' | 'latency' | 'vitals' | 'events';

const TAB_ORDER: readonly TabKey[] = ['sse', 'latency', 'vitals', 'events'];

export function LiveOpsConsole({ subscription }: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TabKey>('sse');

  useEffect(() => {
    setOpen(readStoredOpen());
  }, []);

  useEffect(() => {
    writeStoredOpen(open);
  }, [open]);

  useEffect(() => {
    void startVitalsObservers();
  }, []);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!isLiveOpsShortcut(event)) return;
      event.preventDefault();
      setOpen((prev) => !prev);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const toggle = useCallback(() => setOpen((prev) => !prev), []);

  return (
    <>
      <DockBar onOpen={toggle} isOpen={open} eventsReceived={subscription.eventsReceived} />
      <Drawer
        anchor="bottom"
        open={open}
        onClose={toggle}
        variant="persistent"
        PaperProps={{
          sx: {
            height: CONSOLE_HEIGHT,
            bottom: DOCKBAR_HEIGHT,
            borderTop: '1px solid rgba(15, 23, 42, 0.08)',
            boxShadow: '0 -8px 24px rgba(15, 23, 42, 0.12)',
            bgcolor: '#0b1120',
            color: '#e2e8f0',
          },
          'data-testid': 'live-ops-console',
        }}
        hideBackdrop
        ModalProps={{ keepMounted: true }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            px: 2,
            py: 1,
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
            gap: 2,
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#f8fafc' }}>
            Live Ops Console
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(148, 163, 184, 0.85)' }}>
            Cmd+Shift+D to toggle
          </Typography>
          <Box sx={{ flex: 1 }} />
          <IconButton
            size="small"
            onClick={toggle}
            aria-label="Close live ops console"
            sx={{ color: 'rgba(226, 232, 240, 0.85)' }}
          >
            <Box component="span" sx={{ fontSize: 18, lineHeight: 1 }}>
              {'\u00d7'}
            </Box>
          </IconButton>
        </Box>

        <Tabs
          value={tab}
          onChange={(_, v: TabKey) => setTab(v)}
          textColor="inherit"
          indicatorColor="primary"
          sx={{
            minHeight: 36,
            px: 1,
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
            '& .MuiTab-root': {
              minHeight: 36,
              color: 'rgba(203, 213, 225, 0.78)',
              fontSize: 12,
              fontWeight: 600,
              textTransform: 'none',
            },
            '& .Mui-selected': { color: '#f8fafc' },
          }}
        >
          <Tab value="sse" label="SSE" data-testid="live-ops-tab-sse" />
          <Tab value="latency" label="Latency" data-testid="live-ops-tab-latency" />
          <Tab value="vitals" label="Web Vitals" data-testid="live-ops-tab-vitals" />
          <Tab value="events" label="Events" data-testid="live-ops-tab-events" />
        </Tabs>

        <Box sx={{ flex: 1, overflow: 'auto', px: 2, py: 1.5 }}>
          {tab === 'sse' && <SsePanel subscription={subscription} />}
          {tab === 'latency' && <LatencyPanel />}
          {tab === 'vitals' && <VitalsPanel />}
          {tab === 'events' && <EventsPanel />}
        </Box>
      </Drawer>
    </>
  );
}

function DockBar({
  onOpen,
  isOpen,
  eventsReceived,
}: {
  onOpen: () => void;
  isOpen: boolean;
  eventsReceived: number;
}) {
  return (
    <Box
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1201,
        height: DOCKBAR_HEIGHT,
        bgcolor: '#0b1120',
        color: '#e2e8f0',
        display: 'flex',
        alignItems: 'center',
        px: 2,
        gap: 1.5,
        borderTop: '1px solid rgba(148, 163, 184, 0.18)',
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: 600,
        userSelect: 'none',
      }}
      data-testid="live-ops-dockbar"
      aria-label="Open live ops console"
    >
      <Box
        component="span"
        sx={{
          display: 'inline-block',
          width: 8,
          height: 8,
          borderRadius: '50%',
          bgcolor: '#38bdf8',
          boxShadow: '0 0 0 0 rgba(56, 189, 248, 0.35)',
        }}
      />
      <span>Live Ops</span>
      <Typography
        component="span"
        variant="caption"
        sx={{ color: 'rgba(148, 163, 184, 0.85)', fontWeight: 500 }}
      >
        {eventsReceived} events
      </Typography>
      <Box sx={{ flex: 1 }} />
      <Typography
        component="span"
        variant="caption"
        sx={{ color: 'rgba(148, 163, 184, 0.85)', fontWeight: 500 }}
      >
        {isOpen ? 'Click to collapse' : 'Cmd+Shift+D'}
      </Typography>
    </Box>
  );
}

function SsePanel({ subscription }: { subscription: SubscriptionSummary }) {
  const last = subscription.lastEventAt
    ? new Date(subscription.lastEventAt).toISOString()
    : 'never';
  return (
    <Stat
      rows={[
        { label: 'Status', value: subscription.status },
        { label: 'Role', value: subscription.role ?? 'n/a' },
        { label: 'Events received', value: String(subscription.eventsReceived) },
        { label: 'Last event', value: last },
      ]}
    />
  );
}

function LatencyPanel() {
  const snapshot = useLatencySnapshot();
  const rows = useMemo(() => {
    const entries = new Map<string, LatencySummary | undefined>();
    for (const label of PROCEDURE_LABELS) entries.set(label, snapshot[label]);
    for (const [label, summary] of Object.entries(snapshot)) {
      if (!entries.has(label)) entries.set(label, summary);
    }
    return Array.from(entries.entries()).map(([label, summary]) => ({ label, summary }));
  }, [snapshot]);

  const maxP99 = useMemo(() => {
    let max = 1;
    for (const { summary } of rows) {
      if (summary && summary.p99 > max) max = summary.p99;
    }
    return max;
  }, [rows]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      {rows.map(({ label, summary }) => (
        <LatencyRow
          key={label}
          label={label}
          summary={summary}
          maxP99={maxP99}
        />
      ))}
    </Box>
  );
}

function LatencyRow({
  label,
  summary,
  maxP99,
}: {
  label: string;
  summary: LatencySummary | undefined;
  maxP99: number;
}) {
  const hasData = summary !== undefined && summary.n > 0;
  const p50Width = hasData ? Math.max((summary.p50 / maxP99) * 100, 2) : 0;
  const p95Width = hasData ? Math.max((summary.p95 / maxP99) * 100, 4) : 0;
  const p99Width = hasData ? Math.max((summary.p99 / maxP99) * 100, 6) : 0;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography
          variant="caption"
          sx={{
            color: 'rgba(226, 232, 240, 0.92)',
            flex: '0 0 200px',
            fontFamily: 'ui-monospace, SFMono-Regular, monospace',
            fontSize: 11,
          }}
        >
          {label}
        </Typography>
        <Typography
          variant="caption"
          sx={{
            color: 'rgba(148, 163, 184, 0.9)',
            fontVariantNumeric: 'tabular-nums',
            fontSize: 11,
            minWidth: 260,
          }}
          data-testid={`latency-row-${label}`}
        >
          {hasData
            ? summary.n < 5
              ? `n=${summary.n}  last ${formatMs(summary.last ?? 0)}`
              : `n=${summary.n}  p50 ${formatMs(summary.p50)}  p95 ${formatMs(summary.p95)}  p99 ${formatMs(summary.p99)}`
            : 'no samples'}
        </Typography>
      </Box>
      <Box
        sx={{
          position: 'relative',
          height: 6,
          bgcolor: 'rgba(148, 163, 184, 0.12)',
          borderRadius: 999,
          overflow: 'hidden',
        }}
      >
        {hasData && (
          <>
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                width: `${p99Width}%`,
                bgcolor: 'rgba(56, 189, 248, 0.25)',
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                width: `${p95Width}%`,
                bgcolor: 'rgba(56, 189, 248, 0.5)',
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: `${p50Width}%`,
                bgcolor: '#38bdf8',
              }}
            />
          </>
        )}
      </Box>
    </Box>
  );
}

function VitalsPanel() {
  const snapshot = useVitalsSnapshot();
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      {VITAL_ORDER.map((name) => {
        const sample = snapshot[name];
        return (
          <Box
            key={name}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: 1.25,
              py: 1,
              borderRadius: 1.5,
              bgcolor: 'rgba(148, 163, 184, 0.08)',
            }}
          >
            <Typography
              variant="caption"
              sx={{
                fontFamily: 'ui-monospace, monospace',
                fontWeight: 700,
                color: '#f8fafc',
                minWidth: 48,
              }}
            >
              {name}
            </Typography>
            {sample ? (
              <>
                <Typography
                  variant="caption"
                  sx={{
                    color: colorForRating(sample.rating),
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    minWidth: 110,
                  }}
                >
                  {formatVitalValue(name, sample.value)}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ color: 'rgba(148, 163, 184, 0.9)' }}
                >
                  {sample.rating}
                </Typography>
              </>
            ) : (
              <Typography variant="caption" sx={{ color: 'rgba(148, 163, 184, 0.85)' }}>
                awaiting sample
              </Typography>
            )}
          </Box>
        );
      })}
      <Typography
        variant="caption"
        sx={{ color: 'rgba(148, 163, 184, 0.85)', mt: 0.5 }}
      >
        Thresholds follow web.dev defaults: LCP 2.5s/4s, INP 200ms/500ms, CLS 0.1/0.25.
      </Typography>
    </Box>
  );
}

function EventsPanel() {
  const tail = useEventsTail();
  if (tail.length === 0) {
    return (
      <Typography variant="caption" sx={{ color: 'rgba(148, 163, 184, 0.85)' }}>
        No events received yet. Fire a partner webhook or mutation to see the tail fill.
      </Typography>
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      {tail.map((event) => (
        <Box
          key={event.seq}
          sx={{
            display: 'flex',
            alignItems: 'baseline',
            gap: 1,
            py: 0.5,
            fontFamily: 'ui-monospace, monospace',
            fontSize: 11,
            borderBottom: '1px dashed rgba(148, 163, 184, 0.15)',
          }}
        >
          <Box
            component="span"
            sx={{
              color: 'rgba(148, 163, 184, 0.8)',
              minWidth: 44,
              textAlign: 'right',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            #{event.seq}
          </Box>
          <Box
            component="span"
            sx={{
              color: '#38bdf8',
              minWidth: 170,
            }}
          >
            {event.kind}
          </Box>
          <Box
            component="span"
            sx={{ color: 'rgba(203, 213, 225, 0.9)', flex: 1 }}
          >
            {formatEventSummary(event)}
          </Box>
          <Box
            component="span"
            sx={{ color: 'rgba(148, 163, 184, 0.75)' }}
          >
            {formatActor(event.actor)}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

function Stat({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      {rows.map(({ label, value }) => (
        <Box
          key={label}
          sx={{ display: 'flex', gap: 1.5, fontSize: 12 }}
          data-testid={`ops-stat-${label.toLowerCase().replace(/\s+/g, '-')}`}
        >
          <Typography
            variant="caption"
            sx={{
              color: 'rgba(148, 163, 184, 0.9)',
              minWidth: 140,
              fontSize: 11,
            }}
          >
            {label}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              color: '#f8fafc',
              fontFamily: 'ui-monospace, monospace',
              fontSize: 11,
            }}
          >
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export { TAB_ORDER };

// Margin to clear the always-visible Live Ops dockbar so other fixed-position
// floating controls (e.g. PartnerSimulator) sit above it.
export const FLOATING_BOTTOM_OFFSET = DOCKBAR_HEIGHT + 16;
