# Audit: Black screen / stuck "Connecting to Kapsul…" after login flow changes

**Date:** 2026-07-26  
**Scope:** `/login` route addition, `FilterSelect` removal from `AdminHeader`, auth bootstrap behaviour  
**Method:** Static code review, git history, production HTTP checks, Playwright console capture on Vercel  
**Status:** Primary runtime crash identified and fixed in `21d713e`; secondary UX issues remain

---

## Executive summary

| Symptom | Root cause | Severity | Status |
|---------|------------|----------|--------|
| **Black screen** on `/login`, `/admin` (logged out), landing CTAs | `LoginPage.jsx` called `useNavigate()` without importing it → `ReferenceError` → React tree unmounts, empty `#root` over dark body background | **P0** | Fixed in `21d713e` (deployed) |
| **"Connecting to Kapsul…"** spinner that never resolves | `AuthBootstrapGate` blocks while `AuthContext.loading === true` waiting on `GET /api/v1/auth/me` (up to 90s × retry when a stale token exists in `localStorage`) | **P1** | Open — design/timeout behaviour |
| Brief **black flash** for logged-in users on `/login` | `LoginPageInner` returns `null` when `user` is set, before `window.location.href` redirect completes | **P2** | Open — UX gap |
| **Local dev/build fails** | Missing `@rolldown/binding-darwin-arm64` native module (Vite 8 / rolldown optional dependency) | **Env** | Separate from production bug |
| **FilterSelect removal** | No dangling imports anywhere in `src/` | — | **Ruled out** |

The black screen was **not** caused by FilterSelect, a missing `supabaseClient`, or a `/login` ↔ `/` redirect loop. It was a **single-line runtime crash** introduced with the new login page in commit `075a29b`.

---

## How the black screen appears visually

```24:28:src/index.css
body {
  font-family: 'Inter', system-ui, sans-serif;
  background: #0a0a0f;
  ...
}
```

When React throws an uncaught error at the route level:

1. There is **no root-level `ErrorBoundary`** in `main.jsx` or `App.jsx`.
2. The component tree for that route unmounts.
3. `#root` becomes empty.
4. The user sees the **`body` background `#0a0a0f`** — a near-black screen with no spinner and no text.

This is distinct from the auth bootstrap spinner (`AuthBootstrapGate`), which shows "Connecting to Kapsul…" on a `#fafafa` background.

---

## Primary root cause: undefined `useNavigate` in LoginPage

### Introduction

Commit `075a29b` (2026-07-26) added `src/pages/LoginPage.jsx` and wired it in `App.jsx`:

```37:37:src/App.jsx
import LoginPage from './pages/LoginPage.jsx';
```

```91:91:src/App.jsx
        <Route path="/login" element={<LoginPage />} />
```

The initial `LoginPageInner` contained:

```javascript
const navigate = useNavigate();  // useNavigate never imported
```

`navigate` was **never used** — redirects use `window.location.href` instead (`LoginPage.jsx:68`, `:94`).

### Failure mode

On any render of `/login`:

```
ReferenceError: useNavigate is not defined
    at LoginPageInner (LoginPage.jsx)
```

Observed via Playwright before fix:

- `errors`: `[{ type: "pageerror", message: "useNavigate is not defined" }]`
- `rootHtml`: `""` (empty)
- `bodyText`: `""`

### Why it affected "app load" for many users

The same commit changed landing CTAs to point at `/login`:

```18:20:src/pages/landing/LandingAtoms.jsx
/** Primary login / app entry — routes to role selection login page. */
export const AppCta = ({ children, className = 'lp-btn lp-btn-brand', to = '/login' }) => (
  <Link to={to} className={className}>{children}</Link>
```

Additional entry paths to the broken route:

| Entry | Mechanism | File |
|-------|-----------|------|
| Landing "Demander une démo" / login CTAs | `<Link to="/login">` | `LandingAtoms.jsx:19` |
| Unauthenticated admin | `<Navigate to="/login" replace />` | `AdminAnalyticsApp.jsx:77` |
| Logout from admin header | `navigate('/login', { replace: true })` | `AdminHeader.jsx:272` |
| Direct URL | `/login` | `App.jsx:91` |

The landing page `/` itself **does not crash** — it has no auth gate and no `LoginPage` import at render time (lazy route only loads on navigation).

### Fix

