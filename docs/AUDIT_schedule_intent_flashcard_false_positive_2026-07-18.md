# Audit: Schedule-intent false positive on flashcard/revision requests

**Date:** 2026-07-18  
**Scope:** Read-only diagnostic — no code changes  
**Reported symptom:** A flashcard/revision request such as *"Create a short memorization (flashcard) session on « Multinationales (MNC) »"* is intercepted by the schedule-intent detector and answered with a calendar clarification (*"I don't have a precise enough date — which day exactly?"*) instead of being routed to revision/flashcard generation (`POST /api/revision/{session}`).

**Likely regression context:** Calendar ↔ Chat integration added a **pre-send schedule gate** that runs before mode classification and before `sendMessage`.

---

## Executive summary

| Finding | Severity |
|---------|------------|
| `detectScheduleIntent` runs **before** `classifyModeIntent` and **before** `sendMessage`; a positive match **fully short-circuits** the chat pipeline | **Blocking** |
| The guided-action memorize prompt is a **deterministic false positive** under the heuristic classifier: `create` (verb) + `flashcard`/`session` (nouns), **no temporal marker required** | **Root cause** |
| Frontend treats **any** `is_schedule_intent: true` as definitive; **`confidence` is ignored** | **Contributing** |
| Schedule detector receives **no active mode tab** (`revision`, `recall`, etc.); Révision-tab context cannot suppress calendar routing | **Contributing** |
| After a clarifying question, the **original flashcard intent is not preserved**; follow-up is a fresh send with no pending-schedule state | **Data loss** |
| Missing-date clarifications use the **ambiguous-date copy** even when the user gave no vague date phrase | **UX bug** |

**Verdict:** This is a **Calendar ↔ Chat integration regression**. The schedule gate was designed for *"add/schedule a session for \<date\>"* but its heuristic (and LLM rules) treat *"create a flashcard session on \<topic\>"* — immediate learning language — as calendar scheduling because **`session` and `flashcard` are scheduling nouns and `create` is a scheduling verb**, with **no requirement for a temporal expression**.

---

## 1. Schedule intent detection — false positive analysis

### 1.1 Call site and ordering in the send pipeline

Location: `src/kapsul/chat-mvp/StudentLibrary.jsx:633–798` (`handleSend`)

**Order of operations on every send:**

1. Append user bubble (`633–641`)
2. `ensureSession` (`662–664`)
3. **`detectScheduleIntent`** — awaited, with thinking bubble (`666–709`)
4. **If `schedule.is_schedule_intent`** → inject clarification or confirmation → **`return`** (`711–736`) — **`sendMessage` never called**
5. Timeout fail-open notice (optional) (`738–752`)
6. **`classifyModeIntent`** via `resolveModeForOutgoingSend` (`754–764`)
7. **`sendMessage`** → routes to `revisionChat` when effective mode is `revision` (`781–797`, `useLibraryChat.js:369–371`)

```666:736:src/kapsul/chat-mvp/StudentLibrary.jsx
      // Await schedule BEFORE tutor/quiz stream — parallel send raced and let
      // Verification mode start a quiz while schedule-intent 401'd fail-open.
      ...
      schedule = await detectScheduleIntent(text, {
        lang: chatLang,
        create: true,
        sessionId: sid,
        courseId,
        timeoutMs: SCHEDULE_INTENT_TIMEOUT_MS,
      });
      ...
      if (schedule?.is_schedule_intent) {
        if (schedule.needs_clarification && schedule.clarifying_question) {
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              content: schedule.clarifying_question,
            },
          ]);
          return;
        }
        if ((schedule.created || schedule.already_exists) && schedule.confirmation) {
          ...
          return;
        }
      }
```

**Confirmed:** schedule detection runs **before** `sendMessage` and **before** mode classification. A false positive **prevents the LLM/revision endpoint from ever running**.

Client timeout is **8000 ms** (`StudentLibrary.jsx:52`, `689`). On timeout/error the client **fail-opens** into normal chat (`705`, `738–752`). The reported bug occurs when the API responds in time with `is_schedule_intent: true`.

