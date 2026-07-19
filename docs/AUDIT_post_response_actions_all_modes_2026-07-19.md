# Audit: PostResponseActions across all 5 chat modes

**Date:** 2026-07-19  
**Scope:** Diagnostic only — no code changes  
**Reported symptom:** Victor — “advices don’t work in training mode” (Entraînement / Practice). Screenshot shows the 4-stage learning ladder (stepper) visible in Practice, which appears to contradict a total failure.  
**Question:** Did Parts A–F land? Is this Practice-specific, a partial fix, or a race?

---

## Executive summary

**Parts A–F largely shipped in the current codebase.** `PostResponseActions.jsx` exists and is wired under all five mode branches in `StudentChatPanel.jsx`. Backend completion endpoints for Verify and Revision exist; Practice grade and Socratic synthesis return `turn_id` + `concept_id`.

Victor’s report is **most consistent with a partial UI success by design**, not a missing Part B:

1. **`PostResponseActions` intentionally renders the stepper with only `conceptId`, but `GuidedActionCard` also requires `turnId`.** The frontend test suite explicitly asserts “stepper only when `turnId` is missing” (`tests/frontend/PostResponseActions.test.jsx:47–52`). The stepper can therefore appear while the actionable recommendation card (“Conseil de Kapsul” + **Do this / See other options**) does not.
2. **`GuidedActionCard` fails silently** — fetch errors and empty responses render `null` with only a `console.error` (`GuidedActionCard.jsx:180–196`). The stepper uses a separate API and can succeed independently.
3. **`patchMessageCompletion` fails silently** when the backend returns a null `concept_id` (`StudentLibrary.jsx:844–845`). No `gradeCompleted` → structured modes show nothing; this is a different failure mode from Victor’s stepper-visible case.
4. **The stepper is not interactive** — stage rows have no click handlers (`LearningPathStepper.jsx:88–173`). The yellow “Conseil Kapsul” tip at the bottom is **static copy** from `GET /api/v1/concepts/{id}/learning-path`, not the live recommendation card.

**Root cause class for Victor:** Likely **(a) stepper visible, GuidedActionCard missing or mistaken for “the advice”**, plus **(b) non-actionable stepper UI**; less likely a React race (components re-render on patch; `GuidedActionCard` `useEffect` depends on `turnId`).

**Fix direction (when implementing):** Not “build Parts A–F from scratch” — **harden what shipped**: unify visibility gates, stop silent failures in `GuidedActionCard` / `patchMessageCompletion`, ensure every completion path returns resolvable `concept_id`, and clarify UX (actionable card vs read-only ladder).

---

## 1. Did Part A actually land?

| Check | Result |
|-------|--------|
| `src/kapsul/chat-mvp/PostResponseActions.jsx` exists | **Yes** |
| Renders GuidedActionCard + LearningPathStepper together | **Yes** — single wrapper, card first, stepper second (`PostResponseActions.jsx:52–63`) |
| Gating | **Asymmetric:** `showGuided = visible && turnId && conceptId`; `showStepper = visible && conceptId` (`PostResponseActions.jsx:21–22`) |
| Imported in each mode branch in `StudentChatPanel.jsx` | **Yes** — Socratic `:810`, Practice `:843`, Verify `:875`, Revision `:908`, Explanation plain branch `:990` |

Part A **landed**.

```21:22:src/kapsul/chat-mvp/PostResponseActions.jsx
  const showGuided = Boolean(visible && turnId && conceptId);
  const showStepper = Boolean(visible && conceptId);
```

---

## 2. Part B — Practice mode (Entraînement)

Victor’s reported mode. Trace:

