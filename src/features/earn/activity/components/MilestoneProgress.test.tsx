import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MotionConfig } from 'motion/react';
import muiTheme from '@/theme/muiTheme';
import { MilestoneProgress } from './MilestoneProgress';

function renderWith(ui: React.ReactElement, reducedMotion: 'user' | 'always' = 'user') {
  return render(
    <ThemeProvider theme={muiTheme}>
      <MotionConfig reducedMotion={reducedMotion}>{ui}</MotionConfig>
    </ThemeProvider>,
  );
}

describe('MilestoneProgress', () => {
  it('reports the clamped percentage via aria-valuenow', () => {
    renderWith(<MilestoneProgress percent={42} color="#16a34a" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '42');
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
  });

  it('clamps values above 100 to 100', () => {
    renderWith(<MilestoneProgress percent={150} color="#16a34a" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it('clamps values below 0 to 0', () => {
    renderWith(<MilestoneProgress percent={-10} color="#16a34a" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('falls back to 0 when percent is NaN', () => {
    renderWith(<MilestoneProgress percent={Number.NaN} color="#16a34a" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('emits a 400ms ease-out transition rule for the bar', () => {
    renderWith(<MilestoneProgress percent={50} color="#16a34a" />);
    const allStyles = Array.from(document.querySelectorAll('style'))
      .map((el) => el.textContent ?? '')
      .join('\n');
    expect(allStyles).toMatch(/transform\s*:?\s*400ms\s+cubic-bezier/);
  });

  it('honors a custom aria-label', () => {
    renderWith(
      <MilestoneProgress percent={10} color="#16a34a" ariaLabel="Tracking progress" />,
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-label',
      'Tracking progress',
    );
  });
});
