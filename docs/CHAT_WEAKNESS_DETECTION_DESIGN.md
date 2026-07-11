# Chat-Derived Weakness Detection — Design Blueprint

**Status:** Design + audit only (no implementation in this pass)  
**Date:** July 11, 2026  
**Hard constraint:** Weakness is **computed from graph evidence** and **displayed**; the tutor LLM must **never improvise a standing diagnosis**.

---

## Executive summary

Today, live library chat (`POST /api/library/chat/{session_id}`) runs an interpretation layer before the tutor responds, but **the default mode (`explication`) classifies almost all turns as `not_applicable`**, which **writes a `learning_events` row without updating mastery and without counting as weakness** in the orchestrator. Real weakness signal today comes almost entirely from **`verification` mode incorrect answers** and legacy quiz events (`POST /api/v1/learning-events`).

To detect weakness from **chat engagement** (repeated returns, confusion, shallow loops) without hallucination, we need:

1. A **signal ledger** that records every concept touch — including `not_applicable` explication turns — as *engagement evidence*, separate from *mastery grading*.
2. A **parallel weakness accumulator** with explicit confidence, traceable to event IDs.
3. A **compute vs narrate firewall** so the tutor only explains pre-computed weakness; it never infers it from “you asked about BoP three times.”

---

## 1. Signal inventory (per turn on `POST /api/library/chat/{session_id}`)

### 1.1 Request path (what happens on each turn)

| Step | What runs | File:line |
|------|-----------|-----------|
| Auth + session load | `library_chat` loads `student_sessions`, chunks, messages | `server.py:2610–2627` |
| **Interpretation (pre-tutor)** | `_record_library_turn_interpretation` → `interpret_chat_turn` → `record_interpreted_learning_event` | `server.py:2629–2632`, `2557–2601` |
| Cognitive engine | `_run_v2_cognitive` (defaults if client omits signals) | `server.py:2653–2667`, `793–829` |
| RAG retrieval | embed message → `find_relevant_chunks` (top 5) → `build_evidence_pack` | `server.py:2696–2727` |
| Tutor LLM stream | Mistral chat with mode prompt + RAG context | `server.py:2742–2767` |
| Post-turn persistence | `student_messages`, `cognitive_load_log`, `agent_interactions`, optional `engagement_signals` | `server.py:2769–2787`, `862–929` |
| SSE to client | `learning_event` payload, `sources`, `cognitive` meta | `server.py:2751–2790` |

Client payload today (`streamLibraryChat`): `message`, `history`, `enabled_sources`, `mode` only — **no** `response_time_ms`, `hints_requested`, or behavioural fields (`api.js:515–520`).

---

### 1.2 What `interpret_chat_turn` extracts

```316:385:interpretation_layer.py
def interpret_chat_turn(...) -> dict[str, Any]:
    # ...
    concept_ids, match_confidence = match_concepts(...)
    # ...
    clf = classify_understanding(...)
    sec_since = seconds_since_last_concept_touch(...)
    return {
        "concept_id": primary_id,
        "concept_name": primary_label,
        "concept_ids": concept_ids,
        "classification": clf["classification"],
        "graph_source": graph_source,
        "course_id": course_id,
        "tutor_mode": tutor_mode,
        "student_expressed_confidence": clf.get("student_expressed_confidence"),
        "seconds_since_last_touch": sec_since,
        "hints_requested": hints_requested,
        "match_confidence": match_confidence,
        "reason": clf.get("reason") or "",
    }
```

