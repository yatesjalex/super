import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PositionedOffer } from '../hooks/useActivityOfferPlacements';
import { PartnerSimulator } from './PartnerSimulator';

function makeOffer(overrides: Partial<PositionedOffer['offer']> = {}): PositionedOffer {
  const offer = {
    id: 'offer-1',
    title: 'Uber Eats',
    icon_url: '',
    images: { default: null, medium: null, large: null },
    assets: { images: {}, video_url: null, screenshots: [] },
    description: '',
    secondary_description: '',
    additional_information: '',
    detailed_highlights: null,
    supported_platforms: [],
    offer_status: 'pending',
    payout: '18.00',
    requirements: '',
    redirect_url: '',
    categories: [],
    events: [
      {
        id: 'evt-1',
        name: 'Place first order',
        payout: '5.00',
        is_completed: false,
        days_remaining: 7,
        completed_at: null,
        is_expired: false,
        display_order: 0,
        is_side_quest: false,
      },
    ],
    last_completed_at: null,
    started_at: null,
    support_url: null,
    partner_slug: 'adjoe',
    metric_value: null,
    payout_boost_factor: null,
    featured_copy: null,
    user_offer_activity: { status: 'RETRY', created_at: '2026-04-22T12:00:00Z' },
    offer_progress_state: null,
    ...overrides,
  } as PositionedOffer['offer'];
  return { offer, bucket: 'pending', status: 'needs_attention' };
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PartnerSimulator', () => {
  it('renders a collapsed toggle button by default', () => {
    render(<PartnerSimulator offers={[makeOffer()]} />);
    expect(screen.getByTestId('partner-simulator-toggle')).toBeInTheDocument();
    expect(screen.queryByTestId('partner-simulator-panel')).not.toBeInTheDocument();
  });

  it('expands to a full panel when toggle is clicked', () => {
    render(<PartnerSimulator offers={[makeOffer()]} />);
    fireEvent.click(screen.getByTestId('partner-simulator-toggle'));
    expect(screen.getByTestId('partner-simulator-panel')).toBeInTheDocument();
  });

  it('fires POST /api/webhooks/partner with a signed body and records the outcome', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ event_seq: 7, duplicate: false }), {
        status: 202,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const offer = makeOffer();
    render(<PartnerSimulator offers={[offer]} />);
    fireEvent.click(screen.getByTestId('partner-simulator-toggle'));

    const offerSelect = screen.getByTestId('partner-simulator-offer');
    fireEvent.change(offerSelect, { target: { value: offer.offer.id } });

    await act(async () => {
      fireEvent.click(screen.getByTestId('partner-simulator-fire'));
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const call = fetchMock.mock.calls[0];
    expect(call[0]).toBe('/api/webhooks/partner');
    const init = call[1] as RequestInit;
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers['x-partner-signature']).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(headers['content-type']).toBe('application/json');

    const body = JSON.parse(init.body as string);
    expect(body.partner_slug).toBe('adjoe');
    expect(body.event_name).toBe('attribution_verified');
    expect(body.offer_id).toBe(offer.offer.id);
    expect(body.idempotency_key).toMatch(/^evt_/);

    await waitFor(() => expect(screen.getByText(/seq=7/)).toBeInTheDocument());
  });

  it('requires a milestone id when event_name is milestone_completed', () => {
    const offer = makeOffer();
    render(<PartnerSimulator offers={[offer]} />);
    fireEvent.click(screen.getByTestId('partner-simulator-toggle'));
    fireEvent.change(screen.getByTestId('partner-simulator-offer'), {
      target: { value: offer.offer.id },
    });
    fireEvent.change(screen.getByTestId('partner-simulator-event'), {
      target: { value: 'milestone_completed' },
    });
    const fire = screen.getByTestId('partner-simulator-fire') as HTMLButtonElement;
    expect(fire.disabled).toBe(true);
  });
});
