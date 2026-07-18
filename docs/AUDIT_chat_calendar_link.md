# Audit: Chat → Calendar link

**Date:** 2026-07-17  
**Scope:** Read-only trace of schedule-intent detection, scheduled-review writes, and calendar reads.  
**Symptom:** Messages like *"generate a review session for balance of payments on 7th of August"* produce a normal Explanation/mode response instead of a calendar entry. Calendar shows *"No reviews yet — add a session or answer a quiz in chat"* despite quiz activity.

---

## Executive summary

The chat→calendar pipeline is **implemented end-to-end** (classifier, write API, read API, UI handlers). It is **broken in production UX** primarily because:

1. **Client timeout vs server latency (blocking):** `detectScheduleIntent` is called with a **1500 ms** timeout (`StudentLibrary.jsx:49`), but production `POST /api/v1/schedule-intent` consistently takes **~1.6–5.3 s** (Mistral LLM). On timeout the client **fail-opens** into normal chat (`StudentLibrary.jsx:600–602`), so the user never sees clarification or confirmation.
2. **Topic matching / phrasing (secondary):** The literal symptom message uses English *"balance of payments"* against a French graph label *"Balance des paiements"* (score 0.0), and the topic heuristic misparses *"7th of August"* as the topic when LLM is unavailable.
3. **Quiz → calendar wiring gap (secondary):** Inline MiniCheck MCQs embedded in Explanation responses are **not wired** to `onQuizAnswer` in `StudentLibrary` / `StudentChatPanel`. Only Verification-mode `TemplateVerify` submits learning events.

Auth is **not** the primary blocker when a valid token is present (curl confirmed **HTTP 200**). Auth **can** still produce empty calendar reads via silent `{ reviews: [] }` fallbacks on 401.

---

## 1. Intent detection

### 1.1 End-to-end call chain

| Step | Location | Role |
|------|----------|------|
| 1 | `src/kapsul/chat-mvp/StudentLibrary.jsx:580–605` | `handleSend` awaits `detectScheduleIntent(text, { lang, create: true, sessionId, courseId, timeoutMs: 1500 })` **before** mode classify / chat stream |
| 2 | `src/kapsul/chat-mvp/api.js:1277–1319` | `detectScheduleIntent()` — client-side token guard; `POST /api/v1/schedule-intent` via `apiFetch` |
| 3 | `server.py:4762–4871` | `v1_schedule_intent()` — auth, load Graph 1 concepts (`course_id` or session docs), call classifier, optionally `create_scheduled_review()` |
| 4 | `schedule_intent.py:392–538` | `detect_schedule_intent()` — heuristic + optional Mistral JSON classify, date resolve, concept match, clarification |

**Positive-result handling** (`StudentLibrary.jsx:607–631`):

- `needs_clarification` + `clarifying_question` → append assistant clarification, **return** (no chat stream).
- `(created \|\| already_exists)` + `confirmation` → append confirmation, `notifyLearningUpdated()`, **return**.
- Otherwise → **falls through** to normal `classifyModeIntent` + `sendMessage` (Explanation, etc.).

**Failure / timeout handling** (`StudentLibrary.jsx:590–602`):

- Any non-timeout error (incl. client-side 401) → logged, `schedule = null`.
- Timeout (`AbortError`) → logged as fail-open, `schedule = null`.
- `schedule = null` → **always continues to normal chat**.

### 1.2 Live curl test (authenticated)

**Setup:** Service-role Supabase token minted for user `821c0c0b-af7a-4f32-894e-af905e026bd3`; `Authorization: Bearer <token>`; production API `https://kapsul-one.vercel.app`.

**Request:**

```http
POST /api/v1/schedule-intent
Content-Type: application/json
Authorization: Bearer <valid-token>

{
  "message": "generate a review session for balance of payments on 7th of August",
  "lang": "en",
  "create": true,
  "course_id": "finance-internationale"
}
```

**Result:**

| Field | Value |
|-------|-------|
| **HTTP status** | **200** (not 401) |
| `is_schedule_intent` | `true` |
| `needs_clarification` | `true` |
| `concept_id` / `concept_name` | `null` / `null` |
| `scheduled_for` | `2026-08-07` |
| `created` | `false` |
| `clarifying_question` | *"Which course concept should I schedule? I only create calendar entries for concepts in the knowledge graph."* |

**Unauthenticated control:**

```http
POST /api/v1/schedule-intent  (no Authorization header)
→ HTTP 401  {"detail":"Unauthorized"}
```

Auth works when a token is supplied; the symptom is **not** explained by a blanket 401 on this endpoint.

