# Audit: Mastery / progress display inconsistency

**Date:** 2026-07-17  
**Scope:** Read-only  
**Live evidence (kapsul-one.vercel.app):**
- Sidebar MasteryStrip correctly shows "10 of 11 activities — mastery unlocks soon"
- Subjects page shows "No activity yet", "15 notions", "0 mastered", "15 unseen" for the **same course, same session**
- Red banner "Could not load progress / Retry" at the top of the Subjects page

---

## 1. Subjects page course card

### Component chain

| Layer | File | Role |
|-------|------|------|
| Page | `SubjectsScreen.jsx:48` | `RealSubjectsView` renders the live Subjects page |
| Data hook | `SubjectsScreen.jsx:52-60` | **`useLearningState()`** — not `useCourseScopedMastery` |
| Card builder | `SubjectsScreen.jsx:105-113` | `normalizeSubject(card, { masteryRows, graphConcepts, reviews })` |
| Card UI | `SubjectCard.jsx:7` | Grid card for "FINANCE INTERNATIONALE", Gaps, notions, mastered/unseen |

**Hook/endpoint:** `useLearningState` → `LearningStateProvider` → `fetchLearningState(user.id)` (global, no `course_id`) at `useLearningState.jsx:47-48` → `GET /api/v1/learning-state?user_id=…`.

Secondary data (notion counts): `fetchCourseKnowledgeGraph` at `SubjectsScreen.jsx:90-94` → Graph 1 concepts merged in `normalizeSubject.js:157-161` via `buildConceptRows`.

### Two-state vs three-state

**Two-state.** The Subjects card path has no `hasEventsBelowGate` branch.

- `SubjectCard.jsx:66-87` — if `course.pct != null` → show `%`; else → `t.learningNoActivityYet` ("No activity yet")
- `normalizeSubject.js:171-178` — `pct` is set only from rows passing `hasDisplayableMasteryScore` (`event_count >= 11`, `masteryDisplayPolicy.js:7-10`)
- Per-concept states use the same gate via `deriveConceptState` → `conceptState.js:34-35` → all below gate → `nonvu` → "15 unseen" / "0 mastered" at `SubjectCard.jsx:152-179`

**Contrast — sidebar three-state** (`shell.jsx:354-379` via `useCourseScopedMastery.js:162-168`):

1. `hasDisplayableMastery` → show `%`
2. `hasEventsBelowGate` → `"10 of 11 activities — mastery unlocks soon"` (`shell.jsx:361-364`)
3. else → `"No activity yet"` or retry

### Exact condition for the live mismatch

**Sidebar shows "10 of 11":** `useCourseScopedMastery.js:165-168`

```javascript
const hasEventsBelowGate = !isFetchFailed
  && !hasDisplayableMastery
  && eventCount > 0
  && eventCount < displayMinEvents;
```

with course-scoped fetch at `useCourseScopedMastery.js:138-142` returning `event_count = 10`, `overall_mastery = null`.

**Card shows "No activity yet":** `SubjectCard.jsx:84-87` because `course.pct == null`, which happens when `normalizeSubject.js:172-178` finds **no** `concept_mastery` row with `hasDisplayableMasteryScore(...) === true`.

**Root cause:** Course-level events exist (10) but no per-concept row has ≥11 events → sidebar middle state, card two-state fallback to "No activity yet".

The "15 notions / 0 mastered / 15 unseen" strip is independent: graph concepts (`SubjectsScreen.jsx:90-94`) + empty/below-gate mastery rows → all `nonvu` (`SubjectCard.jsx:152-179`, i18n `conceptState_nonvu` = "unseen").

---

## 2. "Could not load progress / Retry" banner

### Renderer

`SubjectsScreen.jsx:214-236` — **not** `useWeaknessEvidence`.

```javascript
{isFetchFailed && (
  <div>
    <span>
      {isStale ? shellT.learningStaleIndicator : shellT.learningFetchFailed}
      ...
    </span>
    <button onClick={() => reload()}>
      {shellT.learningFetchFailedRetry}
    </button>
  </div>
)}
```

