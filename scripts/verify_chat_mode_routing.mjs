#!/usr/bin/env node
/**
 * Post-deploy smoke: library structured mode endpoints + routing helpers.
 * Usage: KAPSUL_TOKEN=... node scripts/verify_chat_mode_routing.mjs
 */
import {
  createStructuredAssistantMessage,
  normalizeModeRoute,
  resolveStructuredTemplate,
  toLibraryStreamMode,
} from '../src/kapsul/chat-mvp/structuredMessages.js';

const API = process.env.KAPSUL_API_BASE || 'https://kapsul.onrender.com';
const TOKEN = process.env.KAPSUL_TOKEN || '';

const MODES = [
  { ui: 'explain', api: 'explication', stream: true },
  { ui: 'socratic', api: 'socratique', path: 'socratic' },
  { ui: 'practice', api: 'entrainement', path: 'practice' },
  { ui: 'check', api: 'verification', path: 'verify' },
  { ui: 'recall', api: 'revision', path: 'revision' },
];

function log(title, detail) {
  console.log(`\n=== ${title} ===`);
  if (detail) console.log(typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2));
}

async function main() {
  log('routing helpers (client)');
  for (const m of MODES) {
    console.log(`${m.ui} → route=${normalizeModeRoute(m.api)} stream=${toLibraryStreamMode(m.api)}`);
  }

  const dual = { role: 'assistant', socraticData: {}, practiceData: {} };
  console.log(`dual-payload template=${resolveStructuredTemplate(dual)} (expect null)`);

  const practiceMsg = createStructuredAssistantMessage('practiceData', { context: 'test' });
  console.log(`practice msg template=${resolveStructuredTemplate(practiceMsg)} keys=${Object.keys(practiceMsg).join(',')}`);

  if (!TOKEN) {
    log('skip live API', 'Set KAPSUL_TOKEN for session-backed endpoint checks');
    return;
  }

  const headers = {
    Authorization: `Bearer ${TOKEN}`,
    'Content-Type': 'application/json',
  };

  const start = await fetch(`${API}/api/library/sessions/start`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ document_ids: [] }),
  });
  if (!start.ok) {
    log('session start failed', `${start.status} ${await start.text()}`);
    return;
  }
  const { session_id: sid } = await start.json();
  log('session', sid);

  const concept = 'parité des taux d\'intérêt';

  for (const m of MODES.filter((x) => x.path)) {
    const res = await fetch(`${API}/api/${m.path}/${sid}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message: `Entraîne-moi sur ${concept}`,
        ...(m.path === 'verify' ? { lang: 'fr' } : {}),
      }),
    });
    const body = await res.json().catch(() => ({}));
    log(`${m.ui} /api/${m.path}`, {
      status: res.status,
      keys: Object.keys(body || {}),
      sample: m.path === 'socratic'
        ? { questionNumber: body.questionNumber, question: (body.question || '').slice(0, 80) }
        : m.path === 'practice'
          ? { context: (body.context || '').slice(0, 80), questions: body.questions?.length }
          : m.path === 'verify'
            ? { questions: body.questions?.length }
            : { cards: body.cards?.length },
    });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
