import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  notifyLearningUpdated,
  flushLearningUpdatedForTests,
  cancelPendingLearningUpdated,
} from '../../src/kapsul/learningNotify.js';

describe('notifyLearningUpdated debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    cancelPendingLearningUpdated();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('coalesces rapid calls into one kapsul:learning-updated event', () => {
    const handler = vi.fn();
    window.addEventListener('kapsul:learning-updated', handler);

    notifyLearningUpdated('a');
    notifyLearningUpdated('b');
    notifyLearningUpdated('c');
    expect(handler).not.toHaveBeenCalled();

    vi.advanceTimersByTime(280);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].detail.reason).toBe('c');

    window.removeEventListener('kapsul:learning-updated', handler);
  });

  it('flushLearningUpdatedForTests fires immediately', () => {
    const handler = vi.fn();
    window.addEventListener('kapsul:learning-updated', handler);

    notifyLearningUpdated('pending');
    flushLearningUpdatedForTests();
    expect(handler).toHaveBeenCalledTimes(1);

    window.removeEventListener('kapsul:learning-updated', handler);
  });
});
