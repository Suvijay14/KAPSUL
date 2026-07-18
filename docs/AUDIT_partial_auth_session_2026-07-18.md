# Audit: Partial auth failure — chat banner + blank mastery (cross-device)

**Date:** 2026-07-18  
**Scope:** Read-only code trace + auth/session architecture review  
**Symptom context:** Shared test account used on two machines (reporter laptop + Victor). One machine shows persistent partial failure after reload.

---

## Executive summary

Live screenshot evidence points to **partial auth failure**, not a broken shell or layout regression: the app chrome (sidebar nav, AI Chat mode tabs, “Change documents”) renders normally, but the sidebar chat-history rail shows a red **“Not signed in — sign in again to see your chats”** banner that persists across reloads.

Code trace confirms this banner is **chat-specific** and is driven by a **different error path** than Dashboard/Subjects/Calendar mastery fetches. The most likely root causes, in order:

1. **Expired or missing Bearer token** on protected endpoints while unauthenticated routes still succeed (`GET /api/library` has no auth).
2. **Split auth state** — `user` cached from a prior `/me` success (or absent) while `getApiAuthToken()` is empty or rejected on per-request calls.
3. **Not** single-session invalidation on login — backend **adds** tokens on each login; it does **not** revoke prior device tokens.
4. **No refresh-token / silent renewal** — tokens expire after **30 days** with no client-side renewal; stale localStorage tokens fail every protected call until re-login.

CORS, service-worker, and build-staleness checks are **deprioritized** — no service worker in repo; symptom pattern matches token/session semantics, not asset caching.

---

## Additional evidence (2026-07-18)

| Observation | Implication |
|-------------|-------------|
| Red banner: **“Not signed in — sign in again to see your chats”** in sidebar | At least **`GET /api/library/sessions`** (or local “no credentials”) is failing the chat-history path |
| Sidebar nav, AI Chat mode tabs, **“Change documents”** all visible and styled | App shell and **non-auth or previously-loaded UI** still work |
| Persistent across reloads | Not a transient race — points to **stored token state** (invalid/expired/absent) or consistent 401 on protected routes |
| Shared test account on two machines | Rules out “one bad deploy on one laptop” as sole explanation; investigate **per-device token** not account-wide data loss |

---

## Priority investigation order

Investigate in this sequence **before** speculative CORS / service-worker / build-staleness checks.

### P1 — Chat “Not signed in” banner: component, API, HTTP status

| Item | Finding |
|------|---------|
| **Renderer** | `src/kapsul/chat-mvp/ChatThreadList.jsx:147-162` — red `role="alert"` when `unauthorized === true` |
| **i18n** | Hardcoded EN/FR strings (no `common.json` key): `:159-161` |
| **Trigger A (local, no API)** | `ChatThreadList.jsx:30-35` — if `!token && !user?.id` after auth bootstrap → `setUnauthorized(true)` |
| **Trigger B (API 401)** | `ChatThreadList.jsx:44-46` — `listLibrarySessions()` catch: `e?.unauthorized \|\| e?.status === 401` |
| **API call** | `api.js:740-751` → `GET /api/library/sessions` via `apiFetch` + `getAuthHeaders()` |
| **401 flag** | `api.js:747` — `errObj.unauthorized = res.status === 401` only (**403 not mapped** to banner) |
| **Backend** | `server.py:3302-3308` — `get_user_id_from_request` → `verify_token`; missing/invalid → **401** `"Not authenticated"` |
| **403?** | Not produced by this endpoint; would surface as generic `error` string, **not** the “Not signed in” banner |
| **Network error** | Surfaces as `'Could not load'` / `'Impossible de charger'` (`ChatThreadList.jsx:48`) — **not** mislabeled as auth |

**Verdict:** Banner = **401 on `GET /api/library/sessions`** OR **both React `token` and `user.id` absent**. Check Network tab for that request’s status and whether `Authorization: Bearer …` is present.

---

### P2 — Single token at bootstrap vs per-request validation

