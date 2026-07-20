# Audit: Chat cold-start loading regression (2026-07-20)

**Date:** 2026-07-20  
**Type:** Diagnosis + targeted fixes (performance / loading states only)  
**Out of scope:** Mode routing, PostResponseActions, language toggle, learning path stepper, onboarding

---

## Symptoms reported (live, 4 screenshots)

1. Fresh chat first message → **completely blank screen** (no user echo, no thinking bubble)
2. After ~30–60 s → "Generating…" with plain dots, no partial tokens
3. Stuck on "Generating…" for another 30–60 s
4. Answer appears but streams in **chunky bursts**
5. Sidebar chat list stuck on **"Loading…"**
6. Mastery shows **"No activity yet"** while orchestrator shows real learning plan on same page

---

## Executive summary

| Root cause | Severity | Fix applied |
|------------|----------|-------------|
| `useLibraryChat` wipes messages when `sessionId` is first minted (`hydrate=false`) | **P0 — blank screen** | Yes |
| Render cold start amplifies all awaits (`ensureSession`, `listLibrarySessions`, stream setup) | **P0 — 30–60 s delays** | Partial (cron corrected; GH Actions already warm) |
| No thinking bubble during `ensureSession` + classifier awaits | **P1 — dead UI** | Yes |
| Sidebar eternal "Loading…" during long cold fetch | **P1** | Yes (progressive hints + retry) |
| Mastery `null` token race → honest empty UI | **P2** | Yes |
| SSE headers / frontend rAF batching | Already OK | No change needed |
| Chunky streaming during cold start | **Expected** under load + long pre-stream setup | Timing logs added |

---

## Step 1 — Did cold-start fixes land?

| Check | Finding |
|-------|---------|
| `vercel.json` cron | **Present** but was `0 8 * * *` (once daily) — insufficient for 15 min Render spin-down. **Fixed → `*/10 * * * *`**. Note: Vercel Hobby may only honor daily crons; Pro required for 10 min. |
| `api/ping.js` | **Present** — pings `https://kapsul.onrender.com/api/health`, 60 s upstream timeout |
| GitHub Actions | **`.github/workflows/keep-alive.yml`** — `*/10 * * * *` curl to `/api/health` (primary keep-alive) |
| Vercel dashboard logs | Not verifiable from repo — Suvijay should confirm `/api/ping` hits in Vercel → Logs after deploy |

**Verdict:** Keep-alive **partially landed**. GH Actions every 10 min is the real warm path. Vercel cron was misconfigured (daily). Backend can still cold-start if both miss a window.

---

## Step 2 — Why blank before thinking bubble?

### User bubble order (`StudentLibrary.jsx:668`)

User bubble **was** appended synchronously before any `await`. The audit hypothesis (schedule-intent blocking before echo) was **not** the primary cause for default messages.

### Actual root cause: `useLibraryChat.js:160-162`

```javascript
// BEFORE (bug):
if (!sessionId || !hydrate) {
  setMessages([]);  // ← wipes optimistic bubbles
}
```

**Sequence on first send:**

1. `handleSend` → `setMessages([userBubble])` ✓
2. `ensureSession()` → `setSessionId(sid)` (new DB row)
3. `useLibraryChat` effect fires on `sessionId` change
4. `hydrate === false` → **`setMessages([])`** → blank screen
5. 30–60 s cold-start awaits (`ensureSession`, `classifyModeIntent`, stream connect)
6. Eventually `sendMessage` adds assistant bubble → "Generating…"

**Fix:** Only clear messages when `sessionId` becomes `null`. When `hydrate=false` and `sessionId` is set, return early without wiping.

**Additional fix:** Immediate prep thinking bubble in `handleSend` before `ensureSession`, cleared before `sendMessage`.

Schedule-intent bubble (`StudentLibrary.jsx:701-714`) only runs when `SCHEDULE_KEYWORDS_RE` matches — correct, not involved in default repro.

---

## Step 3 — "Generating…" stuck before streaming

| Area | Finding |
|------|---------|
| Frontend streaming state | `useLibraryChat.js:428-431` sets empty assistant + `streaming=true` only when `sendMessage` runs — **after** session mint + classifier |
| Backend pre-stream work | `server.py:library_chat` — interpretation, cognitive, RAG embed, prompt assembly all run **before** first Mistral token |
| SSE headers | **Already correct:** `Cache-Control: no-cache`, `X-Accel-Buffering: no`, `text/event-stream` at `server.py:4271-4274` |
| "Generating…" + dots | `StudentChatPanel.jsx:191-204` — empty content + `streaming=true`; expected until first token |

**Verdict:** Stuck "Generating…" is mostly **cold start + long pre-stream pipeline**, not missing SSE headers. Added `[lib_chat_timing]` logs for each setup phase + first token.

---

## Step 4 — Chunky streaming