Strings: `learningFetchFailed` / `learningFetchFailedRetry` in `common.json:158-159`.

### Which fetch failed

`isFetchFailed` comes from `useLearningState()` at `SubjectsScreen.jsx:55` → `useLearningState.jsx:113` (`state.source === FETCH_FAILED`).

Failed call: **`fetchLearningState(user.id)`** (global) at `useLearningState.jsx:47-48`, merged via `learningStateFetchPolicy.js:67-86`.

**Not** `fetchWeaknessDisplay` / `useWeaknessEvidence`. SubjectsScreen does not import or call that hook.

### Auth gating comparison

| Path | Auth gate | `getApiAuthToken()` check |
|------|-----------|---------------------------|
| Subjects banner (`useLearningState`) | `authLoading` + `user?.id` (`useLearningState.jsx:32,39-44,59-61`) | **No** |
| `useWeaknessEvidence` | `authLoading` + `user?.id` + **`getApiAuthToken()`** (`useWeaknessEvidence.jsx:19`) | **Yes** |

`fetchLearningState` uses `getAuthHeaders()` at request time (`api.js:987`) but the provider does not wait for a non-empty token before calling.

### Can it fire before token resolves?

**Theoretically yes, practically rare.** `useLearningState` only waits on `authLoading`, not `getApiAuthToken()`. `AuthContext.jsx:57` sets `setApiAuthToken(storedToken)` before `/me`, so token is usually ready when `user.id` appears. Unlike `useWeaknessEvidence.jsx:19`, there is no explicit token guard — a window where `user.id` is set but `getApiAuthToken()` is empty could produce a 401 → `FETCH_FAILED` banner.

### Why banner + sidebar can coexist

They use **different fetch shapes**:

- Subjects: `fetchLearningState(user.id)` — global (`useLearningState.jsx:48`)
- Sidebar: `fetchLearningState(user.id, { courseId, subjectLabel, sessionId })` (`useCourseScopedMastery.js:138-142`)

Global failure sets `isFetchFailed` and empty `concept_mastery`; course-scoped success still drives sidebar `hasEventsBelowGate`. That matches live evidence.

---

## 3. All `src/kapsul/` components reading mastery or learning state

