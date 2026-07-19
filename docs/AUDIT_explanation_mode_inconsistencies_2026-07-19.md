# Diagnostic: Explanation mode — learning ladder & exercise formatting inconsistencies

**Date:** 2026-07-19  
**Scope:** Read-only diagnostic — no code changes  
**Symptoms:** Same student, same Explanation mode — one turn shows the full 4-stage `LearningPathStepper` + “Conseil Kapsul” tip; another shows a raw markdown calculation exercise with no ladder, no tip, no stepper.

---

## Executive summary

| Bug | Immediate cause | Deeper cause |
|-----|-----------------|--------------|
| **BUG 1 — Missing learning ladder** | `concept_id` is `null` on the assistant message → `PostResponseActions` / `LearningPathStepper` never mount | Concept resolution runs **only on the student message before streaming**, via `match_concepts`. It does **not** read the assistant response. A BOP calculation turn can legitimately miss if the student’s prompt was vague, meta, or phrased without graph-aligned vocabulary — even when the streamed answer is clearly about Balance of Payments. |
| **BUG 2 — Raw markdown exercise** | Explanation uses `streamLibraryChat` → `ReactMarkdown`; Practice uses `practiceChat` → `TemplatePractice` JSON | By design: explanation stream is markdown-only. The prompt forbids inline mini-checks but does **not** forbid appended exercises. Cognitive-load suffixes can **encourage** short challenges. There is **no** markdown→exercise parser and **no** structured exercise SSE event (unlike `mini_check`). |

**Screenshot 2 is Explanation mode**, not a mis-routed Practice turn. Practice mode would render `TemplatePractice` (orange badge card), not a plain markdown bubble.

**Pilot demo urgency:** **BUG 2 is more urgent** — raw “Questions / Réponses attendues” markdown looks broken and may expose answers. BUG 1 is the second priority — it breaks the guided learning path story when interpretation misses.

---

## 1. Learning ladder gating — why inconsistent?

### 1.1 Render gate (frontend)

The stepper mounts only when all of the following hold:

| Layer | Condition | Evidence |
|-------|-----------|----------|
| Template branch | Plain assistant bubble (not structured Socratic/Practice/Verify/Revision) | `StudentChatPanel.jsx:925–998` — structured modes `return` early at `:805–923` |
| Streaming complete | `!isStreamingThis` | `:981` |
| Mini-check gate | No `miniCheckData`, **or** `miniCheckCompleted` | `:981–983` — stepper **hidden while mini-check is active** |
| Post-response mount | `m.content` truthy | `:981` |
| Post-response visibility | `visible={Boolean(m.content && m.concept_id)}` | `:987` |
| Stepper inside PostResponseActions | `showStepper = visible && conceptId` | `PostResponseActions.jsx:22–23, 63` |
| LearningPathStepper fetch | `if (!conceptId) return null` | `LearningPathStepper.jsx:242` |

**Tests confirm:** `PostResponseActions` returns `null` when `conceptId` is null (`tests/frontend/PostResponseActions.test.jsx:40–44`).

```981:992:src/kapsul/chat-mvp/StudentChatPanel.jsx
                      {!isStreamingThis && m.content && (
                        !m.miniCheckData?.length || m.miniCheckCompleted
                      ) && (
                        <PostResponseActions
                          conceptId={m.concept_id}
                          turnId={m.turn_id}
                          visible={Boolean(m.content && m.concept_id)}
                          ...
                        />
                      )}
```

### 1.2 When does `concept_id` attach? (frontend stream handler)

**Not** during token streaming. Patches arrive at stream end via SSE:

```484:492:src/kapsul/chat-mvp/useLibraryChat.js
      onLearningEvent: (ev) => {
        if (cancelled || !activeRef.current || !ev) return;
        const patch = {};
        if (ev.turn_id) patch.turn_id = ev.turn_id;
        if (ev.concept_id) patch.concept_id = ev.concept_id;
        if (ev.concept_name) patch.concept_name = ev.concept_name;
        if (Object.keys(patch).length) {
          setMessages((m) => patchLastAssistant(m, patch));
        }
      },
```

