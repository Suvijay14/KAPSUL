# Audit: Cold-start cascade — auth banners, offline mastery, chat latency, stuck loaders

**Date:** 2026-07-18  
**Scope:** Read-only — interconnected performance + auth reliability (no code changes applied)  
**Symptom cluster (live screenshots):** “Session expired” + “Not signed in” banners while sidebar shows the user’s name; mastery `47% · Offline`; ~2 min chat latency; calendar thinking bubble stuck; “Generating map…” spinning; extended skeleton/loading states.

**Related audits:** [AUDIT_partial_auth_session_2026-07-18.md](./AUDIT_partial_auth_session_2026-07-18.md), [AUDIT_persistent_auth_post_relogin_2026-07-18.md](./AUDIT_persistent_auth_post_relogin_2026-07-18.md)

---

## Executive summary

| Verdict | Detail |
|---------|--------|
| **Primary amplifier** | Render **Starter** web service spins down after ~15 min idle (`render.yaml:7`). First request after sleep commonly takes **30–90+ seconds**. No keep-alive cron exists in repo. |
| **Symptom clustering** | All seven symptoms are **consistent with a cold-start request storm**: many parallel API calls on first load, single instance waking, timeouts and transient DB/auth failures while React state still shows a logged-in user from an earlier successful `/me` or cached UI. |
| **Auth banners ≠ true logout** | Current code **does not** call `clearAuth()` on network timeout (good), but chat/library surfaces **label any HTTP 401 as “session expired / not signed in”** even when the Bearer token is still valid and the failure is transient (`verify_token` → `None` on Supabase flake). |
| **“· Offline” is not browser offline** | Sidebar mastery appends i18n `learningStaleIndicator` (“Offline” / “Hors ligne”) when a **prior successful** learning-state fetch exists and the **latest** fetch failed — not `navigator.onLine`. |
| **Calendar bubble (current code)** | Schedule-intent path has an **8 s timeout** and a **`finally` block** that removes the thinking bubble; stuck bubble on prod likely means **deploy lag** or hang **before** schedule-intent (e.g. `ensureSession` / cold `startLibrarySession`). |
| **Map spinner gap** | `generateMapAfterUpload` POST has **no client timeout**; can spin until browser default while chat response already arrived. |
| **Highest-impact fix (not applied)** | **FIX A** — keep-alive ping to `GET /api/health` every ~10 min (Vercel cron / GH Action / external monitor). |

---

## 1. Cold-start hypothesis — confirmation status

### 1.1 Render deployment tier

| Item | Finding |
|------|---------|
| Blueprint | `render.yaml:4-8` — `type: web`, `name: kapsul-api`, **`plan: starter`** |
| Spin-down behavior | Render Starter (and Free) services **suspend after ~15 minutes** without inbound traffic. Next request triggers cold boot (container start + Python import + DB client init). |
| Frontend proxy | `vercel.json:6-8` rewrites `/api/*` → `https://kapsul.onrender.com/api/$1` |
| Health endpoint | **Exists** — `server.py:1237-1251` `GET /api/health` returns `{ ok, mistral, supabase_configured, library_db, ... }` |

### 1.2 Keep-alive / warming — none deployed

| Mechanism | Present? |
|-----------|----------|
| Vercel cron (`vercel.json`) | **No** cron section |
| GitHub Actions scheduled job | **No** — `.github/workflows/ci.yml` is push/PR only |
| Client wake ping | **Partial** — `pingApi()` in `api-base.js:52-54` fires `GET /api/v1/auth/login` from `StudentLibrary.jsx:189` and `LoginModal.jsx:16`; **not** a scheduled keep-alive and **not** `/api/health` |
| Scripts for manual cold test | `scripts/verify_onboarding_perf.py:144-153`, `scripts/run_cold_verification.py:66-79` — dev/ops tooling only |

### 1.3 Live latency probe (2026-07-18, instance likely warm)

| Probe | Result |
|-------|--------|
| Direct `https://kapsul.onrender.com/api/health` (1st) | HTTP 200 in **~2.8 s** |
| Direct (2nd, immediate) | HTTP 200 in **~0.18 s** |
| True cold-start 60–90 s pattern | **Not reproduced** in this audit window (would require 15+ min idle on Starter). |