| Check | Finding |
|-------|---------|
| SSE parser (`api.js:956`) | Calls `onToken` per event — no client batching |
| React updates (`useLibraryChat.js:464-471`) | **Already uses `requestAnimationFrame`** batching — one commit per frame |
| Backend generator | Yields per Mistral delta — no extra batching |
| Chunkiness source | Cold Render + long gap before first token + browser paint under load — not a missing rAF fix |

**Verdict:** No frontend batching regression found. Chunkiness is a **symptom of cold start**, not a separate bug.

---

## Step 5 — Sidebar "Loading…" stuck

| Check | Finding |
|-------|---------|
| `listLibrarySessions` timeout | **Landed** — 90 s `AbortController` at `api.js:819` |
| Error handling | `ChatThreadList.jsx` shows reconnect copy on timeout via `withReconnectRetry` |
| Progressive UX | **Missing** — showed eternal "Loading…" for up to 90 s on first attempt |
| Refetch after send | `notifyLibrarySessionsChanged()` at `StudentLibrary.jsx:823` — invalidates cache + reloads |

**Fix:** Progressive hints at 5 s / 15 s / 30 s + Retry button.

**Remaining risk:** If `authLoading` stays true >30 s, sidebar still shows loading — auth cold-start is separate (`AuthContext.jsx` 30 s timeout).

---

## Step 6 — Mastery "No activity yet" inconsistency

| Check | Finding |
|-------|---------|
| Fetch failure | `mergeLearningFetchResult` → `fetch_failed` — sidebar `MasteryPctDisplay` handles this |
| Token race | `useLearningState.jsx:47-53` skipped fetch when no token, left `learningState=null` → **`EMPTY_LEARNING_STATE` (no_data_yet)** → "No activity yet" |
| Orchestrator | Separate endpoint — can succeed while learning state fetch fails or shows empty |
| Dashboard ring | `fetch_failed` had dedicated UI but `ringEmptyLabel` fallback still said "No activity yet" |

**Fixes:**

- No-token skip now merges `fetch_failed` instead of silent empty
- `ringEmptyLabel` uses `learningSourceFetchFailed` when phase is `fetch_failed`

**Remaining:** Orchestrator vs learning-state **split-brain** during partial cold start is architectural — orchestrator can show a plan while mastery ring still reconnects. Not a single-endpoint bug.

---

## Fixes applied (this session)

| Priority | Change | File(s) |
|----------|--------|---------|
| P1 | Vercel cron `*/10 * * * *` | `vercel.json` |
| P2 | Don't wipe optimistic messages on session mint | `useLibraryChat.js` |
| P2 | Prep thinking bubble before cold-start awaits | `StudentLibrary.jsx` |
| P3 | Sidebar progressive loading + retry | `ChatThreadList.jsx` |
| P3 | Mastery fetch_failed on no-token race | `useLearningState.jsx` |
| P3 | Dashboard ring empty label on fetch_failed | `StudentDashboard.jsx` |
| P5 | `[lib_chat_timing]` timestamp logs | `server.py` |
| Test | Preserve messages on session mint | `useLibraryChat.sessionPayload.test.js` |

**Not changed:** SSE headers (already correct), rAF batching (already present), mode routing, onboarding.

---

## Infrastructure flags for Suvijay

1. **Render Starter** — 15 min spin-down is the amplifier. Upgrade to Standard or accept GH Actions + cron warm path.
2. **Vercel cron frequency** — `*/10 * * * *` requires **Pro** plan; Hobby may ignore sub-daily schedules. Confirm in Vercel dashboard; rely on `.github/workflows/keep-alive.yml` until Pro.
3. **Verify keep-alive is firing** — Check GitHub Actions "Keep Render warm" workflow + Vercel `/api/ping` logs after deploy.

---

## Verification checklist (cold-soak)

After deploy, idle 20+ min then:

- [ ] Sidebar loads within 5 s **or** shows "Kapsul is reconnecting…" / Retry (not eternal "Loading…")
- [ ] User bubble appears **instantly** on send
- [ ] Thinking bubble ("Kapsul is thinking…") within 1 s
- [ ] First token ≤10 s cold / ≤3 s warm
- [ ] Sidebar refreshes after first successful send
- [ ] Mastery shows data, stale %, or "Connection interrupted" / Retry — never silent "No activity yet" on fetch failure

---

## Related audits

- [AUDIT_session_cold_start_and_design_2026-07-18.md](./AUDIT_session_cold_start_and_design_2026-07-18.md)
- [AUDIT_schedule_intent_timeout_regression_2026-07-19.md](./AUDIT_schedule_intent_timeout_regression_2026-07-19.md)
- [AUDIT_cold_start_auth_performance_2026-07-18.md](./AUDIT_cold_start_auth_performance_2026-07-18.md)

---

## Verification pass (2026-07-20 follow-up)

### Step 1 — Eight claimed fixes: code verification

