# Audit: Schedule-intent timeout bubble on regular chat (2026-07-19)

**Scope:** Read-only trace of reported regression — explanation questions show calendar timeout notice before the normal reply.  
**Symptom:** First assistant bubble: *"I couldn't confirm a calendar entry in time — I'll answer normally…"* then explanation below.  
**Verdict:** Backend heuristic fix **is present in repo**. Confidence gate **is present**. The reported bubble is **not** a schedule-intent false positive on the success path; it is the **timeout fallback** injected when `detectScheduleIntent` aborts after 8 s. Root cause is **architectural**: schedule-intent runs on **every** message with **no client pre-filter**, so any slow/cold `/api/v1/schedule-intent` response produces the notice even for non-scheduling questions.

---

## 1. Confirm fix presence (`schedule_intent.py`)

### a) Does `_looks_like_schedule_request` require temporal/calendar signals?

**Yes.** The old `verb + noun alone → true` logic is **not** present. The primary branch requires `(has_temporal OR has_calendar_surface)` alongside verb+noun.

### b) `TEMPORAL_RE` — exact pattern

```50:75:schedule_intent.py
TEMPORAL_RE = re.compile(
    r"\b("
    r"tomorrow|demain|après[- ]demain|apres[- ]demain|"
    r"today|aujourd['']?hui|"
    r"tonight|ce\s+soir|"
    r"monday|tuesday|wednesday|thursday|friday|saturday|sunday|"
    r"lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|"
    r"next\s+week|semaine\s+prochaine|"
    r"this\s+weekend|ce\s+week[- ]?end|"
    r"la\s+semaine|"
    r"plus\s+tard|later|"
    r"prochain[e]?|next|"
    r"january|february|march|april|may|june|july|august|september|october|november|december|"
    r"janvier|f[ée]vrier|fevrier|mars|avril|mai|juin|juillet|ao[ûu]t|aout|septembre|octobre|novembre|d[ée]cembre|decembre"
    r")\b|"
    r"\bin\s+\d+\s+days?\b|"
    r"\bdans\s+\d+\s+jours?\b|"
    r"\b(?:this|ce|cet|cette|next|prochain[e]?)\s+"
    r"(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|"
    r"lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b|"
    r"\b(?:the\s+|le\s+)?\d{1,2}(?:st|nd|rd|th)?\b|"
    r"\b\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?\b|"
    r"\b20\d{2}-\d{2}-\d{2}\b|"
    r"\b(?:on\s+the\s+)?\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b",
    re.I,
)
```

### c) `CALENDAR_SURFACE_RE` — exact pattern

```37:49:schedule_intent.py
CALENDAR_SURFACE_RE = re.compile(
    r"\b("
    r"calendar|calendrier|agenda|"
    r"rappelle[- ]moi|remind\s+me|"
    r"note[- ]le|"
    r"set\s+a\s+reminder|"
    r"add\s+to\s+(?:my\s+)?schedule|"
    r"on\s+(?:my\s+)?calendar|"
    r"to\s+my\s+calendar|"
    r"sur\s+(?:mon\s+)?(?:calendrier|agenda)"
    r")\b",
    re.I,
)
```

### d) Exact current conditional logic (returns `True`)

```258:272:schedule_intent.py
def _looks_like_schedule_request(message: str) -> bool:
    text = message or ""
    has_verb = bool(SCHEDULE_VERBS_RE.search(text))
    has_noun = bool(SESSION_NOUN_RE.search(text))
    has_temporal = bool(TEMPORAL_RE.search(text))
    has_calendar_surface = bool(CALENDAR_SURFACE_RE.search(text))

    if has_verb and has_noun and (has_temporal or has_calendar_surface):
        return True
    if has_calendar_surface and has_noun:
        return True
    # "add a quiz … on the calendar" — quiz + calendar surface without "session/review"
    if has_verb and QUIZ_NOUN_RE.search(text) and has_calendar_surface:
        return True
    return False
```

**Git evidence:** Commit `a8f0b80` (2026-07-18) — *"Fix schedule-intent false positives on flashcard requests."*

