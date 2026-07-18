# Changelog: Practice API 502 fix + persistent auth fixes

**Date:** 2026-07-18  
**Scope:** Part 1 (practice 502) + Part 2 (auth session reliability)  
**Files touched:** 7 modified, 3 new (2 test files, 1 audit doc from investigation)

---

## Summary

| Area | Problem | Fix |
|------|---------|-----|
| **Practice API** | `POST /api/practice/{session_id}` returned 502 when Mistral hit `max_tokens=800` and truncated JSON mid-string | Raised ceiling to 1200, one-time retry on `finish_reason=length`, prompt cap on correction length, richer error logs |
| **Auth session** | Partial auth failure persisted after re-login; stale cross-user GET cache; token insert not verified | Token persist+verify on login/register, cache invalidation + user-scoped keys, safer `applySession`, diagnostic logging |

---

## Modified files

### 1. `server.py` (+73 / −11 lines)

#### New helpers (near `_parse_mistral_json`, ~L2298)

```python
def _mistral_message_content(response) -> str
def _mistral_finish_reason(response) -> str
```

#### `_raise_structured_json_error` — signature change

**Before:**
```python
def _raise_structured_json_error(endpoint: str, exc: json.JSONDecodeError) -> None:
    logger.error("[%s] Mistral returned malformed JSON: %s", endpoint, exc, exc_info=exc)
```

**After:**
```python
def _raise_structured_json_error(
    endpoint: str,
    exc: json.JSONDecodeError,
    raw_content: str = "",
) -> None:
    snippet = (raw_content or "")[:3000]
    logger.error(
        "[%s] Mistral returned malformed JSON: %s | raw_content=%r",
        endpoint, exc, snippet, exc_info=exc,
    )
```

#### New practice constants + retry helper

```python
PRACTICE_MAX_TOKENS = 1200          # was 800 inline
PRACTICE_CONCISE_RETRY_HINT = (
    "Sois concis dans tes corrections, maximum 3 phrases par correction."
)

def _practice_mistral_json(mistral_messages, *, retried=False) -> dict:
    # 1. Call Mistral with max_tokens=PRACTICE_MAX_TOKENS
    # 2. Parse JSON
    # 3. On JSONDecodeError + finish_reason=="length" + not retried:
    #    append PRACTICE_CONCISE_RETRY_HINT as user message, retry once
    # 4. On second failure: _raise_structured_json_error(..., raw)
```

#### `practice_chat` endpoint (~L2543)

**Before:**
```python
response = client.chat.complete(..., max_tokens=800)
parsed = _parse_mistral_json(response.choices[0].message.content.strip())
# except JSONDecodeError → _raise_structured_json_error("practice_chat", exc)
```

**After:**
```python
parsed = _practice_mistral_json(mistral_messages)
# except HTTPException → re-raise
```

#### Other structured-JSON endpoints — pass `raw` into error helper

| Endpoint | Change |
|----------|--------|
| `socratic_chat` | `_raise_structured_json_error("socratic_chat", exc, raw)` |
| `verify_chat` | Extract `raw = _mistral_message_content(response)` before parse; pass `raw` on error |
| `revision_chat` | Same as verify_chat |

`max_tokens` unchanged for verify (1200), revision (800), socratic (600/900).

---

### 2. `prompts_example.py` (+1 line)

In `PRACTICE_SYSTEM` rules block:

```diff
 - Les corrections doivent être pédagogiques, pas juste la réponse
+- Chaque correction doit faire maximum 3-4 phrases (reste concis même avec formules LaTeX)
 - Toujours en JSON strict, rien d'autre
```

Loaded at runtime via `prompts_loader.py` → `server.py` `PRACTICE_SYSTEM`.

---

### 3. `auth.py` (+52 / −8 lines)

#### New imports

```python
import datetime
import logging
logger = logging.getLogger(__name__)
```

#### New helpers

```python
def _token_expires_at() -> str:
    # UTC now + 30 days, ISO format

def _persist_auth_token(db, user_id: str, token: str) -> Optional[str]:
    # INSERT auth_tokens with explicit expires_at
    # Log insert success/failure (token_prefix, row count)
    # Call verify_token(token) — return error string if unreadable
    # Return None on success
```

#### `register_user` and `login_user`

**Before:**
```python
db.table("auth_tokens").insert({"user_id": ..., "token": token}).execute()
# always returned success with token
```

**After:**
```python
token_err = _persist_auth_token(db, user_id, token)  # login uses str(user["id"])
if token_err:
    return {"success": False, "error": token_err}
```

Login/register now **fail closed** if the token row cannot be verified immediately.

---

### 4. `src/kapsul/auth/AuthContext.jsx` (+26 / −6 lines)

#### Imports

```diff
-import { buildApiUrl, fetchJson } from '../api-base.js';
-import { getAuthHeaders, setApiAuthToken } from '../chat-mvp/api.js';
+import { buildApiUrl, fetchJson, resolveApiBase } from '../api-base.js';
+import { getAuthHeaders, invalidateAuthCaches, setApiAuthToken } from '../chat-mvp/api.js';
```

#### `applySession` — validate token + safe storage

```javascript
const sessionToken = (data?.token || '').trim();
if (!sessionToken) throw new Error('Connexion échouée — le serveur n\'a pas renvoyé de jeton.');

invalidateAuthCaches();

try {
  localStorage.setItem('kapsul_token', sessionToken);
} catch {
  throw new Error('Impossible d\'enregistrer la session dans le navigateur. ...');
}

setApiAuthToken(sessionToken);
setToken(sessionToken);
// setUser(...) unchanged
```

#### Bootstrap `/me` 401 handling

On second 401/403 after retry, before `clearAuth()`:

```javascript
console.warn('[kapsul] auth/me rejected token', {
  status: retry.res.status,
  apiBase: resolveApiBase() || '(same-origin /api proxy)',
  pageOrigin: window.location.origin,
});
```

#### `clearAuth`

```javascript
invalidateAuthCaches();  // added at end
```

---

### 5. `src/kapsul/chat-mvp/api.js` (+44 / −2 lines)

#### New exports / helpers

```javascript
function authCacheScope() {
  const token = getApiAuthToken();
  return token ? token.slice(0, 12) : 'anon';
}

export function invalidateAuthCaches() {
  invalidateCache('library-sessions');
  invalidateCache('learning-state:');
  invalidateCache('weakness:');
  invalidateCache('orchestrator:');
}

function logAuthFailure(context, { status, url, hadToken }) {
  console.warn(`[kapsul] ${context} auth failed`, {
    status, url,
    apiBase: resolveApiBase() || '(same-origin /api proxy)',
    pageOrigin: window.location.origin,
    hadToken,
  });
}
```

#### `listLibrarySessions`

**Before:**
```javascript
getCached('library-sessions', async () => { ... })
```

**After:**
```javascript
const cacheKey = `library-sessions:${authCacheScope()}`;
getCached(cacheKey, async () => {
  const hadToken = Boolean(getApiAuthToken());
  // on 401 → logAuthFailure('listLibrarySessions', ...)
})
```

#### `notifyLibrarySessionsChanged`

```diff
-invalidateCache('library-sessions');
+invalidateAuthCaches();
```

#### `fetchLearningState` failure meta

Added to `failMeta` and 401 branch:

```javascript
apiBase: resolveApiBase() || '(same-origin /api proxy)',
pageOrigin: window.location.origin,
// ...
if (res.status === 401) logAuthFailure('fetchLearningState', ...);
```

---

### 6. `src/kapsul/chat-mvp/ChatThreadList.jsx` (+3 / −1 lines)

```diff
+import { getApiAuthToken, listLibrarySessions, ... } from './api.js';

-if (!token && !user?.id) {
+const hasAuth = Boolean(token || user?.id || getApiAuthToken());
+if (!hasAuth) {
   setUnauthorized(true);
```

Avoids false "Not signed in" when React state lags but `runtimeAuthToken` / localStorage is set.

---

### 7. `src/kapsul/student/useLearningState.jsx` (+2 / −2 lines)

```diff
-const { user, loading: authLoading } = useAuth();
+const { user, token, loading: authLoading } = useAuth();

-}, [user?.id, demoMode, authLoading]);
+}, [user?.id, token, demoMode, authLoading]);
```

Re-runs mastery fetch when token becomes available after login.

---

## New files

### 8. `tests/test_practice_chat_json_retry.py`

| Test | Asserts |
|------|---------|
| `test_practice_chat_retries_on_length_truncation` | First response truncated + `finish_reason=length` → retry fires → 200; retry message contains "concis"; `max_tokens==1200` |
| `test_practice_chat_502_only_after_retry_also_fails` | Both attempts truncated → 502; exactly 2 Mistral calls |

Mocks `_resolve_chat_session` and `client.chat.complete`.

---

### 9. `tests/test_auth_token_persist.py`

| Test | Asserts |
|------|---------|
| `test_persist_auth_token_inserts_and_verifies` | Insert + `verify_token` succeeds |
| `test_persist_auth_token_fails_when_insert_empty` | Empty insert data → error message |
| `test_login_user_fails_when_token_not_verifiable` | Mocked broken persist → `success: False` |
| `test_login_user_succeeds_with_verifiable_token` | Happy path login + verify |

---

### 10. `docs/AUDIT_persistent_auth_post_relogin_2026-07-18.md`

Read-only investigation report (Part 2 diagnostic, pre-implementation). Not application code; documents hypotheses and Victor live-debug checklist.

---

## Behaviour changes (user-visible)

| Scenario | Before | After |
|----------|--------|-------|
| Practice generation with long LaTeX corrections | ~25–50% 502 under load | Retry once with concise hint; higher token ceiling; prompt asks for shorter corrections |
| Login when DB token insert fails | 200 + token that 401s everywhere | Login error shown in modal |
| Re-login on shared browser | Could see previous user's cached session list (30s TTL) | Cache keyed by token prefix; cleared on login/logout |
| Safari private mode / blocked storage | Possible silent bad state | Explicit error in login modal |
| Auth debugging | Parse exception only in server logs | Malformed JSON logs include first 3000 chars of raw Mistral output; client 401s log `apiBase` + `pageOrigin` |

---

## Test commands

```bash
python3 -m pytest tests/test_practice_chat_json_retry.py tests/test_auth_token_persist.py -v
```

Both suites pass (6 tests total).

---

## Files not modified

- No database migrations (uses existing `auth_tokens.expires_at` default; now set explicitly in insert)
- No changes to `LoginModal.jsx`, `auth_login` route shape, or cookie-based auth
- Prior audit `docs/AUDIT_partial_auth_session_2026-07-18.md` unchanged

---

## Git diff stat

```
 auth.py                                 | 60 +++++++++++++++++++++----
 prompts_example.py                      |  1 +
 server.py                               | 80 ++++++++++++++++++++++++++-------
 src/kapsul/auth/AuthContext.jsx         | 32 ++++++++++---
 src/kapsul/chat-mvp/ChatThreadList.jsx  |  4 +-
 src/kapsul/chat-mvp/api.js              | 46 ++++++++++++++++++-
 src/kapsul/student/useLearningState.jsx |  4 +-
 tests/test_auth_token_persist.py        | (new)
 tests/test_practice_chat_json_retry.py  | (new)
```

**Total modified:** 7 files, +193 / −34 lines (excluding new test files).