API wrapper: `src/kapsul/chat-mvp/api.js:1406–1448` — POST `/api/v1/schedule-intent`; no mode parameter in the body.

Backend entry: `server.py:5300–5363` → `detect_schedule_intent()` in `schedule_intent.py:424–571`.

---

### 1.2 Heuristic classifier — does `"session"` alone trigger?

**No — but `"session"` plus a schedule verb is sufficient.** Temporal markers are **not** required for the primary heuristic path.

```219:236:schedule_intent.py
def _looks_like_schedule_request(message: str) -> bool:
    text = message or ""
    if SCHEDULE_VERBS_RE.search(text) and SESSION_NOUN_RE.search(text):
        return True
    ...
```

**Verb regex** (`schedule_intent.py:18–25`): includes `create`, `generate`, `plan`, `planifier`, `crée`, `génère`, `ajoute`, etc.

**Noun regex** (`schedule_intent.py:27–34`): includes `session`, `flashcard`, `flashcards`, `révision`, `rappel`, `quiz`, `calendar`, `calendrier`, …

| Pattern | Temporal marker required? | Matches flashcard learning phrasing? |
|---------|---------------------------|--------------------------------------|
| `SCHEDULE_VERBS_RE` + `SESSION_NOUN_RE` | **No** | **Yes** — e.g. `Create` + `flashcard` + `session` |
| Verb + quiz + calendar surface | No | Quiz-on-calendar phrasing |
| Verb + ≤50 chars + `(demain\|flashcard\|session\|…)` | No | Partial date/noun proximity |

**Reproduction (heuristic-only, `mistral_client=None`, today=2026-07-18):**

| Message | Heuristic | `is_schedule_intent` | `missing` |
|---------|-----------|----------------------|-----------|
| `Create a short memorization (flashcard) session on « Multinationales (MNC) »` | **True** | **True** | `['date']` (topic matched) |
| `Crée des flashcards sur X` | **True** | **True** | `['date', 'topic']` |
| `Lance une session de flashcards sur X` | False | False | — |
| `session de révision sur X` (no verb) | False | False | — |
| `Ajoute une session demain sur X` | **True** | **True** | `[]` (ready to create) |

The exact guided-action memorize prompt originates from `recommendation_engine.py:611`:

```607:612:recommendation_engine.py
        "prompt": {
            ...
            "memorize": "Create a short memorization (flashcard) session on « {concept} ».",
```

That string contains **`Create`** + **`flashcard`** + **`session`** — a guaranteed heuristic hit.

---

### 1.3 Temporal vs immediate learning — classifier logic

The classifier **does not** require both a scheduling keyword **and** a temporal expression.

| Case | Example | Heuristic | Date resolved | Outcome |
|------|---------|-----------|---------------|---------|
| (a) Scheduling + date | `Ajoute une session demain sur Multinationales` | True | `2026-07-19` | `needs_clarification: false` if topic matches |
| (b) Learning, no date | `Create a flashcard session on Multinationales (MNC)` | True | `None` | `needs_clarification: true`, `missing: ['date']` |
| (c) Learning, no schedule verb | `Lance une session de flashcards sur X` | False | — | Passes through to chat (unless LLM overrides) |

After heuristic/LLM hit, **any unresolved date** forces clarification (`schedule_intent.py:524–556`):

```524:528:schedule_intent.py
    missing: list[str] = []
    if ambiguous_date or not scheduled_for:
        missing.append("date")
    if not concept_id or match_score < MATCH_ACCEPT:
        missing.append("topic")
```

So (b) is classified as schedule intent with a **missing date**, even though the user asked for **immediate** flashcard generation, not calendar placement.

---

### 1.4 Confidence and threshold

Backend returns `confidence`: `"high"`, `"medium"`, or `"low"` (`schedule_intent.py:439–440`, `538–539`, `559–560`).