### Second backend trigger path (not the reported bubble, but relevant)

Even when the heuristic returns `False`, the LLM classifier still runs for **all messages under 220 characters**:

```514:514:schedule_intent.py
    if mistral_client and (heuristic_hit or len(text) < 220):
```

So every typical chat turn still hits Mistral on the backend. The client confidence gate blocks medium-confidence clarifications, but the **HTTP call still happens** on every send.

---

## 2. Timeout-fallback message

### a) String / i18n key locations

| Location | Content |
|----------|---------|
| `src/kapsul/i18n/locales/en/common.json:252` | Key `scheduleIntentTimeout` — exact EN copy |
| `src/kapsul/i18n/locales/fr/common.json:252` | Key `scheduleIntentTimeout` — FR copy |
| `src/kapsul/chat-mvp/StudentLibrary.jsx:768-771` | Inline `defaultValue` fallback (same EN string) |

Grep hits:

```
src/kapsul/i18n/locales/en/common.json:252  "scheduleIntentTimeout": "I couldn't confirm..."
src/kapsul/chat-mvp/StudentLibrary.jsx:771  : "I couldn't confirm..."
```

No other occurrences of `"couldn't confirm"` or `"retry scheduling"` in `src/`.

### b) What triggers this message?

**Client-side timeout of the schedule-intent fetch** — not an ambiguous LLM result and not a backend JSON shape.

Flow:

1. `detectScheduleIntent` → `apiFetch('/api/v1/schedule-intent', { timeoutMs: 8000 })` (`api.js:1449-1460`)
2. `apiFetch` aborts after 8 s and throws an error whose message contains `"temps"` (`api.js:156-162`):
   ```javascript
   timeoutErr.message = 'Le serveur met trop de temps à répondre (démarrage en cours). Réessayez dans quelques secondes.';
   ```
3. `handleSend` catch treats this as timeout (`StudentLibrary.jsx:715-716`):
   ```javascript
   const aborted = err?.name === 'AbortError' || status === 408
     || /temps|timeout|abort/i.test(err?.message || '');
   ```
4. Sets `scheduleTimedOut = true`, `schedule = null` — **does not** short-circuit chat.
5. After the try/catch, if `scheduleTimedOut`, injects the notice bubble (`StudentLibrary.jsx:761-775`).

A **successful** backend response with `is_schedule_intent: false` produces **no** bubble. A **false-positive** with `confidence: 'medium'` is blocked by the client gate and also produces **no** bubble. Only the timeout flag produces this exact copy.

### c) Exact code path in `StudentLibrary.jsx`

```683:775:src/kapsul/chat-mvp/StudentLibrary.jsx
      // Await schedule BEFORE tutor/quiz stream — parallel send raced and let
      // Verification mode start a quiz while schedule-intent 401'd fail-open.
      console.time('[send] detectScheduleIntent');
      const scheduleThinkingId = newUserMsgId();
      setMessages((prev) => [
        ...prev,
        {
          id: scheduleThinkingId,
          role: 'assistant',
          socraticThinking: true,
          thinkingLabel: tc('scheduleIntentChecking', {
            defaultValue: fr ? 'Kapsul vérifie ton calendrier…' : 'Kapsul is checking your calendar…',
          }),
        },
      ]);
      // ... clearScheduleBubble, bubbleWallTimer ...
      let schedule = null;
      let scheduleTimedOut = false;
      try {
        schedule = await detectScheduleIntent(text, {
          lang: chatLang,
          create: true,
          sessionId: sid,
          courseId,
          currentMode: modeId,
          timeoutMs: SCHEDULE_INTENT_TIMEOUT_MS,
        });
      } catch (err) {
        const aborted = err?.name === 'AbortError' || status === 408
          || /temps|timeout|abort/i.test(err?.message || '');
        if (aborted) {
          scheduleTimedOut = true;
          // ...
        }
        schedule = null;
      } finally {
        clearTimeout(bubbleWallTimer);
        clearScheduleBubble();
      }

      if (schedule?.is_schedule_intent && schedule?.confidence === 'high') {
        // short-circuit paths (clarification / confirmation) — return early
      }

      if (scheduleTimedOut) {
        setMessages((prev) => [
          ...prev,
          {
            id: `sched-notice-${Date.now()}`,
            role: 'assistant',
            isScheduleNotice: true,
            content: tc('scheduleIntentTimeout', { /* ... */ }),
          },
        ]);
      }
```