| Step | Spec requirement | Actual | Status |
|------|------------------|--------|--------|
| **a)** `handlePracticeSubmit` patches `{ turn_id, concept_id, gradeCompleted: true }` | Required | `patchMessageCompletion(messageId, result)` sets all three (`StudentLibrary.jsx:888–891`, `844–855`) | **OK** |
| **b)** `gradeLibraryPracticeAttempt` returns `turn_id` + `concept_id` | Required | Grade handler mints/passes `turn_id`, calls `record_interpreted_learning_event`, returns `{ turn_id, concept_id, … }` (`server.py:2853–2866`, `learning_engine.py:1356–1368`) | **OK — no regression vs prior audit** |
| **c)** `<PostResponseActions>` below `TemplatePractice`, `visible={!!m.gradeCompleted}` | Required | Present (`StudentChatPanel.jsx:843–851`) | **OK** |
| **d)** `TemplatePractice` passes `messageId` into `onSubmit` | Required | `onSubmit({ …, messageId })` (`ChatTemplates.jsx:716–724`), `messageId={m.id}` (`StudentChatPanel.jsx:829`) | **OK** |

**Additional Practice notes:**

- `gradeLibraryPracticeAttempt` accepts optional `turnId` in `api.js:435–443`, but **`handlePracticeSubmit` does not pass it**. Backend always mints a new UUID (`server.py:2853`). Harmless for recommendations.
- **`patchMessageCompletion` no-ops if `concept_id` is null** even when `turn_id` is returned — e.g. when `grade_practice_attempt` cannot match a graph concept (`interpretation_layer.py:449–452`, `480`). User completes exercise but **no** `gradeCompleted`, **no** PostResponseActions at all.
- **No integration tests** for Practice → patch → PostResponseActions (only unit tests with mocks).

Part B **landed in code**; runtime can still fail on null `concept_id` or GuidedActionCard fetch.

---

## 3. Part C — Verification mode

| Check | Result |
|-------|--------|
| **a)** `POST /api/library/verify/{session_id}/complete` | **Exists** (`server.py:2947–2986`) |
| **b)** Without it, no batch `turn_id` | N/A — endpoint present |
| **c)** Frontend calls after quiz + patches message | **Yes** — `completeVerifyQuiz` (`api.js:458–474`), `handleVerifySubmit` (`StudentLibrary.jsx:858–874`) |
| **d)** `<PostResponseActions>` below `TemplateVerify` | **Yes** (`StudentChatPanel.jsx:875–883`), `visible={Boolean(m.gradeCompleted)}` |

`TemplateVerify` passes `messageId` on submit (`ChatTemplates.jsx:920–932`).

**Gap:** `concept_id` comes from `interpret_chat_turn` on concatenated question text (`server.py:2966–2982`). Weak/no graph match → null `concept_id` → **silent patch failure**.

Part C **landed**.

---

## 4. Part D — Revision mode

| Check | Result |
|-------|--------|
| **a)** `POST /api/library/revision/{session_id}/complete` | **Exists** (`server.py:2989–3019`) |
| **b)** `TemplateRevision` detects deck completion | **Yes** — last card calls `finishDeck` → `onDeckComplete` (`ChatTemplates.jsx:1074–1100`) |
| **c)** `<PostResponseActions>` below template, gated on completion | **Yes** (`StudentChatPanel.jsx:908–916`), gated via patched `gradeCompleted` |

Part D **landed**. Same **`concept_id` null → silent patch failure** risk as Verify.

---

## 5. Part E — Socratic mode

| Check | Result |
|-------|--------|
| **a)** Synthesis response includes `turn_id` + `concept_id` when complete | **Conditional** — only when `question_number >= 4`, user authenticated, and `_record_structured_completion_turn` succeeds (`server.py:2234–2266`) |
| **b)** `useLibraryChat` extracts on synthesis | **Yes** — `applySocraticCompletionFields` sets `turn_id`, `concept_id`, `gradeCompleted` (`useLibraryChat.js:42–51`, `249–252`, `323–326`) |
| **c)** `<PostResponseActions>` below `TemplateSocratic` | **Yes** (`StudentChatPanel.jsx:810–818`), `visible={Boolean(m.gradeCompleted)}` |

**Gaps:**

- If synthesis recording throws (non-HTTP), server logs and **returns synthesis JSON without `turn_id`** (`server.py:2269–2270`) → client never sets `gradeCompleted`.
- Without auth header on `/api/socratic`, completion turn is skipped entirely.

Part E **landed**, with **auth / interpretation dependency**.

---

## 6. Part F — Explanation mode

