import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { NeedsAttentionStrip } from './NeedsAttentionStrip';

describe('NeedsAttentionStrip', () => {
  it('renders nothing when count is zero', () => {
    const { container } = renderWithTheme(<NeedsAttentionStrip count={0} />);
    expect(container.firstChild).toBeNull();
  });

  it('uses singular copy for count=1', () => {
    renderWithTheme(<NeedsAttentionStrip count={1} />);
    expect(screen.getByText(/1 offer needs your attention/)).toBeInTheDocument();
  });

  it('uses plural copy for count>1', () => {
    renderWithTheme(<NeedsAttentionStrip count={3} />);
    expect(screen.getByText(/3 offers need your attention/)).toBeInTheDocument();
  });

  it('fires onReview when Review is clicked', async () => {
    const user = userEvent.setup();
    const onReview = vi.fn();
    renderWithTheme(<NeedsAttentionStrip count={2} onReview={onReview} />);
    await user.click(screen.getByRole('button', { name: /review/i }));
    expect(onReview).toHaveBeenCalled();
  });
});
