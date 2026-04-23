import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { ConflictToast } from './ConflictToast';
import {
  __resetOptimisticStore,
  getOptimisticStore,
} from '@/lib/realtime/optimisticStore';
import type { ActivityEvent } from '@/server/events/types';

const OFFER_ID = 'offer-1';

function statusEvent(to: string): ActivityEvent {
  return {
    seq: 5,
    at: '2026-04-22T00:00:00.000Z',
    kind: 'activity_status_changed',
    actor: { kind: 'partner', slug: 'demo' },
    offer_id: OFFER_ID,
    from: 'RETRY',
    to,
    reason: null,
  };
}

function addOfferLookup(title = 'Demo offer') {
  return { offer_id: OFFER_ID, title };
}

describe('ConflictToast', () => {
  beforeEach(() => {
    __resetOptimisticStore();
  });

  it('renders nothing when there are no conflicts', () => {
    const { container } = renderWithTheme(
      <ConflictToast offerLookup={new Map()} />,
    );
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows a toast when a conflict is recorded in the store', async () => {
    const lookup = new Map([[OFFER_ID, { title: 'Uber Eats' }]]);
    renderWithTheme(<ConflictToast offerLookup={lookup} />);

    const store = getOptimisticStore();
    store.add({
      offer_id: OFFER_ID,
      patch: { user_offer_activity_status: 'IN_PROGRESS' },
      mutation_id: 'mut-1',
    });
    store.resolveEvent(statusEvent('COMPLETED'));

    await waitFor(() => {
      expect(screen.getByText(/Uber Eats/)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Use theirs/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Keep my change/ })).toBeInTheDocument();
  });

  it('fires the retry callback on "Keep my change"', async () => {
    const onRetry = vi.fn();
    const store = getOptimisticStore();
    store.add(
      {
        offer_id: OFFER_ID,
        patch: { user_offer_activity_status: 'IN_PROGRESS' },
        mutation_id: 'mut-1',
      },
      { onRetry },
    );
    renderWithTheme(<ConflictToast offerLookup={new Map([[OFFER_ID, { title: 'Uber Eats' }]])} />);
    store.resolveEvent(statusEvent('COMPLETED'));

    await screen.findByText(/Uber Eats/);
    await userEvent.click(screen.getByRole('button', { name: /Keep my change/ }));

    expect(onRetry).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByText(/Uber Eats/)).toBeNull();
    });
  });

  it('discards the optimistic change on "Use theirs"', async () => {
    const onRetry = vi.fn();
    const store = getOptimisticStore();
    store.add(
      {
        offer_id: OFFER_ID,
        patch: { user_offer_activity_status: 'IN_PROGRESS' },
        mutation_id: 'mut-1',
      },
      { onRetry },
    );
    renderWithTheme(<ConflictToast offerLookup={new Map([[OFFER_ID, { title: 'Uber Eats' }]])} />);
    store.resolveEvent(statusEvent('COMPLETED'));

    await screen.findByText(/Uber Eats/);
    await userEvent.click(screen.getByRole('button', { name: /Use theirs/ }));

    expect(onRetry).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.queryByText(/Uber Eats/)).toBeNull();
    });
    expect(store.getEntries()).toHaveLength(0);
  });

  // Suppress unused imports lint
  void render;
  void addOfferLookup;
});