| Component | Hook / endpoint | State logic | Auth-gated |
|-----------|-----------------|-------------|------------|
| `shell.jsx` (`MasteryStrip`, ~262) | `useCourseScopedMastery` → `fetchLearningState(…, { courseId })`; `useWeaknessEvidence` → `GET /api/v1/weakness` | **Three-state** (`hasDisplayableMastery` / `hasEventsBelowGate` / no-data) | Mastery: `authLoading` + `user.id` only. Weakness: **yes** (`getApiAuthToken`) |
| `SubjectsScreen.jsx` (`RealSubjectsView`) | `useLearningState` → global `fetchLearningState`; `fetchCourseKnowledgeGraph` | **Two-state** (via `normalizeSubject` / `SubjectCard`: `pct` or "No activity yet") | `authLoading` + `user.id` only |
| `SubjectCard.jsx` | Props from `normalizeSubject` (`course.pct`, `stateCount`) | **Two-state** (`pct != null` ? `%` : `learningNoActivityYet`, :66-87) | Inherited from parent |
| `SubjectPanel.jsx` | Props (`course.pct`, `masteryRows`); `fetchCourseKnowledgeGraph` | **Two-state** (`course.pct`, :224-274) | Graph: none; mastery: inherited |
| `SubjectSummaryCard.jsx` | Props (`subject.masteryPct`) | **Two-state** (`pct != null` ? `%` : "Not enough data", :90-98) | Inherited (unused in tree) |
| `SubjectDetailPanel.jsx` | `useLearningState` + direct `fetchLearningState(…, { courseId })` + `useWeaknessEvidence` | **Two-state** (`displayPct`, :238-315) | Mastery fetch: `user.id` only; weakness: **yes** (unused in tree) |
| `StudentDashboard.jsx` | `useLearningState`; `useWeaknessEvidence`; `buildRealSubjectCards` | **Two-state** (ring / `HubSubjectCard` / `learningNoActivityYet`, :140-158) | Learning: `authLoading` + `user.id`; weakness: **yes** |
| `HubSubjectCard.jsx` | Props from `state.subjects` via `buildRealSubjectCards` | **Two-state** (`masteryPct` ? `%` : `noDataYet`, :55-58) | Inherited |
| `StudentCalendarScreen.jsx` | `useLearningState` (`reviews`, `daily_priorities`); direct `fetchScheduledReviews` | N/A (reviews/priorities, not mastery %) | `user.id` for live reviews |
| `ScheduledReviewsPopover.jsx` | Props: `reviews` from `useLearningState` | N/A | Inherited |
| `MemoryTimelineGrid.jsx` | Props: `reviews` only | N/A | Inherited |
| `ChatMvp.jsx` | `useLearningState` → `concept_mastery` for tutor prompt | **Ungated** (score ≥ 0.75 filter, no event gate, :705-708) | `authLoading` + `user.id` |
| `StudentLibrary.jsx` | Direct `fetchLearningState(user.id)` + `fetchRelationMastery` on map open | **Gate on enrich only** (`hasDisplayableMasteryScore` in adapter, :228-231) | `user?.id` only |
| `KnowledgeMap.jsx` (`KnowledgeMapBody`) | `useWeaknessEvidence`; graph enriched upstream | Weakness display only; node rings gated in adapter | Weakness: **yes** |
| `WeaknessConceptsPanel.jsx` | Props (`concepts` from parent) | N/A (renders weakness payload) | Inherited |
| `OrchestratorRecommendationCard.jsx` | Via `useOrchestratorRecommendation` → `GET /api/v1/orchestrator/next-action` | N/A (recommendation, not mastery %) | `authLoading` + `user.id` |
| `StudentAnalyticsScreen.jsx` | Demo seed only (`seed.analytics`) | N/A | Demo only |
| `StudentMindMapDemo.jsx` | Demo seed / static states | N/A | Demo only |
| `professor/ProfessorClasses.jsx` | Hardcoded demo rows | N/A | N/A |

### Inconsistency count

**Same class of bug as live (sidebar three-state vs elsewhere two-state): 5 active UI surfaces**

1. `shell.jsx` MasteryStrip — **three-state**
2. `SubjectCard.jsx` — two-state
3. `SubjectPanel.jsx` — two-state
4. `HubSubjectCard.jsx` / `StudentDashboard.jsx` — two-state
5. `SubjectSummaryCard.jsx` — two-state (orphan)

**Additional divergence:** `SubjectDetailPanel.jsx` — two-state, direct course-scoped fetch but no below-gate branch (dead code).

**Shared global provider:** `LearningStateProvider` (`useLearningState.jsx:24`) feeds Subjects, Dashboard, Calendar, Chat — all **two-state** at course/card level, no `hasEventsBelowGate`.

**Only three-state consumer:** `useCourseScopedMastery` → `shell.jsx` MasteryStrip.

---

## Summary

| Observation | Root |
|-------------|------|
| Sidebar "10 of 11" vs card "No activity yet" | Different hooks (`useCourseScopedMastery` vs `useLearningState`), different state logic (three-state vs two-state), different aggregation (course `event_count` vs per-concept `hasDisplayableMasteryScore`) |
| "15 notions / 0 mastered / 15 unseen" | Graph concepts present; all mastery rows below 11-event gate → `nonvu` |
| Red banner on Subjects | `useLearningState` global `fetchLearningState` failed → `isFetchFailed`; **not** `useWeaknessEvidence` |
| Banner + working sidebar | Global fetch fails; course-scoped sidebar fetch succeeds |
