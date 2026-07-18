# Diagnostic: Learning Path Stepper UI (4-stage concept ladder)

**Date:** 2026-07-17  
**Scope:** Read-only scoping audit — no implementation  
**Target design:** Vertical stack of 4 stages per concept — Comprendre (Understand), Appliquer (Apply), Se tester (Test), Mémoriser (Memorize) — each with title, one-line task description, time estimate, completion state, plus a “Conseil Kapsul” tip box below.

---

## Executive summary

The backend already defines a **4-stage learning ladder** (Understand → Apply → Test → Memorize) plus a **5th “Continue” action** that means “advance to the next concept” after mastery — not a stage on the current concept. Stage **completion is derivable in principle** from `learning_events` via `_scan_evidence()` in `recommendation_engine.py`, but only **3 evidence flags** exist today (`has_explanation`, `has_applied`, `has_tested`); **Memorize has no independent completion flag**. Nothing persists ordinal stage progress per concept — the engine only computes the **next single recommended action**. Time estimates are **static constants** (with optional LLM refinement for the active card only). Task descriptions are **generic templates** with `{concept}` substitution, not concept-specific one-liners like “Classer 5 exemples de charges”. No existing “Conseil Kapsul” tip generator matches the target; closest reuse is `rationale_text` / `why_text` on `GuidedActionCard`. **No frontend stepper exists**; the closest surface is `GuidedActionCard.jsx` (one action at a time). Best placement: **inline in chat per concept** (extend current `GuidedActionCard` pattern), with Subject detail as a secondary surface once per-concept fetch exists.

---

## 1. Stage definition

### 1.1 Five action types — is Continue separate?

**Yes.** The engine defines five distinct actions, but Continue is **post-ladder**, not a 5th learning stage on the same concept.

| Source | Evidence |
|--------|----------|
| Action enum | `recommendation_engine.py:14` — `ACTIONS = ("understand", "apply", "test", "memorize", "continue")` |
| DB constraint | `supabase/migrations/p8_action_recommendations.sql:11-12` — same five values in CHECK |
| Ladder logic | `recommendation_engine.py:270-279` — ladder stops at `memorize` (exam-relevant) or `continue` (non-exam after test) |
| Continue semantics | `recommendation_engine.py:283-289` — Continue requires `_has_real_mastery_evidence()`; it means “unlock next concept”, not “do another step on this one” |
| UI labels (FR) | `recommendation_engine.py:363-368` — Comprendre / Appliquer / Tester / Mémoriser / **Continuer** |

**Conclusion for stepper:** Show **exactly 4 stages** per concept (Understand, Apply, Test, Memorize). Treat **Continue** as a separate CTA after all applicable stages — e.g. “Passer à la notion suivante” — not as a numbered step in the stack.

**Memorize nuance:** Memorize is only the **recommended next action** when the concept is **exam-relevant** and the student has tested (`recommendation_engine.py:276-277`). For non-exam concepts, the ladder ends at Test → Continue. The stepper UI should either always show 4 stages (with Memorize marked N/A or optional when `!is_exam_relevant`) or hide stage 4 — product decision needed.

### 1.2 Is there a stored “current stage in the 4-step sequence”?

**No persisted ordinal stage.** The engine tracks **evidence flags** and returns **one** `recommended_action` — not a stage index or per-stage timestamps.

| Mechanism | What exists | What’s missing |
|-----------|-------------|----------------|
| `recommend_next_action()` | Returns `{ recommended_action, reason_code, estimated_time_minutes }` (`recommendation_engine.py:226-302`) | No `current_stage`, `completed_stages[]`, or stage timestamps |
| `_scan_evidence()` | Internal booleans: `has_explanation`, `has_applied`, `has_tested` (`recommendation_engine.py:185-215`) | Not exported via API; no `has_memorized` |
| `revision_stage` input | Documented as `new \| learning \| reviewing \| mastered` (informational) (`recommendation_engine.py:234`) | Hardcoded `"learning"` in route (`server.py:1725`); unused in ladder logic |
| `action_recommendations` table | Logs each turn’s **single** recommended action (`p8_action_recommendations.sql`) | Historical recommendations, not a durable stage state machine |
| `concept_mastery` | Aggregate `mastery_score`, `event_count` (`learning_engine.py:534-553`) | No per-action-type completion columns |

