'use client';

import { useCallback, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { FLOATING_BOTTOM_OFFSET } from '@/features/ops/LiveOpsConsole';
import { track } from '@/lib/analytics';
import { useApplyServerEvents } from '@/lib/realtime/useApplyServerEvents';
import type { ActivityEvent } from '@/server/events/types';
import type { PositionedOffer } from '../hooks/useActivityOfferPlacements';
import {
  DEMO_PARTNER_SECRET,
  signPartnerWebhook,
} from './signPartnerWebhook';

export const PARTNER_EVENT_OPTIONS = [
  { value: 'attribution_verified', label: 'Attribution verified' },
  { value: 'milestone_completed', label: 'Milestone completed' },
  { value: 'attribution_failed', label: 'Attribution failed' },
  { value: 'reward_paid', label: 'Reward paid' },
] as const;

export type PartnerEventValue = (typeof PARTNER_EVENT_OPTIONS)[number]['value'];

type FireRecord = {
  id: string;
  at: string;
  offer_id: string;
  offer_title: string;
  event_name: PartnerEventValue;
  outcome: 'ok' | 'duplicate' | 'error';
  detail: string;
};

type Props = {
  offers: readonly PositionedOffer[];
};

function randomIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `evt_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `evt_${Math.random().toString(36).slice(2, 10)}`;
}

export function PartnerSimulator({ offers }: Props) {
  const [open, setOpen] = useState(false);
  const [offerId, setOfferId] = useState<string>('');
  const [eventName, setEventName] = useState<PartnerEventValue>('attribution_verified');
  const [eventId, setEventId] = useState<string>('');
  const [isFiring, setIsFiring] = useState(false);
  const [history, setHistory] = useState<FireRecord[]>([]);
  const applyServerEvents = useApplyServerEvents();

  const selectedOffer = useMemo(
    () => offers.find((positioned) => positioned.offer.id === offerId) ?? null,
    [offers, offerId],
  );

  const offerEvents = selectedOffer?.offer.events ?? [];
  const requiresEventId = eventName === 'milestone_completed';

  const canFire =
    !!offerId &&
    !isFiring &&
    (!requiresEventId || (requiresEventId && eventId !== ''));

  const handleOfferChange = useCallback((value: string) => {
    setOfferId(value);
    setEventId('');
  }, []);

  const handleEventNameChange = useCallback((value: PartnerEventValue) => {
    setEventName(value);
    setEventId('');
  }, []);

  const fire = useCallback(async () => {
    if (!selectedOffer) return;
    setIsFiring(true);
    const idempotencyKey = randomIdempotencyKey();
    const payload = {
      partner_slug: selectedOffer.offer.partner_slug,
      event_name: eventName,
      offer_id: selectedOffer.offer.id,
      ...(requiresEventId && eventId ? { event_id: eventId } : {}),
      idempotency_key: idempotencyKey,
    };
    const body = JSON.stringify(payload);
    const title = selectedOffer.offer.title;

    try {
      const signature = await signPartnerWebhook(body, DEMO_PARTNER_SECRET);
      const response = await fetch('/api/webhooks/partner', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-partner-signature': signature,
        },
        body,
      });
      const json = (await response.json()) as
        | { event_seq: number; duplicate: boolean; events?: ActivityEvent[] }
        | { error: string; reason?: string };

      track('my_activity_partner_webhook_fired', {
        partner_slug: selectedOffer.offer.partner_slug,
        event_name: eventName,
        status: response.status,
      });

      if (response.ok && 'event_seq' in json) {
        if (json.events && json.events.length > 0) {
          applyServerEvents(json.events);
        }
        setHistory((prev) => [
          {
            id: idempotencyKey,
            at: new Date().toISOString(),
            offer_id: selectedOffer.offer.id,
            offer_title: title,
            event_name: eventName,
            outcome: (json.duplicate ? 'duplicate' : 'ok') as FireRecord['outcome'],
            detail: `seq=${json.event_seq}`,
          },
          ...prev,
        ].slice(0, 10));
      } else {
        const err = 'error' in json ? json.error : `http ${response.status}`;
        setHistory((prev) => [
          {
            id: idempotencyKey,
            at: new Date().toISOString(),
            offer_id: selectedOffer.offer.id,
            offer_title: title,
            event_name: eventName,
            outcome: 'error' as const,
            detail: err,
          },
          ...prev,
        ].slice(0, 10));
      }
    } catch (e) {
      setHistory((prev) => [
        {
          id: idempotencyKey,
          at: new Date().toISOString(),
          offer_id: selectedOffer.offer.id,
          offer_title: title,
          event_name: eventName,
          outcome: 'error' as const,
          detail: (e as Error).message,
        },
        ...prev,
      ].slice(0, 10));
    } finally {
      setIsFiring(false);
    }
  }, [applyServerEvents, eventId, eventName, requiresEventId, selectedOffer]);

  if (!open) {
    return (
      <Box
        sx={{
          position: 'fixed',
          right: 16,
          bottom: FLOATING_BOTTOM_OFFSET,
          zIndex: 1200,
        }}
      >
        <Button
          variant="contained"
          size="small"
          onClick={() => setOpen(true)}
          sx={{
            borderRadius: 999,
            textTransform: 'none',
            boxShadow: 3,
            bgcolor: '#111827',
            color: '#fff',
            '&:hover': { bgcolor: '#0b1120' },
          }}
          data-testid="partner-simulator-toggle"
        >
          Partner Simulator
        </Button>
      </Box>
    );
  }

  return (
    <Paper
      elevation={8}
      sx={{
        position: 'fixed',
        right: 16,
        bottom: FLOATING_BOTTOM_OFFSET,
        zIndex: 1200,
        width: 360,
        maxWidth: 'calc(100vw - 32px)',
        p: 2,
        borderRadius: 3,
      }}
      data-testid="partner-simulator-panel"
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Partner Simulator
          </Typography>
          <Chip label="admin" size="small" color="default" variant="outlined" />
        </Box>
        <IconButton
          size="small"
          onClick={() => setOpen(false)}
          aria-label="Close simulator"
        >
          <Box component="span" sx={{ fontSize: 18, lineHeight: 1 }}>
            {'\u00d7'}
          </Box>
        </IconButton>
      </Box>

      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
        POST a signed webhook to <code>/api/webhooks/partner</code>. Same contract a partner would use.
      </Typography>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        <TextField
          select
          size="small"
          label="Offer"
          value={offerId}
          onChange={(e) => handleOfferChange(e.target.value)}
          slotProps={{ htmlInput: { 'data-testid': 'partner-simulator-offer' } }}
        >
          <MenuItem value="">
            <em>Pick an offer</em>
          </MenuItem>
          {offers.map(({ offer }) => (
            <MenuItem key={offer.id} value={offer.id}>
              {offer.title} ({offer.partner_slug})
            </MenuItem>
          ))}
        </TextField>

        <TextField
          select
          size="small"
          label="Event"
          value={eventName}
          onChange={(e) => handleEventNameChange(e.target.value as PartnerEventValue)}
          slotProps={{ htmlInput: { 'data-testid': 'partner-simulator-event' } }}
        >
          {PARTNER_EVENT_OPTIONS.map((opt) => (
            <MenuItem key={opt.value} value={opt.value}>
              {opt.label}
            </MenuItem>
          ))}
        </TextField>

        {requiresEventId && (
          <TextField
            select
            size="small"
            label="Milestone"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            helperText={
              offerEvents.length === 0
                ? 'This offer has no milestone events.'
                : undefined
            }
            disabled={offerEvents.length === 0}
          >
            <MenuItem value="">
              <em>Pick a milestone</em>
            </MenuItem>
            {offerEvents.map((ev) => (
              <MenuItem key={ev.id} value={ev.id}>
                {ev.name} · {ev.payout ?? 'no payout'}
                {ev.is_completed ? ' (done)' : ''}
              </MenuItem>
            ))}
          </TextField>
        )}

        <Button
          variant="contained"
          onClick={fire}
          disabled={!canFire}
          data-testid="partner-simulator-fire"
          sx={{ textTransform: 'none' }}
        >
          {isFiring ? 'Firing\u2026' : 'Fire webhook'}
        </Button>
      </Box>

      {history.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Typography
            variant="overline"
            sx={{ fontSize: 11, fontWeight: 700, color: 'text.secondary', letterSpacing: '0.08em' }}
          >
            Recent
          </Typography>
          <Box sx={{ mt: 0.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            {history.map((record) => (
              <Box
                key={record.id}
                sx={{
                  p: 1,
                  borderRadius: 1.5,
                  bgcolor:
                    record.outcome === 'error'
                      ? 'rgba(220, 38, 38, 0.08)'
                      : record.outcome === 'duplicate'
                        ? 'rgba(148, 163, 184, 0.12)'
                        : 'rgba(22, 163, 74, 0.08)',
                  border: '1px solid',
                  borderColor:
                    record.outcome === 'error'
                      ? 'rgba(220, 38, 38, 0.2)'
                      : 'rgba(148, 163, 184, 0.2)',
                }}
              >
                <Typography variant="caption" sx={{ fontWeight: 600, display: 'block' }}>
                  {record.event_name}{' '}
                  <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                    {' · '}
                    {record.offer_title}
                  </Box>
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary', fontSize: 11, display: 'block' }}
                >
                  {record.outcome} · {record.detail}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Paper>
  );
}
