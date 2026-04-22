import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { ChipTabs } from './ChipTabs';

describe('ChipTabs', () => {
  it('marks the active chip with aria-selected=true and others with false', () => {
    renderWithTheme(<ChipTabs active="activity" />);
    const activity = screen.getByRole('tab', { name: /my activity/i });
    const forYou = screen.getByRole('tab', { name: /for you/i });
    expect(activity).toHaveAttribute('aria-selected', 'true');
    expect(forYou).toHaveAttribute('aria-selected', 'false');
  });

  it('fires onChange with the chip id when clicked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithTheme(<ChipTabs active="activity" onChange={onChange} />);
    await user.click(screen.getByRole('tab', { name: /offers/i }));
    expect(onChange).toHaveBeenCalledWith('offers');
  });
});
