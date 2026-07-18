# Session audit: Cold-start performance + design polish

**Date:** 2026-07-18  
**Type:** Read-only audits — no application code, config, or tests were modified in this session.

---

## What this session did

| Item | Status |
|------|--------|
| Application code changes | **None** |
| Git commits | **None** |
| Fixes implemented | **None** |
| Audit documents written | **This file** (consolidates two earlier drafts) |

### Scope of the two audits

1. **Cold-start / auth reliability** — Seven live symptoms treated as one interconnected cluster.
2. **Design polish** — Claude Design kit (`ui_kits 4/student/`) vs live v1 student app (`src/kapsul/`). CSS/style gaps only.

### Out of scope (by request)

Mode routing, onboarding, language toggle, PostResponseActions, RAG source toggles, logic/API changes, component ports.

### Related prior audits

- [AUDIT_partial_auth_session_2026-07-18.md](./AUDIT_partial_auth_session_2026-07-18.md)
- [AUDIT_persistent_auth_post_relogin_2026-07-18.md](./AUDIT_persistent_auth_post_relogin_2026-07-18.md)

---

# Part 1 — Cold-start, auth, and loading

## Symptoms reported (live)

- “Session expired” / “Not signed in” while sidebar still shows the user’s name
- Mastery `47% · Offline`
- ~2 min chat latency
- Calendar “checking your calendar…” stuck
- “Generating map…” spinning
- Extended skeleton loading

## Executive summary

| Verdict | Detail |
|---------|--------|
| **Primary amplifier** | Render **Starter** spins down after ~15 min idle (`render.yaml:7`). First request after sleep: **30–90+ s**. No keep-alive cron in repo. |
| **Symptom clustering** | All seven symptoms fit a **cold-start request storm**: many parallel API calls while a single instance wakes. |
| **Auth banners ≠ logout** | Token is kept on network timeout (`AuthContext.jsx:98`), but chat surfaces label **any HTTP 401** as session expired even when the token may still be valid. |
| **“· Offline”** | Stale mastery label (`learningStaleIndicator`), not browser offline — prior score + failed refresh. |
| **Calendar bubble** | Current code has 8 s timeout + `finally` cleanup (`StudentLibrary.jsx:706-708`); stuck UI likely deploy lag or hang before schedule-intent. |
| **Map spinner** | `generateMapAfterUpload` has **no client timeout** (`api.js:242-260`). |
| **Top fix (not applied)** | Keep-alive ping to `GET /api/health` every ~10 min. |

## Cold-start confirmation

| Item | Finding |
|------|---------|
| Deploy tier | `render.yaml:4-8` — `plan: starter` |
| Health endpoint | `server.py:1237-1251` — `GET /api/health` exists |
| Keep-alive | **None** — no Vercel cron, no GH Actions schedule, no `/api/health` ping |
| Client wake | Partial — `pingApi()` hits `/api/v1/auth/login`, not scheduled keep-alive |
| Live probe (2026-07-18) | Warm instance: ~2.8 s first hit, ~0.18 s second. True 60–90 s cold start not reproduced (needs 15+ min idle). |

## Auth during cold start

### `GET /api/v1/auth/me`

| Item | Location | Behavior |
|------|----------|----------|
| Caller | `AuthContext.jsx:62-101` | On mount if token in localStorage |
| Timeout | `AuthContext.jsx:71` | **30 s** (not 90 s from `api-base.js`) |
| 401/403 | `:80-95` | Retry once, then `clearAuth()` |
| Network/abort | `:98` | Token **kept**, no auto-retry |
| UX | `:99` | No “Connecting…” at provider level |

### `GET /api/library/sessions`

| Item | Location | Behavior |
|------|----------|----------|
| Caller | `ChatThreadList.jsx:29-56` | After `authLoading === false` |
| Timeout | `api.js:814-835` | **None** (no AbortController) |
| 401 | `ChatThreadList.jsx:46-48` | Red “Not signed in” banner |
| Retry | — | **None** until manual reload |

**Backend:** `verify_token` returning `None` on Supabase/DB flake → **401** — indistinguishable from expired token on the client (`auth.py:184-220`).

### “Session expired” in chat

Any `status === 401` maps to session expired copy:

| Trigger | File:line |
|---------|-----------|
| Open thread | `StudentLibrary.jsx:474-478` |
| Prepare session | `StudentLibrary.jsx:539-542` |
| Send message | `StudentLibrary.jsx:644-647` |

Sidebar name can remain because `/me` succeeded earlier; later 401 on library routes does **not** clear `user`.

## Calendar intent bubble

| Item | Location |
|------|----------|
| Label | `StudentLibrary.jsx:675-677` — `scheduleIntentChecking` |
| Timeout | 8 s — `StudentLibrary.jsx:51`, `api.js:1428-1454` |
| Cleanup | `finally` removes thinking bubble — `StudentLibrary.jsx:706-708` |
| Fail-open | On timeout → notice, then classify + send |