| # | Item | Status in codebase |
|---|------|-------------------|
| 1 | `vercel.json` cron `*/10 * * * *` → `/api/ping` | **Applied** (was uncommitted until this pass) |
| 2 | `useLibraryChat.js` — no wipe on session mint | **Applied** — clears only when `sessionId` is null |
| 3 | `StudentLibrary.jsx` prep thinking bubble | **Applied** — before `ensureSession`, cleared before `sendMessage` |
| 4 | `ChatThreadList.jsx` progressive loading | **Applied + aligned** — 5s conversations / 15s reconnecting / 30s still + Retry |
| 5 | `useLearningState.jsx` no-token → fetch_failed | **Applied** — `mergeLearningFetchResult(prev, { ok: false })` |
| 6 | `StudentDashboard.jsx` ringEmptyLabel | **Applied** — `learningSourceFetchFailed` when `fetch_failed` |
| 7 | `server.py` `[lib_chat_timing]` logs | **Applied** — session, interpretation, enrichment, RAG, pre_stream, first_token |
| 8 | Regression test for optimistic bubble preserve | **Applied** — `useLibraryChat.sessionPayload.test.js` |

**Re-applied in this pass:** none of the 8 were missing; all were present but **uncommitted** on `main`.

### Step 2 — Deploy / warming

| Check | Result |
|-------|--------|
| GitHub Actions `keep-alive.yml` | **Green** — last 5 scheduled runs succeeded (~every 10 min) |
| `scripts/verify_warm.sh` | **Added** — `./scripts/verify_warm.sh` → `OK warm: status=200 elapsed=0.564s` (warm probe 2026-07-20) |
| Commit + push | Pending this deploy commit |

### Step 3 — Additional resilience (this pass)

| Item | File(s) |
|------|---------|
| Backend warming probe on mount | `backendWarming.js`, `AuthContext.jsx` |
| "Kapsul is waking up…" in sidebar loading | `ChatThreadList.jsx` + `useBackendWarming.js` |
| Single retry (3s) on 5xx/network for bootstrap | `reconnectErrors.js` `withColdStartRetry`, `api.js`, `AuthContext.jsx` |
| Auto-refresh sidebar + mastery when warming clears | `BACKEND_WARMING_CLEARED` event → `ChatThreadList`, `useLearningState` |

### Step 4 — Cold-soak tests (human-in-the-loop)

**Not run in CI** — backend was warm during verification (`verify_warm.sh` 564 ms). Suvijay should run after 20+ min idle:

1. `./scripts/verify_warm.sh` — expect exit 0 (≤2 s) if warm, exit 2 if cold
2. Open app → sidebar progressive text or load ≤5 s
3. Fresh chat first message → instant user bubble + thinking bubble
4. Warm second message → sub-second UI

### Step 5 — Timing numbers

**Warm backend** (2026-07-20 04:32 UTC, instance already warm):

| Probe | Result |
|-------|--------|
| `GET /api/health` | **564 ms**, HTTP 200 |

**Cold-start `[lib_chat_timing]` breakdown:** Not captured — instance was warm; GH Actions keep-alive firing every 10 min. To capture cold numbers: idle 20+ min, send one chat message, grep Render logs for `[lib_chat_timing]`.

**Render tier recommendation:** With keep-alive succeeding every 10 min and warm health at **564 ms**, upgrade is **not required** unless cold-soak shows `total_ms > 30 s` after idle. Re-test with `./scripts/verify_warm.sh` after forced idle.

---

## Production outage follow-up (2026-07-20)

### Symptom

After deploy of commit `d22400a` (cold-start fix pass), **kapsul-one.vercel.app showed a blank/black screen after login** — no hub, no sidebar, no error boundary.

### Root cause

`LearningStateProvider` (`useLearningState.jsx`) added `const { lang } = useKapsul()` to pass `lang` into `fetchLearningState` / `fetchScheduledReviews`.

In `App.jsx`, provider order is:

```text
AuthProvider → AuthBootstrapGate → DemoModeProvider → LearningStateProvider → KapsulProvider → AppShell
```

`LearningStateProvider` is **outside** `KapsulProvider`, so `useKapsul()` returns `null`. Destructuring `lang` throws:

```text
TypeError: Cannot destructure property 'lang' of 'useKapsul(...)' as it is null.
```

Body background is `#0a0a0f`, so the uncaught error looks like a full black screen.

**Introducing commit:** `d22400a` — not an i18n missing-key issue.

### Mitigation applied

1. **Vercel rollback:** promoted deployment `kapsul-mtefj7hsz` (pre-`d22400a`, ~01:37 UTC) to production.
2. **Code fix:** replace `useKapsul()` with `useAppLanguage()` inside `LearningStateProvider` — i18n is global via `react-i18next` and does not require `KapsulProvider`.
3. **Regression test:** `tests/frontend/appShellSmoke.test.jsx` — asserts `LearningStateProvider` mounts outside `KapsulProvider` without throwing.

### Cold-start fixes preserved

All eight cold-start items from this audit remain intact; only the provider hook source changed (`useAppLanguage` instead of invalid `useKapsul`).
