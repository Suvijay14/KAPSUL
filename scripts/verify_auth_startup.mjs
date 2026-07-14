#!/usr/bin/env node
/**
 * Simulates post-login / post-reload API order with auth token attached.
 * Confirms learning-state + orchestrator return 200 on first attempt (no 401).
 */
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function loadEnv() {
  for (const name of ['.env.local', '.env']) {
    try {
      const raw = readFileSync(resolve(ROOT, name), 'utf8');
      for (const line of raw.split('\n')) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
    } catch { /* optional */ }
  }
}

loadEnv();

const API = (process.env.COLD_TEST_API || process.env.VITE_API_BASE || 'http://127.0.0.1:8000').replace(/\/$/, '');

async function req(label, url, { method = 'GET', headers = {}, body } = {}) {
  const t0 = performance.now();
  const res = await fetch(`${API}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const ms = (performance.now() - t0).toFixed(0);
  let detail = '';
  try {
    const data = await res.clone().json();
    detail = data.detail ? ` — ${JSON.stringify(data.detail).slice(0, 80)}` : '';
  } catch { /* non-json */ }
  const auth = headers.Authorization ? 'Bearer ***' : '(none)';
  console.log(`${label}: ${res.status} in ${ms}ms [Auth: ${auth}]${detail}`);
  return { res, ms: Number(ms) };
}

async function main() {
  const tag = Date.now().toString(36);
  const email = `auth-startup-${tag}@kapsul.test`;
  const password = 'AuthStartup2026!';

  console.log(`API: ${API}\n=== Fresh login sequence ===`);

  const reg = await req('POST register', '/api/v1/auth/register', {
    method: 'POST',
    body: { email, password, full_name: `Auth Startup ${tag}` },
  });
  if (reg.res.status >= 400) process.exit(1);

  const login = await req('POST login', '/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  const loginBody = await login.res.json();
  const token = loginBody.token;
  const userId = loginBody.user_id;
  if (!token) {
    console.error('No token from login');
    process.exit(1);
  }

  console.log('\n=== Simulated reload (auth/me THEN authenticated GETs) ===');
  const authHeaders = { Authorization: `Bearer ${token}` };
  const course = 'finance-internationale';

  const me = await req('GET auth/me', '/api/v1/auth/me', { headers: authHeaders });
  if (me.res.status !== 200) process.exit(1);

  const ls = await req(
    'GET learning-state',
    `/api/v1/learning-state?user_id=${userId}`,
    { headers: authHeaders },
  );
  const orch = await req(
    'GET orchestrator/next-action',
    `/api/v1/orchestrator/next-action?course_id=${course}`,
    { headers: authHeaders },
  );
  const weak = await req(
    'GET weakness',
    `/api/v1/weakness?course_id=${course}&lang=fr`,
    { headers: authHeaders },
  );
  const onboard = await req(
    'GET onboarding-status',
    `/api/v1/students/${userId}/onboarding-status`,
    { headers: authHeaders },
  );

  console.log('\n=== Skip onboarding + re-login ===');
  await req('PATCH onboarding skip', `/api/v1/students/${userId}/onboarding`, {
    method: 'PATCH',
    headers: authHeaders,
    body: { skipped: true },
  });

  const login2 = await req('POST re-login', '/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  const login2Body = await login2.res.json();
  const token2 = login2Body.token;
  const h2 = { Authorization: `Bearer ${token2}` };

  const ls2 = await req(
    'GET learning-state (after re-login)',
    `/api/v1/learning-state?user_id=${userId}`,
    { headers: h2 },
  );
  const ob2 = await req(
    'GET onboarding-status (after re-login)',
    `/api/v1/students/${userId}/onboarding-status`,
    { headers: h2 },
  );
  const ob2Body = await ob2.res.json();

  console.log('\n=== No-token control (expect 401) ===');
  await req('GET learning-state NO AUTH', `/api/v1/learning-state?user_id=${userId}`);

  const allOk = [ls, orch, weak, onboard, ls2, ob2].every((r) => r.res.status === 200);
  const onboardOk = ob2Body.onboarding_completed === true && ob2Body.onboarding_skipped === true;
  console.log(`\nFirst-attempt 200s: ${allOk ? 'PASS' : 'FAIL'}`);
  console.log(`Onboarding skipped persisted: ${onboardOk ? 'PASS' : 'FAIL'}`, ob2Body);
  process.exit(allOk && onboardOk ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