Stuck bubble on prod: likely old deploy, or hang **before** bubble (e.g. `ensureSession` / cold `startLibrarySession`).

## Knowledge map spinner

| Flag | Timeout | File |
|------|---------|------|
| `mapGenerating` | None on POST | `api.js:242-260` |
| `KnowledgeMap` `loading` | None on fetch | `api.js:1300-1314`, `KnowledgeMap.jsx:943-979` |

Chat can finish while map generation still pending — expected under slow API.

## “· Offline” mastery

```25:31:src/kapsul/student/MasteryPctDisplay.jsx
  if (phase === 'displayable' && masteryPct != null) {
    if (size === 'sidebar') {
      return (
        <span style={{ fontSize: 11, fontWeight: 700, color: k.primary }}>
          {masteryPct}%
          {isStale ? ` · ${t.learningStaleIndicator}` : ''}
```

- EN: `"learningStaleIndicator": "Offline"` — `common.json`
- Condition: prior successful mastery + latest `fetchLearningState` failed (30 s timeout) → `stale: true` in `learningStateFetchPolicy.js:76-81`
- App keeps retrying in background — does not stop.

## Chat latency stack

| Stage | Timeout |
|-------|---------|
| `startLibrarySession` / `prepareLibrarySession` | 60 s |
| `detectScheduleIntent` | 8 s |
| `classifyModeIntent` | 3.5 s |
| `streamLibraryChat` | 60 s |

**Worst case sequential:** ~131 s before first token, **before** Render boot time → matches ~2 min reports.

## Root-cause model

```mermaid
flowchart TD
  A[15+ min idle on Render Starter] --> B[Cold boot 30-90s]
  B --> C[Parallel client storm on first load]
  C --> D1[/me 30s timeout or late success]
  C --> D2[learning-state 30s timeout]
  C --> D3[library/sessions slow or 401]
  C --> D4[chat send 60s blocks]
  D1 --> E1[user set but other calls fail]
  D2 --> E2["47% · Offline stale"]
  D3 --> E3["Not signed in banner"]
  D4 --> E4[2 min to first token]
  C --> D5[map POST untimed hang]
  D5 --> E5[Generating map spinner]
  E1 --> F[Session expired on any 401]
```

## Recommended fixes — cold start (not implemented)

| Priority | Fix | Detail |
|----------|-----|--------|
| **A** | Keep backend warm | Ping `GET /api/health` every 10 min (Vercel cron / GH Action / UptimeRobot) |
| **B** | Extend bootstrap timeouts | `/me` and `listLibrarySessions` → 90 s; “Connecting to Kapsul…” UX |
| **C** | Distinguish failure types | 401 ≠ timeout/503; auto-retry with backoff; consider 503 when DB unavailable |
| **D** | Schedule bubble hardening | Max 10 s wall-clock; verify prod has `finally` cleanup |
| **E** | Map timeouts | `generateMapAfterUpload` 90 s; `fetchCourseKnowledgeGraph` 45 s; retry UI |
| **F** | Reduce parallel storm | Serialize: health → `/me` → then fan-out |

## Verification plan (post-fix)

1. Cold soak 20+ min idle on Render; open fresh session.
2. Expect “Connecting…” (not false auth banners) for up to 90 s.
3. Mastery: no `· Offline` on slow-first-fetch if retry succeeds.
4. Chat warm: first token < 10 s.
5. Calendar: bubble clears after 8 s max.
6. Map: spinner clears within 90 s or shows retry.

## Code reference — cold start

| Topic | File |
|-------|------|
| Render tier | `render.yaml:7` |
| Health | `server.py:1237-1251` |
| Auth bootstrap | `src/kapsul/auth/AuthContext.jsx:62-101` |
| Fetch timeouts | `src/kapsul/api-base.js:24-48` |
| Chat sessions | `ChatThreadList.jsx:29-164`, `api.js:814-835` |
| Session expired | `StudentLibrary.jsx:474-478,539-542,644-647` |
| Schedule intent | `StudentLibrary.jsx:51,665-752` |
| Map generation | `api.js:242-260`, `KnowledgeMap.jsx:943-979` |
| Offline label | `MasteryPctDisplay.jsx`, `learningStateFetchPolicy.js`, `i18n/.../common.json` |
| Token verify | `auth.py:184-220` |

---

# Part 2 — Design polish vs Claude kit

## Executive summary

Live v1 is **~75% token parity**, **~50% motion/hover parity** with the Claude Design kit.

**Already aligned:** Inter, `#2563EB`, `#F1F5F9` sidebar, 16px cards, 232px sidebar, gradient KMark, 22px composer, toast spring, ScoreRing animation, message bubbles, editor suggestion cards.