**Inference:** The **architecture matches** the cold-start hypothesis; **log correlation on Render** (first request after idle vs warm) is still needed for production confirmation. Existing script `verify_onboarding_perf.py` is the intended probe.

### 1.4 Do symptoms cluster at session start?

| Symptom | Cold-start consistent? | Mechanism |
|---------|------------------------|-----------|
| 2 min chat latency | **Yes** | Sum of queued cold boot + `ensureSession` (60 s cap) + schedule (8 s) + classify (3.5 s) + `streamLibraryChat` (60 s cap) |
| `· Offline` mastery | **Yes** | Prior cached/stale mastery + `fetchLearningState` timeout (30 s) during boot |
| Auth banners with name visible | **Yes (transient 401 / split state)** | `/me` succeeded → `user.full_name` in sidebar; parallel protected calls fail or timeout |
| Stuck loaders | **Yes** | Untimed map generation; `GuidedActionCard` skeleton until 15 s recommend timeout |
| Calendar bubble stuck | **Partial** | Current source clears bubble; prod may differ or hang earlier in pipeline |

---

## 2. Auth calls during cold start

### 2.1 Bootstrap — `GET /api/v1/auth/me`

| Item | Location | Value / behavior |
|------|----------|------------------|
| Caller | `AuthContext.jsx:62-101` | Runs once on mount if `localStorage.kapsul_token` exists |
| Timeout | `AuthContext.jsx:71` | **`fetchJson(..., 30000)` — 30 s** (explicit; overrides `api-base.js` default 90 s) |
| Success | `:74-77` | Sets `user`, `token`, `setApiAuthToken` |
| 401/403 | `:80-95` | **Retry once**, then `clearAuth()` only if retry also 401/403 |
| Network / abort | `:98` | **`catch` empty — token kept**, `user` stays `null` if never succeeded |
| Loading flag | `:99` | `setLoading(false)` in `finally` — **no “Connecting…” UI** at provider level |

**Gap vs FIX B:** Timeout is **30 s**, not 90 s. Cold start can exceed 30 s → bootstrap ends with `loading=false`, `user=null`, token still in storage. Sidebar name requires `user` — so **visible name implies `/me` eventually succeeded** (or demo fallback), not a failed bootstrap.

### 2.2 Chat thread list — `GET /api/library/sessions`

| Item | Location | Value / behavior |
|------|----------|------------------|
| Caller | `ChatThreadList.jsx:29-56` | `load()` after `authLoading === false` |
| Auth gate (local) | `:31-37` | `hasAuth = token \|\| user?.id \|\| getApiAuthToken()` — **improved** vs earlier audit (includes storage fallback) |
| API | `api.js:814-835` | `listLibrarySessions()` → `apiFetch('/api/library/sessions')` |
| Client timeout | `api.js:143-178` | **`timeoutMs` not passed → no AbortController timer** (waits on browser/network stack) |
| 401 handling | `api.js:823-831`, `ChatThreadList.jsx:46-48` | Sets `err.unauthorized = true` → red **“Not signed in — sign in again to see your chats.”** |
| Network error | `ChatThreadList.jsx:50` | Generic **“Could not load”** — not mislabeled as auth |
| Retry | **None** | User must reload or trigger `LIBRARY_SESSIONS_CHANGED` |

**Backend:** `server.py:3699-3705` — missing/invalid token → **401** `"Not authenticated"`. Same `verify_token` as `/me` (`auth.py:184-220`).

**Transient 401 path:** `verify_token` returns `None` if DB unavailable, query throws, or row missing (`auth.py:188-219`). **Indistinguishable from expired token** on the client.

### 2.3 After auth failure — retry behavior

| Failure type | Client behavior |
|--------------|-----------------|
| `/me` network timeout | Token kept; no auto-retry; `user` may stay null |
| `/me` 401/403 | Retry once → `clearAuth()` |
| `listLibrarySessions` 401 | **Permanent `unauthorized` banner** until manual reload/event |
| `listLibrarySessions` timeout/network | Error string, not unauthorized |
| Learning state fail | Stale prior data + **`· Offline`** or retry button |

**No global “reconnecting” coordinator** — each surface fails independently.

### 2.4 “Session expired” banner (chat panel)

Mapped to **any `status === 401`**, not only invalid JWT:

| Trigger | File:line | Message |
|---------|-----------|---------|
| Open thread 401 | `StudentLibrary.jsx:474-478` | “Session expired — sign in again to open this chat.” |
| Prepare session 401 | `StudentLibrary.jsx:539-542` | “… start a chat.” |
| Send message 401 | `StudentLibrary.jsx:644-647` | “… send a message.” |

**While logged in:** `user.full_name` can remain set (`shell.jsx:440-442`) because **`/me` succeeded earlier** in the same tab; a **later** 401 on library routes does **not** clear `user`.

---

## 3. Calendar intent — “Kapsul is checking your calendar…”

| Item | Location | Detail |
|------|----------|--------|
| Label | `StudentLibrary.jsx:675-677` | i18n `scheduleIntentChecking` |
| Timeout constant | `StudentLibrary.jsx:51` | `SCHEDULE_INTENT_TIMEOUT_MS = 8000` |
| API timeout | `api.js:1428-1454` | Passed as `timeoutMs` to `apiFetch` |
| Fail-open on timeout | `StudentLibrary.jsx:691-706` | Sets `scheduleTimedOut = true`, `schedule = null` |
| **Bubble cleanup** | `StudentLibrary.jsx:706-708` | **`finally { filter thinking id }`** — always runs |
| User notice | `StudentLibrary.jsx:738-751` | Optional assistant notice, then continues to classify + send |
| Short-circuit | `StudentLibrary.jsx:711-735` | High-confidence schedule match **returns before chat** (separate product issue; see schedule-intent audit) |

**Stuck bubble analysis (current `main`):**

- Timeout path **should not** leave the bubble — `finally` removes it even on throw.
- Bubble appears **after** `ensureSession` (`StudentLibrary.jsx:661-679`). If user sees bubble **with no other UI**, either:
  1. **`detectScheduleIntent` hung** without abort (unlikely with `timeoutMs: 8000`), or
  2. **Production bundle predates `finally` cleanup**, or
  3. User perception includes **pre-bubble wait** (`ensureSession` / `loadCourseGraph` with no assistant placeholder).

**Cold start interaction:** Schedule intent uses **8 s** timeout; during cold boot the POST may abort → fail-open → chat proceeds (with notice). **Does not explain indefinite stuck** unless abort fails or code path differs on prod.

---

## 4. Knowledge map — “Generating map…” after chat response

### 4.1 Two loading flags

| Flag | Set true | Cleared | Timeout |
|------|----------|---------|---------|
| `mapGenerating` (StudentLibrary) | `loadCourseGraph` `:265`, `triggerMapGeneration` → `onStart` | `loadCourseGraph` `finally` `:295`; `onError` `:254` | **`loadCourseGraph` inherits child fetch timeouts; `generateMapAfterUpload` has none** |
| `loading` (KnowledgeMap.jsx) | `fetchCourseKnowledgeGraph` effect `:946`, session-only `:972` | `finally` `:962`, `:979` | **`fetchCourseKnowledgeGraph` — no `timeoutMs`** (`api.js:1300-1314`) |

### 4.2 Background generation — no timeout

```242:260:src/kapsul/chat-mvp/api.js
export function generateMapAfterUpload(sessionId, { onComplete, onError, onStart } = {}) {
  ...
    apiFetch(`/api/session/${sessionId}/generate-knowledge-map`, { method: 'POST' })
      .then(...)
      .catch((e) => {
        console.log('Map generation started in background', e);
        onError?.(e);
      });
```

- **No `timeoutMs`** on POST — during cold start can hang **minutes**.
- `onError` clears `mapGenerating`, but **KnowledgeMap `loading`** can remain true if `fetchCourseKnowledgeGraph` is still pending.
- UI string **“Generating map…”** — `KnowledgeMap.jsx:729-733` when `loading === true`.

### 4.3 Race after chat completes

Chat stream can finish while `ensureSession` → `loadCourseGraph` → `triggerMapGeneration` chain still runs (`StudentLibrary.jsx:591-592`, `241-255`). User sees answer + spinning map panel — **expected under slow API**, not necessarily a state leak.

---

## 5. “· Offline” mastery label

### 5.1 Where it renders

```25:31:src/kapsul/student/MasteryPctDisplay.jsx
  if (phase === 'displayable' && masteryPct != null) {
    if (size === 'sidebar') {
      return (
        <span style={{ fontSize: 11, fontWeight: 700, color: k.primary }}>
          {masteryPct}%
          {isStale ? ` · ${t.learningStaleIndicator}` : ''}
```

