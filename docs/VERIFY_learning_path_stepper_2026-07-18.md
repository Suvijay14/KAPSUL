# Verification: Learning Path Stepper (Backend Part 1 + Frontend Part 2)

**Date:** 2026-07-18  
**Scope:** Read-only verification — no code changes applied  
**Method:** Code trace, unit test execution, integration path analysis

---

## Test execution summary

| Suite | Result |
|-------|--------|
| `tests/test_learning_path_stepper.py` | 10/10 passed |
| `tests/test_recommendation_engine.py` | 12/12 passed |
| `tests/test_recommend_next_action.py` | 3/3 passed |
| `tests/frontend/learningPathStepper.test.jsx` | 4/4 passed |

**Total:** 29 automated tests passed. No HTTP/route integration test exists for `GET /api/v1/concepts/{id}/learning-path`.

---

## Part A — Backend

| # | Verdict | Evidence | Notes |
|---|---------|----------|-------|
| **1** | **Partial** | `recommendation_engine.py:346-422`, `:185-215`, `:218-261`, `:271-322` | `derive_concept_stage_progress` exists. Boolean flags call `_scan_evidence()` → shared `_event_type()` normalization. **Timestamp path uses a parallel `_apply_event_to_flags()` helper** that mirrors `_scan_evidence` transitions line-by-line rather than calling `_scan_evidence` incrementally. Rules match today, but **drift risk** if one path is updated without the other. **Suggested fix (optional):** refactor to a single incremental scanner used by both flags and timestamps. |
| **2a** | **Pass** | `recommendation_engine.py:314-320`, test `test_flashcard_before_test_does_not_count_as_memorized` (`tests/test_learning_path_stepper.py:74-84`) | `has_memorized` requires `flashcard_session_completed` with `created_at` **strictly after** first test-qualifying event (`_timestamp_is_after`, line 264-268). Flashcard-before-test correctly yields `has_memorized=False`, `current_stage=memorize`. |
| **2b** | **Pass** | `recommendation_engine.py:387-391`, `tests/test_learning_path_stepper.py:26-29` | When `is_exam_relevant=False`, `has_memorized` is **`None`**, not `False`. API stage payload sets `completed: null` for memorize (`:717-719`). |
| **2c** | **Pass** | `recommendation_engine.py:196-198`, `:234-240`, `:307-320` | Same flashcard event still contributes to `has_applied` via `_scan_evidence` (intentional legacy). Post-test flashcard does **not** re-set `apply` timestamp (`new_appl` false once apply done). Apply completion elsewhere unchanged — `recommend_next_action` still uses `_scan_evidence` only. |
| **3** | **Pass** | `recommendation_engine.py:276`, `:307-312`, `tests/test_learning_path_stepper.py:42-56` | Events arrive newest-first from `_load_concept_events`; `_derive_stage_timestamps` uses `list(reversed(events))` (oldest-first). First qualifying event wins. Tests assert `understand=10:00`, `apply=11:00` with mixed-order input — direction correct. |
| **4a** | **Pass** | `recommendation_engine.py:393-400` | `current_stage` walks understand → apply → test → memorize in order. |
| **4b** | **Pass** | `recommendation_engine.py:401-406`, `:168-182` | `"continue"` only when prior stages satisfied **and** `_has_real_mastery_evidence()` true. Gate-downgrade returns `"test"` (test `test_non_exam_tested_without_real_mastery_stays_on_test`). |
| **4c** | **Pass** | `recommendation_engine.py:399-404`, `tests/test_learning_path_stepper.py:87-95` | Non-exam: memorize skipped (`has_memorized=None`), `current_stage="continue"` after test + real mastery without memorize. |
| **5a** | **Pass** | `server.py:1857-1897` vs `:1701-1702` | Learning-path route: path param `concept_id` + optional `lang` query only. **No `turn_id` required.** |
| **5b** | **Pass** | `server.py:1889` | Calls `_load_concept_events(db, user["id"], cid)` — same helper as recommend route (`:1717`). |
| **5c** | **Pass** | `recommendation_engine.py:671-726` | Response includes `stages[]` with `action`, `label`, `task_description`, `estimated_minutes`, `completed`, `completed_at`, `applicable` (memorize only), plus `current_stage`, `tip`. |
| **5d** | **Partial** | `recommendation_engine.py:696-725` | Tip populated via `resolve_static_copy()` → **`rationale_text` only** (no LLM). Spec mentioned rationale/why; **`why_text` is not exposed** in `tip`. Acceptable if tip box is single-string by design. |
| **5e** | **Pass** | `server.py:1867-1870`, `:1889` | Auth via `verify_token`; events scoped to **`user["id"]` from token** — no `user_id` body param to spoof another student. Same pattern as `v1_orchestrator_next_action` (`:4536-4538`). |
| **6** | **Pass** | `server.py:1681-1805`, `GuidedActionCard.jsx`, `tests/test_recommend_next_action.py` | `recommend-next-action` route, request schema (`turn_id` required), and response keys unchanged. No edits to `GuidedActionCard.jsx` logic. Regression tests pass. |
| **7** | **Pass** | `tests/test_learning_path_stepper.py` | Four required scenarios covered distinctly: **no events** (`:11-29`), **partial** (`:32-56`), **exam + memorize complete** (`:59-71`), **non-exam continue** (`:87-95`, `:132-145`). Additional edge tests: flashcard-before-test, continue gate, payload shape. |

