import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { ProgressRing } from './ProgressRing';

describe('ProgressRing', () => {
  it('renders the "Earned" caption', () => {
    renderWithTheme(<ProgressRing percent={42} duration={50} />);
    expect(screen.getByText('Earned')).toBeInTheDocument();
  });

  it('is decorative (aria-hidden) — the percent is surfaced via stat rows elsewhere', () => {
    const { container } = renderWithTheme(
      <ProgressRing percent={42} duration={50} />,
    );
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('animates up to the target percent on mount', async () => {
    renderWithTheme(<ProgressRing percent={42} duration={50} />);
    await waitFor(() => expect(screen.getByText('42%')).toBeInTheDocument());
  });

  it('clamps percent values above 100 so the ring never shows >100%', async () => {
    renderWithTheme(<ProgressRing percent={150} duration={50} />);
    await waitFor(() => expect(screen.getByText('100%')).toBeInTheDocument());
  });

  it('clamps negative percent values to 0', async () => {
    renderWithTheme(<ProgressRing percent={-20} duration={50} />);
    await waitFor(() => expect(screen.getByText('0%')).toBeInTheDocument());
  });
});