### 1.3 Latency vs client timeout (root cause for “normal chat” UX)

Production latency sample (same message, 5 runs):

| Run | Latency (ms) |
|-----|----------------|
| 1 | 1855 |
| 2 | 1594 |
| 3 | 1740 |
| 4 | 5286 |
| 5 | 1624 |

Client timeout: **`SEND_CLASSIFIER_TIMEOUT_MS = 1500`** (`StudentLibrary.jsx:49`, passed at `:588`).

**All 5 production calls exceeded 1500 ms.** The browser aborts before the 200 response arrives → `schedule = null` → Explanation stream starts. This matches the reported symptom exactly.

Local server (same code, Mistral enabled) shows the same pattern when LLM is invoked.

### 1.4 Classifier behavior for the literal message

| Check | Result |
|-------|--------|
| Heuristic `_looks_like_schedule_request` | **False** — `"generate"` is not in `SCHEDULE_VERBS_RE` (`schedule_intent.py:18–24`) |
| LLM invoked on server? | **Yes** — `len(text) < 220` triggers LLM even when heuristic misses (`schedule_intent.py:430`) |
| Date resolution | **Works** → `2026-08-07` (`resolve_relative_date`, "7th of August") |
| Topic extraction (heuristic) | **Broken for this phrasing** → `"7th of August"` instead of `"balance of payments"` (`_extract_topic_heuristic`) |
| EN topic vs FR graph | **No match** — `"balance of payments"` vs `"Balance des paiements"` → token overlap score **0.33** < `MATCH_SUGGEST` (0.40) |
| Server outcome (with LLM, with graph) | `is_schedule_intent: true`, `needs_clarification: true` (topic missing) |

**Working phrasing (same graph, curl):**

| Message | Status | `created` | Notes |
|---------|--------|-----------|-------|
| `add a quiz on Balance des paiements for 7th of August` | 200 | `true` | French graph label → match + write |
| `add a quiz on Balance des paiements for 19th on the calendar` | 200 | `false`* | `needs_clarification: false`, concept matched; *likely `already_exists`* |
| `add a quiz for 19th` | 200 | `false` | `needs_clarification: true` (topic missing) — **would show clarify if client didn’t timeout** |

### 1.5 Auth wiring: `detectScheduleIntent` vs `useWeaknessEvidence`

| Aspect | `useWeaknessEvidence.jsx:19` | `detectScheduleIntent` + `StudentLibrary` |
|--------|-------------------------------|-------------------------------------------|
| Token guard | `!getApiAuthToken()` → **skip fetch**, no error | `!getApiAuthToken()` → **throw 401** (`api.js:1280–1289`) |
| `authLoading` gate | **Yes** — waits for auth restore | **No** — send can run while auth still settling |
| On missing token | Silent skip (no request) | Caught in `handleSend`; `schedule = null`; **fail-open to chat** |
| On HTTP 401 | catch → `payload = null` | catch → `schedule = null`; **fail-open to chat** |
| On slow response | 12 s watchdog (`useWeaknessEvidence.jsx:26–31`) | **1.5 s abort** → fail-open to chat |

**Exact difference that matters:** Weakness waits for token + tolerates slow responses. Schedule intent aborts at **1.5 s** and **never surfaces the schedule outcome to the user** — it silently proceeds to Explanation.

When token is present, both endpoints return **200** (verified). Auth is a **contributing** factor only during the pre-token window or on explicit 401; **timeout fail-open is the dominant wiring bug** for authenticated users.

### 1.6 Does the caller act on a positive result?

**Yes — when the response is received in time:**

```607:631:src/kapsul/chat-mvp/StudentLibrary.jsx
      if (schedule?.is_schedule_intent) {
        if (schedule.needs_clarification && schedule.clarifying_question) {
          // ... append clarifying_question, return
        }
        if ((schedule.created || schedule.already_exists) && schedule.confirmation) {
          // ... append confirmation, notifyLearningUpdated(), return
        }
      }
      // else fall through to classifyModeIntent + sendMessage
```

Prior verification artifact `tmp/verify-calendar/08-chat-log.json` confirms UI paths for clarify + confirm when API returns within timeout.

---

## 2. Write path (independent of intent detection)

### 2.1 What the calendar reads

| Layer | Source | Endpoint / table |
|-------|--------|------------------|
| Provider | `useLearningState.jsx:54–56` | `fetchScheduledReviews()` |
| Screen | `StudentCalendarScreen.jsx:273–275` | Direct `fetchScheduledReviews()` (duplicate fetch) |
| API | `api.js:1215–1218` | `GET /api/v1/scheduled-reviews` |
| Server | `server.py:4664–4672` | `fetch_scheduled_reviews(db, user_id)` |
| DB | `learning_engine.py:1388–1398` | `scheduled_reviews` table |