### Backend edge cases (non-blocking)

| Issue | Severity | Detail |
|-------|----------|--------|
| Same timestamp for test + flashcard | Low | `_timestamp_is_after` uses strict `>` — equal `created_at` won't count as memorized. |
| Revision/recall ≠ memorize | Low | Only `activity_type` `flashcard`/`flashcards` → `flashcard_session_completed`. Recall mode (`rappel_libre`) maps to **test**, not memorize. Manual “flashcard session” test must produce `activity_type: flashcard` in `learning_events`. |
| No route integration test | Low | `tests/test_route_ordering.py` has no case for `/learning-path`. |

---

## Part B — Frontend

| # | Verdict | Evidence | Notes |
|---|---------|----------|-------|
| **8** | **Pass** | `api.js:1397-1414` | Uses `apiFetch`, `getAuthHeaders()`, `formatApiError`, `encodeURIComponent(conceptId)`, 15s timeout — consistent with `fetchNextActionRecommendation` (`:1417-1431`). |
| **9a** | **Pass** | `LearningPathStepper.jsx:203-226` | `useEffect` deps **`[conceptId, lang]`** — refetches on concept or language change. |
| **9b** | **Pass** | `LearningPathStepper.jsx:228-232` | Listens to `'kapsul:learning-updated'`; **cleanup** via `removeEventListener` on unmount. Test confirms refetch (`learningPathStepper.test.jsx:108-118`). |
| **9c** | **Pass** | `LearningPathStepper.jsx:234-236` | `if (failed) return null` — silent failure; parent chat not thrown. |
| **9d** | **Partial** | `LearningPathStepper.jsx:252-267`, `:95-102` | Renders `data.stages.map` (API returns 4). Completed: green bg + check (`:42-60`, `:97`). Incomplete: numbered circle (`:63-84`). `applicable===false`: opacity 0.62 + note (`:160-168`). **`current_stage === "continue"`**: no card gets `isCurrent` highlight — all stages may show complete with no active marker. **Suggested fix:** treat `"continue"` as no highlight or add a subtle “path complete” state. |
| **9e** | **Pass** | `LearningPathStepper.jsx:158`, `:254-255` | `task_description` and `estimated_minutes` from API (`stage.task_description`, `stage.estimated_minutes`). Only minute **suffix** uses i18n template `t.guidedMinutes`. |
| **10** | **Pass** | `StudentChatPanel.jsx:802-813` | Stepper **below** `GuidedActionCard` in same fragment; identical gate (`turn_id` + `concept_id` + content + not streaming). Independent components — one fetch failure does not block the other. |
| **11** | **Pass** | `LearningPathStepper.jsx:263`, `:293`; `fr/common.json:343-344`, `en/common.json:343-344` | `learningPathNotRequired`, `learningPathTipTitle` from locale via `useKapsul().t`. Stage labels prefer API `stage.label` with i18n fallback keys (`STAGE_LABEL_KEYS`). No hardcoded FR/EN user strings in JSX. |
| **12** | **Partial** | `LearningPathStepper.jsx`, `api.js:1397-1414` | **No shared cache key** between endpoints — no collision with `recommend-next-action`. **However:** each assistant message with `concept_id` mounts its **own** `LearningPathStepper` → **N identical GETs** for N messages (same concept). Not a state bug; redundant network load. **Suggested fix (future):** hoist stepper above message list or dedupe by `conceptId`. |
| **12b** | **Partial** | `LearningPathStepper.jsx:185-200`, `:228-232` | On `kapsul:learning-updated`, `load()` sets `failed=true` and **`setData(null)`** on error — **stepper disappears** even if prior data was valid. **Suggested fix:** keep stale `data` on refetch failure (show last good state). |

### Real-time refresh path (integration)