**Inferable ordinal (client-side):** From `_scan_evidence` flags + `recommended_action`, you can derive:

- Understand done ⇔ `has_explanation`
- Apply done ⇔ `has_applied`
- Test done ⇔ `has_tested`
- Current step ⇔ first incomplete stage, or `recommended_action` if all prior complete

This is **computed**, not stored — recomputed on each `recommend-next-action` call from up to 40 recent `learning_events` for the concept (`server.py:1612-1629`).

---

## 2. Completion state per stage

### 2.1 Can the backend answer four independent booleans today?

**Partially — 3 of 4, with aggregation required. No dedicated API.**

| Stage | Derivable? | Source logic | Notes |
|-------|------------|--------------|-------|
| Understand | ✅ | `has_explanation` from `_scan_evidence()` | Triggered by `explanation_received`, apply/test events (which also set explanation) |
| Apply | ✅ | `has_applied` | `exercise_completed`, `flashcard_session_completed`, `correct_answer`, `quiz_passed`, etc. |
| Test | ✅ | `has_tested` | `quiz_passed`, `explained_unassisted`, or `correct_answer` on test activities |
| Memorize | ❌ (no dedicated flag) | — | `flashcard_session_completed` increments **`has_applied`**, not a memorize bucket (`recommendation_engine.py:142-143, 196-197`) |

**Schema check:**

- `learning_events` — raw rows with `activity_type`, `tutor_mode`, `classification`, `correct`, `concept_id`, `created_at` (`v2_learning_signals.sql:4-15`; extended in `p4_interpretation_layer.sql`, `p1_learning_events_contract.sql`)
- `concept_mastery` — `mastery_score`, `event_count`, `last_reviewed` (`v2_phase3.sql:38-48`, `p4_interpretation_layer.sql:10`); **no stage columns**
- `interpretation_layer.py` — writes/classifies events; `seconds_since_last_concept_touch()` queries latest event timestamp per concept (`interpretation_layer.py:290-313`) but not per-stage

### 2.2 Exact query/function for “all 4 stage states for concept X, student Y”

**Does not exist as a single function or endpoint today.**

**Closest server-side path (used internally):**

```python
# server.py:1612-1629 + recommendation_engine._scan_evidence
recent_events = _load_concept_events(db, user_id, concept_id, limit=40)
flags = _scan_evidence(recent_events)  # → has_explanation, has_applied, has_tested
```

**To expose 4 stages, you would need:**

1. **Reuse** `_load_concept_events` + `_scan_evidence` (or export a new pure function e.g. `derive_stage_progress(events, is_exam_relevant)`)
2. **Add** `has_memorized` logic — e.g. `flashcard_session_completed` (or `activity_type` in `flashcard`/`revision`) **after** `has_tested`, optionally gated on `is_exam_relevant`
3. **New endpoint** e.g. `GET /api/v1/concepts/{concept_id}/learning-path` — not present; `recommend-next-action` is POST-only and returns one action (`server.py:1680-1804`)

**Raw aggregation fallback (if building client-side):**

```sql
SELECT id, activity_type, tutor_mode, classification, correct, created_at
FROM learning_events
WHERE user_id = $user_id AND concept_id = $concept_id
ORDER BY created_at DESC
LIMIT 40;
```

Then apply the same normalization as `_event_type()` / `_scan_evidence()` in Python (must not duplicate silently — unrecognized `activity_type` raises `UnrecognizedLearningSignalError`).

**Timestamps per stage:** Not stored. Closest approximation: **first event** that satisfies each stage’s evidence rule (scan events oldest-first within the window).

---

## 3. Time estimates

### 3.1 Source of truth