| Field | Source | Method | Stored in `learning_events` today? |
|-------|--------|--------|-----------------------------------|
| `concept_id` / `concept_name` | P2 graph or session `knowledge_map` | LLM match (`match_concepts`, `interpretation_layer.py:156–205`) | **Y** (`concept_id`, `concept_name`) |
| `concept_ids` (up to 2) | Same | LLM | **N** — only primary persisted |
| `match_confidence` | LLM | `high` / `medium` / `low` | **N** — discarded at persist |
| `classification` | LLM + mode rules | `classify_understanding` (`208–287`) | **Y** (`classification`) |
| `student_expressed_confidence` | LLM | optional `high`/`medium`/`low` | **Y** (`self_reported_confidence`) |
| `reason` | LLM one-liner | classifier | **N** — discarded (not in `event_row`) |
| `graph_source` | DB lookup | `p2` or `session_llm` | **Y** |
| `course_id` | `library_documents` | deterministic | **Y** |
| `tutor_mode` | request body | deterministic | **Y** (`tutor_mode`, `activity_type`) |
| `seconds_since_last_touch` | `learning_events` query | deterministic | **Y** |
| `hints_requested` | param (always 0 live) | — | **Y** but always 0 (`server.py:2575–2585` never passes it) |
| `correct` | derived | `incorrect`/`confused` → false; `correct`/`partially_correct` → true; `not_applicable` → **null** | **Y** (`learning_engine.py:688–695`, `919`) |

**Low-confidence match short-circuit:** if `match_confidence == "low"` or no IDs, interpretation returns early with `classification: not_applicable`, `concept_id: null` — no classifier call (`interpretation_layer.py:344–358`).

---

### 1.3 Signals captured elsewhere on the same turn (not in interpretation return)

| Signal | Where captured | Persisted? | Linked to `learning_events.id`? |
|--------|----------------|------------|--------------------------------|
| Raw student message | request `body.message` | **Y** → `student_messages` after tutor finishes (`server.py:2769`) | **N** |
| Tutor full response | stream accumulator | **Y** → `student_messages`, truncated → `agent_interactions` (`server.py:2769–909`) | **N** |
| RAG chunks (doc, index, score, text[:300]) | `find_relevant_chunks` | **N** — SSE `sources` only (`server.py:2718–2727`) | **N** |
| `response_time_ms` | client (defaults 10000) | **Y** → `cognitive_load_log` (`server.py:887`, `2641–2642`) | **N** |
| Message length, error/retry counts | client (defaults 0) | **Y** → `cognitive_load_log` | **N** |
| Load zone / engagement / frustration | `CognitiveDecisionEngine` | **Y** → `cognitive_load_log`, `engagement_signals` | **N** |
| Mode switches, rage clicks, etc. | client v2 path only | **N** on library chat (not sent) | **N** |

**Join gap:** `learning_events`, `student_messages`, `cognitive_load_log`, and `agent_interactions` share `session_id` + approximate `created_at` but **no `turn_id` or `learning_event_id` foreign key**. Cross-turn reasoning (re-ask detection, tutor-correction loops) requires timestamp alignment or a new correlation ID.

---

### 1.4 `learning_events` — stored today vs could store

**Written today** (`learning_engine.py:907–926`):

```
user_id, session_id, course_id, concept_id, concept_name,
target_type, target_id, activity_type, tutor_mode, classification,
graph_source, correct, misconception, hints_requested,
self_reported_confidence, seconds_since_last_touch, time_spent_sec
```

**Schema exists but unused on live chat path:**

