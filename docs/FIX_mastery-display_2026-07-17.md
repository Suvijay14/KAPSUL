# Fix report: mastery display (3 parts)

**Date:** 2026-07-17

---

## PART 1 — Gate granularity

### Decision

**Course-level % gates on course-level event total** (sum of `event_count` across concepts for that course), matching `learning_engine._mastery_event_total` and the sidebar’s `event_count` field.

**Per-concept state** (maîtrisé / fragile / confus / nonvu) **still gates per concept** via `hasDisplayableMasteryScore` in `conceptState.js` — unchanged.

**Reasoning:** The EMA display gate exists because the prior dominates until enough evidence accumulates. That evidence is learning activity on the course as a whole; requiring 11 events *per concept* before showing any course % means a 15-concept course needs ~165 events — which is why mastery looked permanently stuck at 10 course events.

### Call sites fixed

| Location | Before | After |
|----------|--------|-------|
| `normalizeSubject.js:170-178` | `pct` = mean of rows passing **per-concept** `hasDisplayableMasteryScore` | `courseEventTotal(courseMastery)` + `computeCourseMasteryPct` with **course-level** gate |
| `useCourseScopedMastery.js:162-168` | Inline three-state branches | `deriveMasteryDisplayState` (course `event_count` from API) |
| `learning_engine.py` `_has_confident_course_mastery` | `any(concept events >= 11)` | `_mastery_event_total(concepts) >= 11` |
| `learning_engine.py` `_group_subjects` | Per-concept display scores for `mastery` | Course-level gate; adds `event_count` per subject |

`DISPLAY_MIN_MASTERY_EVENTS = 11` unchanged.

---

## PART 2 — One policy, five surfaces

### Central policy

`masteryDisplayPolicy.js`:
- `deriveMasteryDisplayState()` — single three-state derivation (`no_events` / `below_gate` / `displayable` / `fetch_failed`)
- `computeCourseMasteryPct()`, `courseEventTotal()`, `deriveCardMasteryDisplay()`

### Shared UI

`MasteryPctDisplay.jsx` — all surfaces consume this; no inline branch duplication.

| Surface | File | Uses |
|---------|------|------|
| Sidebar | `shell.jsx` | `MasteryPctDisplay` + `masteryDisplay` from hook |
| Subjects card | `SubjectCard.jsx` | `course.masteryDisplay` from `normalizeSubject` |
| Subjects panel | `SubjectPanel.jsx` | same |
| Hub card | `HubSubjectCard.jsx` | `deriveCardMasteryDisplay(subject)` |
| Hub dashboard ring | `StudentDashboard.jsx` | `deriveMasteryDisplayState` on global state |

### `event_count` per course

Added to `_group_subjects` → `subjects[].event_count` → `buildRealSubjectCards` → `normalizeSubject` / `deriveCardMasteryDisplay`.

### Dead code (report for deletion — not fixed)

| File | Status |
|------|--------|
| `SubjectSummaryCard.jsx` | **Unused** — no imports in app tree |
| `SubjectDetailPanel.jsx` | **Unused** — only referenced in `scripts/run_cold_verification.py` |

Recommend deleting both in a cleanup PR.

---

## PART 3 — Global fetch failure

### Instrumentation added

`fetchLearningState` (`api.js:977+`) now logs on failure:

```javascript
console.warn('[kapsul] fetchLearningState failed', {
  status, body, hadToken, scope, userId, courseId
});
```

Also stored on `window.__kapsulLastLearningStateError` for inspection.

`useLearningState` logs on global failure:

```javascript
console.warn('[kapsul] useLearningState: global fetch failed', {
  error, status, body, hadToken
});
```

### Token gate (after logging)

`useLearningState.jsx` now skips fetch when `!getApiAuthToken()` (same pattern as `useWeaknessEvidence.jsx:19`), preventing premature unauthenticated calls that could set `FETCH_FAILED`.

### Status code

**Not observable in this dev session** (no live authenticated session against production). On the next failure in browser DevTools:

- Look for `[kapsul] fetchLearningState failed` → `status` field
- Or `window.__kapsulLastLearningStateError.status`

**Prior audit hypothesis:** global `GET /api/v1/learning-state?user_id=…` fails while course-scoped `…&course_id=…` succeeds — different cache keys, same auth. Logging will confirm the actual HTTP status (401, 500, timeout, etc.) on next occurrence.

---

## VERIFY (expected after deploy)

| Check | Expected |
|-------|----------|
| Sidebar + Subjects card, same course, 10 events | Both show **"10 of 11 activities — mastery unlocks soon"** |
| Not | "No activity yet" on card while sidebar shows progress |
| Subjects banner | No **"Could not load progress"** if global fetch succeeds; if it fails, console shows **status code** |
| Per-concept strip | Still **0 mastered / N unseen** below gate (per-concept states unchanged) |

### Tests run

- `tests/frontend/masteryDisplayPolicy.test.js` — pass
- `tests/test_mastery_display_gate.py` — pass (4/4)
