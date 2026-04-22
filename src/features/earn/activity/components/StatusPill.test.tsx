import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { StatusPill } from './StatusPill';
import type { ActivityStatus } from '../lib/deriveActivityStatus';

const cases: Array<[ActivityStatus, string]> = [
  ['tracking', 'Tracking'],
  ['in_progress', 'In progress'],
  ['rewarded', 'Rewarded'],
  ['needs_attention', 'Needs attention'],
];

describe('StatusPill', () => {
  it.each(cases)('renders the %s label', (status, label) => {
    renderWithTheme(<StatusPill status={status} />);
    expect(screen.getByRole('status')).toHaveTextContent(label);
  });
});