| Step | Status |
|------|--------|
| Practice grade writes `learning_events` | Backend (`gradeLibraryPracticeAttempt`) |
| `notifyLearningUpdated()` after grade | `StudentLibrary.jsx:788-789` |
| Stepper refetches on event | `LearningPathStepper.jsx:228-232` |
| Verify/quiz submit also notifies | `StudentLibrary.jsx:774` |
| Flashcard review notifies | `StudentLibrary.jsx:798` |
| Explain stream SSE notifies | `api.js:877` |

**Pass** for manual checklist item “Apply flips without page reload” — wiring exists end-to-end, pending browser confirmation.

---

## Part C — Manual verification checklist

Run in browser against a logged-in student with API + DB available:

### 1. Cold concept (zero `learning_events`)

- [ ] Open library chat on a concept with no prior events for your user.
- [ ] Send a message that resolves to a `concept_id` (assistant turn completes with `turn_id` + `concept_id`).
- [ ] Confirm **GuidedActionCard** appears (next action).
- [ ] Confirm **LearningPathStepper** appears below it.
- [ ] All 4 stages show **incomplete** (numbered circles, white/neutral cards).
- [ ] First stage (Understand) has **blue current border** (`data-current="true"` on understand).
- [ ] Tip box shows static “Commence par…” / equivalent rationale.
- [ ] Network tab: one `GET .../learning-path?lang=fr` per mounted stepper (expect duplicate if multiple messages).

### 2. Complete practice → Apply completes without reload

- [ ] From same concept, switch to **Entraînement** mode and submit a graded practice attempt.
- [ ] Wait ~300ms (debounced `notifyLearningUpdated`).
- [ ] Stepper should **refetch** (second network call to learning-path).
- [ ] **Understand** and **Apply** show green checkmarks; **current** moves to **Test**.
- [ ] No full page reload required.

### 3. Non-exam concept

- [ ] Use a concept where `importance < 0.5` (or no graph row → defaults exam-relevant true; **pick a known non-exam concept** from your course graph).
- [ ] Complete through **Test** (verification/quiz with passing grade).
- [ ] **Memorize** stage: greyed out, shows **“Non requis pour ce concept”**.
- [ ] `current_stage` can reach **continue** (no memorize wait) — no blue border on memorize.

### 4. Exam-relevant concept through Memorize

- [ ] Use exam-relevant concept (`importance >= 0.5`).
- [ ] Complete Explain → Practice → Verify/Test.
- [ ] Run a **flashcard** session (`activity_type: flashcard` in events — recall/rappel alone may **not** count).
- [ ] **Memorize** flips to completed (green).
- [ ] **Apply** stays completed (does not revert to incomplete).
- [ ] `current_stage` becomes **continue** (no stage highlighted).

### 5. Failure modes

- [ ] Temporarily break API (wrong base URL): stepper **vanishes**, chat still usable, GuidedActionCard independent.
- [ ] Toggle EN locale: stepper refetches with `lang=en`, labels/descriptions in English.

---

## Overall verdict

### **Ready to ship with known non-blocking gaps**

No blocking correctness bugs found in core ladder logic, API contract, chat wiring, or real-time refresh path. Automated coverage is solid for pure engine rules and component behavior.

### Priority-ordered follow-ups (optional, not ship-blockers)

1. **Refetch failure UX** (`LearningPathStepper.jsx:196-197`) — transient error hides stepper; keep last good payload.
2. **`current_stage: "continue"` UI** — no visual “path complete” state; users may not see which step is active when done.
3. **Duplicate GETs** — one stepper per message × same `concept_id`; consider hoisting or memoizing by concept.
4. **Engine maintainability** — merge `_apply_event_to_flags` with `_scan_evidence` to prevent future drift.
5. **HTTP route test** — add `test_learning_path_route` for auth + 200 shape (like `test_route_ordering.py`).
6. **Memorize evidence** — document that recall/revision modes need `flashcard` activity_type to complete Memorize stage; consider mapping revision events if product expects recall tab to count.

---

## File index (verified)

| Area | Path |
|------|------|
| Stage engine | `recommendation_engine.py:185-726` |
| GET endpoint | `server.py:1857-1897` |
| Events loader | `server.py:1612-1629` |
| API client | `src/kapsul/chat-mvp/api.js:1397-1414` |
| Component | `src/kapsul/chat-mvp/LearningPathStepper.jsx` |
| Chat wiring | `src/kapsul/chat-mvp/StudentChatPanel.jsx:802-813` |
| Refresh bus | `src/kapsul/learningNotify.js:12-27` |
| Backend tests | `tests/test_learning_path_stepper.py` |
| Frontend tests | `tests/frontend/learningPathStepper.test.jsx` |