| Check | Result |
|-------|--------|
| **a)** `<PostResponseActions>` in plain-assistant branch | **Yes** (`StudentChatPanel.jsx:987–998`) |
| **b)** Same `conceptId` + `turnId` gate inside component | **Same component**, but **different `visible` prop:** `Boolean(m.content && m.concept_id)` — **not** `gradeCompleted` |

Explanation also defers mount while mini-check is incomplete (`StudentChatPanel.jsx:987–988`).

`turn_id` + `concept_id` arrive from SSE `onLearningEvent` during stream (`useLibraryChat.js:484–492`). Server emits `turn_id` even when `concept_id` is null; stepper requires `concept_id`, so both gates align when the ladder shows.

Part F **landed**; Explanation is still the **most complete** happy path.

---

## 7. Race condition check

### GuidedActionCard fetch (`POST /api/chat/recommend-next-action`)

- Called from `GuidedActionCard` when both `turnId` and `conceptId` are truthy (`GuidedActionCard.jsx:162–191`).
- Backend requires both fields (`server.py:1759–1760`); returns 200 with recommendation payload even for `no_evidence` (`recommendation_engine.py:461–467`, `server.py:1854–1862`).
- **On HTTP error:** `setFailed(true)` → component returns **`null`** (silent) (`GuidedActionCard.jsx:194`).

### `turn_id` null when stepper visible

**Possible by design** when `visible && conceptId && !turnId`:

- **`PostResponseActions` asymmetric gates** (see §1).
- Explanation: `visible` does not require `turn_id`; if `concept_id` is patched before `turn_id` in separate updates, one frame could show stepper-only — unlikely because `onLearningEvent` patches both atomically from one SSE payload.

**Not possible in dedicated Practice branch after successful patch:** `patchMessageCompletion` sets `turn_id`, `concept_id`, and `gradeCompleted` together or returns early (`StudentLibrary.jsx:844–855`). If Victor is truly in **structured Practice** with `gradeCompleted === true`, `turn_id` must be on the message.

**Re-render after patch:** `PostResponseActions` passes `m.turn_id` / `m.concept_id` from message state; `GuidedActionCard` re-fetches when `turnId` changes (`useEffect` deps). **No “stuck null props” bug identified.**

### Stepper vs card API independence

| Surface | API | Needs `turn_id`? | On failure |
|---------|-----|------------------|------------|
| GuidedActionCard | `POST /api/chat/recommend-next-action` | Yes | Renders nothing |
| LearningPathStepper | `GET /api/v1/concepts/{id}/learning-path` | No | Renders nothing |
| HelperTip overlay | Static i18n via `showTip('tip_learning_path_stepper')` | No | Helper mode off → no tip |

**Conclusion:** Victor’s “stepper but no advice” is **not a classic race**; it matches **intentional asymmetric gating** and/or **silent GuidedActionCard failure**, not stale React state.

---

## 8. What Victor likely sees

| UI element | French label | Source | Actionable? |
|------------|--------------|--------|-------------|
| **GuidedActionCard** | “Conseil de Kapsul” + recommended badge | `POST /api/chat/recommend-next-action` | **Yes** — “Do this”, “See other options”, mode-switch modal |
| **LearningPathStepper stages** | Comprendre / Appliquer / Tester / Mémoriser | `GET …/learning-path` static stage copy | **No** — display-only rows, no `onClick` |
| **Yellow tip under stepper** | “Conseil Kapsul” (`learningPathTipTitle`) | Static `data.tip` from `build_concept_learning_path` (`recommendation_engine.py:729`) | **No** — read-only rationale text |
| **HelperTip bubble** | Onboarding helper copy | `helperTip.learningPathStepper` i18n | Dismissible tooltip, not the recommendation engine |

**Most likely reading of Victor’s report:**

- Screenshot shows **LearningPathStepper + static Conseil tip** (Part A stepper half).
- **GuidedActionCard above the stepper is absent** because `turn_id` was missing at mount **or** `recommend-next-action` failed silently.
- Victor expects **clickable “next step” actions**; the stepper **looks** like a ladder but does not navigate modes or insert prompts.

**If screenshot is Practice after grading and patch succeeded:** investigate **`recommend-next-action` network failures** (401, 503, timeout) in browser devtools — the UI will show no card with no user-visible error.

