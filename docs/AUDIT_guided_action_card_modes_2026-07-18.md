# Audit: GuidedActionCard & LearningPathStepper missing in structured chat modes

**Date:** 2026-07-18  
**Scope:** Read-only diagnostic — no code changes  
**Reported symptom:** “Quelle est ta prochaine étape?” (Comprendre / Appliquer / Se tester / Mémoriser) and the 4-stage `LearningPathStepper` do not appear after responses in Flashcard (Révision), Vérification, and likely Entraînement and Socratique.  
**Product expectation (stated):** These surfaces should appear after every Kapsul response, regardless of mode.

---

## Executive summary

Missing cards are **not primarily a backend field-population bug** for Practice / Verify / Revision initial responses. The dominant cause is **frontend architecture**:

1. **Structured modes never reach the render branch** that mounts `GuidedActionCard` / `LearningPathStepper`. `StudentChatPanel.jsx` early-returns for `socratic`, `practice`, `verify`, and `revision` template messages (lines 725–803) **before** the plain-assistant path that contains the card gate (line 848).
2. **`createStructuredAssistantMessage`** builds assistant messages with `content: ''` and **no** `concept_id` / `turn_id` (`structuredMessages.js:66–82`). Even if structured messages fell through to the plain path, the gate `m.content && m.turn_id && m.concept_id` would still fail on empty `content`.
3. **Only Explanation (stream) mode** wires turn identity end-to-end: `POST /api/library/chat` → SSE `turn` event → `useLibraryChat.js` `onLearningEvent` patch → plain bubble render.

Secondary gaps:

- Structured mode **generation endpoints** (`/api/socratic`, `/api/practice`, `/api/verify`, `/api/revision`) do **not** return `concept_id` or `turn_id`.
- **Grading / completion paths** (Practice grade API, Verify quiz submit, Revision flashcard review) **do** produce learning evidence (and Practice grade returns `turn_id` + `concept_id`), but results stay **inside template local state** or fire legacy events — they are **never written back** onto the thread message object that `StudentChatPanel` renders.

**Root cause class:** Frontend render routing + message shape (both). Backend additions needed only if cards should appear **after initial generation** without grading; backend **already partially supports** post-grade cards for Practice if the frontend propagated grade results.

---

## 1. Render gate

### 1.1 GuidedActionCard & LearningPathStepper gate (same condition)

Location: `src/kapsul/chat-mvp/StudentChatPanel.jsx:848–858`

```jsx
{!isStreamingThis && m.content && m.turn_id && m.concept_id && (
  <>
    <GuidedActionCard turnId={m.turn_id} conceptId={m.concept_id} … />
    <LearningPathStepper conceptId={m.concept_id} />
  </>
)}
```

**All four conditions must be true:**

| Condition | Purpose |
|-----------|---------|
| `!isStreamingThis` | Hide while tokens stream |
| `m.content` | Non-empty assistant text |
| `m.turn_id` | Turn identity for `POST /api/chat/recommend-next-action` |
| `m.concept_id` | Concept anchor for recommendation + learning-path fetch |

`LearningPathStepper` only receives `conceptId` as a prop, but it is mounted **behind the identical gate** — so it requires `turn_id` and `content` even though its API (`GET /api/v1/concepts/{concept_id}/learning-path`) does not use `turn_id`.

### 1.2 Structured modes bypass the gate entirely

Before the plain-assistant `return` at line 805, the message loop handles structured templates with **early returns** that render only the template component:

| Template | Lines | Component | Includes GuidedActionCard? |
|----------|-------|-----------|----------------------------|
| `thinking` | 717–722 | `SocraticThinking` | No |
| `socratic` | 725–735 | `TemplateSocratic` | No |
| `practice` | 738–758 | `TemplatePractice` | No |
| `verify` | 761–780 | `TemplateVerify` | No |
| `revision` | 783–802 | `TemplateRevision` | No |

**Conclusion:** For Socratic, Practice, Verify, and Revision, the card gate is **never evaluated**, regardless of whether `concept_id` / `turn_id` exist on `m`.

### 1.3 Secondary gate: empty `content` on structured messages