Rendered in `StudentChatPanel.jsx:777-790` via `m.isScheduleNotice` (amber notice styling).

**Introduced:** commit `8618b20` (2026-07-18 03:07) alongside `SCHEDULE_INTENT_TIMEOUT_MS = 8000`.

---

## 3. Is the detector supposed to run?

### a) When does `detectScheduleIntent` run?

**On every `handleSend`**, unconditionally, after `ensureSession` and **before** `classifyModeIntent` / `sendMessage`. No guard on mode tab, message length, or keywords.

`handleSend` is wired from `StudentChatPanel` via `onSend={handleSend}` (`StudentLibrary.jsx:1169`). Every user message in library chat goes through this path.

### b) Architectural implication

Yes — this is the core problem. Any first message after Render cold sleep (or any `/api/v1/schedule-intent` response > 8 s) will:

1. Show *"Kapsul is checking your calendar…"* thinking bubble (~up to 8 s)
2. Abort schedule-intent
3. Inject the timeout notice bubble
4. Proceed to normal chat (60 s timeout on `sendMessage`)

Subsequent messages on a warm backend typically skip the notice (schedule-intent completes within 8 s, `scheduleTimedOut` stays false).

### c) Client-side pre-filter?

**None.** Grep across `src/` finds no `looks_like_schedule`, `skipSchedule`, `shouldDetectSchedule`, or keyword gate before the API call. Every message is POSTed to `/api/v1/schedule-intent` regardless of scheduling vocabulary.

---

## 4. Cold-start interaction

### a) Keep-alive cron — repo vs runtime

| Mechanism | In repo? | Schedule | Runtime status |
|-----------|----------|----------|----------------|
| Vercel cron → `/api/ping` | Yes (`vercel.json:5-9`, `api/ping.js`) | **`0 8 * * *`** (daily 08:00 UTC) after commit `0396a88` | Endpoint live: `GET https://kapsul-one.vercel.app/api/ping` → `200 {"ok":true}` (probed 2026-07-18T23:37:44Z) |
| GitHub Actions `Keep Render warm` | Yes (`.github/workflows/keep-alive.yml`) | `*/10 * * * *` | Workflow **active**; at least one scheduled run: `completed success 2026-07-18T23:37:34Z schedule` |
| Render plan | `render.yaml:7` | Starter (spins down ~15 min idle) | Health endpoint warm at probe time |

Notes:

- Vercel Hobby plan forced downgrade from `*/10 * * * *` to once-daily (`0396a88`). Daily ping alone **cannot** keep Render warm through a full day.
- GitHub Actions is the intended 10-minute backup; only one scheduled run visible so far (workflow added ~22:42 UTC Jul 18).
- Keep-alive code **is merged on `main`** (`6d751e9`, `0396a88`); ping handler **is deployed** on production Vercel.

### b) `SCHEDULE_INTENT_TIMEOUT_MS`

```56:56:src/kapsul/chat-mvp/StudentLibrary.jsx
const SCHEDULE_INTENT_TIMEOUT_MS = 8000;
```

Compare to:

- Render cold-start: commonly **30–90+ s** (documented in cold-start audits)
- Chat send timeout: **60 s** (`api.js:7`)
- Mode classifier timeout: **3.5 s** (`api.js:566`)

8 s is far below cold-start duration but aligned with warm-path LLM latency (p50 ~1.7 s, p95 can exceed 5 s per inline comment). Timeouts can occur on **warm but slow** responses as well as cold-start.

---

## 5. Frontend confidence gate

### a) Gate present?

**Yes.**

```734:734:src/kapsul/chat-mvp/StudentLibrary.jsx
      if (schedule?.is_schedule_intent && schedule?.confidence === 'high') {
```