| Layer | Location | Behavior |
|-------|----------|----------|
| **Static defaults** | `recommendation_engine.py:26-33` | `ESTIMATED_MINUTES = { understand: 5, apply: 8, test: 6, memorize: 5, continue: 3 }` |
| **Rule engine output** | `recommendation_engine.py:298-301` | `estimated_time_minutes: ESTIMATED_MINUTES[action]` on every decision |
| **LLM refinement** | `recommendation_copy.py:56-93, 137-219` | Optional override of `estimated_time_minutes` (integer 1–60) for **primary action only** |
| **Fallback on LLM fail** | `recommendation_copy.py:165` | Reverts to `ESTIMATED_MINUTES.get(action, 5)` |
| **API response** | `server.py:1769, 1795-1804` | Persisted on `action_recommendations.estimated_time_minutes`; returned to client |
| **Frontend display** | `GuidedActionCard.jsx:198, 289-291` | Shows `rec.estimated_time_minutes ?? 5` via `t.guidedMinutes` (“{n} min”) |

**Alternate actions:** `other_actions` always use static `ESTIMATED_MINUTES` (`server.py:1756-1760`) — no LLM per alt.

### 3.2 Reuse for stepper

Import **`ESTIMATED_MINUTES`** from `recommendation_engine.py` (or expose via API) for all four stages. Do **not** invent new constants — target design values (“2 min”, “4 min”) differ from current defaults (5/8/6/5); align with product whether to change globals or allow LLM per-stage copy later.

---

## 4. Stage-specific task descriptions

### 4.1 What exists today

| Copy type | Example (FR) | Concept-specific? |
|-----------|--------------|-------------------|
| **Action label** | “Comprendre”, “Appliquer”… | Generic label only (`recommendation_engine.py:363-368`) |
| **prompt_text** (chat CTA) | “Explique-moi clairement « {concept} » avec un exemple simple.” | Template + concept name (`recommendation_engine.py:356-361`) |
| **rationale_text** | “Commence par bien comprendre cette notion…” | Per **reason_code**, not per stage task (`recommendation_engine.py:338-345`) |
| **why_text** | “Aucune preuve d’apprentissage…” | Per reason_code (`recommendation_engine.py:347-354`) |
| **LLM copy** | JSON: `rationale_text`, `why_text`, `prompt_text`, `estimated_time_minutes` | LLM phrases copy for **one chosen action**; must not change action (`recommendation_copy.py:96-124`) |

**Does not exist:** One-line **task descriptions** per stage like “Classer 5 exemples de charges” (Apply) or “Répondre à un mini-quiz sans aide” (Test). Static prompts are **mode-level** (“Propose-moi un exercice guidé…”), not exercise-specific instructions derived from course content.

### 4.2 Generation path

```
recommend_next_action (rule engine, pure)
  → generate_recommendation_copy (LLM or resolve_static_copy)
  → POST /api/chat/recommend-next-action
  → GuidedActionCard (single action)
```

For a **4-stage stepper**, you would need either:

- **New copy fields** per stage (4× `task_description` + optional LLM batch prompt), or
- **Client-side** mapping from action → static i18n string (still generic), or
- **Course-graph-aware** generation (concept definition + doc chunks) — **not wired** today

---

## 5. “Conseil Kapsul” tip

### 5.1 Existing mechanisms (audit)

