import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { ComingSoonModal } from './ComingSoonModal';

describe('ComingSoonModal', () => {
  it('is hidden when open=false', () => {
    renderWithTheme(
      <ComingSoonModal open={false} feature="Redeem rewards" onClose={() => {}} />,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('names the feature inline so context is preserved across entry points', () => {
    renderWithTheme(
      <ComingSoonModal open feature="Redeem rewards" onClose={() => {}} />,
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Coming in v2/)).toBeInTheDocument();
    expect(screen.getByText('Redeem rewards')).toBeInTheDocument();
  });

  it('falls back to generic copy when feature is null', () => {
    renderWithTheme(<ComingSoonModal open feature={null} onClose={() => {}} />);
    expect(screen.getByText('This')).toBeInTheDocument();
  });

  it('fires onClose when "Got it" is clicked', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithTheme(
      <ComingSoonModal open feature="For you" onClose={onClose} />,
    );
    await user.click(screen.getByRole('button', { name: /Got it/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