- EN: `common.json` → `"learningStaleIndicator": "Offline"`
- FR: `"learningStaleIndicator": "Hors ligne"`

### 5.2 Condition — stale fetch failure, not network offline

| Step | Location | Logic |
|------|----------|-------|
| Fetch | `useCourseScopedMastery.js:142-147` | `fetchLearningState` with **`LEARNING_EVENT_TIMEOUT_MS = 30000`** (`api.js:9`) |
| Merge | `learningStateFetchPolicy.js:67-86` | On failure with prior displayable mastery → `{ ...previous, source: 'fetch_failed', stale: true }` |
| Display | `masteryDisplayPolicy.js:55-55` | `failed = isFetchFailed && !isStale` — when **stale**, phase stays **`displayable`** with old `masteryPct` |
| UI | `MasteryPctDisplay` + `isStale` prop from `useCourseScopedMastery.js:163-171` | Shows **`47% · Offline`** |

**Meaning:** “Backend unreachable **right now**; showing last known score.” App **continues** background retries via `reload`, SSE hints (`useLearningState.jsx:102-128`), and `kapsul:learning-updated` events — **does not stop trying**.

### 5.3 Fresh failure (no prior data)

`phase === 'fetch_failed'` → retry button (`MasteryPctDisplay.jsx:93-106`), not “Offline” suffix.

---

## 6. Chat latency and skeleton loading

### 6.1 Timeout budget stack (library chat send)

| Stage | Timeout | File |
|-------|---------|------|
| `startLibrarySession` / `prepareLibrarySession` | 60 s | `api.js:7`, `:763`, `:780` |
| `detectScheduleIntent` | 8 s | `StudentLibrary.jsx:51`, `:689` |
| `classifyModeIntent` | 3.5 s default | `api.js:565`, `StudentLibrary.jsx` `SEND_CLASSIFIER_TIMEOUT_MS` |
| `streamLibraryChat` (initial response + stream) | 60 s | `api.js:894` |
| Legacy `streamChat` | 180 s | `api.js:5`, `:328` |

**Worst-case sequential cold path:** 60 + 8 + 3.5 + 60 ≈ **131 s** before user-visible tokens, **before** Render boot queue time → matches **~2 min** reports.

### 6.2 Skeleton / loading surfaces

| Surface | Gate | Cold-start sensitive? |
|---------|------|------------------------|
| `StudentLibrary` full-page | `uiReady` — one `requestAnimationFrame` (`:176-177`) | **No** (instant) |
| Document library | `loadingDocs` until `getStudentLibrary` (45 s cap) | **Yes** |
| `ChatThreadList` | `authLoading \|\| loading` | **Yes** |
| `GuidedActionCard` | Skeleton until `fetchNextActionRecommendation` (15 s cap) | **Yes** |
| `LearningPathStepper` | Skeleton until learning-path fetch (15 s cap) | **Yes** |
| Sidebar mastery | `loading` dots or stale/offline | **Yes** |
| `MasteryStrip` weakness/orchestrator | Separate fetches, no cold coordination | **Yes** |

---

## 7. Root-cause model (single interconnected issue)

```mermaid
flowchart TD
  A[15+ min idle on Render Starter] --> B[Cold boot 30-90s]
  B --> C[Parallel client storm on first load]
  C --> D1[/me 30s timeout or late success]
  C --> D2[learning-state 30s timeout]
  C --> D3[library/sessions slow or 401 on DB flake]
  C --> D4[chat send 60s blocks]
  D1 --> E1[user set but other calls fail]
  D2 --> E2["47% · Offline stale"]
  D3 --> E3["Not signed in banner"]
  D4 --> E4[2 min to first token]
  C --> D5[map POST untimed hang]
  D5 --> E5[Generating map spinner]
  E1 --> F[Session expired banner on any 401]
```

**Key insight:** The UI treats **connectivity / DB flake / cold boot** as **auth loss** in chat surfaces, while sidebar **profile and unauthenticated routes** (`GET /api/library` — no auth, `server.py:3203+`) still look healthy.

---

## 8. Recommended fixes (priority order — not implemented)

### FIX A — Keep backend warm (highest impact, zero UX change)