`createStructuredAssistantMessage` (`structuredMessages.js:66–74`) sets `content: ''` and attaches payload keys (`practiceData`, etc.). The render gate’s `m.content` check would fail even if structured messages used the plain path.

---

## 2. Per-mode field population

Tracing: backend response → `useLibraryChat.js` handler → message object fields → would card render on plain path?

### Summary table

| Mode | API route | `concept_id` set on message? | `turn_id` set on message? | Where set (file:line) | Card appears today? |
|------|-----------|------------------------------|---------------------------|------------------------|---------------------|
| **Explanation** | `POST /api/library/chat/{session}` (SSE) | Yes, when interpretation matches a graph concept | Yes, always (server UUID) | Patched in `useLibraryChat.js:412–419` from SSE `turn` | **Yes**, if concept matched **and** plain path used |
| **Socratic** | `POST /api/socratic/{session}` | No | No | `createStructuredAssistantMessage` only — `useLibraryChat.js:266–269`, `195–198` | **No** (structured early return + no fields) |
| **Practice** | `POST /api/practice/{session}` | No | No | `createStructuredAssistantMessage` — `useLibraryChat.js:307–309` | **No** |
| **Verification** | `POST /api/verify/{session}` | No | No | `createStructuredAssistantMessage` — `useLibraryChat.js:307–309` | **No** |
| **Revision (flashcards)** | `POST /api/revision/{session}` | No | No | `createStructuredAssistantMessage` — `useLibraryChat.js:307–309` | **No** |

---

### a) Explanation (stream via `streamLibraryChat`)

**SSE stream:** After tokens, server emits a `turn` object with `turn_id`, `concept_id`, `concept_name` (`server.py:3765–3773`). Emitted on **every** assistant turn, independent of whether a `learning_events` row was written (`tests/test_library_chat_turn_sse.py`).

**Interpretation:** `_record_library_turn_interpretation` (`server.py:3478–3556`) calls `interpret_chat_turn` → `match_concepts` in `interpretation_layer.py:512–513`. `concept_id` is the primary matched concept or `null` when no confident match.

**Frontend handler:** `useLibraryChat.js:412–419`:

```javascript
onLearningEvent: (ev) => {
  const patch = {};
  if (ev.turn_id) patch.turn_id = ev.turn_id;
  if (ev.concept_id) patch.concept_id = ev.concept_id;
  …
  setMessages((m) => patchLastAssistant(m, patch));
},
```

`streamLibraryChat` routes both `learning_event` and `turn` SSE payloads through `onLearningEvent` (`api.js:906–914`).

**Persistence:** Assistant message saved with `turn_id` + `concept_id` (`server.py:3735–3741`). Hydration keeps fields via `normalizeLibraryMessages` (`libraryMessages.js:15–16`).

**Card appears when:** Plain assistant bubble + non-empty streamed `content` + both IDs. If `concept_id` is `null` (meta question, no graph match), card correctly hidden per `test_turn_sse_concept_null_when_no_match`.

---

### b) Socratic (`socraticChat` JSON)

**Backend response:** JSON only — `question`, `hint`, `questionNumber`, `isComplete`, `validationMessage` (`server.py:2142–2210`). **No** `concept_id` or `turn_id`.

**Frontend handler:** Replaces thinking placeholder with `createStructuredAssistantMessage('socraticData', data)` (`useLibraryChat.js:266–269`). No field propagation.

**Synthesis completion:** `TemplateSocratic` renders `validationMessage` in its own green completion UI (`ChatTemplates.jsx:414–429`) — still under structured early return, no card.

**Interpretation:** `useLibraryLearningEvents.onSocraticAnswer` explicitly skips learning events (`useLibraryLearningEvents.js:112–115`).

---

### c) Practice (`practiceChat` JSON)

**Backend response:** Exercise JSON from Mistral (`server.py:2596–2621`) — `context`, `questions`, `correction`, `difficulty`, etc. **No** `concept_id` / `turn_id` on generation response.

Optional `concept_id` in **request** body enables RAG scoping (`server.py:2600–2611`, `interpretation_layer.py` via `_practice_context_block`) but is **not echoed** in the response or attached to the message.

**Frontend handler:** `runStructured` → `createStructuredAssistantMessage('practiceData', data)` (`useLibraryChat.js:323–332`).

