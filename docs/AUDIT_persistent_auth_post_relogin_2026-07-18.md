# Audit: Persistent auth failure after logout/login

**Date:** 2026-07-18  
**Scope:** Read-only diagnostic — extends [AUDIT_partial_auth_session_2026-07-18.md](./AUDIT_partial_auth_session_2026-07-18.md)  
**New constraint:** Logout + fresh login on the affected machine **did not** fix the symptom. Simple 30-day token expiry alone is insufficient as the full explanation.

---

## Executive summary

Re-login should mint a new `auth_tokens` row and synchronously write it to `localStorage` + `runtimeAuthToken` before navigation. **No backend single-session invalidation** exists — login on machine B cannot revoke machine A's token.

Because re-login did not help, the highest-probability explanations shift to:

| Rank | Hypothesis | Why it fits post-relogin persistence |
|------|------------|--------------------------------------|
| **H1** | **Login succeeds in UI but token is not the one sent on subsequent requests** | Split storage (`runtimeAuthToken` vs React `token` vs `localStorage`), or stale in-memory GET cache keyed without user/token |
| **H2** | **`auth_tokens` insert fails or token never queryable** | Backend returns 200 with token string but DB row missing / RLS blocked / wrong Supabase project |
| **H3** | **API base mismatch** | Login hits one host; protected fetches hit another (Vercel proxy vs direct `VITE_API_BASE`, or mixed `*.vercel.app` vs custom domain) |
| **H4** | **Bootstrap `/me` network flake → `user === null` with token present** | Chat still calls API; if token valid, should 200 — if still 401, token itself is bad (H2/H3) |
| **H5** | **Shared-browser cache leak (wrong user's sessions, not 401)** | `library-sessions` cache key is global — unlikely to cause 401 banner, but must rule out on shared machines |

**Ruled out or deprioritized:** multi-device login rotation (backend inserts, never deletes old tokens), service worker (none in repo), cookie-based auth (Bearer + localStorage only).

---

## 1. Login flow — token write vs first authenticated fetch

### Backend (`auth.py`)

| Step | Location | Behavior |
|------|----------|----------|
| Validate credentials | `auth.py:79-94` | Email/password check against `kapsul_users` |
| Mint token | `auth.py:103` | `secrets.token_urlsafe(32)` |
| Persist token | `auth.py:104-107` | `INSERT` into `auth_tokens` — **no verification of insert result** |
| Response | `auth.py:111-120` | `{ success, user_id, token, ... }` on success; exception → `{ success: False }` → HTTP 401 |

If insert throws, login returns **401**, not silent success. If insert succeeds but row is not readable (RLS, wrong DB), client gets token but all `verify_token` calls return `None` → **401 on every protected route**.

### Frontend (`AuthContext.jsx` + `LoginModal.jsx`)

| Step | Location | Behavior |
|------|----------|----------|
| POST login | `AuthContext.jsx:103-108` | `await fetchJson('/api/v1/auth/login', ...)` |
| Apply session | `AuthContext.jsx:8-20` (`applySession`) | **Synchronous:** `localStorage.setItem('kapsul_token')` → `setApiAuthToken(token)` → `setToken` → `setUser` |
| Navigate | `LandingScreen.jsx:282-287` | `onSuccess` runs **after** `await login()` resolves — token already written |
| Runtime sync | `AuthContext.jsx:46-48` | `useLayoutEffect` re-syncs `setApiAuthToken(token)` on React token changes |

**Race assessment:** There is **no** window where dashboard navigation fires before `localStorage` + `setApiAuthToken` — `applySession` runs synchronously inside `await login()` before `onSuccess`.

**Residual race:** Components that mount immediately may run **before** React commits `user` state, but `getApiAuthToken()` reads `runtimeAuthToken` set synchronously in `applySession`, so `apiFetch` should attach `Authorization` even if `useAuth().token` is one frame behind.

**Gap:** `ChatThreadList` gates on React `token || user?.id` (`ChatThreadList.jsx:30-35`), not `getApiAuthToken()`. After login, both should be set synchronously via `applySession` before paint of post-login screen.

**Gap:** `useLearningState` skips fetch when `!getApiAuthToken()` (`useLearningState.jsx:47-53`) but does **not** re-run when token appears unless `user?.id` or `authLoading` changes. After login, `user.id` changes from null → value, triggering `reload()` — OK.

---

## 2. Shared-account / multi-device concurrency

### Backend session storage

| Store | Key | Auth impact |
|-------|-----|-------------|
| `auth_tokens` table | `token` (unique) | Each login adds a row; old tokens remain valid until expiry or explicit logout of that token |
| In-memory `sessions` dict | `session_id` | Chat content cache — **not** indexed by `user_id`; no cross-user auth overwrite |
| `verify_token` | lookup by token string | No in-memory token cache on server |

**Verdict:** Login on machine B **does not** invalidate machine A. Shared-account concurrency **does not** explain 401 after **fresh login on the same machine**.

### Frontend request cache (`requestCache.js` + `api.js`)

| Cache key | TTL | Scoped by user/token? |
|-----------|-----|------------------------|
| `library-sessions` | 30s | **No** — global string key |
| `library:all` | 120s | **No** |
| `learning-state:${params}` | 120s | Includes `user_id` in params — OK |

**Bug (data integrity, not 401):** After user A logs out and user B logs in on the **same browser** within 30s, `listLibrarySessions()` can return **user A's session list** without re-fetching. This does **not** produce the "Not signed in" banner (that requires 401 or missing token+user), but it **must** be checked on shared machines.

**Login/logout do not call `invalidateCache()`** — only `notifyLibrarySessionsChanged()` does (`api.js:783-785`). Fresh login does not clear caches.

---

## 3. Silent login success / browser storage quirks

### Auth mechanism

- **No auth cookies** — only `Authorization: Bearer` header from client storage.
- Storage keys: `localStorage.kapsul_token` (primary), fallbacks `token`, `sessionStorage.kapsul_token` (`api.js:82-92`).

### Safari / cross-domain

| Scenario | Risk |
|----------|------|
| Vercel `*.vercel.app` | `resolveApiBase()` returns `''` → same-origin `/api` proxy (`api-base.js:10-15`) — localStorage is first-party |
| Direct `VITE_API_BASE` to Render | Cross-origin fetches; localStorage still first-party on Vercel origin — **login and API must use the same resolved base** |
| Private browsing / quota | `localStorage.setItem` can throw — `applySession` has **no try/catch** → login would show error in `LoginModal`, not silent success |
| ITP / third-party iframe | App is top-level — low risk unless embedded |

**Verdict:** Login appearing to succeed with **silent** token write failure is **unlikely** unless `data.token` is undefined/null in the JSON body (would store `"undefined"` string or empty — worth checking in DevTools).

### UI paths that skip real login

- `screens-auth.jsx` V2 auth card: **"Sign in" calls `enterApp()` without API** (`screens-auth.jsx:78-80, 285-294`) — mock/demo path only on V2 standalone auth screen.
- Production login uses `LandingScreen` → `LoginModal` → real `login()` (`LoginModal.jsx:24-29`).

---

## 4. `auth_tokens` table writes

### Schema (`supabase/sessions_schema.sql:80-86`)

```sql
expires_at timestamptz not null default (now() + interval '30 days')
```

### Insert path (`auth.py:104-107`)

- No explicit `expires_at` — DB default applies.
- **No check** that `insert().execute()` returned a row.
- **No logging** of insert failures beyond generic exception handler.

### Verify path (`auth.py:148-162`)

- Select by token; compare `expires_at` to UTC now.
- Missing row or expired → `None` → 401.

**Live check required:** After login on Victor's machine, confirm in Supabase:

```sql
SELECT id, user_id, left(token, 8) AS prefix, expires_at, created_at
FROM auth_tokens
WHERE user_id = '<victor_user_uuid>'
ORDER BY created_at DESC
LIMIT 5;
```

Expect a row with `created_at` within seconds of login and `expires_at` ≈ now + 30 days.

---

## 5. Stale cached token in client module state

| Mechanism | Updated on login? | Updated on logout? |
|-----------|-------------------|---------------------|
| `localStorage.kapsul_token` | Yes — `applySession` | Yes — `clearAuth` |
| `runtimeAuthToken` (`api.js:75-79`) | Yes — `setApiAuthToken` in `applySession` + `useLayoutEffect` | Yes — `clearAuth` |
| React `token` state | Yes — `setToken` in `applySession` | Yes — `clearAuth` |
| `getAuthHeaders()` | Reads `getApiAuthToken()` every call | N/A |

**Verdict:** No "set once at module load" bug — `apiFetch` always calls `getAuthHeaders()` → `getApiAuthToken()` per request.

**Multi-tab hazard:** Tab A logs out (clears storage). Tab B keeps old `runtimeAuthToken` in memory until reload — can cause 401 until refresh. Re-login in Tab B should overwrite via `applySession`.

---

## 6. Why symptom persists after re-login — integrated theory

If re-login truly completed (modal closed, redirected to dashboard, sidebar shows user initials):

1. **401 on `GET /api/library/sessions` with a brand-new token** → token not in DB (H2) or requests go to different backend than login (H3).
2. **Banner with token in localStorage** → capture whether `Authorization` header is present and matches Application tab value (H1).
3. **`/me` returns 200 but `/sessions` returns 401** → would indicate handler bug or header stripping — **file as P0 bug** (not found in static review; both use `verify_token`).
4. **Banner with empty token AND null user after "login"** → user may be on mock auth screen (V2 `enterApp`) or login threw before `applySession` but UI navigated anyway — verify which auth UI was used.

**Partial auth UX (matches prior audit):**

- Chat: explicit "Not signed in" (`ChatThreadList.jsx:147-162`)
- Hub/Calendar: blank mastery, no auth message (`useLearningState.jsx`, `StudentDashboard.jsx`)
- Same token, different surfaces

---

## Live checklist for Victor's machine

Perform immediately when the symptom appears. Use Chrome or Safari DevTools.

### A. Confirm login response (Network tab)

1. Open DevTools → **Network** → preserve log.
2. Log out (sidebar) → confirm `POST /api/v1/auth/logout` (optional, fire-and-forget).
3. Log in → select **`POST /api/v1/auth/login`**:
   - **Status:** expect `200` (not `401`/`502`).
   - **Response body:** must include `"token": "<long string>"` and `"user_id"`.
   - **Request URL host:** note full URL (e.g. `https://<app>.vercel.app/api/v1/auth/login` vs `https://kapsul.onrender.com/...`).

### B. Token storage (Application tab)

Immediately after login completes (before reload):

1. **Application → Local Storage → origin**
   - Key `kapsul_token` — copy first/last 6 chars only (do not share full token).
   - Must be non-empty and match login response token.

2. Hard reload (`Cmd+Shift+R`).

3. Re-check `kapsul_token` — if empty after reload but was present before → storage blocked or cleared by bootstrap `clearAuth()`.

### C. Bootstrap vs protected routes (Network tab, after reload)

Filter: `me`, `sessions`, `learning-state`

| Request | Expected if auth OK | If failing |
|---------|---------------------|------------|
| `GET /api/v1/auth/me` | 200 + user JSON | 401 → token invalid; triggers `clearAuth()` after retry |
| `GET /api/library/sessions` | 200 + sessions array | **401 → chat banner** |
| `GET /api/v1/learning-state?user_id=...` | 200 or empty mastery | 401 → blank Hub (may show generic fetch failed on Subjects) |

For **each** request, inspect **Request Headers**:

- `Authorization: Bearer <token>` present?
- Does bearer value **exactly equal** `kapsul_token` from Application tab?

### D. Compare hosts (critical for H3)

Login URL host **must equal** subsequent API request hosts (modulo `/api` proxy path). Record:

- Page origin: `window.location.origin`
- Login request URL
- `/api/library/sessions` request URL

If login goes to Render directly but sessions go through Vercel proxy (or vice versa), tokens may not match the DB the verifier reads.

### E. Console signals

Look for:

- `[kapsul] useLearningState: skipping fetch — no auth token yet` — token not in runtime after user set
- `[kapsul] fetchLearningState failed` — expand object, note `status`, `hadToken`

### F. Supabase (backend confirm)

Within 1 minute of login attempt:

```sql
SELECT created_at, expires_at, left(token, 12)
FROM auth_tokens
WHERE user_id = '<user_id from login response>'
ORDER BY created_at DESC LIMIT 3;
```

If **no new row** after 200 login → insert/RLS bug (H2).

### G. Quick isolation tests

1. After failed state: run in console: `localStorage.getItem('kapsul_token')?.slice(0,8)` — empty?
2. Same session: `fetch('/api/v1/auth/me', { headers: { Authorization: 'Bearer ' + localStorage.getItem('kapsul_token') } }).then(r => r.status)` — 200 or 401?
3. If `/me` is 200 but chat banner shows: hard refresh; if still broken, compare `/me` vs `/sessions` headers byte-for-byte.

---

## Recommended fix directions (diagnostic only — not implemented)

| Priority | Item | Rationale |
|----------|------|-----------|
| P0 | Verify login + sessions hit same API base; log resolved base on auth errors | Rules out H3 |
| P0 | Confirm `auth_tokens` row after login in Supabase | Rules out H2 |
| P1 | `invalidateCache('library-sessions')` + `learning-state:` on login/logout | Fixes cross-user stale cache |
| P1 | Key `library-sessions` cache by `user_id` or token prefix | Prevents shared-browser leak |
| P2 | Assert `data.token` in `applySession`; try/catch localStorage with user-visible error | Surfaces silent storage failures |
| P2 | Log auth_tokens insert result in `login_user` | Easier server-side diagnosis |

---

## Files referenced

| Path | Relevance |
|------|-----------|
| `auth.py:73-122` | Login + token insert |
| `auth.py:140-187` | `verify_token` |
| `server.py:3928-3947` | Login/me endpoints |
| `server.py:3302-3308` | `/api/library/sessions` auth |
| `src/kapsul/auth/AuthContext.jsx` | Token write order, bootstrap `/me` |
| `src/kapsul/auth/LoginModal.jsx` | Real login entry |
| `src/kapsul/chat-mvp/api.js:75-122,740-751` | Runtime token + sessions fetch |
| `src/kapsul/chat-mvp/ChatThreadList.jsx:28-54` | Banner triggers |
| `src/kapsul/requestCache.js` | Global GET cache |
| `src/kapsul/api-base.js:10-21` | Vercel proxy vs direct API |
| `src/kapsul/student/useLearningState.jsx:40-53` | Mastery skip without token |
| `supabase/sessions_schema.sql:80-86` | Token TTL |

---

*End of audit — read-only; no application code modified in Part 2.*