1. Add scheduled ping every **10 min** to `GET https://kapsul.onrender.com/api/health` (or Vercel proxy `/api/health`).
2. Options: Vercel cron in `vercel.json`, GitHub Actions `schedule:`, or UptimeRobot.
3. Endpoint already exists (`server.py:1237-1251`); no server change required.

### FIX B — Extend auth / bootstrap timeouts for cold starts

| Call | Current | Recommended |
|------|---------|-------------|
| `/api/v1/auth/me` | 30 s (`AuthContext.jsx:71`) | **90 s** or retry loop (10 s interval × 9) |
| `listLibrarySessions` | None | **90 s** + “Reconnecting…” state |
| UX | Spinner ends at 30 s | **“Connecting to Kapsul…”** at app shell while warming |

Align `AuthContext` with `api-base.js:24` (`AUTH_TIMEOUT_MS = 90000`).

### FIX C — Do not treat transient failures as logout

| Change | Detail |
|--------|--------|
| Already partial | `AuthContext.jsx:98` keeps token on network error |
| Still needed | Map **401 only after confirmed invalid token**; treat **408/502/503/504/abort** as reconnect |
| Chat copy | Replace “Session expired” on generic 401 with “Could not reach server — retrying” when `getApiAuthToken()` present |
| Auto-retry | Exponential backoff on `listLibrarySessions` + `/me` when token exists |

**Note:** `verify_token` returning `None` on Supabase errors surfaces as **401** server-side — consider **503** for DB unavailable (`auth.py:188-219`) to let clients distinguish.

### FIX D — Schedule-intent bubble hardening

Current `finally` is correct; add:

- Abort-safe wrapper with max wall-clock **10 s** regardless of fetch stack
- Ensure `handleSend` **always** reaches classify/send after schedule stage (already intended)

Verify prod deploy includes `StudentLibrary.jsx:706-708`.

### FIX E — Knowledge map timeout + error surface

| Call | Action |
|------|--------|
| `generateMapAfterUpload` | Add `timeoutMs: 90000`, clear `mapGenerating` in `finally` |
| `fetchCourseKnowledgeGraph` | Add `timeoutMs: 45000` |
| `KnowledgeMap` `loading` | On timeout → empty state + “Retry” (never infinite spinner) |

### FIX F — Reduce parallel storm on wake

- Serialize bootstrap: health ping → `/me` → then fan-out learning/sessions/map
- Reuse single **“server warming”** gate before `ChatThreadList.load()` and first chat send

---

## 9. Verification plan (post-fix)

1. **Cold soak:** No traffic to Render **20+ min**; open fresh Vercel session.
2. **Expect:** “Connecting…” (not “Session expired” / “Not signed in”) for up to 90 s; then full load.
3. **Mastery:** Never `· Offline` solely due to first slow fetch if retry succeeds; or show “Updating…” instead of “Offline”.
4. **Chat (warm):** First token **< 10 s** (Mistral-bound).
5. **Calendar:** After 8 s slow schedule-intent, bubble clears + normal reply.
6. **Map:** Spinner clears within 90 s or shows retry.
7. **Render logs:** First request after idle **> 30 s**, subsequent **< 2 s** — correlate with fix A deployment.

---

## 10. Code reference index

| Topic | Primary files |
|-------|----------------|
| Render tier | `render.yaml:7` |
| Health | `server.py:1237-1251` |
| Auth bootstrap | `src/kapsul/auth/AuthContext.jsx:62-101` |
| Fetch timeouts | `src/kapsul/api-base.js:24-48` |
| Chat sessions list | `src/kapsul/chat-mvp/ChatThreadList.jsx:29-164`, `api.js:814-835` |
| Session expired copy | `src/kapsul/chat-mvp/StudentLibrary.jsx:474-478,539-542,644-647` |
| Schedule intent | `src/kapsul/chat-mvp/StudentLibrary.jsx:51,665-752` |
| Map generation | `api.js:242-260`, `KnowledgeMap.jsx:943-979` |
| Offline label | `MasteryPctDisplay.jsx:25-31`, `learningStateFetchPolicy.js:76-81`, `i18n/.../common.json` |
| Token verify | `auth.py:184-220`, `server.py:3699-3705`, `4374-4380` |
| Wake ping | `api-base.js:52-54`, `StudentLibrary.jsx:189` |

---

## 11. Out of scope (per request)

No changes to: mode routing, onboarding spec, language toggle, PostResponseActions.