**After grade:** `gradeLibraryPracticeAttempt` → `POST /api/library/practice/{session}/grade` returns `{ turn_id, concept_id, classification, … }` (`learning_engine.py:1350–1363`, `server.py:2580–2593`). `TemplatePractice` stores this in **local** `gradeResult` state (`ChatTemplates.jsx:719–720`); `StudentLibrary.handlePracticeSubmit` does not patch the thread message (`StudentLibrary.jsx:829–836`).

---

### d) Verification (`verifyChat` JSON)

**Backend response:** Normalized quiz payload — `questions[]` with `text`, `options`, `correctIndex` (`server.py:2628–2662`). **No** `concept_id` / `turn_id`.

**Frontend handler:** `createStructuredAssistantMessage('verifyData', data)` (`useLibraryChat.js:336–347`).

**After submit:** `TemplateVerify` calls `onSubmit(results)` (`ChatTemplates.jsx:906–914`) → `StudentLibrary.handleVerifySubmit` → `onQuizAnswer` per question (`StudentLibrary.jsx:812–816`) → `postLearningEventLegacy` (`useLibraryLearningEvents.js:95–101`).

Legacy payload has **no `turn_id`**. Client resolves `concept_id` via `matchConceptInGraph(questionText)` or falls back to `courseId` / `'general'` (`useLibraryLearningEvents.js:27–35`, `52–59`). Backend `record_learning_event` does not auto-mint `turn_id` when absent (`learning_engine.py:1260`, `1377–1385`).

---

### e) Revision / Flashcards (`revisionChat` JSON)

**Backend response:** `{ cards[], subject, totalCards, … }` (`server.py:2669–2695`). Accepts optional `concept_id` in request for dedupe only (`server.py:2673`, `2691`) — **not returned** in response.

**Frontend handler:** `createStructuredAssistantMessage('revisionData', data)` (`useLibraryChat.js:351–353`).

**After review:** Each card flip triggers `onCardReview(cardText, knewIt)` per card (`ChatTemplates.jsx:1051–1054`) → `postLearningEventLegacy` with client-resolved `concept_id` (`useLibraryLearningEvents.js:104–109`). No `turn_id`. Session end (“Session terminée”) resets local deck state only — no completion event, no message patch.

---

## 3. Backend concept matching

### 3.1 Where `concept_id` is resolved

| Path | Mechanism | File |
|------|-----------|------|
| **Explanation stream** | `interpret_chat_turn` → `match_concepts` on student message + history | `interpretation_layer.py:495–564`, invoked from `server.py:3502` |
| **Practice grade** | `grade_practice_attempt` → `match_concepts` on context + questions + attempt | `interpretation_layer.py:443–451` |
| **Practice generation** | Optional request `concept_id` for RAG only; no interpretation on generate | `server.py:2600–2611` |
| **Verify / Revision generate** | Course context via `_socratic_course_context` (master_md slice); **no** `match_concepts` | `server.py:2291–2340`, `2644`, `2676` |
| **Socratic** | master_md context only; **no** concept graph matching | `server.py:2148–2150` |
| **Verify / Revision grade (legacy v1)** | Client-side `matchConceptInGraph` in `useLibraryLearningEvents` | `useLibraryLearningEvents.js:27–35` |

### 3.2 Graph access by endpoint

All structured generation endpoints resolve the session via `_resolve_chat_session` (Practice) or in-memory `sessions` + `_socratic_course_context` (Socratic, Verify, Revision). They have **course document / master_md context** but **do not call** `interpret_chat_turn` or `load_graph_context` on the initial generation response.

**To return `concept_id` on initial structured responses**, each endpoint would need new wiring: run `interpret_chat_turn` (or `match_concepts`) on the user prompt, mint a `turn_id`, and include both in the JSON response — mirroring the library chat pre-stream path.

---

## 4. Turn ID generation

### 4.1 Server-side UUID per turn