| Layer | Behavior |
|-------|----------|
| **Storage** | `localStorage.kapsul_token` — `AuthContext.jsx:43,9` |
| **Bootstrap** | Once on mount: `GET /api/v1/auth/me` — `AuthContext.jsx:50-81` |
| **Success** | Sets `user` + `token` + `setApiAuthToken` — `:63-64` |
| **401/403 on /me** | Retry once, then `clearAuth()` — `:68-76,84-89` |
| **Network error on /me** | Token **kept**, `user` stays **null**, bootstrap ends — `:79` (catch is empty) |
| **Per-request** | Every `apiFetch` calls `getAuthHeaders()` → `getApiAuthToken()` — `api.js:106-110,119-122` |
| **Runtime token** | `setApiAuthToken` from `useLayoutEffect` on `[token]` — `AuthContext.jsx:46-48` |
| **Fallback reads** | `getApiAuthToken()` also reads `localStorage` / `sessionStorage` — `api.js:82-92` |

**Unauthenticated endpoints (shell can look “fine”):**

| Endpoint | Auth required? | Used for |
|----------|----------------|----------|
| `GET /api/library` | **No** — `server.py:3203-3207` | Document list / “Change documents” |
| `GET /api/library/sessions` | **Yes** | Chat thread list (banner) |
| `GET /api/v1/learning-state` | **Yes** | Hub / Subjects / Calendar mastery |
| `GET /api/v1/auth/me` | **Yes** | Bootstrap user profile |

**Verdict:** **Hybrid model** — one `/me` check at startup (with a network-error loophole that leaves `user === null` but token in storage), plus **per-request `verify_token`** on protected routes. There are **not** two different server validators; the split is **which routes require auth at all**.

**AuthBootstrapGate** (`AuthBootstrapGate.jsx:24-27`) blocks only while `authLoading`; it does **not** require `user` or valid token before rendering the shell. **AppShell** (`App.jsx:185-191`) shows login only when `screen === 'auth'`; deep-linked / persisted screen (e.g. `chat`) renders **without** a logged-in user.

---

### P3 — Same failure on Dashboard / Subjects / Calendar? Same auth check?

| Surface | Hook / component | On auth failure | User-visible message? |
|---------|------------------|-----------------|------------------------|
| **Chat sidebar threads** | `ChatThreadList` → `listLibrarySessions` | `unauthorized` → **“Not signed in…”** | **Yes** (explicit red banner) |
| **Hub / Dashboard** | `useLearningState` → `fetchLearningState` | `mergeLearningFetchResult` → `source: fetch_failed` | **No** dedicated auth banner — empty ring / “No activity yet” / subtle source label (`StudentDashboard.jsx:171-177`) |
| **Subjects** | `useLearningState` (same provider) | `isFetchFailed` | **Yes** — “Could not load progress / Retry” (`SubjectsScreen.jsx:214-236`) — **not** auth-specific wording |
| **Calendar** | `useLearningState` for reviews/priorities | Same global provider | **No** auth-specific banner found; reviews quietly empty |
| **Sidebar mastery strip** | `useCourseScopedMastery` (separate fetch) | `isFetchFailed` → small “Could not load progress” (`shell.jsx:364-367`) | Generic, not “sign in” |

**Auth guards differ:**

| Hook | Waits for `user.id` | Waits for `getApiAuthToken()` |
|------|---------------------|-------------------------------|
| `ChatThreadList` | Implicit via `token \|\| user.id` | Via `apiFetch` headers |
| `useLearningState` | Yes — `:40-45` | **Yes** — `:47-53` (skips fetch, **no FETCH_FAILED**, leaves null → empty UI) |
| `useCourseScopedMastery` | Yes — `:136-138` | **No** explicit guard |
| `useWeaknessEvidence` | Yes | **Yes** — `:19` |

**Verdict:** Same underlying token, **different error UX**. Chat is the **only** surface with an explicit “Not signed in” string. Dashboard can look **blank** (no banner) when `user.id` exists but token is missing (`useLearningState.jsx:47-53`) or when `fetch_failed` merges to empty/null mastery without a retry CTA on Hub.

This matches: **chat banner visible + Dashboard mastery empty with no matching message**.

---