| Mechanism | Scope | Reusable for stepper tip? |
|-----------|-------|---------------------------|
| `GuidedActionCard` “Conseil de Kapsul” | Per assistant turn, per concept | **Partial** — shows `rationale_text` for **next action only** (`GuidedActionCard.jsx:257-270`; i18n `guidedAdviceTitle` = “Conseil de Kapsul”) |
| `why_text` on same card | Same | Secondary explanation, still action-specific |
| `morning-briefing` | Dashboard, session-level LLM | **No** — generic daily message (`server.py:3799-3846`) |
| Orchestrator | Course-level next action | **No** — `OrchestratorRecommendationCard.jsx`; not concept-path tips |
| Exercise `hint` in templates | In-exercise (Socratic, Practice) | **No** — per-question hints from API response (`ChatTemplates.jsx:481-504, 825-830`) |
| Editor “Suggestion Kapsul” | Master doc sections | **No** — `EditorPanel.jsx:25-63`, unrelated surface |
| `weakLinkHint` | Dashboard static i18n | **No** — `hub.json` / `StudentDashboard.jsx:385` |
| SSE `learning_push` | Refetch hint after event write | **No** — transport only (`learning_push.py`, `server.py:4453-4464`) |
| Spaced repetition | `scheduled_reviews` | Scheduling metadata, not study tips |

### 5.2 Conclusion

**No existing tip generator** produces contextual “Conseil Kapsul” study advice for a concept’s learning path. Closest reuse:

- **`rationale_text` / `why_text`** from recommendation copy (static or LLM) for the **current** stage
- **New prompt work** for path-level tips (e.g. spaced repetition advice when Test complete, interleaving when Apply stuck) — likely a small extension to `recommendation_copy.py` or a dedicated `learning_path_copy.py`

---

## 6. Where should this component live?

### 6.1 Component tree & data patterns

| Surface | File | Concept context | Data fetch today | Fit for full 4-stage stepper |
|---------|------|-----------------|------------------|------------------------------|
| **Chat (inline)** | `StudentChatPanel.jsx:801-809` | `m.concept_id` + `m.turn_id` per assistant message | `fetchNextActionRecommendation({ conceptId, turnId })` → `POST /api/chat/recommend-next-action` | **Best primary fit** — already concept-scoped; user is actively learning the notion |
| **Guided action card** | `GuidedActionCard.jsx` | Same props | Same API; one action + `other_actions` chips | **Extend/replace** — stepper is the natural evolution of this card |
| **Subjects detail** | `SubjectPanel.jsx` | Course-level; concepts as rows (`ConceptRow.jsx`) | `useLearningState()` → `GET /api/v1/learning-state` (global/course); `fetchCourseKnowledgeGraph` | **Secondary** — shows mastery % / state (`maitrise`/`fragile`/…), not learning ladder; no per-concept path fetch |
| **Subject detail (alt)** | `SubjectDetailPanel.jsx` | Course drill-down | `fetchLearningState(userId, { courseId })` + `useWeaknessEvidence` | Same — course KPIs, weakness panel, no concept path |
| **Dashboard** | `StudentDashboard.jsx` | Course-level orchestrator | `useLearningState()`, `useOrchestratorRecommendation(courseId)`, `morning-briefing` | **Poor fit** — no single active concept; orchestrator is one-line session plan |

### 6.2 Recommended placement

1. **Primary:** Inline in **chat**, below assistant answers (alongside or replacing `GuidedActionCard`) when `concept_id` is known — matches existing gate (`turn_id` + `concept_id`).
2. **Secondary:** **Subject detail** when user selects/opens a specific concept row — requires new per-concept API + click handler on `ConceptRow` (today only `onOpenChat` without concept id propagation in panel list).
3. **Not recommended first:** Dashboard — wrong granularity; would need concept picker.

### 6.3 Fetch pattern to follow

Mirror `GuidedActionCard`:

- Auth via `getAuthHeaders()` / `apiFetch`
- Concept-scoped POST/GET after turn completes
- Invalidate on `kapsul:learning-updated` / SSE (`useLearningState.jsx:96-99`, `learningNotify.js`)

For persistent stepper across turns, fetch should **not** require `turn_id` (today’s recommend endpoint **requires** both `concept_id` and `turn_id` — `server.py:1700-1701`). A new read endpoint keyed only by `concept_id` is likely needed for “show full path whenever this concept is active”.

---

## 7. Gap summary