| Source | Generation | Returned to client? |
|--------|------------|---------------------|
| `POST /api/library/chat` | `turn_id = str(uuid.uuid4())` at start of `_record_library_turn_interpretation` (`server.py:3490`) | Yes — SSE `{ turn: { turn_id, concept_id, … } }` |
| `POST /api/library/practice/.../grade` | `body.turn_id or str(uuid.uuid4())` (`server.py:2580`) | Yes — JSON response includes `turn_id` (`learning_engine.py:1360`) |
| `POST /api/v1/learning-events` (quiz/flashcard) | Only if client sends `turn_id` in body | Usually **no** — frontend omits it (`useLibraryLearningEvents.js:53–59`) |
| Structured generate endpoints | **Not generated** | N/A |

### 4.2 Client-side

The frontend does **not** mint `turn_id` for chat messages. `useLibraryChat.newMsgId()` is for React message `id` only.

`gradeLibraryPracticeAttempt` accepts optional `turnId` (`api.js:433–441`) but `handlePracticeSubmit` never passes it (`StudentLibrary.jsx:831`).

### 4.3 Persistence

`turn_id` is denormalized onto `student_messages` for library chat assistant rows (`server.py:3735–3741`, `db_library.py:562–578`). Structured mode messages are **not** persisted to `student_messages` (client-only thread state with empty `content`).

---

## 5. After grading (Practice / Verification / Revision)

### 5.1 Does the grade response carry `concept_id` / `turn_id`?

| Mode | Grade / completion API | `concept_id` in response? | `turn_id` in response? | Patched onto thread message? |
|------|------------------------|---------------------------|------------------------|------------------------------|
| **Practice** | `POST /api/library/practice/{session}/grade` | Yes (from `match_concepts` on attempt) | Yes (server-minted if omitted) | **No** — local `gradeResult` in `TemplatePractice` |
| **Verification** | `POST /api/v1/learning-events` × N questions | Client-resolved; response echoes `concept_id` | **null** unless sent | **No** |
| **Revision** | `POST /api/v1/learning-events` per card | Client-resolved | **null** | **No** |
| **Socratic** | No grade API; synthesis is final JSON | No | No | N/A |

### 5.2 Pedagogical timing

For Practice / Verify / Revision, showing “Quelle est ta prochaine étape?” **when the exercise is first presented** (before the student attempts it) is weak pedagogy — the student has not yet produced evidence.

**Better anchor points:**

- **Practice:** After `gradeLibraryPracticeAttempt` succeeds — backend already returns actionable `turn_id` + `concept_id`.
- **Verification:** After quiz submit — would need a single batched grade endpoint (or one `turn_id` shared across question events) plus message patch.
- **Revision:** After deck completion (all cards reviewed) — would need a completion hook; currently only per-card legacy events.
- **Socratic:** After synthesis (`isComplete` + `validationMessage`) — would need interpretation on the Q&A thread or final synthesis text.

The current architecture supports cards **only** on the Explanation plain-bubble path at **initial response** time, which is the opposite of the pedagogically preferred moment for structured modes.

---

## 6. Design consideration (when should the card appear?)

| Mode | After initial response? | After grade / completion? | Recommended |
|------|-------------------------|----------------------------|-------------|
| **Explanation** | **Yes** (today, when concept matched) | N/A | Initial — student consumed an explanation |
| **Socratic** | No (mid-dialogue questions) | **Yes** — after synthesis | After synthesis only |
| **Practice** | No (exercise not attempted) | **Yes** — after graded submission | After grade |
| **Verification** | No | **Yes** — after quiz scored | After submit |
| **Revision** | No | **Yes** — after session / deck done | After completion (not per card) |

**Optional “light” card after initial structured response** (e.g. stepper only, no next-action CTA) is possible but not implemented and would still require frontend template integration + likely `concept_id` from backend interpretation of the user prompt.

---

## 7. Summary table

| Mode | `concept_id` populated on message? | `turn_id` populated on message? | Card appears? | **Should** card appear here? | After initial or after grade? | Fix needed |
|------|-----------------------------------|--------------------------------|---------------|-------------------------------|------------------------------|------------|
| **Explanation** | Yes (when graph match) | Yes | **Yes** (if concept matched) | Yes | Initial | None for happy path; optional: show stepper when `turn_id` set but `concept_id` null |
| **Socratic** | No | No | **No** | Yes | After synthesis | **Frontend** (render in template / patch message on complete) + **backend** (interpretation + `turn_id` on final turn) |
| **Practice** | No (initial); yes in grade API response | No (initial); yes in grade API response | **No** | Yes | After grade | **Frontend** (mount card after grade / propagate grade result to message) + optional **backend** on generate if card desired earlier |
| **Verification** | No (client guess on grade only) | No | **No** | Yes | After submit | **Both** — batched grade with `turn_id` + **frontend** template integration |
| **Revision** | No (client guess per card) | No | **No** | Yes | After deck completion | **Both** — completion event with `turn_id` + **frontend** template integration |

