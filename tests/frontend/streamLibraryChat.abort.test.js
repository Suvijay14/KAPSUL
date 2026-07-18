import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { streamLibraryChat } from '../../src/kapsul/chat-mvp/api.js';

describe('streamLibraryChat abort', () => {
  let fetchCalls;

  beforeEach(() => {
    fetchCalls = [];
    vi.stubGlobal('fetch', vi.fn((url, options) => {
      fetchCalls.push({ url, options });
      let readCount = 0;
      const stream = new ReadableStream({
        pull(controller) {
          readCount += 1;
          if (readCount === 1) {
            controller.enqueue(new TextEncoder().encode('data: {"token":"hi"}\n\n'));
            return;
          }
          return new Promise(() => {});
        },
      });
      return Promise.resolve({
        ok: true,
        body: stream,
        headers: { get: () => 'text/event-stream' },
      });
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('aborts the underlying fetch when abort() is called', async () => {
    const onError = vi.fn();
    const handle = streamLibraryChat('sess-1', 'hello', [], {
      onToken: () => {},
      onDone: () => {},
      onError,
    });

    await Promise.resolve();
    expect(fetchCalls).toHaveLength(1);
    const signal = fetchCalls[0].options.signal;
    expect(signal.aborted).toBe(false);

    handle.abort();
    expect(signal.aborted).toBe(true);
    expect(onError).not.toHaveBeenCalled();
  });

  it('includes lang in POST body', async () => {
    streamLibraryChat('sess-1', 'hello', [], {
      onToken: () => {},
      onDone: () => {},
    }, [], 'explication', {}, 'en');

    await Promise.resolve();
    const body = JSON.parse(fetchCalls[0].options.body);
    expect(body.lang).toBe('en');
  });
});