Commit `21d713e` removed the unused `useNavigate()` line. Production (`kapsul-one.vercel.app`) verified post-fix: `/login` and `/admin` render the login UI with **zero console errors**.

---

## Ruled out: FilterSelect

```bash
grep -rn "FilterSelect" src/
# (no matches)
```

- No `FilterSelect` component file exists under `src/`.
- `AdminHeader.jsx` imports only: React, `useNavigate`, `AdminIcon`, `useAuth`, language/demo toggles, analytics API helpers, audit data, routes, learner filter util.
- FilterSelect was intentionally removed during the admin header rewrite in `075a29b`; removal is **not** a crash vector.

---

## Ruled out: supabaseClient / missing login imports

`LoginPage.jsx` imports:

| Import | Path | Exists |
|--------|------|--------|
| `AuthProvider`, `useAuth` | `../kapsul/auth/AuthContext.jsx` | Yes |
| `AuthBootstrapGate` | `../kapsul/auth/AuthBootstrapGate.jsx` | Yes |
| `ADMIN_ANALYTICS_HOME` | `../kapsul/admin/adminRoutes.js` | Yes |

- **No `supabaseClient` import** — auth goes through REST (`/api/v1/auth/login`, `/api/v1/auth/me`) via `AuthContext.jsx`, not direct Supabase client.
- **No `RoleSelect` component** — role cards are inline in `LoginPage.jsx`.
- Default export is valid: `export default function LoginPage()` at line 250.

---

## Ruled out: `/login` ↔ `/` redirect loop

| Route | Redirect behaviour |
|-------|-------------------|
| `/` | Renders `Landing` — no auth, no redirect to `/login` |
| `/login` | If authenticated → `window.location.href` to `/admin/vue-ensemble` or `/app#v1/student/dashboard/fr` — **never back to `/`** |
| `/admin/*` | If `!user` → `/login` (one-way) |
| `/app/*` | No redirect to `/login` when logged out; shows in-app `AuthScreen` |
| `*` catch-all | Unknown paths → `/` |

No circular redirect between `/login` and `/` exists in the routing config.

---

## Secondary issue: stuck "Connecting to Kapsul…"

### Mechanism

```32:35:src/kapsul/auth/AuthBootstrapGate.jsx
export function AuthBootstrapGate({ children }) {
  const { loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
```

`AuthLoadingScreen` displays **"Connecting to Kapsul…"** / **"Connexion à Kapsul…"** (`AuthBootstrapGate.jsx:20-21`).

`AuthContext` sets `loading: true` on mount and only clears it after bootstrap completes:

```81:88:src/kapsul/auth/AuthContext.jsx
    const storedToken = localStorage.getItem('kapsul_token') || '';
    if (!storedToken) {
      setLoading(false);
      ...
      return undefined;
    }
```

When a token **exists** in `localStorage`:

1. `GET /api/v1/auth/me` is called with **90s timeout** (`api-base.js:24`, `:29`)
2. On 5xx, `withColdStartRetry` waits 3s and retries once (`reconnectErrors.js:51-59`)
3. On 401/403 after retry, token is cleared and loading ends
4. On network throw, error is swallowed but `finally` still sets `loading: false` (`AuthContext.jsx:139-140`)

### When users see a long spinner (not black)

Routes wrapped in `AuthBootstrapGate`:

| Route | Wrapper location |
|-------|-----------------|
| `/login` | `LoginPage.jsx:253` |
| `/app/*` | `App.jsx:72` |
| `/admin/*` | `AdminAnalyticsApp.jsx:130` |

**Worst case wait:** ~183s (90s timeout + 3s delay + 90s retry) if Render backend is cold and returns 5xx or hangs until timeout.

**Production API check (2026-07-26):**

| Endpoint | Status | Latency |
|----------|--------|---------|
| `GET /api/v1/auth/me` (no token) | 401 | 0.54s |
| `GET /api/v1/auth/login` (ping) | 200 | 0.24s |

Backend is responsive now; cold-start delays are intermittent, not the primary black-screen cause.

### Double loading UI on `/login`

`/login` has **two** loading states in sequence:

1. `AuthBootstrapGate` → "Connecting to Kapsul…" (spinner, `#fafafa` bg)
2. `LoginPageInner` `if (loading)` → "Chargement…" / "Loading…" (gradient bg)