SSE routing (`api.js:961–970`): both `learning_event` and `turn` payloads call `onLearningEvent`. There is **no** separate `concept_resolution` event type — turn metadata carries concept identity.

### 1.3 When does the backend resolve `concept_id`?

Interpretation runs **before** Mistral streaming starts, on the **student message only**:

```3936:3945:server.py
    # Interpretation runs BEFORE Mistral — concept match uses student message + history only.
    turn_bundle = _record_library_turn_interpretation(
        request, session_id, body, db_session,
    )
    ...
    guided_concept_id = turn_bundle.get("concept_id")
```

At stream completion, server emits:

```4115:4123:server.py
            turn_meta = {
                "turn_id": turn_id,
                "concept_id": guided_concept_id,
                "concept_name": guided_concept_name,
            }
            if turn_meta.get("turn_id"):
                yield f"data: {json.dumps({'turn': turn_meta})}\n\n"
```

**Critical implication:** The assistant’s exercise-heavy prose **never influences** concept matching. Screenshot 1 vs Screenshot 2 divergence is explained by **different student prompts** hitting `match_concepts` differently — not by response shape.

### 1.4 `interpret_chat_turn` / `match_concepts` behaviour

```512:537:interpretation_layer.py
    concept_ids, match_confidence = match_concepts(mistral_client, message, concepts, history)
    ...
    if not concept_ids or match_confidence == "low":
        return {
            "concept_id": None,
            ...
            "reason": "no confident concept match",
        }
```

`match_concepts` (`interpretation_layer.py:156–205`):

- Input: **student message** + last 4 history turns + allowed concept list (max 40, from P2 graph or session knowledge map).
- Output: up to 2 concept IDs + `match_confidence`.
- Gate: returns `[]` if confidence is `"low"` **or** no valid IDs (`:200–201`).
- **No weighting** by tutor mode, response type, formula density, or exercise structure — only the student-side text.

### 1.5 Could BOP still fail to match?

**Yes**, even when BOP exists in the course graph (`tmp/verify-ui-checklist/01-explain.png` shows “Balance des paiements” on the knowledge map). Plausible miss scenarios:

| Scenario | Why match fails |
|----------|-----------------|
| Student asks “calcule le solde du compte courant” without naming BOP | Matcher may map to “Compte courant” or return low confidence |
| Follow-up in a long thread with decontextualized math | History truncation (`history[-4:]` in matcher, `:173`) may drop the concept anchor |
| Meta / procedural phrasing | “Fais-moi un exercice sur…” may classify as practice intent without stable concept label |
| Graph load failure → empty concept list | `load_graph_context` returns `[], "session_llm"` (`interpretation_layer.py:144`) → always no match |
| LLM matcher noise | `mistral-small-latest`, temperature 0.1 — non-deterministic; `scripts/diagnose_concept_id_explication.py` documents Type A (honest null) vs Type B (quality miss) |

**Product gap:** When `concept_id=null` but the streamed answer is clearly about a known concept, the stepper **correctly hides per current rules** — but that may be **wrong product behaviour** for pilot demos where the learning ladder is a headline feature.

### 1.6 Secondary cause: mini-check blocks stepper

For explication mode, server always attempts post-stream mini-check generation (`server.py:4125–4128`). While `miniCheckData` is present and `miniCheckCompleted` is false, `PostResponseActions` does not mount (`StudentChatPanel.jsx:981–983`).

So a turn **with** `concept_id` can still temporarily lack the stepper until the student finishes (or skips) the mini-check. Screenshot 2 (no stepper, no mini-check UI described) is more consistent with **`concept_id=null`** or **mini-check generation failure** than with an in-progress mini-check.

### 1.7 Confirming Screenshot 2 in network tab / logs

For the failing turn, expect:

```json
// Final SSE events (order may vary)
{ "turn": { "turn_id": "<uuid>", "concept_id": null, "concept_name": null } }
```

And in server logs:

```
[interpret] not_applicable concept=None src=p2 mastery=...
```

Or, if matched:

```
[interpret] not_applicable concept=<uuid> src=p2 mastery=...
```

