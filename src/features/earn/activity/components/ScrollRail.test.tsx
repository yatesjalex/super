import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithTheme } from '@/test/renderWithTheme';
import { ScrollRail } from './ScrollRail';

describe('ScrollRail', () => {
  it('renders every child in order', () => {
    renderWithTheme(
      <ScrollRail>
        <div data-testid="item">one</div>
        <div data-testid="item">two</div>
        <div data-testid="item">three</div>
      </ScrollRail>,
    );
    const items = screen.getAllByTestId('item');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('one');
    expect(items[2]).toHaveTextContent('three');
  });

  it('does not render scroll arrows when content fits (jsdom has zero dimensions)', () => {
    renderWithTheme(
      <ScrollRail>
        <div>only</div>
      </ScrollRail>,
    );
    expect(screen.queryByRole('button', { name: /scroll left/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /scroll right/i })).not.toBeInTheDocument();
  });
});
