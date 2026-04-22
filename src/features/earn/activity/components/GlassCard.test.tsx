import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithTheme } from '@/test/renderWithTheme';
import { GlassCard } from './GlassCard';

describe('GlassCard', () => {
  it('renders children', () => {
    renderWithTheme(<GlassCard>hello</GlassCard>);
    expect(screen.getByText('hello')).toBeInTheDocument();
  });

  it('is non-interactive when no onClick is provided — no button role, no tabIndex', () => {
    const { container } = renderWithTheme(<GlassCard>hello</GlassCard>);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(container.firstChild).not.toHaveAttribute('tabindex');
  });

  it('exposes role="button" with the provided ariaLabel when onClick is set', () => {
    renderWithTheme(
      <GlassCard onClick={() => {}} ariaLabel="Open offer">
        hello
      </GlassCard>,
    );
    expect(screen.getByRole('button', { name: 'Open offer' })).toBeInTheDocument();
  });

  it('fires onClick when clicked', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithTheme(
      <GlassCard onClick={onClick} ariaLabel="Open offer">
        hello
      </GlassCard>,
    );
    await user.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('activates on Enter so keyboard users can open the card', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithTheme(
      <GlassCard onClick={onClick} ariaLabel="Open offer">
        hello
      </GlassCard>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('activates on Space so keyboard users can open the card', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithTheme(
      <GlassCard onClick={onClick} ariaLabel="Open offer">
        hello
      </GlassCard>,
    );
    await user.tab();
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('ignores other keys so typing does not accidentally open the card', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithTheme(
      <GlassCard onClick={onClick} ariaLabel="Open offer">
        hello
      </GlassCard>,
    );
    await user.tab();
    await user.keyboard('x');
    expect(onClick).not.toHaveBeenCalled();
  });
});