Check `learning_events` row for that `turn_id`: `concept_id` column mirrors interpretation (may be null even when a row is written — `record_interpreted_learning_event` allows null concept, `learning_engine.py:1253–1273`).

**Hydration note:** `normalizeLibraryMessages` only restores `concept_id` if persisted on `student_messages` (`libraryMessages.js:16`). Reload after a turn with null concept will still show no stepper.

---

## 2. Why is the exercise raw markdown, not a structured card?

### 2.1 Architectural split

| Mode | API | Response shape | Renderer |
|------|-----|----------------|----------|
| **Explication** | `POST /api/library/chat/{session}` SSE | Markdown tokens + optional `mini_check` JSON event | `AssistantAnswerCard` → `ReactMarkdown` (`StudentChatPanel.jsx:948–969`) |
| **Entraînement** | `POST /api/practice/{session}` | Single JSON exercise object | `TemplatePractice` (`ChatTemplates.jsx:687+`, `StudentChatPanel.jsx:827–857`) |
| **Vérification** | `POST /api/verify/{session}` | JSON quiz | `TemplateVerify` |
| **Mini-check (post-explain)** | SSE `mini_check` event after stream | JSON questions array | `MiniCheckQuiz` (`MiniCheckQuiz.jsx`, `StudentChatPanel.jsx:970–979`) |

Explanation has **no code path** that detects markdown exercise blocks and promotes them to `TemplatePractice`.

### 2.2 Does the explanation prompt ask for exercises?

**Standard schema — no explicit exercise section:**

```74:77:prompts_example.py
KAPSUL_EXPLICATION_SCHEMA = """
- Short answer, step-by-step explanation, course example.
- Do NOT include a mini-check or verification section — comprehension check is handled separately.
"""
```

Mini-check is intentionally **out of band** (`MINI_CHECK_SYSTEM`, `server.py:2665–2694` generates 3 MCQ/V-F questions from the finished explanation).

**However, exercises can still appear because:**

1. **Model drift** — nothing forbids “Questions:” / “Réponses attendues:” sections in markdown; course RAG content often contains worked examples the model copies.
2. **Cognitive boredom suffix** — when telemetry shows boredom zone:

```1005:1010:server.py
    elif zone == "boredom":
        suffix = """
INSTRUCTION PÉDAGOGIQUE (à suivre sans en parler à l'élève) :
- Propose un défi court ou un exercice pour relancer l'attention.
"""
```

3. **Reduced-format entrainement** (high cognitive load) says “Propose UN seul exercice simple” — but that applies only when `_resolve_mode_prompt` switches to `STUDENT_MODE_PROMPTS_REDUCED` for the **selected mode** (`server.py:842–844`). If the UI mode stays Explication, reduced entrainement prompt is not used; boredom suffix still applies to explication.

### 2.3 Mini-check pattern — established, exercise pattern — not built

Post-stream structured emission for explication:

```4125:4128:server.py
            if selected_mode == "explication" and full_answer.strip():
                mini_questions = _generate_mini_check_questions(full_answer, lang=content_lang)
                if mini_questions:
                    yield f"data: {json.dumps({'mini_check': {'questions': mini_questions}})}\n\n"
```

Frontend handler:

```494:497:src/kapsul/chat-mvp/useLibraryChat.js
      onMiniCheck: (questions) => {
        ...
        setMessages((m) => patchLastAssistant(m, { miniCheckData: questions }));
      },
```

**There is no** `exercise` or `practice_embed` SSE event. Structured exercise emission was **not planned** in the explanation pipeline — only mini-check (comprehension MCQ/V-F), which uses a different UI (`MiniCheckQuiz`, green badge) from `TemplatePractice` (orange badge, free-text answer, difficulty pills).

### 2.4 Intended vs actual for embedded exercises

| Aspect | Intended (per prompts) | Actual (Screenshot 2) |
|--------|------------------------|------------------------|
| Exercise delivery | Practice mode → JSON → `TemplatePractice` | LLM appends markdown Q&A inside explanation stream |
| Comprehension check | Server-generated `mini_check` SSE | May duplicate or conflict with inline “Questions” in markdown |
| Answer visibility | Practice: hidden until submit | Markdown may include “Réponses attendues” inline — **spoils the exercise** |

