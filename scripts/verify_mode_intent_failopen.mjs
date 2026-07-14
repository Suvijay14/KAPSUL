#!/usr/bin/env node
/**
 * Simulates classifyModeIntent fail-open paths (timeout, HTTP error, malformed JSON).
 * Run: node scripts/verify_mode_intent_failopen.mjs
 */

const MODE_INTENT_TIMEOUT_MS = 1500;

const NO_SIGNAL = Object.freeze({
  detected_mode: null,
  confidence: null,
  reason: 'classifier_unavailable',
});

async function classifyModeIntentSim(fetchImpl, { timeoutMs = MODE_INTENT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    const res = await fetchImpl({ signal: controller.signal });
    if (!res.ok) {
      return { ...NO_SIGNAL, reason: 'classifier_http_error', elapsedMs: performance.now() - t0 };
    }
    const data = await res.json().catch(() => null);
    if (!data || typeof data !== 'object') {
      return { ...NO_SIGNAL, reason: 'classifier_malformed_json', elapsedMs: performance.now() - t0 };
    }
    return { ...data, elapsedMs: performance.now() - t0 };
  } catch {
    return { ...NO_SIGNAL, reason: 'classifier_timeout_or_network', elapsedMs: performance.now() - t0 };
  } finally {
    clearTimeout(timer);
  }
}

function hungFetch({ signal }) {
  return new Promise((_, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    signal?.addEventListener('abort', () => {
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
}

function sendWouldProceed(intent, currentMode = 'explication') {
  // Chat always proceeds in current mode when no high-confidence switch
  const mode = intent?.detected_mode && intent.confidence === 'high'
    ? intent.detected_mode
    : currentMode;
  return { proceeded: true, apiMode: mode };
}

async function main() {
  console.log('=== FIX 3: Fail-open classifier (timeout=1500ms) ===\n');

  // 1) Hung endpoint — must abort ~1.5s, not block chat
  const hung = await classifyModeIntentSim(hungFetch);
  const hungOk = hung.reason === 'classifier_timeout_or_network'
    && hung.elapsedMs >= 1400
    && hung.elapsedMs < 2500;
  console.log(`${hungOk ? 'PASS' : 'FAIL'} timeout/hung: ${hung.reason} in ${hung.elapsedMs.toFixed(0)}ms`);
  const hungSend = sendWouldProceed(hung, 'explication');
  console.log(`       chat proceeds: apiMode=${hungSend.apiMode} (current tab mode)`);

  // 2) HTTP 500
  const err500 = await classifyModeIntentSim(async () => ({ ok: false, status: 500 }));
  const errOk = err500.reason === 'classifier_http_error' && err500.detected_mode === null;
  console.log(`${errOk ? 'PASS' : 'FAIL'} HTTP 500 → no-signal (${err500.reason})`);

  // 3) Malformed JSON
  const badJson = await classifyModeIntentSim(async () => ({
    ok: true,
    json: async () => { throw new Error('invalid'); },
  }));
  const jsonOk = badJson.reason === 'classifier_malformed_json';
  console.log(`${jsonOk ? 'PASS' : 'FAIL'} malformed JSON → no-signal (${badJson.reason})`);

  // 4) Fast success must not add perceptible delay
  const fast = await classifyModeIntentSim(async () => ({
    ok: true,
    json: async () => ({ detected_mode: null, confidence: null }),
  }));
  const fastOk = fast.elapsedMs < 200;
  console.log(`${fastOk ? 'PASS' : 'FAIL'} fast success: ${fast.elapsedMs.toFixed(1)}ms (no added lag)`);

  const allOk = hungOk && errOk && jsonOk && fastOk;
  console.log(`\n${allOk ? 'PASS' : 'FAIL'} fail-open: classifier never blocks send; timeout=${MODE_INTENT_TIMEOUT_MS}ms`);
  process.exit(allOk ? 0 : 1);
}

main();
