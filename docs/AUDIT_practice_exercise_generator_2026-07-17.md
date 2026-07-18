# Audit: Practice exercise generator always returns the same break-even exercise

**Date:** 2026-07-17  
**Scope:** Diagnostic only — no code changes  
**Symptom:** Practice mode shows the same exercise (CA 100 000€ / coûts variables 60 000€ / coûts fixes 25 000€, "Exercise 1/3") regardless of course, subject, or concept.

---

## Executive summary

The identical break-even card has **three distinct sources**, any of which can produce the observed symptom:

| Source | Mechanism | Still active? |
|--------|-----------|---------------|
| **A. Server JSONDecodeError fallback** | When Mistral returned non-JSON, `practice_chat` responded **HTTP 200** with a hardcoded break-even payload (100 000€ / 60 000€ / 25 000€). | **Removed** in commit `b685f6b`; current code returns **502**. Prod evidence: `tmp/prod-mode-suite-before-prompts.json:38-48` (PPP course → break-even exercise). |
| **B. Frontend empty-state demo** | `TemplatePracticeDemo` renders a static TechFormation break-even card labeled **"Exercise 1/3"** when `hasDemo=true`. | **Active in code**, but **disabled in prod** (`StudentLibrary.jsx:936` passes `hasDemo={false}`). |
| **C. Architectural wiring gaps** | Practice generation sends only `{ message, difficulty: 'facile' }`; no concept ID, no RAG chunks, no mastery, no repeat-avoidance. Course context is `master_md[:2000]` only, and library sessions are **not re-warmed** after server restart (unlike `/api/library/chat`). | **Active** — explains sameness even when Mistral succeeds. |

After fallback removal and prompt hardening, fresh Practice requests **can** produce course-specific exercises (`tmp/prod-mode-suite-after-prompts.json:38-49` — PPP course → PPP exercise). Persistent sameness in the UI is often **stale `practiceData` in React thread state** (structured payloads are not persisted; see `api.js:268-271`).

---

## 1. Frontend trace

### 1a. Component that renders the Practice tab / exercise card

| File:line | One-line explanation |
|-----------|---------------------|
| `src/kapsul/chat-mvp/studentChatModes.js:35-46` | Defines the Practice tab (`id: 'practice'`, label "Entraînement") with demo prompt about fixed/variable costs. |
| `src/kapsul/chat-mvp/ChatTemplates.jsx:114-181` | `ModePicker` renders primary mode tabs including Practice; tab click calls `setMode` only. |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx:492-498` | Mounts `<ModePicker mode={mode} setMode={onModeChange} />` in the prod chat panel. |
| `src/kapsul/chat-mvp/ChatTemplates.jsx:673-757` | **`TemplatePractice`** — live API-driven exercise card (badge, difficulty pills, "Exercise N/M", context, questions, answer box). |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx:609-627` | When a message carries `practiceData`, renders `<TemplatePractice data={data} onSubmit={onPracticeSubmit} />`. |
| `src/kapsul/chat-mvp/structuredMessages.js:84-91` | `resolveStructuredTemplate` maps messages with `practiceData` → template id `'practice'`. |
| `src/kapsul/chat-mvp/ChatTemplates.jsx:1168-1207` | **`TemplatePracticeDemo`** — hardcoded TechFormation break-even card ("Exercise 1/3", 80 000€ CA); not API-driven. |
| `src/kapsul/chat-mvp/ChatTemplates.jsx:1547-1550` | `AIResponse` dispatches to `TemplatePracticeDemo` when `modeId === 'practice'` (demo path only). |
| `src/kapsul/chat-mvp/StudentLibrary.jsx:936` | Prod entry point passes **`hasDemo={false}`**, so `TemplatePracticeDemo` is never shown in StudentLibrary. |
| `src/App.jsx:196,234` | Routes `chat` screen to **`StudentLibrary`** (not legacy `ChatMvp`). |

### 1b. What triggers the exercise fetch

