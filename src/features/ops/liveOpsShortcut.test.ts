import { describe, expect, it } from 'vitest';
import { isLiveOpsShortcut } from './liveOpsShortcut';

function fakeEvent(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent('keydown', init);
}

describe('isLiveOpsShortcut', () => {
  it('matches Cmd+Shift+D', () => {
    expect(isLiveOpsShortcut(fakeEvent({ metaKey: true, shiftKey: true, key: 'D' }))).toBe(true);
  });

  it('matches Ctrl+Shift+D', () => {
    expect(isLiveOpsShortcut(fakeEvent({ ctrlKey: true, shiftKey: true, key: 'd' }))).toBe(true);
  });

  it('ignores plain D', () => {
    expect(isLiveOpsShortcut(fakeEvent({ key: 'D' }))).toBe(false);
  });

  it('ignores Cmd+D (no shift)', () => {
    expect(isLiveOpsShortcut(fakeEvent({ metaKey: true, key: 'D' }))).toBe(false);
  });

  it('ignores Cmd+Shift+X', () => {
    expect(isLiveOpsShortcut(fakeEvent({ metaKey: true, shiftKey: true, key: 'X' }))).toBe(false);
  });

  it('ignores Cmd+Ctrl+Shift+D (both modifiers)', () => {
    expect(
      isLiveOpsShortcut(fakeEvent({ metaKey: true, ctrlKey: true, shiftKey: true, key: 'D' })),
    ).toBe(false);
  });
});