| Outcome | Typical confidence |
|---------|-------------------|
| Ready to create (topic + date) | `high` |
| Needs clarification | `medium` |
| Not schedule | `low` (in empty response) |

**Frontend ignores confidence entirely.** The only gate is truthy `schedule?.is_schedule_intent` (`StudentLibrary.jsx:711`). A **medium-confidence** false positive (missing date only) still short-circuits.

There is **no** minimum-confidence threshold, **no** “fail-open on medium”, and **no** check for active revision mode.

---

### 1.5 LLM classifier reinforcement

When `mistral_client` is available, the LLM runs if **heuristic hit OR message length < 220** (`schedule_intent.py:462`):

```462:490:schedule_intent.py
    if mistral_client and (heuristic_hit or len(text) < 220):
        ...
                            "Rules: is_schedule_intent true only if they ask to schedule/add a "
                            "session/review/flashcards. topic null if unspecified. "
```

Problems:

1. **Heuristic already true** for the guided-action prompt → LLM is always invoked in production.
2. LLM rules explicitly say `is_schedule_intent true` for *"schedule/add a … flashcards"* — they **do not distinguish** “create flashcards now” from “add flashcards to my calendar”.
3. Final decision: `if not heuristic_hit and not llm_hit: return empty` (`512–513`) — either signal is enough to proceed; LLM can **add** hits but heuristic alone already suffices here.

---

## 2. Short-circuit behavior

### 2.1 What happens on a positive match

| Step | Behavior |
|------|----------|
| User bubble | Appended immediately (`641`) |
| Schedule API | Awaited (`684–690`) |
| `needs_clarification` | Backend-generated `clarifying_question` injected as **fake assistant message** (`712–720`) |
| `sendMessage` | **Not called** (`return` at `721`) |
| `classifyModeIntent` | **Not reached** |
| Revision endpoint | **Not reached** |

### 2.2 Source of the “which day?” message

**Backend-generated**, not frontend-local.

`_clarifying_question()` in `schedule_intent.py:373–421` produces the strings. The reported English copy matches the **`ambiguous_date`** branch:

```382:388:schedule_intent.py
    if ambiguous_date:
        return (
            ...
            "I don't have a precise enough date — which day exactly "
            "(e.g. tomorrow, Friday July 24)?"
        )
```

**Bug in clarification routing:** when date is missing but **not** ambiguous, line 548 still passes `ambiguous_date=True`:

```545:550:schedule_intent.py
            "clarifying_question": _clarifying_question(
                missing_date="date" in missing,
                missing_topic="topic" in missing,
                ambiguous_date=ambiguous_date or ("date" in missing and not scheduled_for),
```

So *any* missing date — including “no date because user wanted immediate flashcards” — gets the **“precise enough date”** wording instead of the simpler `missing_date`-only copy at lines 407–413.

For the Multinationales case (topic matched, date missing), reproduction yields:

- `needs_clarification: true`
- `missing: ['date']`
- `clarifying_question`: *"I don't have a precise enough date — which day exactly (e.g. tomorrow, Friday July 24)?"*
- `confidence: medium`

### 2.3 Original intent after clarification

**Not preserved.**

- No `pendingScheduleIntent` (or equivalent) in frontend state.
- `origin_chat_message_id` is returned by the backend (`schedule_intent.py:555`) but **never stored** client-side.
- `ScheduleIntentRequest.history` exists (`server.py:5297`) but **`detectScheduleIntent` does not send history** (`api.js:1423–1428`).
- If the user replies *"tomorrow"*, that is a **new** `handleSend` with no link to the flashcard request; mode classification may not infer revision, and schedule intent may or may not fire depending on phrasing.

**The flashcard generation intent is effectively lost** at first false positive; the thread pivots to calendar clarification.

---

## 3. Interaction with mode-routing fix

### 3.1 Ordering: schedule before mode classify

From `StudentLibrary.jsx`:

| Step | Line | Function |
|------|------|----------|
| 1 | 684 | `detectScheduleIntent` |
| 2 | 711–721 | Short-circuit on schedule hit |
| 3 | 756 | `resolveModeForOutgoingSend` → `classifyModeIntent` |
| 4 | 791 | `sendMessage` |