---

## 3. Cross-mode visual consistency

| Content type | Explication | Entraînement | Vérification | Mini-check |
|--------------|-------------|--------------|--------------|------------|
| Badge | Mode tab on `AssistantAnswerCard` | Orange “Entraînement” | Green “Vérification” | Green “Mini-check” |
| Questions | Plain `<ol>` markdown | Numbered orange chips | Radio MCQ options | MCQ/V-F inline |
| Difficulty | None | facile / moyen / difficile pills | N/A | N/A |
| Answer input | None (unless user types in chat) | Dedicated textarea + grade | Per-question select | Immediate feedback |
| Learning ladder | After stream if `concept_id` | After grade (`gradeCompleted`) | After submit | Blocked until mini-check done |

**Why modes diverge:** Legacy/streaming vs structured-JSON split (`structuredMessages.js:48–46`, `useLibraryChat.js:346–418`). Explanation was built as token stream first; Practice/Verify/Revision were added as separate JSON endpoints with dedicated templates. This is **architectural**, not accidental CSS.

**Viability of unified exercise rendering:** Yes — extend the mini-check pattern:

1. Post-stream (or mid-stream) detect exercise intent in explanation output (LLM classifier or second structured call).
2. Emit SSE `{ "embedded_exercise": { context, questions, correction, difficulty } }`.
3. Render via `TemplatePractice` or a slim variant below the prose block.

Alternatively, **route exercise requests to Practice** via mode-intent classifier (`mode_intent_classifier.py:35–36`, `StudentLibrary.jsx:764–807`) — already implemented for explicit practice intent, but not for implicit exercises appended to explanations.

---

## 4. Is Screenshot 2 actually Explanation mode?

### 4.1 Evidence it **is** Explanation stream

| Signal | Implication |
|--------|-------------|
| Raw markdown with headings, numbered lists, “Réponses attendues” | `AssistantAnswerCard` + `ReactMarkdown` path only |
| No orange Practice badge / no `TemplatePractice` chrome | Not `resolveStructuredTemplate(m) === 'practice'` |
| User report: mode tab = Explication | Matches `generationModeId: 'explain'` stamped at stream start (`useLibraryChat.js:426–428`, `StudentLibrary.jsx:804`) |

### 4.2 Evidence it is **not** mis-routed Practice with wrong template

If mode classifier switched to Practice mid-conversation:

- `sendMessage` would call `practiceChat`, not `streamLibraryChat` (`useLibraryChat.js:381–393`).
- UI mode tab would update + toast “Mode basculé → Entraînement” (`StudentLibrary.jsx:780–788`).
- Message would have `practiceData` and render `TemplatePractice` — **never** raw markdown.

**Conclusion:** Screenshot 2 is a genuine **Explication stream** where the model produced exercise-like markdown. This is **not** the “routing fix works for API but not template” bug (that would require structured payload + wrong template, which does not occur for Practice).

**Separate flag (informational):** Structured modes (Practice/Verify/Revision/Socratic) still skip `PostResponseActions` on initial render (`StudentChatPanel.jsx:814–920`) — documented in `docs/AUDIT_guided_action_card_modes_2026-07-18.md`. That is unrelated to Screenshot 2.

---

## 5. Summary & recommendations

### 5.1 Root causes

| Bug | Root cause | File:line evidence |
|-----|------------|---------------------|
| **BUG 1** | `concept_id` null on message → hard gate hides stepper; matching uses **student message only**, not assistant content; optional mini-check deferral | `interpretation_layer.py:513,523–537`; `server.py:3936–3940,4117–4123`; `PostResponseActions.jsx:22–23,40`; `LearningPathStepper.jsx:242`; `StudentChatPanel.jsx:981–987` |
| **BUG 2** | Explanation pipeline is **markdown-only by design**; no embedded-exercise SSE; prompts/cognitive suffix can still elicit markdown exercises | `useLibraryChat.js:460–525`; `prompts_example.py:74–77`; `server.py:1005–1010,4125–4128`; `ChatTemplates.jsx:687+` vs `StudentChatPanel.jsx:948–969` |

