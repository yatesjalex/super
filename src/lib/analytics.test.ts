import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { track } from './analytics';

describe('track', () => {
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
  });

  it('logs event name and props with the [track] prefix', () => {
    track('my_activity_viewed', { a: 1 });
    expect(logSpy).toHaveBeenCalledWith('[track]', 'my_activity_viewed', { a: 1 });
  });

  it('defaults props to an empty object', () => {
    track('my_activity_refresh_clicked');
    expect(logSpy).toHaveBeenCalledWith('[track]', 'my_activity_refresh_clicked', {});
  });
});