**Schedule runs first.** If it false-positives, **`classifyModeIntent` never runs**, so it cannot rescue the turn as `revision` even when phrasing is unambiguously flashcard-oriented.

Mode classifier **would** map this message correctly — `mode_intent_classifier.py:39–40` lists revision signals as *"flashcards", "revision session", "session de révision"* — but it is unreachable.

### 3.2 Active mode tab ignored

`handleSend(text, modeId, …)` receives the current tab (`StudentChatPanel.jsx:480`), and guided actions switch to **`recall`** (Révision) before insert (`GuidedActionCard.jsx:207–208`, `studentChatModes.js:209` → `recall: 'revision'`).

**Schedule intent never receives `modeId` or `current_mode`.** A user on the Révision tab typing a flashcard prompt is treated identically to a user on Explication scheduling a calendar entry.

Contrast with mode classifier, which receives `current_mode` (`api.js:575–578`, `modeIntentPin.js:72–73`).

---

## 4. False positive keyword analysis

All patterns in `schedule_intent.py` that overlap with educational/learning vocabulary:

| Keyword / pattern | Location | Learning-context examples | Requires temporal marker? | False-positive risk |
|-------------------|----------|---------------------------|---------------------------|---------------------|
| **`session`** | `SESSION_NOUN_RE:29` | *session de révision*, *session de flashcards*, guided-action *memorization session* | **No** (with verb) | **High** |
| **`flashcard(s)`** | `SESSION_NOUN_RE:30`, `FLASHCARD_RE:36` | Revision mode, memorize guided action | **No** (with verb) | **High** |
| **`révision` / `revision`** | `SESSION_NOUN_RE:29` | Révision tab, *session de révision* | **No** (with verb) | **Medium** |
| **`rappel`** | `SESSION_NOUN_RE:30` | *Rappel libre* mode name vs calendar reminder | **No** (with verb) | **Medium** — *rappel libre* alone has no schedule verb |
| **`quiz` / `qcm`** | `SESSION_NOUN_RE:31`, `QUIZ_NOUN_RE:38` | Vérification mode (*fais-moi un quiz*) | No (with verb); quiz+calendar is separate rule | **Medium** for verify phrasing |
| **`create` / `crée` / `génère`** | `SCHEDULE_VERBS_RE:20–23` | *Create a flashcard session*, *Crée des flashcards* | **No** | **High** |
| **`plan` / `planifier`** | `SCHEDULE_VERBS_RE:20–21` | *planifier une session d'étude* (study planning ≠ calendar) | **No** | **Medium** |
| **`generate`** | `SCHEDULE_VERBS_RE:20` | Could mean generate flashcards now | **No** | **Medium** |
| **`calendar` / `calendrier` / `agenda`** | `SESSION_NOUN_RE:32`, `CALENDAR_SURFACE_RE:37` | Explicit calendar surface | No | Low unless combined with verbs |
| **Proximity rule** `{verb}.{0,50}(flashcard\|session\|…)` | `_looks_like_schedule_request:226–234` | Verb near learning noun without date | **No** | **High** |

**Not in schedule verbs (safe from heuristic path A):** `lance`, `lancer`, `start`, `commence`, `révise`, `memorization` (as noun without matching verb regex).

**Gap:** Immediate-action French (*Lance une session de flashcards*) skips heuristic but would still invoke LLM (`len < 220`) in production, which may still classify as schedule per LLM rules.

---

## 5. End-to-end flow (reported bug)

```mermaid
sequenceDiagram
  participant U as User
  participant G as GuidedActionCard
  participant SL as StudentLibrary.handleSend
  participant SI as POST /schedule-intent
  participant MC as classifyModeIntent
  participant RC as POST /api/revision

  U->>G: Click "Memorize" on Multinationales
  G->>SL: Insert prompt + switch to recall tab
  U->>SL: Send message
  SL->>SI: detectScheduleIntent (create:true)
  Note over SI: heuristic: create + flashcard + session<br/>topic matched, date missing
  SI-->>SL: is_schedule_intent:true, needs_clarification:true
  SL-->>U: "I don't have a precise enough date..."
  Note over SL,RC: return — MC and RC never called
```