**Largest gaps:**

1. **Hub widgets** — design: 4-segment cognitive load + 3-pill ZPD; live: single bar + single pill (`primitives.jsx:352-390` vs kit `Hub.jsx:54-96`)
2. **Mode tabs** — design: white active tab in grey rail; live: mode-tinted active tab (`ChatTemplates.jsx:29-46` vs kit `ChatPanel.jsx:49-60`)
3. **Calendar** — 72px vs 82px cells; border today vs blue circle; popover missing `calIn` + filter/legend
4. **Interactions** — sparse hover/focus; no global `:focus-visible`
5. **Header** — live 36px vs design ~52px implied

## Token parity (high level)

| Area | Gap |
|------|-----|
| Colors, radius, shadows, sidebar width | **None / minor** |
| Hub padding, grid gap, header height | **Minor** |
| Mode tab active shadow | **Minor** |
| `calIn` on calendar popover | **Moderate** |
| `--kp-sidebar` token unused in v1 shell | **Minor drift** |

Full token table: see sections in original design audit draft (75+ rows condensed above).

## Component gaps

| Component | Severity | Gap |
|-----------|----------|-----|
| KMark, Sidebar, Composer, Bubbles, Toast, ScoreRing | Minor / none | Near pixel-parity |
| CognitiveLoadMeter | **Major** | 4 segments → live single bar |
| ZPDStatus | **Major** | 3 pills → live single pill |
| ModePicker | **Moderate** | White active tab vs tinted |
| Calendar grid | **Moderate** | Cell size, today marker |
| ScheduledReviewsPopover | **Moderate** | No calIn, filters, legend |
| AppHeader | **Moderate** | Denser, shorter (36px) |
| GuidedActionCard | **Moderate** | Under messages vs floating coach |
| ChatThreadList hover | **Moderate** | No row hover motion |
| Focus rings | **Moderate** | Not systematized |

## Interaction gaps (by impact)

**High:** Hub cognitive/ZPD simplification · mode tab styling · no global focus · weak calendar today marker

**Medium:** Chat thread hover · subject card lift · popover entrance · loading skeletons · nav active state

**Lower:** ScoreRing stroke width · composer disabled pulse · iOS scroll momentum

## Quick wins — CSS only (not implemented)

1. White active mode tab in grey rail (`ChatTemplates.jsx`)
2. 4-segment `CognitiveLoadMeter` (`primitives.jsx`)
3. 3-pill `ZPDStatus` (`primitives.jsx`)
4. Calendar cells 82px / 9px radius (`StudentCalendarScreen.jsx`)
5. Today = 22px blue circle
6. `calIn` on `ScheduledReviewsPopover` (keyframes in `OnboardingFlow.jsx`)
7. Global `:focus-visible` in `design-tokens.css`
8. ChatThreadList row hover
9. Gradient hero name on Hub (`StudentDashboard.jsx`)
10. KMark shadow 0.18 → 0.25 alpha (`icons.jsx`)

## Medium effort — CSS/layout (not implemented)

1. Popover subject filters + type legend
2. Calendar day detail score ring badge
3. GuidedActionCard sticky/floating variant
4. Hub shimmer skeletons
5. AppHeader 48–52px height
6. Stronger subject card hover
7. Optional confidence monospace line on assistant turns
8. Backdrop blur on mobile sheets

## Files reference — design

| Topic | Design kit | Live |
|-------|------------|------|
| Primitives | `ui_kits/.../primitives.jsx` | `src/kapsul/primitives.jsx`, `design-tokens.css` |
| Sidebar | `StudentSidebar.jsx` | `shell.jsx` |
| Hub | `Hub.jsx` | `StudentDashboard.jsx` |
| Chat | `ChatPanel.jsx` | `StudentChatPanel.jsx`, `ChatTemplates.jsx` |
| Calendar | `CalendarView.jsx`, `CalendarPopover.jsx` | `StudentCalendarScreen.jsx`, `ScheduledReviewsPopover.jsx` |
| Subjects / Editor | `SubjectsView.jsx`, `EditorPanel.jsx` | `SubjectsScreen.jsx`, `EditorPanel.jsx` |
| Motion | inline keyframes | `chat-mvp.css`, `kapsul-responsive.css` |

---

# Next steps

Pick a track:

1. **Cold start (highest user impact):** FIX A keep-alive first, then B + C (timeouts + smarter error copy).
2. **Design polish (low risk):** Quick wins 1–7 are CSS-only, no API changes.
3. **Verify:** 20+ min idle soak after FIX A; confirm no false auth banners and map spinner bounded.

**Note:** Other uncommitted work in the repo (RAG source toggles, etc.) is separate from this session and was not part of these audits.