---

## 8. Root-cause diagram

```mermaid
flowchart TD
  send[sendMessage in useLibraryChat] --> route{Mode?}
  route -->|explain| stream[streamLibraryChat SSE]
  route -->|socratic/practice/verify/revision| struct[runStructured JSON APIs]

  stream --> patch[onLearningEvent patches turn_id + concept_id]
  patch --> plain[StudentChatPanel plain assistant path]
  plain --> gate{m.content AND turn_id AND concept_id?}
  gate -->|yes| card[GuidedActionCard + LearningPathStepper]
  gate -->|no| none1[No card]

  struct --> csa[createStructuredAssistantMessage content empty]
  csa --> early[StudentChatPanel structured early return]
  early --> tmpl[TemplateSocratic / Practice / Verify / Revision]
  tmpl --> none2[No card — gate never reached]

  tmpl --> grade[Submit / grade / flashcard review]
  grade --> api[Grade or v1 learning-events API]
  api --> local[Result in template local state or fire-and-forget]
  local --> none3[No message patch — still no card]
```

---

## 9. Fix directions (diagnostic only — not implemented)

Priority order if product goal is “card after every response”:

1. **Frontend (required):** Render `GuidedActionCard` + `LearningPathStepper` inside structured template branches (or shared footer component), **or** patch the assistant message with `concept_id` / `turn_id` / synthetic `content` after the appropriate lifecycle event.
2. **Frontend (required):** Relax or split the gate — e.g. `(m.turn_id && m.concept_id)` for GuidedActionCard, `(m.concept_id)` only for LearningPathStepper; do not require `m.content` for structured templates.
3. **Backend (for initial-response cards):** Add `interpret_chat_turn` + `turn_id` to `/api/practice`, `/api/verify`, `/api/revision`, `/api/socratic` responses.
4. **Backend (for grade-anchored cards):** Verify/Revision — replace or supplement per-question legacy events with a single interpreted turn (batch quiz grade, deck completion) returning stable `turn_id` + graph `concept_id`.
5. **Frontend (grade path):** Wire `handlePracticeSubmit` / verify submit / revision completion to `setMessages` patch on the originating assistant message.

---

## 10. Key file index

| Concern | Path |
|---------|------|
| Render gate + structured early returns | `src/kapsul/chat-mvp/StudentChatPanel.jsx:717–858` |
| Stream turn patch | `src/kapsul/chat-mvp/useLibraryChat.js:412–419` |
| Structured message factory | `src/kapsul/chat-mvp/structuredMessages.js:66–82` |
| SSE turn emission | `server.py:3765–3773` |
| Turn interpretation (explain) | `server.py:3478–3556`, `interpretation_layer.py:495–564` |
| Practice grade + turn mint | `server.py:2528–2593`, `interpretation_layer.py:417–492` |
| Legacy quiz/flashcard events | `useLibraryLearningEvents.js`, `server.py:4848–4884` |
| GuidedActionCard fetch guard | `src/kapsul/chat-mvp/GuidedActionCard.jsx:159–160` |
| Regression test (explain SSE turn) | `tests/test_library_chat_turn_sse.py` |

---

## 11. Conclusion

The reported absence in **Flashcard (Révision)** and **Vérification** is **expected with current code**, not an intermittent bug. Structured chat modes use a **parallel render tree** that excludes the recommendation surfaces entirely, and their message objects **never receive** `turn_id` / `concept_id` from `useLibraryChat`. Explanation mode is the only path where both components can appear, and only when interpretation resolves a non-null `concept_id`.

Aligning behavior with “every response, every mode” requires **frontend template integration** at minimum; **backend** work is needed for reliable graph-backed `concept_id` and server-minted `turn_id` on non-stream modes, with **grade/completion timing** strongly preferred for Practice, Verify, and Revision.