**Expected path (blocked):**

```mermaid
sequenceDiagram
  participant SL as handleSend
  participant MC as classifyModeIntent
  participant SM as sendMessage
  participant RC as revisionChat

  SL->>MC: resolveModeForOutgoingSend (recall tab pinned)
  MC-->>SL: revision (or pin honors recall)
  SL->>SM: sendMessage(text, revision)
  SM->>RC: POST /api/revision/{session}
  RC-->>U: Flashcard deck UI
```

---

## 6. Test coverage gap

`tests/test_schedule_intent.py` covers **true-positive** calendar phrasing (with dates) and ambiguous dates. It has **no negative test** asserting that immediate flashcard/revision requests **without** a date must **not** be schedule intent.

Existing tests that ** reinforce** the overlap:

- `test_detect_clear_schedule_graph_match` — `"Create a flashcard session on … for this Friday"` → schedule (correct for calendar)
- No counterpart: `"Create a short memorization (flashcard) session on X"` → **not** schedule

---

## 7. Root cause summary

| Layer | Issue |
|-------|-------|
| **Product semantics** | Same words (*create*, *session*, *flashcard*) used for **immediate revision** (guided action, Révision tab) and **calendar scheduling** (Chat → Calendar integration) |
| **Heuristic** | `verb + session_noun` with **no temporal requirement** and **no mode context** |
| **LLM rules** | Treat “add flashcards” as schedule intent; no “immediate vs calendar” disambiguation |
| **Pipeline order** | Schedule gate **before** mode classify and **before** structured revision route |
| **Frontend** | Binary `is_schedule_intent` check; **confidence ignored**; **no mode passed**; **no intent preservation** on clarify |
| **Copy bug** | Missing date always uses ambiguous-date clarification text (`schedule_intent.py:548`) |

---

## 8. Fix directions (diagnostic only — not implemented)

For future work, likely fix clusters (listed for traceability, **not applied in this audit**):

1. **Require a temporal signal** (or explicit calendar surface) for heuristic schedule match; treat verb+session without date as **non-schedule**.
2. **Pass `current_mode`** to schedule-intent; suppress or down-rank when tab is `revision` / `rappel_libre`.
3. **Run schedule detection after mode classify**, or only when mode is neutral / explicit calendar phrasing.
4. **Honor `confidence`** client-side — e.g. fail-open on `medium` + missing date only.
5. **Negative LLM/heuristic examples** in tests for guided-action memorize prompt.
6. **Preserve pending intent** across clarification turns (`origin_chat_message_id` + history).

---

## File reference index

| File | Lines | Role |
|------|-------|------|
| `src/kapsul/chat-mvp/StudentLibrary.jsx` | 633–798 | Send pipeline, schedule short-circuit |
| `src/kapsul/chat-mvp/api.js` | 1406–1448, 542–550 | Schedule + revision API clients |
| `src/kapsul/chat-mvp/useLibraryChat.js` | 369–371 | Revision route when mode=`revision` |
| `src/kapsul/chat-mvp/GuidedActionCard.jsx` | 205–210 | Inserts memorize prompt, switches to recall |
| `src/kapsul/chat-mvp/modeIntentPin.js` | 64–84 | Mode classify (runs after schedule) |
| `schedule_intent.py` | 18–236, 373–571 | Heuristics, clarification, detection |
| `server.py` | 5291–5363 | `/api/v1/schedule-intent` handler |
| `recommendation_engine.py` | 607–611 | Guided memorize prompt source |
| `mode_intent_classifier.py` | 39–40 | Revision intent signals (unreachable on FP) |
| `tests/test_schedule_intent.py` | — | No negative flashcard-without-date test |