### 5.2 Recommended fix directions (not implemented)

| Option | Addresses | Effort | Pilot fit |
|--------|-----------|--------|-----------|
| **(b) Improve concept interpretation** — re-match using assistant summary or RAG chunk concept tags; fallback keyword match against graph labels | BUG 1 | Medium | High — restores ladder on exercise-heavy turns |
| **(c) Emit structured exercises from Explanation SSE** — mirror `mini_check` with `embedded_exercise` → `TemplatePractice` | BUG 2 | Medium–High | High — visual parity + hides rubric until submit |
| **(a) Stepper on `concept_id=null` with empty/graceful state** | BUG 1 symptom only | Low | Low — shows shell without concept-specific progress |
| **Prompt hardening** — forbid “Questions:” / “Réponses attendues” in explication; strengthen boredom suffix to point to Practice mode | BUG 2 mitigation | Low | Medium — reduces frequency, not architecture |
| **Mode-intent routing** — detect calculation/exercise requests → Practice API | Both | Low (partial) | Medium — right tool for exercise turns, but changes mode tab |

**Recommended priority for pilot:**

1. **BUG 2 (c + prompt hardening)** — raw spoiler exercises undermine trust and look unfinished next to Practice cards.
2. **BUG 1 (b)** — re-interpretation using assistant text or top RAG concept — so BOP calculation turns still get the ladder when the graph contains BOP.

Avoid **(a)** alone — an empty stepper without `concept_id` does not deliver the demo story.

### 5.3 Pilot demo urgency

| Bug | Urgency | Rationale |
|-----|---------|-----------|
| **BUG 2** | **Higher** | Visible “broken UI” — same pedagogical content looks professional in Practice and amateur in Explanation; may expose answers in prose |
| **BUG 1** | **Second** | Missing ladder breaks the “guided path” narrative but the explanation itself still renders; failure is silent |

---

## 6. Verification checklist (for the specific Screenshot 2 turn)

1. Browser DevTools → Network → `POST /api/library/chat/{session}` → inspect final SSE `data:` lines for `{ "turn": { "concept_id": … } }`.
2. Compare student prompt text for Screenshot 1 vs 2 — expect Screenshot 1 prompt to align with a graph label (“Balance des paiements”, “PPP”, etc.).
3. Check whether `{ "mini_check": … }` event fired — if yes, stepper would be deferred until completion.
4. Server log line `[interpret] … concept=…` for that request.
5. Confirm UI mode tab + absence of `practiceData` on the message object in React devtools.

---

## 7. Key file index

| Topic | Path |
|-------|------|
| Stream + concept patch | `src/kapsul/chat-mvp/useLibraryChat.js:484–525` |
| SSE parsing | `src/kapsul/chat-mvp/api.js:961–973` |
| Render gate + mini-check deferral | `src/kapsul/chat-mvp/StudentChatPanel.jsx:970–992` |
| Post-response mount | `src/kapsul/chat-mvp/PostResponseActions.jsx:21–63` |
| Stepper fetch gate | `src/kapsul/chat-mvp/LearningPathStepper.jsx:242–245` |
| Pre-stream interpretation | `server.py:3826–3904,3936–3945` |
| SSE turn emission | `server.py:4115–4128` |
| Concept matcher | `interpretation_layer.py:156–205,495–564` |
| Explanation prompt schema | `prompts_example.py:74–77,99–103` |
| Mini-check generation | `server.py:2665–2694,4125–4128` |
| Practice JSON + template | `prompts_example.py:213–242`, `server.py:2919–2966`, `ChatTemplates.jsx:687+` |
| Mode routing | `src/kapsul/chat-mvp/StudentLibrary.jsx:764–807`, `mode_intent_classifier.py` |
| Cognitive exercise nudge | `server.py:1005–1010` |
| Prior related audit | `docs/AUDIT_guided_action_card_modes_2026-07-18.md` |
| Concept-id diagnosis script | `scripts/diagnose_concept_id_explication.py` |