Added in commit `a8f0b80`. Medium-confidence clarifications (backend returns `confidence: 'medium'` when topic/date missing) no longer short-circuit chat.

### b) Timeout vs success path

Confirmed:

- Timeout → `catch` → `schedule = null`, `scheduleTimedOut = true` → **never** enters the `is_schedule_intent && confidence === 'high'` block.
- The notice bubble is **only** from `if (scheduleTimedOut)` at lines 761–775.
- This was an **intentional UX choice** in `8618b20` to surface calendar-check failure rather than fail silently.

Non-timeout errors (401, 500) set `schedule = null` but **do not** set `scheduleTimedOut` → **no** notice bubble.

---

## 6. Summary

| Question | Answer |
|----------|--------|
| Is `_looks_like_schedule_request` fix deployed in code? | **Yes** — requires `(temporal OR calendar_surface)` with verb+noun; commit `a8f0b80` |
| Is the confidence gate deployed? | **Yes** — `schedule?.is_schedule_intent && schedule?.confidence === 'high'` at `StudentLibrary.jsx:734` |
| Is the fallback bubble from timeout or false positive? | **Timeout** — `scheduleTimedOut` catch path; exact string is `scheduleIntentTimeout` i18n key |
| Is keep-alive deployed and running? | **Partially** — Vercel `/api/ping` live; GH Actions workflow active with ≥1 scheduled run; Vercel cron downgraded to daily only |
| Simplest fix direction | **Suppress or downgrade the timeout notice** (silent fail-open) **and/or add client-side pre-filter** to skip `/schedule-intent` when message lacks scheduling vocabulary; keep-alive alone does not fix the every-message call pattern |

### Evidence table

| Check | Status | File:line evidence |
|-------|--------|-------------------|
| Heuristic requires temporal/calendar | **Present** | `schedule_intent.py:265-266` |
| `TEMPORAL_RE` defined | **Present** | `schedule_intent.py:50-75` |
| `CALENDAR_SURFACE_RE` defined | **Present** | `schedule_intent.py:37-49` |
| High-confidence client gate | **Present** | `StudentLibrary.jsx:734` |
| Timeout notice string | **Present** | `common.json:252`, `StudentLibrary.jsx:768-771` |
| Timeout → notice (not success path) | **Confirmed** | `StudentLibrary.jsx:715-718`, `:761-775` |
| Runs on every message | **Yes** | `StudentLibrary.jsx:705-712` (no guard) |
| Client pre-filter before API | **Absent** | No matches in `src/` |
| `SCHEDULE_INTENT_TIMEOUT_MS` | **8000** | `StudentLibrary.jsx:56` |
| LLM runs for all short messages | **Yes (backend)** | `schedule_intent.py:514` (`len(text) < 220`) |
| Vercel keep-alive endpoint | **Deployed** | `api/ping.js`; prod `200` at `kapsul-one.vercel.app/api/ping` |
| Vercel cron frequency | **Daily only** | `vercel.json:8` (`0 8 * * *`) |
| GitHub keep-alive workflow | **Active, ≥1 run** | `.github/workflows/keep-alive.yml`; run `2026-07-18T23:37:34Z` |
| Render plan (cold sleep) | **Starter** | `render.yaml:7` |

### Recommended fix priority (diagnostic only — not applied)

1. **Immediate UX:** Remove or hide the `scheduleTimedOut` notice bubble; fail-open silently (matches original fail-open intent for non-scheduling traffic).
2. **Architectural:** Add client-side `_looks_like_schedule_request` mirror (or shared regex) — skip API call when heuristic would be false **and** no calendar keywords; eliminates unnecessary 8 s wait on explanation questions.
3. **Backend:** Narrow LLM gate from `len(text) < 220` to heuristic-only (or heuristic + explicit calendar keywords) to reduce Mistral calls on warm path.
4. **Infra:** Rely on GitHub Actions 10-min ping; consider upgrading Vercel plan or external monitor if GH Actions gaps exceed 15 min.

---

*Audit completed 2026-07-19. No application code modified.*
