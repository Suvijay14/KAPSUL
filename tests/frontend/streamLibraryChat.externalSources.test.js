import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { streamLibraryChat } from '../../src/kapsul/chat-mvp/api.js';

describe('streamLibraryChat external_sources_used SSE', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => {
      const body = [
        'data: {"external_sources_used":{"sources_used":["eurostat","worldbank"],"fetched":true}}\n\n',
        'data: {"token":"Growth"}\n\n',
        'data: [DONE]\n\n',
      ].join('');
      return Promise.resolve({
        ok: true,
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(body));
            controller.close();
          },
        }),
        headers: { get: () => 'text/event-stream' },
      });
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls onExternalSources when SSE includes external_sources_used', async () => {
    const onExternalSources = vi.fn();
    const onDone = vi.fn();

    streamLibraryChat('sess-1', 'GDP?', [], {
      onToken: () => {},
      onDone,
      onExternalSources,
    }, ['eurostat', 'worldbank']);

    await vi.waitFor(() => expect(onDone).toHaveBeenCalled());

    expect(onExternalSources).toHaveBeenCalledWith({
      sources_used: ['eurostat', 'worldbank'],
      fetched: true,
    });
  });

  it('sends enabled_sources in POST body when toggles are on', async () => {
    const fetchCalls = [];
    vi.stubGlobal('fetch', vi.fn((url, options) => {
      fetchCalls.push({ url, options });
      return Promise.resolve({
        ok: true,
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
            controller.close();
          },
        }),
        headers: { get: () => 'text/event-stream' },
      });
    }));

    streamLibraryChat('sess-1', 'hello', [], {
      onToken: () => {},
      onDone: () => {},
    }, ['eurostat']);

    await Promise.resolve();
    const body = JSON.parse(fetchCalls[0].options.body);
    expect(body.enabled_sources).toEqual(['eurostat']);
    expect(fetchCalls[0].url).toContain('data_sources=eurostat');
  });
});