| File:line | One-line explanation |
|-----------|---------------------|
| `src/kapsul/chat-mvp/ChatTemplates.jsx:175-178` | Practice **tab click** calls `onSelect(m.id)` → mode switch only; **no API call**. |
| `src/kapsul/chat-mvp/StudentLibrary.jsx:536-541` | `handleModeChange` sets mode and optionally enables demo; **does not fetch** an exercise. |
| `src/kapsul/chat-mvp/useLibraryChat.js:113-152` | Session mount hydrates prior messages from storage/API; **does not call** `practiceChat`. |
| `src/kapsul/chat-mvp/StudentLibrary.jsx:438-463` | Document/concept selection runs `prepareLibrarySession` (loads `master_md`); **no exercise generation**. |
| `src/kapsul/chat-mvp/StudentLibrary.jsx:677-679` | Knowledge-map concept click forces **explain** mode, not practice. |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx:362-368` | **User send** (Enter or suggestion chip) calls `submit()` → `onSend(text, mode, enabledSources)`. |
| `src/kapsul/chat-mvp/StudentLibrary.jsx:543-648` | `handleSend` → `ensureSession(selected)` → `sendMessage(text, 'entrainement', sources)`. |
| `src/kapsul/chat-mvp/useLibraryChat.js:321-323` | When mode is practice, `sendMessage` calls `practiceChat(activeSessionId, text)`. |
| `src/kapsul/chat-mvp/GuidedActionCard.jsx:140-141,202-208` | Guided "apply → practice" inserts prompt into input; **user must still submit** — no auto-fetch. |

**Trigger chain:** tab click (mode only) → user sends message → `POST /api/practice/{sessionId}`.

### 1c. Exact API call / payload

| File:line | One-line explanation |
|-----------|---------------------|
| `src/kapsul/chat-mvp/api.js:432-440` | `practiceChat(sessionId, message, difficulty='facile')` → **`POST /api/practice/${sessionId}`** with body `{ message, difficulty }`. |
| `src/kapsul/chat-mvp/useLibraryChat.js:322` | Prod caller passes **only** `(sessionId, text)` — difficulty always defaults to `'facile'`. |
| `src/kapsul/chat-mvp/studentChatModes.js:153-157` | UI mode `practice` maps to backend key `'entrainement'` (used for grading, not generation POST). |
| `src/kapsul/chat-mvp/api.js:666-687` | Session setup (separate calls): `POST /api/library/prepare` and `POST /api/library/session` with `{ document_ids }` — document IDs are **not** repeated on practice POST. |
| `src/kapsul/chat-mvp/api.js:409-417` | Grade path (after submit): `POST /api/library/practice/${sessionId}/grade` with `{ attempt, exercise, turn_id? }`. |
| `src/kapsul/chat-mvp/ChatTemplates.jsx:704-711` | `TemplatePractice` packages card fields into `exercise` object on grade submit. |

### 1d. Payload field checklist (generate request)

| Field | Present? | Evidence |
|-------|----------|----------|
| **Concept ID** | **Missing** | `api.js:436` — body is `{ message, difficulty }` only; no `concept_id`. |
| **Course / document ID** | **Missing from practice POST** | Document IDs sent at session create (`api.js:687`); server resolves via session ID in URL, not request body. |
| **Student mastery level** | **Missing** | Not passed in `practiceChat` or `useLibraryChat.sendMessage`; mastery shown only after grade (`ChatTemplates.jsx:797`). |
| **Difficulty (Easy/Medium/Hard)** | **Partially** | API accepts `difficulty` (`api.js:432,436`); frontend **never overrides default `'facile'`**; pills at `ChatTemplates.jsx:743-750` are display-only. |
| **Previous exercise IDs** | **Missing** | No repeat-avoidance field anywhere in practice generate or grade payloads. |

---

## 2. Backend trace

### 2a. Endpoint(s) that handle practice exercise generation

| File:line | One-line explanation |
|-----------|---------------------|
| `server.py:2401-2422` | **`POST /api/practice/{session_id}`** → `practice_chat` — generates structured exercise JSON via Mistral. |
| `server.py:2333-2398` | **`POST /api/library/practice/{session_id}/grade`** → `grade_library_practice_attempt` — grades submission; **does not generate** exercises. |
| `src/kapsul/chat-mvp/useLibraryChat.js:321-323` | Practice mode **bypasses** `POST /api/library/chat/{session_id}` (stream/RAG path used by explain/socratic). |

### 2b. Hardcoded / mocked / Mistral-generated?

| File:line | One-line explanation |
|-----------|---------------------|
| `server.py:2411-2418` | Current path: **Mistral-generated** JSON via `mistral-small-latest`, `max_tokens=800`. |
| `server.py:2419-2420` | On JSON parse failure: **HTTP 502** via `_raise_structured_json_error` — no canned exercise. |
| `server.py:2164-2169` | `_raise_structured_json_error` logs and raises 502; replaces pre-`b685f6b` silent fallback. |
| `docs/AUDIT_hardcoded_exercise_prod_2026-07-17.md:58` | **Historical:** pre-`b685f6b` `JSONDecodeError` handler returned hardcoded 100 000€ break-even JSON with HTTP 200. |
| `tmp/prod-mode-suite-before-prompts.json:38-48` | **Prod capture:** PPP course session received exact 100k€ fallback despite unrelated concept. |
| `prompts_example.py:193-221` | **`PRACTICE_SYSTEM`** prompt template (loaded via `prompts_loader.py` → `server.py:133-143`). |
| `src/kapsul/chat-mvp/ChatTemplates.jsx:1168-1207` | Frontend **static demo fixture** (TechFormation 80k€) — not served by API. |
| `tmp/prod-mode-suite-after-prompts.json:38-49` | **Post-fix capture:** same PPP course now receives course-specific PPP exercise from Mistral. |

### 2c. Mistral prompt template and context injection

**System prompt source:**

| File:line | One-line explanation |
|-----------|---------------------|
| `prompts_example.py:193-221` | `PRACTICE_SYSTEM` instructs JSON-only exercise output; rule at `:217` forbids generic break-even examples. |
| `server.py:2406-2408` | Messages: system = `PRACTICE_SYSTEM + _socratic_course_context(session_id)`; user = difficulty tag + free-text message. |

**Prompt template (abbreviated):**

```193:221:prompts_example.py
PRACTICE_SYSTEM = os.environ.get("KAPSUL_PRACTICE_PROMPT") or """
Tu es Kapsul en mode Entraînement. Génère un exercice structuré basé sur le contenu du cours.
...
  "exerciseNumber": 1,
  "totalExercises": 3,
...
- Le contexte et les questions portent sur le concept demandé par l'étudiant et le CONTEXTE DU COURS
- Le contexte doit avoir des données chiffrées réalistes tirées du cours (pas d'exemple générique seuil de rentabilité)
"""
```

**Context injection:**

| File:line | One-line explanation |
|-----------|---------------------|
| `server.py:2149-2153` | `_socratic_course_context` appends **`master_md[:2000]`** only — not RAG chunks. |
| `server.py:436-455` | `get_session_with_fallback` reads in-memory dict, then **`db_get_session`** (upload sessions) — **does not** load library sessions. |
| `server.py:3379-3394` | Contrast: `/api/library/chat` re-warms library sessions via `lib_get_student_session` + chunks when memory is cold. |
| `server.py:458-487` | `_resolve_session_for_knowledge_map` **does** have library fallback — **`practice_chat` does not use this helper**. |
| `server.py:3481-3494` | Graph 1 RAG: `find_relevant_chunks` + `build_evidence_pack` used only in **`library_chat`**, not practice. |
| `server.py:3420-3434` | Graph 2 mastery: `_fetch_cognitive_context` + `_run_v2_cognitive` used only in **`library_chat`**, not practice. |
| `interpretation_layer.py:443-451` | `match_concepts` (Graph 2) runs at **grade time**, not at generation time. |

**Injection summary:**

| Input | Injected at generation? |
|-------|-------------------------|
| Graph 1 RAG chunks (embedding retrieval) | **No** |
| Graph 1 `master_md` digest (first 2000 chars) | **Partial** — when session has `master_md` in memory |
| Graph 2 mastery / weak concepts | **No** |
| Student free-text message | **Yes** |
| Difficulty parameter | **Yes** (always `'facile'` from frontend) |

**Session-context gap:** After server restart, a library session ID may yield **empty** `CONTEXTE DU COURS` in practice (because `practice_chat` uses `get_session_with_fallback`, not the library re-warm path). Mistral then falls back to generic finance tropes (often break-even).

### 2d. Cache / stale exercise serving

| File:line | One-line explanation |
|-----------|---------------------|
| `server.py:359-360,436-455` | In-memory `sessions` dict caches **`master_md`/chunks**, not generated exercises — each practice POST calls Mistral fresh. |
| *(grep)* | **No Redis** or exercise-specific DB cache in Python server code. |
| `api.js:268-271` | `saveMessages` **strips** `practiceData` — only plain `content` persisted to upload session API. |
| `src/kapsul/chat-mvp/structuredMessages.js:64-80` | `practiceData` lives in **React message state** for the session lifetime. |
| `docs/AUDIT_hardcoded_exercise_prod_2026-07-17.md:14` | Stale break-even cards can persist in-thread when mode tab switches without clearing structured messages. |

---

## 3. Data flow gap

### 3a. `record_learning_event()` before exercise generation?

| File:line | One-line explanation |
|-----------|---------------------|
| `server.py:2401-2418` | `practice_chat` — **no** learning-event write before or after generation. |
| `src/kapsul/chat-mvp/useLibraryChat.js:321-323` | Frontend practice path — **no** call to learning-events API before fetch. |
| `src/kapsul/useLibraryLearningEvents.js:1-4,80-87` | Hook is **quiz/flashcard only**; no practice-generate hook. |
| `server.py:2386-2395` | **`record_interpreted_learning_event`** called **after grade submit** in `grade_library_practice_attempt`. |
| `server.py:3297-3336` | Contrast: `/api/library/chat` calls `_record_library_turn_interpretation` **before** Mistral on each turn. |
| `learning_engine.py:1366-1385` | `record_learning_event` delegates to `record_interpreted_learning_event` — not invoked by practice generate. |

**Verdict:** Concept selection for the next exercise is **not** driven by prior learning events or mastery reads. It is whatever the user types + whatever Mistral infers from truncated `master_md`.

### 3b. Mastery-read functions before exercise generation

| File:line | One-line explanation |
|-----------|---------------------|
| `server.py:2149-2153` | Practice context loader reads **`master_md` only** — no `concept_mastery` query. |
| `learning_engine.py:330-342,366-374` | `_weakest_concepts` powers **`GET /api/v1/learning-state`** sidebar — not practice API. |
| `orchestrator.py:186-268` | Orchestrator reads mastery/confusion for **recommendations** — not practice generation. |
| `interpretation_layer.py:473-476` | `seconds_since_last_concept_touch` runs at **grade time** only. |

### 3c. "Focus: finance-internationale" sidebar — wired or cosmetic?

| File:line | One-line explanation |
|-----------|---------------------|
| `src/kapsul/student/formatOrchestratorLine.js:31-34` | Produces **"Focus: {label} · Socratic mode suggested"** when recommendation is `suggest_socratic_mode`. |
| `src/kapsul/shell.jsx:284-298,374-380` | Fetches orchestrator rec, formats `nextActionLine`, renders in sidebar — **display only**. |
| `server.py:4445,4454-4458` | Orchestrator endpoint docstring: **"suggest only, no mode switch."** |
| `src/kapsul/chat-mvp/api.js:1091-1104` | `fetchOrchestratorRecommendation` — read-only GET; **not passed to `practiceChat`**. |
| `src/kapsul/chat-mvp/api.js:432-437` | `practiceChat` body has **no `concept_id`** or orchestrator fields. |
| `src/kapsul/chat-mvp/GuidedActionCard.jsx:171-176,214-225` | May switch UI to practice + insert prompt text — still **no concept_id on API call**. |

**Verdict:** The Focus line is **cosmetic / suggest-only**. It does not influence which exercise is served.

### 3d. Concept selection logic for practice mode

| Phase | File:line | One-line explanation |
|-------|-----------|---------------------|
| **Generate** | `useLibraryChat.js:322` | User free-text message is the sole structured selector input. |
| **Generate** | `prompts_example.py:216-217` | Prompt asks model to follow "concept demandé par l'étudiant" — implicit LLM inference only. |
| **Generate** | `server.py:2403-2408` | No `concept_id` body param, no `match_concepts`, no weakness lookup. |
| **Grade** | `interpretation_layer.py:443-468` | `load_graph_context` + `match_concepts` + `classify_practice_submission` — **post-submit only**. |
| **Sidebar** | `orchestrator.py:199-281` | Weak/stale concept rules produce recommendations — **parallel system, not practice input**. |

---

## 4. Summary table

| Layer | File | Status | Notes |
|-------|------|--------|-------|
| **Exercise selection logic** | `useLibraryChat.js:321-323` | **Missing** | No server-side concept picker; user message + LLM guess only. |
| **Exercise selection logic** | `server.py:2403-2408` | **Missing** | No `concept_id`, weakness, or orchestrator input on generate path. |
| **Exercise selection logic** | `interpretation_layer.py:443-451` | **Wired (grade only)** | `match_concepts` runs after submit, not before generate. |
| **Hardcoded fallback (100k€)** | `server.py:2419-2420` (current) | **Removed** | Now 502 on parse failure; was HTTP 200 canned JSON pre-`b685f6b`. |
| **Hardcoded demo (80k€ TechFormation)** | `ChatTemplates.jsx:1168-1207` | **Hardcoded** | Shown only when `hasDemo=true`; prod StudentLibrary sets `hasDemo={false}`. |
| **Prompt construction** | `prompts_example.py:193-221` | **Wired** | Mistral JSON contract; example schema embeds `exerciseNumber: 1`, `totalExercises: 3`. |
| **Prompt construction** | `server.py:2406-2408` | **Wired (minimal)** | System = prompt + truncated `master_md`; user = difficulty + message. |
| **RAG injection (Graph 1 chunks)** | `server.py:3481-3494` | **Missing** | Embedding retrieval exists only on `/api/library/chat`, not practice. |
| **Course digest injection** | `server.py:2149-2153` | **Partial** | `master_md[:2000]` when session warm; **empty after restart** for library sessions (no lib re-warm). |
| **Mastery-based targeting (Graph 2)** | `server.py:3420-3434` | **Missing** | Cognitive/mastery context not passed to `practice_chat`. |
| **Mastery-based targeting (Graph 2)** | `learning_engine.py:330-342` | **Missing (from practice)** | `_weakest_concepts` feeds sidebar/orchestrator only. |
| **Difficulty scaling** | `api.js:432-436` | **Hardcoded** | API supports `facile`/`moyen`/`difficile`; frontend always sends `'facile'`. |
| **Difficulty scaling** | `ChatTemplates.jsx:743-750` | **Missing (UI)** | Difficulty pills are display-only; no selector wired to API. |
| **Repeat-avoidance** | *(entire codebase)* | **Missing** | No `exercise_id` / `previous_exercises` in generate or grade payloads. |
| **Focus / orchestrator wiring** | `shell.jsx:374-380` + `api.js:432-437` | **Missing** | Sidebar Focus line is display-only; not sent to practice API. |
| **Learning event before generate** | `server.py:2401-2418` | **Missing** | `record_learning_event` only after grade (`server.py:2386-2395`). |
| **Exercise cache (server)** | `server.py:2411-2418` | **N/A (fresh calls)** | Each request hits Mistral; no exercise cache layer. |
| **Stale exercise (client)** | `structuredMessages.js:64-80`, `api.js:268-271` | **Wired (unintentionally)** | `practiceData` persists in React state; not re-fetched on tab/mode/concept change. |
| **Default prompt bias** | `studentChatModes.js:44-45,218` | **Hardcoded bias** | Demo/suggestion chips mention fixed/variable costs → steers model toward break-even tropes. |

---

## Root-cause ranking (why users still see the same card)

1. **Deployed fallback (historical, highest confidence for exact 100k€ string):** Pre-`b685f6b` server returned identical break-even JSON on every Mistral parse failure — confirmed on prod with a PPP course (`tmp/prod-mode-suite-before-prompts.json`).

2. **Empty course context after cold start:** `practice_chat` does not re-load library sessions the way `library_chat` does (`server.py:3379-3394` vs `2149-2153`), so Mistral often receives no `CONTEXTE DU COURS` and defaults to generic management-accounting scenarios.

3. **No targeting inputs:** Without concept ID, RAG chunks, mastery, or repeat-avoidance, the model repeatedly produces structurally identical "Exercise 1/3" break-even templates — especially when user prompts come from default chips (`studentChatModes.js:44-45`).

4. **Stale client thread:** Old `practiceData` messages remain visible across mode switches; structured payloads are not persisted server-side (`api.js:268-271`), so reload behavior differs from in-session navigation.

---

## Related audits

- `docs/AUDIT_hardcoded_exercise_prod_2026-07-17.md` — prod deployment / fallback removal / stale-thread analysis
- `docs/PROMPTS_REQUESTSTORM_PRODVERIFY_2026-07-17.md` — prompt hardening and prod verification runs
