import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { makeOffer } from '@/test/makeOffer';
import { ActivitySection } from './ActivitySection';
import type { PositionedOffer } from '../hooks/useActivityOfferPlacements';
import type { ActivityOffer } from '../lib/types';

function makeInProgress(overrides: Partial<ActivityOffer> = {}): PositionedOffer {
  return {
    offer: makeOffer(overrides),
    bucket: 'in_progress',
    status: 'in_progress',
  };
}

describe('ActivitySection', () => {
  it('renders nothing when offers is empty — an empty section is pure chrome', () => {
    const { container } = renderWithTheme(
      <ActivitySection
        title="In Progress"
        offers={[]}
        accentStatus="in_progress"
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders the title as an h2 with the offer count badge', () => {
    renderWithTheme(
      <ActivitySection
        title="In Progress"
        offers={[
          makeInProgress({ id: 'o-1', title: 'Alpha' }),
          makeInProgress({ id: 'o-2', title: 'Beta' }),
        ]}
        accentStatus="in_progress"
      />,
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'In Progress' }),
    ).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('renders one OfferActivityCard per offer', () => {
    renderWithTheme(
      <ActivitySection
        title="In Progress"
        offers={[
          makeInProgress({ id: 'o-1', title: 'Alpha' }),
          makeInProgress({ id: 'o-2', title: 'Beta' }),
        ]}
        accentStatus="in_progress"
      />,
    );
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Beta')).toBeInTheDocument();
  });

  it('forwards onCardClick to the rendered card with the underlying offer', async () => {
    const user = userEvent.setup();
    const onCardClick = vi.fn();
    const offer = makeOffer({ id: 'o-1', title: 'Alpha' });
    renderWithTheme(
      <ActivitySection
        title="In Progress"
        offers={[{ offer, bucket: 'in_progress', status: 'in_progress' }]}
        accentStatus="in_progress"
        onCardClick={onCardClick}
      />,
    );
    await user.click(screen.getByRole('button', { name: /in progress/i }));
    expect(onCardClick).toHaveBeenCalledWith(offer);
  });
});