| Requirement (target design) | Backend data exists? | Frontend component exists? | Build effort |
|---------------------------|----------------------|----------------------------|--------------|
| 4 stages: Understand / Apply / Test / Memorize | ✅ Ladder defined; Continue is separate 5th action | ❌ | **Reuse** `ACTIONS[:4]` + labels from `recommendation_engine.py` / i18n |
| Continue not shown as 5th stage | ✅ Engine distinguishes Continue | ❌ | **Reuse** — UI omits Continue from stack; optional footer CTA |
| Completion: Understand | ✅ `has_explanation` via `_scan_evidence` | ❌ | **New aggregation** — export flags; no DB change |
| Completion: Apply | ✅ `has_applied` | ❌ | **New aggregation** |
| Completion: Test | ✅ `has_tested` | ❌ | **New aggregation** |
| Completion: Memorize | ❌ No `has_memorized`; flashcards count as Apply | ❌ | **New aggregation logic** (define rule: post-test flashcard/recall event) |
| Per-stage timestamps | ❌ | ❌ | **New aggregation** (min `created_at` per stage from events) or defer |
| Current stage ordinal | ⚠️ Inferable from flags + `recommended_action`, not stored | ❌ | **New aggregation** in engine; expose in API |
| Time estimate per stage | ✅ `ESTIMATED_MINUTES` | ⚠️ Single value on card only | **Reuse** constants; optional LLM later |
| Stage-specific task description (one-liner) | ❌ Only generic `prompt_text` templates | ❌ | **New LLM prompt** or static i18n per action (generic) |
| “Conseil Kapsul” tip box | ⚠️ `rationale_text` for next action only | ⚠️ Card title only | **New prompt/logic** for path-level tip |
| Full sequence visible at once | ❌ API returns one `recommended_action` | ❌ `GuidedActionCard` = one action | **New backend endpoint** + **new React component** |
| Persistent across chat turns | ⚠️ Events persist; no path endpoint | ❌ Card re-fetches per turn | **New endpoint** (concept-only, no turn_id) |
| Exam-relevant → Memorize stage | ✅ `is_exam_relevant` on concept (`server.py:1605`) | ❌ | **Reuse** in stage-4 visibility/rules |

---

## 8. Suggested build sequence (scoping only)

1. **Export** `derive_concept_stage_progress(events, is_exam_relevant)` from `recommendation_engine.py` (wrap `_scan_evidence` + memorize rule + ordinal).
2. **Add** `GET /api/v1/concepts/{concept_id}/learning-path` returning `{ stages: [{ action, label, task_description, estimated_minutes, completed, completed_at? }], tip, recommended_action }`.
3. **Generate** 4× copy via batch LLM call or static templates initially; tip = extended `rationale_text` or new prompt.
4. **Build** `LearningPathStepper.jsx`; wire in `StudentChatPanel` when `concept_id` present; optionally Subject concept drill-down later.
5. **Decide** Memorize stage UX for non-exam concepts (hide vs. show as optional).

---

## 9. Key file index

| Topic | Path |
|-------|------|
| Action enum & ladder | `recommendation_engine.py:14-33, 185-302, 356-425` |
| Evidence → event types | `recommendation_engine.py:102-215` |
| LLM copy | `recommendation_copy.py` |
| Recommend API | `server.py:1612-1804` |
| Events schema | `supabase/migrations/v2_learning_signals.sql`, `p1_learning_events_contract.sql` |
| Mastery schema | `supabase/migrations/v2_phase3.sql`, `p4_interpretation_layer.sql` |
| Learning state API | `server.py:4419-4450`, `learning_engine.py:576-741` |
| Single-action UI | `src/kapsul/chat-mvp/GuidedActionCard.jsx` |
| Chat integration | `src/kapsul/chat-mvp/StudentChatPanel.jsx:801-809` |
| Action → chat mode | `src/kapsul/chat-mvp/studentChatModes.js:171-177` |
| Subjects / concepts | `src/kapsul/student/SubjectPanel.jsx`, `ConceptRow.jsx`, `conceptState.js` |
| Prior audit (guided actions) | `docs/AUDIT_feedbacks_kapsul_v2_2026-07-17.md` §13–16 |