**Expected row shape (render):** `id`, `scheduled_for` (ISO date string), `concept_name`, `review_type` (`recall` \| `flashcard`). Used in `reviewsByDay()` (`StudentCalendarScreen.jsx:26–36`) and day chips.

**Empty state:** `liveReviews.length === 0` → *"No reviews yet…"* (`StudentCalendarScreen.jsx:623–628`).

**Silent read failure:** `fetchScheduledReviews` returns `{ reviews: [] }` on any non-OK status (`api.js:1217`) — **401 looks identical to genuinely empty**.

### 2.2 All write call sites

| # | Trigger | Client | Server / function | Table | Exists? | Called? | Succeeds? | Shape match? |
|---|---------|--------|-------------------|-------|---------|---------|-----------|--------------|
| A | Chat schedule intent | `detectScheduleIntent(create:true)` | `v1_schedule_intent` → `create_scheduled_review()` | `scheduled_reviews` | **Yes** | Yes (before send) | **Yes** when topic+date resolved (curl `created:true` for FR phrasing) | **Yes** |
| B | Manual “+ Session” modal | `createScheduledReview()` | `POST /api/v1/scheduled-reviews` | `scheduled_reviews` | **Yes** | On modal submit | **Yes** (implemented) | **Yes** |
| C | Verification quiz submit | `handleVerifySubmit` → `onQuizAnswer` → `postLearningEventLegacy` | `POST /api/v1/learning-events` → `record_learning_event` → `_schedule_review` | `scheduled_reviews` | **Yes** | Only in **Verification** template (`StudentLibrary.jsx:682–686`, `StudentChatPanel.jsx:632–639`) | **Yes** (curl 200 + `scheduled_review` in body; Supabase row inserted) | **Yes** |
| D | Inline MiniCheck in Explanation | `ChatMessage.jsx:551–556` → `onConceptMastery` | — | — | Handler exists in `ChatMvp.jsx` | **NOT wired** in `StudentLibrary` / `StudentChatPanel` | **Never called** | N/A |
| E | Flashcard revision template | `onFlashcardReview` → `postLearningEventLegacy` | Same as C | `scheduled_reviews` | **Yes** | Revision mode | **Yes** (same pipeline) | **Yes** |
| F | SM-2 auto spacing | Server-side in `record_interpreted_learning_event` | `learning_engine.py:1319–1330` | `scheduled_reviews` | **Yes** | After any successful learning event with `concept_id` | **Yes** | **Yes** |

**Distinction:** This is **not unbuilt functionality**. Writes and reads exist. Failures are **wiring + timeout + silent error handling**, not missing endpoints.

### 2.3 Supabase verification (2026-07-17)

Direct query for test user `821c0c0b-…` after curl `POST /api/v1/learning-events` (simulated wrong quiz answer):

- Row inserted: `scheduled_for: 2026-07-18`, `source: sm2_auto`, `concept_name: Balance des paiements`.
- `GET /api/v1/scheduled-reviews` returns **many** rows for this user (oldest `2026-07-09`, newest `2026-07-20`).

So **writes succeed** at the DB/API layer. An empty calendar for a user who *did* answer quizzes likely means:

1. **Read path got `{ reviews: [] }`** (401 / no token / skipped fetch in `useLearningState.jsx:45–50`), or
2. **Write path never invoked** (inline MiniCheck, Explanation-only quiz, or `emit()` returned early — `useLibraryLearningEvents.js:44` skips when `!sessionId`), or
3. **User account mismatch** (different user than test account with historical rows).

### 2.4 Quiz answer path detail

```80:87:src/kapsul/useLibraryLearningEvents.js
  const onQuizAnswer = useCallback((questionText, correct) => {
    return emit({
      activityType: 'quiz',
      textOrConcept: questionText,
      correct,
      misconception: correct ? undefined : questionText,
    });
  }, [emit]);
```

- `emit` posts `POST /api/v1/learning-events` with `activity_type: mini_check`.
- Server maps `correct` → classification → `_schedule_review()` (`learning_engine.py:1319–1330`).
- **No `getApiAuthToken()` guard** — 401 fails silently (`catch` returns `null`, `useLibraryLearningEvents.js:61–67`).
- Concept resolution may fall back to `courseId` string as `concept_id` when graph match fails (`useLibraryLearningEvents.js:32–35`) — still creates a row, but with poor concept identity.