Both gate on the same `AuthContext.loading` flag inside nested providers — functionally redundant but not a crash.

---

## Secondary issue: black flash for authenticated users on `/login`

```66:69:src/pages/LoginPage.jsx
  useEffect(() => {
    if (loading || !user) return;
    window.location.href = redirectForRole(user.role);
  }, [user, loading]);
```

```84:84:src/pages/LoginPage.jsx
  if (user) return null;
```

When a logged-in user hits `/login`:

1. Auth bootstrap completes (`loading: false`, `user` set)
2. Render returns **`null`** — empty `#root` over `#0a0a0f` body → **brief black screen**
3. `useEffect` fires `window.location.href` redirect (full page navigation)

This is a UX gap, not a permanent failure, but it reproduces the "black screen" symptom for returning sessions.

---

## Local environment: build/dev failure (separate issue)

`npm run build` and `npm run dev` fail locally with:

```
Error: Cannot find native binding.
Cannot find module '@rolldown/binding-darwin-arm64'
```

This is a **node_modules / Vite 8 rolldown optional dependency** problem on the developer machine (Node v26.0.0). It prevents local reproduction but does **not** affect Vercel builds (which succeeded and deployed `21d713e`).

---

## Timeline of relevant commits

| Commit | Date | Change | Impact |
|--------|------|--------|--------|
| `075a29b` | 2026-07-26 08:49 | Add `/login`, landing CTAs → `/login`, admin auth redirect, FilterSelect removed from AdminHeader | **Introduced black screen** (`useNavigate` bug) |
| `450e945` | 2026-07-26 08:50 | Login redirect uses server role | No crash change |
| `21d713e` | 2026-07-26 19:39 | Remove undefined `useNavigate()` call | **Fix deployed to production** |

---

## Production verification (post-fix)

Playwright on `https://kapsul-one.vercel.app` (commit `21d713e`):

| URL | Console errors | Renders |
|-----|----------------|---------|
| `/` | None | Landing page |
| `/login` | None | Role selection login UI |
| `/app` | None | In-app auth/landing shell |
| `/admin` | None | Redirects to login UI (unauthenticated) |

---

## Architecture diagram: failure vs normal flow

```mermaid
flowchart TD
  A[User navigates to /login] --> B[LoginPage mounts]
  B --> C[AuthProvider + AuthBootstrapGate]
  C --> D{loading?}
  D -->|yes| E["Connecting to Kapsul… spinner"]
  D -->|no| F[LoginPageInner renders]
  
  F --> G{BEFORE fix 21d713e}
  G --> H["useNavigate() ReferenceError"]
  H --> I["React unmounts → empty #root"]
  I --> J["Black screen body #0a0a0f"]
  
  F --> K{AFTER fix}
  K --> L{user exists?}
  L -->|yes| M["return null → brief black flash"]
  M --> N["window.location.href redirect"]
  L -->|no| O["Login form with role cards"]
```

---

## Recommendations (not implemented — audit only)

1. **P0 — Done:** Keep `21d713e` deployed; no `useNavigate` without import.
2. **P1 — Auth bootstrap timeout UX:** Show a "server slow / retry" message after N seconds instead of infinite spinner; consider shorter timeout for `/login` bootstrap.
3. **P2 — LoginPage authenticated state:** Replace `if (user) return null` with a redirect spinner matching `AuthLoadingScreen`, or use `<Navigate>` instead of `window.location.href`.
4. **P3 — Root error boundary:** Wrap `<Routes>` in `App.jsx` with an error boundary so runtime crashes show a recovery UI instead of a black screen.
5. **Env — Local dev:** Reinstall node_modules (`rm -rf node_modules && npm i`) or pin Node LTS to restore rolldown native bindings.

---

## Conclusion

**The black screen was caused by a runtime JavaScript error in the new login page**, not by FilterSelect removal, missing Supabase client imports, or auth redirect loops. The bug was shipped in `075a29b`, amplified by routing all login CTAs to `/login`, and fixed in `21d713e`.

If users still report issues after `21d713e`:

- **Permanent black screen** → likely cached old JS bundle; hard refresh or check deployment SHA.
- **Long "Connecting to Kapsul…"** → stale `kapsul_token` in localStorage + slow `/api/v1/auth/me` (Render cold start).
- **Brief black flash then redirect** → `LoginPage.jsx:84` `return null` while redirect pending.