| Column | Could hold | Live chat today |
|--------|------------|-----------------|
| `score` | Per-turn signal weight (0–1) | Not set |
| `time_spent_sec` | Turn duration | Not set (client doesn't send) |
| `attempts` | Re-ask / retry count for this concept | Not set |
| `free_text_answer` | Student message excerpt (audit trail) | Not set |
| `self_reported_difficulty` | Student “hard/easy” | Not set |

**Needs migration (proposed):**

| Column | Purpose |
|--------|---------|
| `signal_type` | e.g. `concept_touch`, `quiz_fail`, `confusion_marker`, `re_ask` |
| `signal_weight` | Float used in weakness accumulator |
| `match_confidence` | Preserve LLM match quality |
| `classifier_reason` | Short LLM reason (display only, not diagnosis) |
| `secondary_concept_ids` | JSON array for multi-concept turns |
| `turn_id` | UUID correlating message, event, cognitive log |
| `evidence_event_ids` | For derived weakness rows (traceability) |

---

### 1.5 Confirmation: explication turns → `not_applicable` → no weakness signal

Three mechanisms enforce this today:

**A. Mode rules instruct the classifier not to grade explication questions:**

```26:29:interpretation_layer.py
    "explication": (
        "The student is asking for an explanation or information. "
        "Do NOT grade as correct/incorrect unless they explicitly state an answer to test. "
        "Default to not_applicable for pure questions."
    ),
```

**B. Classification guide explicitly maps pure questions to `not_applicable`:**

```248:254:interpretation_layer.py
Classification guide:
- correct: clearly demonstrates accurate understanding
- partially_correct: partly right, missing key pieces
- incorrect: wrong factual claim or answer
- confused: asking for help, stuck, not attempting an answer
- not_applicable: pure question with no answer being evaluated (common in explication mode)
```

**C. Pipeline skips mastery update and orchestrator weakness count for `not_applicable`:**

```931:935:learning_engine.py
    if concept_id and classification != "not_applicable":
        new_mastery = _update_concept_mastery_ema(
            db, user_id, session_id, concept_id, concept_name,
            classification, course_id=course_id,
        )
```

Orchestrator Rule A only counts `confused` and `incorrect` (`orchestrator.py:30`, `116–129`). Explication `not_applicable` events are invisible to weakness recommendations.

Verified in `scripts/verify_interpretation_layer.py:125–137` and Day 6 script turn 1 (`verify_day6_e2e_chain.py:166–172`).

**Implication:** A student who asks about Balance of Payments (BoP) five times in explication mode produces **five `learning_events` with matched `concept_id` but zero weakness signal** — the exact gap that enables a tutor to improvise “you seem weak on BoP because you keep asking.”

---

### 1.6 Signal inventory table

| Signal | Source table / code | Deterministic / LLM | In data today? |
|--------|---------------------|---------------------|----------------|
| Concept match (primary) | `interpret_chat_turn` → `learning_events.concept_id` | LLM (+ graph constraint) | **Y** |
| Concept match (secondary) | `interpret_chat_turn.concept_ids[1]` | LLM | **N** |
| Match confidence | `interpret_chat_turn` | LLM | **N** |
| Classification | `learning_events.classification` | LLM (+ mode rules) | **Y** |
| Classifier reason | `interpret_chat_turn.reason` | LLM | **N** |
| Correct boolean | `learning_events.correct` | Derived from classification | **Y** (null if N/A) |
| Tutor mode | `learning_events.tutor_mode` | Request | **Y** |
| Graph source (P2 vs session) | `learning_events.graph_source` | Deterministic | **Y** |
| Seconds since last concept touch | `learning_events.seconds_since_last_touch` | Deterministic (DB query) | **Y** |
| Hints requested | `learning_events.hints_requested` | Client (always 0 live) | **Y** (always 0) |
| Student expressed confidence | `learning_events.self_reported_confidence` | LLM | **Y** (often null) |
| Raw student message | `student_messages` | — | **Y** (unlinked) |
| Tutor response | `student_messages` / `agent_interactions` | LLM | **Y** (truncated, unlinked) |
| RAG chunks retrieved | SSE `sources` only | Deterministic (embedding) | **N** |
| Response time | `cognitive_load_log.response_time_ms` | Client (default 10s) | **Y** (low quality) |
| Cognitive load zone | `cognitive_load_log.load_zone` | Heuristic engine | **Y** (unlinked) |
| Engagement / frustration | `engagement_signals` | Heuristic engine | **Y** (unlinked) |
| Quiz correct/incorrect | `POST /api/v1/learning-events` | Client boolean → classification | **Y** (separate path) |
| Mastery EMA | `concept_mastery.mastery_score` | Derived (skips N/A) | **Y** |
| Weak concepts list | `compute_course_scoped_state` → `_weakest_concepts` | Derived from mastery only | **Y** (mastery proxy, not chat engagement) |

---

## 2. Chat-derived weakness signal taxonomy

Design principle: every accepted signal must be **grounded in a persisted field or deterministic query**. No signal may depend on the tutor LLM’s runtime inference of standing weakness.

### 2.1 Candidate evaluation

| Candidate signal | Verdict | Detection | vs quiz fail weight | Notes |
|------------------|---------|-----------|---------------------|-------|
| **Repeated returns to same concept** | **ACCEPT** (Phase 1) | Deterministic: `COUNT(learning_events WHERE concept_id=X AND created_at > window)` including `not_applicable` | **0.12** per touch above threshold | Threshold: ≥3 touches in 10 events or 7 days. Asking ≠ failing, but sustained return is engagement evidence. |
| **Student-language confusion markers** | **ACCEPT** (Phase 2, guarded) | Hybrid: regex (`je ne comprends pas`, `wait why`, `j'ai pas compris`) + LLM `confused` in gradable modes | Regex: **0.08**; LLM `confused`: **0.25** | Reject regex-only as sufficient for flag. LLM `confused` in **explication** downgraded to **0.10** (high false-positive risk). |
| **Shallow-depth engagement** | **ACCEPT** (Phase 2, proxy) | Deterministic: ≥4 `explication` events on same `concept_id`, zero `verification`/`entrainement`/`teach_back` in window | **0.20** (one-time bucket) | Cannot reliably detect “definitional vs deep” without NLP; mode histogram is honest proxy. |
| **Student assertion contradicted** | **ACCEPT** (exists) | LLM `incorrect` in gradable modes | **0.85** in `verification`; **0.55** in `socratique`/`entrainement` | Already in pipeline. Heaviest chat signal, still below quiz. |
| **Tutor-correction → student re-ask loop** | **ACCEPT** (Phase 2) | Semi-deterministic: `student_messages` sequence — assistant message contains correction markers, next user message matches same `concept_id` with similarity > 0.4 | **0.30** per loop (max 2 counted) | Requires `turn_id` linkage. Grounded in stored dialogue. |
| **Single explication question** | **REJECT** | — | — | BoP failure mode: curiosity ≠ weakness. |
| **`not_applicable` alone → weakness** | **REJECT** | — | — | Must not move weakness score without accumulation rule. |
| **Low `match_confidence` touch** | **REJECT** for weakness | — | — | May log engagement; must not flag concept (off-topic risk). |
| **Cognitive overload / frustration** | **REJECT** for concept weakness | — | — | Session-level signal; orchestrator may use for mode suggestion (`orchestrator.py:209–227`) but not per-concept diagnosis. |
| **Tutor text implies weakness** | **REJECT** | — | — | Narration only; never an input to scoring. |

### 2.2 Proposed `signal_type` enum (ledger)

| `signal_type` | Trigger | Tier |
|---------------|---------|------|
| `quiz_incorrect` | `activity_type` ∈ {`mini_check`, `verification`} + `correct=false` | **Tier A** (high confidence) |
| `graded_incorrect` | `classification=incorrect`, gradable mode | **Tier A−** |
| `graded_confused` | `classification=confused`, gradable mode | **Tier B** |
| `concept_re_touch` | Deterministic frequency rule fires | **Tier C** |
| `confusion_phrase` | Regex match in `student_messages.content` | **Tier C** |
| `shallow_loop` | Mode histogram rule fires | **Tier C** |
| `correction_loop` | Dialogue pattern rule fires | **Tier B−** |
| `concept_touch` | Any matched concept event (including `not_applicable`) | **Tier D** (ledger only, weight 0) |

---

## 3. Weighted accumulation model

### 3.1 Design goals

1. **Quiz > chat** — a failed check is stronger than inferred confusion.
2. **Traceability** — every weakness score decomposes to `{event_id, signal_type, weight}`.
3. **Explicit uncertainty** — chat-only flags must present as *possible* / *low confidence*.
4. **Honest ceiling** — chat-only evidence cannot reach the same score as quiz failure.
5. **Coexist with mastery EMA** — parallel scores, not a merged hallucination surface.

### 3.2 Parallel scores (recommended)

| Score | Table / compute | Meaning | Updated when |
|-------|-----------------|---------|--------------|
| **Mastery EMA** | `concept_mastery.mastery_score` (existing) | Estimated understanding (0–1) | `classification` ∈ {`correct`, `partially_correct`, `incorrect`, `confused`} — **not** `not_applicable` |
| **Weakness evidence** | New: `concept_weakness_evidence` rows **or** materialized view over `learning_events` + rules | Accumulated weakness pressure (0–∞) | Every signal tier A–C |
| **Weakness confidence** | Derived | `high` / `medium` / `low` | See §3.4 |

**Do not** fold weakness into mastery EMA directly — asking about BoP would drag mastery down if we treated touches as failures. Instead:

- **Mastery EMA** answers: “How well did they perform when graded?”
- **Weakness evidence** answers: “What concrete events suggest a gap?”

Orchestrator and UI should read **weakness evidence + confidence**, not raw mastery ranking alone (`_weakest_concepts` at `learning_engine.py:268–281` is a mastery proxy, not engagement weakness).

### 3.3 Signal weights (relative to quiz fail = 1.00)

| Signal | Weight | Max contribution per 7-day window |
|--------|--------|-----------------------------------|
| `quiz_incorrect` | **1.00** | No cap (each fail counts) |
| `graded_incorrect` (verification) | **0.85** | — |
| `graded_incorrect` (socratique/entrainement) | **0.55** | — |
| `graded_confused` (gradable mode) | **0.35** | 1.05 (3×) |
| `correction_loop` | **0.30** | 0.60 (2×) |
| `shallow_loop` (bucket) | **0.20** | 0.20 (once) |
| `concept_re_touch` (per touch above 2nd) | **0.12** | 0.48 (4×) |
| `confusion_phrase` (regex) | **0.08** | 0.24 (3×) |
| `graded_confused` (explication only) | **0.10** | 0.30 (3×) |

**Quiz : chat ratio:** A single quiz fail (1.00) ≈ **8** re-touch signals (8 × 0.12) or **12** regex confusion phrases. Chat cannot outrank a quiz without multiple independent signal types.

**Weakness flag threshold:** `weakness_score ≥ 0.55` → `is_weak=true`.  
**Confidence tiers:**

| Tier | Condition |
|------|-----------|
| **high** | ≥1 Tier A signal (`quiz_incorrect` or `graded_incorrect` in verification) |
| **medium** | No Tier A, but ≥2 distinct Tier B/C types summing ≥0.55 |
| **low** | Only Tier C, sum ≥0.55 |

**Hard ceiling:** If no Tier A or A− event exists, `weakness_score` is capped at **0.75** — chat-only never produces “certain weakness.”

### 3.4 Worked example

**Student:** Finance course, concept “Balance of Payments” (`concept_id = bop-uuid`)

| # | Mode | Message (summary) | Event | Signal emitted | Weight |
|---|------|-------------------|-------|----------------|--------|
| 1 | explication | “What is BoP?” | `not_applicable`, concept matched | `concept_touch` only | 0 |
| 2 | explication | “Explain current account” | `not_applicable` | `concept_touch` | 0 |
| 3 | explication | “I don't understand BoP” | `not_applicable` | `concept_touch` + `confusion_phrase` | 0.08 |
| 4 | verification | Wrong answer | `incorrect`, `correct=false` | `quiz_incorrect` | 1.00 |

**Accumulation:**

- After turn 3: `re_touch` fires (3 touches) → +0.12; regex → +0.08; **total = 0.20**, confidence **low** → UI: “Possible gap on BoP — 3 revisits, confusion phrase” (not “you are weak”).
- After turn 4: +1.00 → **total = 1.20**, confidence **high** → UI: “Weak on BoP — 1 failed check + 3 revisits.”

**Evidence payload (for UI):**

```json
{
  "concept_id": "bop-uuid",
  "weakness_score": 1.20,
  "confidence": "high",
  "evidence": [
    {"event_id": "e4", "signal_type": "quiz_incorrect", "weight": 1.00, "label": "Incorrect verification answer"},
    {"event_id": "e1", "signal_type": "concept_re_touch", "weight": 0.12, "label": "Returned to BoP 3 times"},
    {"event_id": "e3", "signal_type": "confusion_phrase", "weight": 0.08, "label": "Said \"I don't understand\""}
  ]
}
```

### 3.5 Decay

Weakness evidence older than **30 days** decays to 50% weight; **90 days** excluded from active score (still in ledger for audit). Mastery EMA keeps its existing uncertainty decay (`learning_engine.py:36–38`).

---

## 4. Compute vs narrate — hard boundary

### 4.1 Division of responsibility

| Layer | May decide standing weakness? | Role |
|-------|------------------------------|------|
| `match_concepts` | No | Tag turn with concept(s) |
| `classify_understanding` | No (one-turn only) | Grade **this message** when mode allows |
| `record_interpreted_learning_event` | No | Persist turn signal |
| **Weakness accumulator** (new) | **Yes** | Deterministic rules + capped LLM tier-B inputs |
| `get_orchestrator_recommendation` | No (reads evidence) | Recommend next action |
| **Tutor LLM** | **Never** | Explain, tutor, cite sources — **narrate pre-computed state only** |

### 4.2 What the tutor LLM may receive

Inject an optional, structured block **only when weakness is already computed**:

```
COMPUTED_LEARNING_STATE (authoritative — do not contradict or extend):
- weakness_flags: [{ concept_id, concept_label, confidence, evidence_summary }]
- mastery: [{ concept_id, score }]  # optional
Rules:
- You MAY acknowledge a listed weakness and suggest study steps.
- You MUST NOT diagnose new weaknesses, infer weakness from question frequency,
  or say "because you asked about X".
- If weakness_flags is empty, do not claim the student is weak on any concept.
```

Library chat today does **not** inject this block (`server.py:2715–2740` — mode prompt + RAG only). That is correct until computed flags exist; the gap is that nothing prevents free-form improvisation.

### 4.3 Enforcement (prevent “BoP because you asked”)

| Control | Mechanism |
|---------|-----------|
| **No evidence → no claim** | `COMPUTED_LEARNING_STATE` empty → prompt forbids weakness language |
| **Allowlist concepts** | Tutor may only name concepts appearing in `weakness_flags` or `concept_id` for current turn |
| **Banned narrative patterns** | Post-check or prompt ban: “parce que tu as demandé”, “because you asked”, “you keep asking about”, “tu sembles faible en” without evidence block |
| **Separate compute service** | `weakness_engine.py` (new) — pure Python/SQL; no Mistral |
| **LLM classifier scope** | `classify_understanding` returns **turn classification only** — never `is_weak_on_concept` |
| **UI reads JSON only** | `OrchestratorRecommendationCard` already renders endpoint output without client re-derivation (`OrchestratorRecommendationCard.jsx:14–15`) — same pattern for weakness card |
| **Regression tests** | Extend `verify_day6_e2e_chain.py`: explication-only sequence → weakness confidence must stay `low`, orchestrator must not fire Rule A |

### 4.4 What went wrong in the BoP scenario (failure mode)

1. Student asks about BoP repeatedly in **explication** → events logged as `not_applicable`.
2. No weakness accumulator → system has no authoritative flag.
3. Tutor LLM sees chat history in `body.history` → improvises “you seem struggling with BoP because you asked several times.”
4. User perceives hallucinated diagnosis.

**Fix:** Steps 2 + 3 — compute low-confidence engagement flag deterministically **before** tutor call, inject only that flag; forbid history-based diagnosis in prompt.

---

## 5. Phased build plan

### Phase 1 — Deterministic signals only (MVP)

**Goal:** Weakness from evidence, zero new LLM judgment.

| Task | Detail |
|------|--------|
| Add `turn_id` | Generate UUID per chat turn; store on `learning_events`, `student_messages`, `cognitive_load_log`, `agent_interactions` |
| Emit `concept_touch` | Every matched `concept_id` event, including `not_applicable` |
| Implement `concept_re_touch` rule | Query windowed events per `(user_id, course_id, concept_id)` |
| Implement `quiz_incorrect` / `graded_incorrect` | Map existing classifications + legacy quiz path |
| Weakness accumulator | SQL view or `weakness_engine.compute(user, course)` returning score + evidence list |
| Cap chat-only at 0.75 | Enforce in accumulator |
| API | `GET /api/v1/weakness?course_id=` → `{ concepts: [{ concept_id, score, confidence, evidence }] }` |
| Orchestrator | Rule A reads weakness score ≥0.55 with confidence ≠ low OR existing confusion count |

**Exit criteria:** Explication-only BoP loop → `confidence: low`, score ≤0.48; two verification incorrect → `confidence: high`, orchestrator fires.

### Phase 2 — LLM-judged signals with guardrails

| Task | Detail |
|------|--------|
| `graded_confused` weighting | Mode-aware weights; explication confused → Tier C only |
| Regex `confusion_phrase` | FR/EN patterns; require concept match |
| `shallow_loop` detector | Mode histogram per concept |
| `correction_loop` | `student_messages` sequence + concept match |
| Pass `match_confidence` + `reason` to ledger | Auditability |
| Classifier contract test | Golden messages per mode; fail CI if explication questions classified `incorrect` |

**Guardrails:** LLM turn signals never single-handedly exceed 0.35 per turn; always require concept match `high` or `medium`.

### Phase 3 — UI: weakness + evidence

| Task | Detail |
|------|--------|
| Weakness card on dashboard | Show concept, confidence badge, evidence bullets with counts |
| Sidebar weak concepts | Read from weakness API, not `_weakest_concepts` mastery proxy |
| Chat context injection | `COMPUTED_LEARNING_STATE` block when flag exists |
| Tutor post-check | Log violations of banned patterns (monitoring) |
| i18n | FR/EN evidence strings |

**Exit criteria:** User sees “Why we think this is weak: 2 failed checks + asked 3 times” with linked event IDs; tutor never introduces new weakness claims.

---

## 6. Honest risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| **Explication curiosity flagged as weakness** | High if misconfigured | Trust loss | `concept_touch` weight 0; re-touch needs ≥3; chat-only cap 0.75 |
| **LLM `confused` over-trigger** | Medium | False flags | Downgrade in explication; require 2+ signals or Tier A backup |
| **Wrong concept match** | Medium | Wrong concept flagged | Ignore `match_confidence=low`; require medium+ for Tier B/C |
| **Regex confusion false positives** (“I don't understand *the question*”) | Medium | Noise | Require same-turn concept match + cumulative threshold |
| **Shallow-loop misclassifies slow learners** | Medium | Stigma | One-time bucket only; never high confidence alone |
| **Tutor improvises despite prompt** | Medium | BoP recurrence | Banned phrases check + empty evidence → hard ban |
| **Tables unlinked** | High today | Can't detect loops | Phase 1 `turn_id` |
| **Default `response_time_ms=10000`** | High | Bad cognitive data | Wire client timers in `streamLibraryChat` (separate fix) |
| **Two graphs (P2 vs session LLM)** | Medium | Wrong concept IDs | Prefer `graph_source=p2`; surface uncertainty in UI |

---

## 7. Open decisions (for approval before build)

1. **Storage:** New `concept_weakness_evidence` table vs computed view over `learning_events` only?
   - *Recommendation:* Materialized evidence rows on each qualifying event (easier traceability, stable UI).
2. **Re-touch counting:** Include `not_applicable` explication touches?
   - *Recommendation:* Yes — but weight 0 until threshold, then low weight only.
3. **Orchestrator migration:** Replace `CONFUSION_CLASSIFICATIONS` count with weakness score, or combine?
   - *Recommendation:* `Rule A OR (weakness_score ≥ 0.55 AND confidence ≥ medium)`.
4. **Mastery display vs weakness display:** Show both on sidebar?
   - *Recommendation:* Yes — mastery % and weakness flags are different questions.

---

## 8. References (code audit)

| Component | Path |
|-----------|------|
| Library chat endpoint | `server.py:2604–2801` |
| Interpretation hook | `server.py:2557–2601` |
| Interpretation layer | `interpretation_layer.py` |
| Learning event pipeline | `learning_engine.py:688–969` |
| Orchestrator rules | `orchestrator.py` |
| E2E verification script | `scripts/verify_day6_e2e_chain.py` |
| Interpretation verification | `scripts/verify_interpretation_layer.py` |
| Client library chat | `src/kapsul/chat-mvp/api.js:496–520` |
| P4 migration | `supabase/migrations/p4_interpretation_layer.sql` |
| P1 learning_events contract | `supabase/migrations/p1_learning_events_contract.sql` |

---

*This document is the approval gate for implementation. No feature code should ship until the open decisions in §7 are confirmed.*