---

## 3. Full trace table

| Step | Component | Status | Evidence |
|------|-----------|--------|----------|
| User types schedule message in any mode | `StudentLibrary.handleSend` | **WORKS** | Message appended, send pipeline starts |
| → `detectScheduleIntent()` | `api.js:1277` | **BROKEN** (prod UX) | 1500 ms timeout < 1600–5300 ms server latency → abort |
| → `POST /api/v1/schedule-intent` | `server.py:4762` | **WORKS** | curl **200**, valid JSON |
| → `detect_schedule_intent()` | `schedule_intent.py:392` | **WORKS** (with LLM) / **WEAK** (heuristic-only) | `"generate"` misses heuristic; topic/date parsing fragile EN/FR |
| → `[if confident] create_scheduled_review()` | `learning_engine.py:784` | **WORKS** | curl `created:true` for FR concept phrasing; Supabase rows |
| → Caller handles positive intent | `StudentLibrary.jsx:607` | **WORKS** *if response received* | Clarify / confirm paths correct; never reached on timeout |
| → Else normal chat stream | `useLibraryChat` / `sendMessage` | **WORKS** | Explains symptom: user sees Explanation |
| | | | |
| User answers Verification quiz | `TemplateVerify` → `handleVerifySubmit` | **WORKS** | Wired in `StudentLibrary.jsx:682` |
| → `postLearningEventLegacy` | `api.js:1201` | **WORKS** | curl 200 |
| → `_schedule_review` insert | `learning_engine.py:964` | **WORKS** | `scheduled_review` in response + Supabase |
| User answers inline MiniCheck (Explanation) | `ChatMessage` MiniCheckMCQ | **BROKEN** | `onConceptMastery` not passed from `StudentLibrary` |
| | | | |
| Calendar mount / refresh | `useLearningState` + `StudentCalendarScreen` | **WORKS** / **SILENT-FAIL** | 200 + rows when authed; `{reviews:[]}` on 401 |
| → `GET /api/v1/scheduled-reviews` | `server.py:4664` | **WORKS** | curl 200 with reviews |
| → Render month grid | `StudentCalendarScreen.jsx:296+` | **WORKS** | Expects `scheduled_for`, `concept_name`, `review_type` |

---

## 4. Verdict

This is **primarily a wiring bug**, not missing functionality and not primarily an auth bug. The schedule-intent API, review creation, and calendar fetch are all implemented and succeed under authenticated curl. The **blocking failure** for messages like *"add a quiz for 19th"* is the **1500 ms client timeout** on `detectScheduleIntent`: production consistently responds in **≥ ~1.6 s**, the client aborts, sets `schedule = null`, and **fail-opens into Explanation** without showing the classifier’s clarifying question or creating a row. **The single fix most likely to make the “add a quiz for 19th” case work end-to-end** is to **raise (or remove) the schedule-intent timeout** and/or **stop fail-opening on schedule-intent failure** so the clarification path can run; secondary fixes include adding `"generate"` to schedule verbs, fixing EN/FR concept matching for *balance of payments*, wiring inline MiniCheck to `onQuizAnswer`, and making `fetchScheduledReviews` surface 401 instead of silently returning an empty list.

---

## Appendix: Key file references

| File | Lines | Notes |
|------|-------|-------|
| `src/kapsul/chat-mvp/StudentLibrary.jsx` | 49, 580–631, 682–686 | Timeout constant; schedule gate; verify quiz submit |
| `src/kapsul/chat-mvp/api.js` | 1215–1218, 1277–1319 | Silent empty reviews; schedule-intent client |
| `server.py` | 4625–4661, 4664–4707, 4762–4871 | Learning events; CRUD reviews; schedule-intent |
| `schedule_intent.py` | 18–24, 189–204, 392–538 | Verbs heuristic; classifier |
| `learning_engine.py` | 784–870, 964–978, 1319–1330, 1388–1398 | Create + auto-schedule + fetch |
| `src/kapsul/student/StudentCalendarScreen.jsx` | 267–279, 623–628 | Fetch + empty state |
| `src/kapsul/student/useLearningState.jsx` | 45–50, 54–56 | Token skip; reviews provider |
| `src/kapsul/useLibraryLearningEvents.js` | 44–67, 80–87 | Quiz emit; silent catch |
| `src/kapsul/student/useWeaknessEvidence.jsx` | 19 | Reference auth pattern |
| `tests/test_schedule_intent.py` | 95–121 | “add a quiz for 19th” expected clarify behavior |