---

## 9. Summary

### 9.1 Parts A–F — landed vs incomplete

| Part | Description | Landed? | Notes |
|------|-------------|---------|-------|
| **A** | Shared `PostResponseActions` | **Yes** | Asymmetric gates (stepper ⊂ guided prerequisites) |
| **B** | Practice after grade | **Yes** | Silent patch skip if `concept_id` null; silent card hide on fetch error |
| **C** | Verify batch complete + UI | **Yes** | Backend + frontend wired; `concept_id` interpretation fragile |
| **D** | Revision deck complete + UI | **Yes** | Same interpretation fragility |
| **E** | Socratic synthesis turn | **Mostly** | Depends on auth + successful completion turn |
| **F** | Explanation cleanup | **Yes** | Different `visible` gate; still the reference happy path |

Nothing in Parts A–F appears **wholly unimplemented** in the current tree. Gaps are **runtime / UX / silent failure**, not missing files.

### 9.2 Per-mode matrix

| Mode | GuidedActionCard renders? | Stepper renders? | Conseil tip renders? | End-to-end works? |
|------|---------------------------|------------------|----------------------|-------------------|
| **Explanation** | When `content && concept_id && turn_id` | When `content && concept_id` | When learning-path fetch succeeds | **Partial** — concept match on student message only; mini-check deferral |
| **Practice** | After grade, if patch OK + fetch OK | After grade, if patch OK | Same | **Partial** — Victor symptom fits card missing while stepper shows if fetch fails; full failure if `concept_id` null |
| **Verification** | After submit, if patch OK + fetch OK | Same | Same | **Partial** — batch endpoint exists; concept resolution may fail |
| **Revision** | After deck complete, if patch OK + fetch OK | Same | Same | **Partial** |
| **Socratic** | After synthesis, if completion turn OK + fetch OK | Same | Same | **Partial** — no card if synthesis turn not recorded |

### 9.3 Root cause for Victor

**Primary:** Actionable **GuidedActionCard** missing or unrecognized while **read-only LearningPathStepper** (and static “Conseil Kapsul” tip) **does** appear — consistent with `PostResponseActions` design and `GuidedActionCard` silent error handling, **not** with “Part B never shipped.”

**Secondary:** User expects stepper rows to **do something**; they are informational only.

**Tertiary:** If nothing appears after Practice submit, **`patchMessageCompletion` silent no-op** (`concept_id` null from graph match) — different symptom (no stepper either).

### 9.4 Recommended fix type (when approved)

| Priority | Fix |
|----------|-----|
| 1 | **Wire / harden existing pieces** — do not re-scaffold Part A |
| 2 | Surface GuidedActionCard fetch errors (or retry), don’t return `null` on failure |
| 3 | Log or banner when `patchMessageCompletion` skips (null `concept_id` / `turn_id`) |
| 4 | Align `visible` semantics across modes (e.g. require both IDs before showing stepper, or mint `turn_id` on all completion paths before mount) |
| 5 | Optional UX: make stepper stages launch modes / insert prompts, or visually distinguish “ladder progress” from “recommended next action” |
| 6 | Integration tests: Practice grade → message patch → both children mount; verify/revision complete endpoints |

---

## Key file references

| Area | Path |
|------|------|
| Wrapper | `src/kapsul/chat-mvp/PostResponseActions.jsx` |
| Actionable card | `src/kapsul/chat-mvp/GuidedActionCard.jsx` |
| Read-only ladder | `src/kapsul/chat-mvp/LearningPathStepper.jsx` |
| Mode wiring | `src/kapsul/chat-mvp/StudentChatPanel.jsx:801–998` |
| Completion patch | `src/kapsul/chat-mvp/StudentLibrary.jsx:844–919` |
| Practice grade API | `server.py:2801–2866` |
| Verify / Revision complete | `server.py:2947–3019` |
| Socratic synthesis turn | `server.py:2234–2266` |
| Recommend API | `server.py:1739–1862` |
| Prior audit (pre-fix) | `docs/AUDIT_guided_action_card_modes_2026-07-18.md` |

---

*Diagnostic audit only — no application code was modified.*