### P4 — Shared account / multi-device token invalidation

| Question | Code evidence |
|----------|---------------|
| Does login revoke other sessions? | **No.** `auth.py:102-107` — `login_user` **inserts** a new row into `auth_tokens`; no delete of prior tokens |
| Does register revoke? | **No** — `:53-57` insert only |
| Does logout revoke all devices? | **No** — `logout_token` deletes **one** token — `auth.py:196` |
| Single-session enforcement? | **None** in codebase |
| Token lifetime | `supabase/sessions_schema.sql:84` — `expires_at default (now() + interval '30 days')` |
| Expiry check | `auth.py:158-162` — expired token → `verify_token` returns `None` → 401 |

**Verdict:** Victor logging in on machine B **does not** invalidate machine A’s token. Shared-account “persistent” failure is **not** explained by login rotation. It **is** explained by: (a) token expired (>30 days), (b) explicit logout on that browser, (c) `clearAuth()` after `/me` 401, or (d) token never saved / cleared localStorage.

---

### P5 — Token refresh / silent renewal

| Mechanism | Present? |
|-----------|----------|
| Refresh token | **No** |
| Silent `/me` polling | **No** — single call on mount |
| Auto re-login | **No** |
| Proactive expiry warning | **No** |
| Client-side expiry parse | **No** — client discovers expiry only via **401** |

**Verdict:** Long-lived tab or machine that hasn’t re-logged in within **30 days** degrades to: shell + unauthenticated library list OK, **all protected fetches 401** — exactly the partial-failure pattern. No recovery without manual re-login.

---

## Deprioritized checks (speculative vs evidence)

| Check | Why lower priority |
|-------|-------------------|
| **CORS** | Would typically fail all API calls uniformly; `/api/library` and shell would not selectively succeed |
| **Service worker** | **None registered** in repo (grep clean) |
| **Build staleness** | Would not produce consistent **401-shaped** chat banner while same-origin static UI renders |
| **Mobile UX / layout** | Unrelated to auth banner content |

Run these only if Network tab shows **non-401** failures (CORS preflight blocked, HTML error pages, etc.).

---

## Recommended diagnostic steps (on affected laptop)

1. DevTools → **Network** → filter `sessions` and `learning-state` on reload.
2. Confirm **`Authorization` header** on `GET /api/library/sessions`.
3. Note **status codes**: 401 → token invalid/expired/missing; 200 → bug is client-side state, not server auth.
4. Application → **Local Storage** → `kapsul_token` present? Compare with working machine (do **not** share token in chat/logs).
5. If 401: **log out and log in** on affected machine — if fixed, confirms expiry/stale token (P4/P5).
6. Check **`GET /api/v1/auth/me`** on same reload — if `/me` 200 but `/sessions` 401, capture both request headers (should be identical); file as bug.

---

## Files referenced

| Path | Relevance |
|------|-----------|
| `src/kapsul/chat-mvp/ChatThreadList.jsx` | “Not signed in” banner |
| `src/kapsul/chat-mvp/api.js` | `listLibrarySessions`, `getAuthHeaders`, `fetchLearningState` |
| `src/kapsul/auth/AuthContext.jsx` | Bootstrap `/me`, token storage, `clearAuth` |
| `src/kapsul/auth/AuthBootstrapGate.jsx` | Startup gate (loading only) |
| `src/App.jsx` | Shell routing — no hard user gate off `auth` screen |
| `src/kapsul/student/useLearningState.jsx` | Hub/Subjects/Calendar mastery — different error UX |
| `src/kapsul/student/SubjectsScreen.jsx` | Generic fetch-failed banner |
| `src/kapsul/student/StudentDashboard.jsx` | Blank/empty mastery without auth message |
| `src/kapsul/shell.jsx` | Sidebar mastery strip |
| `auth.py` | Token create/verify/expiry — no refresh, no multi-session revoke |
| `server.py:3203-3308` | `/api/library` (open) vs `/api/library/sessions` (auth) |
| `supabase/sessions_schema.sql:80-86` | 30-day token TTL |

---

*End of audit — read-only; no application code modified.*
