# Audit: FR/EN toggle switches UI chrome but LLM content stays French

**Date:** 2026-07-18  
**Scope:** Diagnostic only — no code changes  
**Symptom:** Toggling EN updates tab labels, buttons, and i18n strings, but Mistral-generated content (explanations, socratic, practice, verify, revision/flashcards, editor `master_md`, suggestions, diagrams) remains French.

---

## Executive summary

**Root cause:** The FR/EN toggle controls a **single UI locale** (`react-i18next` / `KapsulProvider.lang`). It is **not wired** as a content-generation language for most Mistral endpoints. The primary student chat path (`StudentLibrary` → `POST /api/library/chat/{session}`) sends **no `lang`/`language` field**; backend prompts for structured modes are **hardcoded French** or English-only instructions **without** a dynamic “respond in {language}” injection; RAG/`master_md` context is **always French SKEMA source material**.

**Partial exceptions (already wired):**

| Surface | Lang passed? | Backend respects it? |
|---------|--------------|----------------------|
| Schedule-intent clarification/confirmation | Yes (`chatLang`) | Yes (`schedule_intent.py`) |
| Verification quiz (`/api/verify`) | Yes (`lang` in body) | Partial (`_verify_lang_instruction`) — French course context may still dominate |
| GuidedActionCard / LearningPathStepper | Yes (`lang` query/body) | Yes (static + LLM copy in `recommendation_engine` / `recommendation_copy`) |
| Legacy upload chat (`ChatMvp` → `/api/chat`) | Yes (`language` in body) | **No** — field accepted on model but **never read** in handler |
| Campaign demo chat | Yes | **Yes** — `Réponds en {lang_word}` template |

**Secondary amplifiers:** `localizeMasterMarkdown` only swaps section headings, not body text; `STUDENT_MODE_PROMPTS_REDUCED` and `_cognitive_system_suffix` are French; post-explanation mini-check calls `_generate_mini_check_questions(full_answer)` **without `lang`** (defaults `fr`); `useLibraryChat` hardcodes French “thinking” labels.

---

## 1. What the FR/EN toggle actually does

### Toggle component & state

| Component | Location | Action |
|-----------|----------|--------|
| `LanguageSwitcher` | `src/kapsul/LanguageSwitcher.jsx:30` | `setLang(l)` on click |
| `LangToggle` (auth/admin) | `src/kapsul/screens-auth.jsx:317,334` | Same |
| Settings | `src/kapsul/SettingsScreen.jsx:49` | `LanguageSwitcher` |
| Student chat header | `src/kapsul/chat-mvp/StudentChatPanel.jsx:595` | `LanguageSwitcher compact` |

**Authoritative state:** `react-i18next` language, exposed via `KapsulProvider`:

```47:50:src/kapsul/shell.jsx
  const lang = normalizeAppLang(i18nInst.resolvedLanguage || i18nInst.language);
  const setLang = useCallback((next) => {
    void i18nInst.changeLanguage(normalizeAppLang(next));
  }, [i18nInst]);
```

- `useAppLanguage()` (`src/kapsul/i18n/useAppLanguage.js:9-12`) documents intent: *“Single language source for the app shell and chat”* — but **chat API wiring does not follow through**.
- URL hash sync: `#${version}/${role}/${screen}/${lang}` (`shell.jsx:61-64`).
- Default/fallback: French (`src/kapsul/i18n/setup.js:15-16` — SKEMA pilot).

There is **no separate** `chatLang`, `contentLang`, or `responseLang` store anywhere in the codebase.

### Consumers of `lang`

| Consumer | Purpose | Passes to API? |
|----------|---------|----------------|
| `useTranslation()` / `t()` / ICU keys | Tab labels, buttons, placeholders, toasts | No |
| `getModeById(id, fr)` | Mode picker labels, demo questions | No (UI only) |
| `localizeMasterMarkdown(md, lang)` | Editor/preview section headings | No (client-side string replace) |
| `detectScheduleIntent(..., { lang: chatLang })` | Calendar clarification copy | **Yes** |
| `verifyChat(..., lang)` via `useLibraryChat` | Quiz generation language hint | **Yes** |
| `fetchNextActionRecommendation({ lang })` | GuidedActionCard copy | **Yes** |
| `fetchLearningPath(conceptId, { lang })` | LearningPathStepper labels | **Yes** |
| `streamLibraryChat` / `practiceChat` / `socraticChat` / `revisionChat` | LLM content | **No** (except verify) |
| `streamChat` (`ChatMvp`) | Legacy upload chat | Sends `language: lang` but backend ignores |

**Primary student surface:** `App.jsx` maps `chat: StudentLibrary` — not `ChatMvp`.

---

## 2. API calls — is language passed to Mistral?

### a) Explanation stream — `POST /api/library/chat/{session_id}`

| Check | Result |
|-------|--------|
| Frontend body includes `lang`/`language`? | **No** — `streamLibraryChat` sends `message`, `history`, `enabled_sources`, `mode`, optional telemetry only (`api.js:896-909`) |
| `LibraryChatRequest` model | **No language field** (`server.py:1138-1146`) |
| Prompt source | `_resolve_mode_prompt` → `STUDENT_MODE_PROMPTS` or `STUDENT_MODE_PROMPTS_REDUCED` (`server.py:784-793`, `3989-4017`) |
| Language instruction in prompt? | **No** — mode prompts are English prose with no “respond in English”; reduced prompts are **French**; RAG wrapper uses French labels (`Contexte RAG et Sources Externes`, `server.py:3985-3987`) |
| `_resolve_mode_prompt` injects lang? | **No** |
| Post-stream mini-check | `_generate_mini_check_questions(full_answer)` — **no `lang` arg** → defaults `fr`; `MINI_CHECK_SYSTEM` is French (`server.py:4086-4088`, `2640-2655`, `prompts_example.py:79-88`) |

**Legacy path** `POST /api/chat/{session_id}` (`ChatMvp`): frontend sends `language: lang` (`api.js:354`, `ChatMvp.jsx:799`) and `ChatRequest.language` defaults `"fr"` (`server.py:1131`), but **`chat()` never references `body.language`** when building `system_content` (`server.py:2024-2049`).

### b) Practice — `POST /api/practice/{session_id}`

| Check | Result |
|-------|--------|
| Frontend `lang` in body? | **No** — `{ message, difficulty, concept_id?, ... }` only (`api.js:509-516`) |
| System prompt | `PRACTICE_SYSTEM` — **fully French** JSON schema + rules (`prompts_example.py:213-242`) |
| Context block | `_practice_context_block` — French labels `CONCEPT CIBLÉ`, `CONTEXTE DU COURS` + French `master_md`/RAG (`server.py:2291-2321`) |
| Lang injection | **None** |

### c) Socratic — `POST /api/socratic/{session_id}`

| Check | Result |
|-------|--------|
| Frontend `lang`? | **No** (`api.js:423`) |
| System prompt | `SOCRATIC_SYSTEM` — French (`prompts_example.py:193-211`) |
| Synthesis instruction | Hardcoded French, incl. *“Être structuré, clair, en français”* (`server.py:2168-2187`) |
| Lang injection | **None** |

### d) Verification — `POST /api/verify/{session_id}`

| Check | Result |
|-------|--------|
| Frontend `lang`? | **Yes** — `verifyChat(sessionId, message, lang)` from `useAppLanguage()` (`useLibraryChat.js:355-357`, `api.js:523-535`) |
| Backend reads `lang`? | **Yes** (`server.py:2941-2946`) |
| Prompt language instruction? | **Yes** — `_verify_lang_instruction(lang)` appends EN/FR directive (`server.py:2672-2681`, `2951-2954`) |
| Caveat | `VERIFY_SYSTEM` base prompt is English; `_socratic_course_context` appends French `master_md`. Model may still answer in French if context dominates. **Only mode with end-to-end lang wiring on library path.** |

### e) Revision / flashcards — `POST /api/revision/{session_id}`

| Check | Result |
|-------|--------|
| Frontend `lang`? | **No** (`api.js:546`) |
| System prompt | `REVISION_SYSTEM` — **fully French** (`prompts_example.py:264-289`) |
| Lang injection | **None** |

### f) Master MD synthesis — `POST /api/upload`, `POST /api/library/prepare`

| Endpoint | Lang param? | Prompt |
|----------|-------------|--------|
| `/api/upload` | **No** | `MASTER_MD_SYSTEM` — English instruction to synthesize; **no lang toggle**; output language follows **French source PPTX** (`server.py:1229-1235`, `prompts_example.py:56-59`) |
| `/api/library/prepare` | **No** | Read-only merge of **stored** French `master_md` from DB (`server.py:3604-3607`) — no regeneration |

No mechanism to regenerate or translate `master_md` on UI language switch.

### g) Suggestions / diagram generation

| Endpoint | Lang param? | Prompt language |
|----------|-------------|-----------------|
| `POST /api/session/{session_id}/suggestions` | **No** | User prompt: *“Réponds … en français”* (`server.py:1532-1541`) |
| `POST /api/diagram/{session_id}` | **No** | `STUDENT_DIAGRAM_SYSTEM_PROMPT` — English rules but requires *“title … in French”*, *“explanation … in French”* (`prompts_example.py:291-310`) |

Frontend `fetchSuggestions(sessionId)` — no lang (`EditorPanel.jsx:271`).

### Reference: campaign chat (working pattern)

Campaign handler reads `language`, sets `lang_word`, appends `Réponds en {lang_word}` (`server.py:6290-6330`, `6465`). **`get_agent_prompt(mode, language)`** selects FR/EN variants (`prompts_example.py:374-376`). This pattern is **not** used for library student chat.

---

## 3. Prompt language inventory (`prompts_example.py`)

| Prompt | Written in | Dynamic lang switch? |
|--------|------------|----------------------|
| `STUDENT_MODE_PROMPTS` | Mostly **English** instructions | **No** lang param; no “respond in {lang}” |
| `STUDENT_MODE_PROMPTS_REDUCED` | **French** (incl. `KAPSUL_REDUCED_FORMAT_RULES`) | Used under high cognitive load — forces French framing |
| `KAPSUL_EXPLICATION_SCHEMA` | English | No lang |
| `SOCRATIC_SYSTEM` | **French** | No |
| `PRACTICE_SYSTEM` | **French** | No |
| `VERIFY_SYSTEM` | English JSON schema | Partial via `_verify_lang_instruction` at runtime |
| `REVISION_SYSTEM` | **French** | No |
| `MINI_CHECK_SYSTEM` | **French** | Optional EN user suffix in `_generate_mini_check_questions` — but library chat **never passes `lang`** |
| `MASTER_MD_SYSTEM` | English | No EN variant; output follows French uploads |
| `STUDENT_DIAGRAM_SYSTEM_PROMPT` | English rules, **French output required** | No |
| `MATH_DELIMITER_RULE` | **French** | Injected into socratic/practice/verify/revision |
| `AGENT_PROMPTS` | FR + EN pairs | Used by **campaign** via `get_agent_prompt` — **not** library chat |
| `CAMPAIGN_MODE_PROMPTS` | FR + EN via env | Campaign only |

**`_cognitive_system_suffix`** (`server.py:926-961`): French pedagogical instructions appended on telemetry — no lang branch.

**Evidence pack empty state:** French `(aucune source pertinente trouvée)` (`server.py:723`).

---

## 4. Master MD / Editor content

### Generation & storage

- Uploaded SKEMA files → Mistral synthesis → single French `master_md` string persisted in DB/session.
- Library sessions load pre-synthesized French MD via `lib_get_master_mds_for_documents` — no EN variant.

### `localizeMasterMarkdown` (`legacy.js:23-36`)

```23:36:src/kapsul/i18n/legacy.js
/**
 * Swap French master-MD section titles / table headers when UI is English.
 * Body text stays in the source language (French SKEMA synthesis).
 * Full EN document text would require re-synthesis via Mistral — not done here.
 */
export function localizeMasterMarkdown(md, lang) {
  if (!md || normalizeAppLang(lang) === 'fr') return md;
  ...
}
```

| What swaps on EN | What stays French |
|------------------|-------------------|
| `Référence Maître` → Master Reference | All paragraph/body content |
| `Résumé Exécutif` → Executive Summary | Concept definitions in tables |
| `Concepts Clés` → Key Concepts | |
| Table header `CONCEPT \| DÉFINITION` | Cell values (e.g. PPP definitions) |

**Reactivity:** `EditorPanel.jsx:302-303` — `useMemo(() => localizeMasterMarkdown(content, lang), [content, lang])` — **recomputes on toggle** (confirmed by `tests/frontend/localizeMasterMarkdown.test.js`).

**No re-synthesis or translate-on-toggle** for full document body.

---

## 5. Chat lang vs UI lang

| Concept | Variable | Controlled by toggle? | Drives Mistral output? |
|---------|----------|----------------------|------------------------|
| UI locale | `i18n.language` / `useKapsul().lang` | **Yes** | **No** (except partially wired endpoints) |
| Content language | *Not modeled* | N/A | Defaults to French prompts + French RAG |

The toggle **only controls (a) UI locale**. There is no persisted or propagated **(b) chat/content language** except ad hoc `lang` on a handful of calls.

**Misleading comment:** `useAppLanguage.js:10-11` claims shell and chat share one source — API layer does not honor that for generation.

---

## 6. Existing partial wiring

### `chatLang` in schedule intent

```639:686:src/kapsul/chat-mvp/StudentLibrary.jsx
    const chatLang = fr ? 'fr' : 'en';
    ...
        schedule = await detectScheduleIntent(text, {
          lang: chatLang,
```

Backend: `ScheduleIntentRequest.lang` → `detect_schedule_intent(..., lang=...)` → `_clarifying_question(..., lang)` and `confirmation_message(..., lang)` (`schedule_intent.py:415-457`, `634-676`). **Works as intended.**

### LearningPathStepper

`fetchLearningPath(conceptId, { lang })` → `GET /api/v1/concepts/{id}/learning-path?lang=` → `build_concept_learning_path(..., lang)` with `_STATIC_COPY[locale]` (`LearningPathStepper.jsx:190-191`, `server.py:1863-1902`, `recommendation_engine.py:675-714`). **Static strings only — no LLM.**

### GuidedActionCard

`fetchNextActionRecommendation({ lang })` → `generate_recommendation_copy(..., lang=lang)` with `Language: French|English` in LLM prompt (`GuidedActionCard.jsx:171-174`, `recommendation_copy.py:118`). **Wired; may fall back to static copy on timeout.**

### ChatMvp vs StudentLibrary inconsistency

| Path | Explanation API | Sends `language`? | Backend uses it? |
|------|-----------------|-------------------|------------------|
| `ChatMvp` (legacy upload) | `/api/chat/{id}` | Yes | **No** |
| `StudentLibrary` (primary) | `/api/library/chat/{id}` | No | N/A |

### `useLibraryChat` thinking labels (UI leak)

Hardcoded French strings regardless of toggle (`useLibraryChat.js:198-199`, `274`, `343`, `356`, `370`) — unlike `ChatMvp.jsx:619-669` which branches on `fr`.

---

## 7. Summary table

| Surface | Switches on EN toggle | Stays French | Lang param to API? | Prompt has language instruction? | Fix needed |
|---------|----------------------|--------------|-------------------|-------------------------------|------------|
| **Explanation** (library stream) | Mode tab labels, composer chrome, citations UI | Streamed answer, RAG snippets in context, mini-check questions | **No** | **No** (reduced-mode + cognitive suffix French) | **Yes** — pass `lang`, inject respond-in-{lang}; localize mini-check |
| **Socratic** | Template chrome (`t.*` buttons) | `question`, `hint`, `validationMessage` JSON | **No** | **French** system + synthesis | **Yes** |
| **Practice** | Difficulty badge labels via `t.*` | `context`, `questions`, `hint`, `correction` | **No** | **French** `PRACTICE_SYSTEM` | **Yes** |
| **Verification** | Progress/score UI via `tc()` | Quiz `text`/`options`/`explanation` (often French despite EN hint) | **Yes** (`lang`) | **Partial** (`_verify_lang_instruction`) | **Yes** — strengthen + French context handling |
| **Revision / flashcards** | Deck chrome via `t.*` | `recto`, `verso`, `subject`, `category` | **No** | **French** `REVISION_SYSTEM` | **Yes** |
| **Editor / master_md** | Section headings, table headers | All body text, stored source | **No** | N/A (pre-generated French) | **Yes** — re-synth or translate pipeline |
| **Suggestions** (editor pills) | — | Suggestion `text` | **No** | Hardcoded *en français* | **Yes** |
| **Diagrams** | Modal chrome | `title`, `explanation`, node labels | **No** | **French output required** in schema | **Yes** |
| **GuidedActionCard** | `action_label`, modal buttons via `t` | `rationale_text`, `prompt_text` if LLM ignores EN or fallback | **Yes** | **Yes** in copy prompt | **Minor** — verify LLM compliance |
| **LearningPathStepper** | Stage labels, task descriptions | Concept names from graph (French course data) | **Yes** (`?lang=`) | Static copy only — **works** | **No** for UI strings; concept names are data |
| **Schedule-intent** | Timeout notice via `tc()` | — | **Yes** (`chatLang`) | **Bilingual** templates | **No** — reference implementation |
| **Post-explanation mini-check** | UI component chrome | Question text | **No** (defaults `fr`) | **French** `MINI_CHECK_SYSTEM` | **Yes** |
| **Topic guard refusal** (`/api/chat` only) | — | Hardcoded French refusal | N/A | French | **Yes** if upload path used in EN |

---

## Root cause (concise)

1. **Architectural:** One UI locale toggle; no unified **content language** propagated to Mistral endpoints on the primary `StudentLibrary` path.
2. **Prompt layer:** Structured-mode system prompts (`SOCRATIC`, `PRACTICE`, `REVISION`, reduced explication, cognitive suffix, suggestions, diagrams) are **French-first or French-mandatory** with no `lang` parameter plumbing.
3. **Data layer:** `master_md` and RAG chunks are **French source material**; heading-only client localization cannot translate body content.
4. **Reference gap:** Campaign chat implements the correct pattern (`language` → `lang_word` → bilingual prompts); library chat does not reuse it.
5. **Dead wiring:** `ChatRequest.language` / `streamChat` sends `language` but `/api/chat` ignores it — false sense of coverage.

---

## Suggested fix directions (not implemented)

For a future implementation pass (out of scope here):

1. Add `lang: 'fr'|'en'` to `LibraryChatRequest`, all structured chat API bodies, suggestions, diagram, upload synthesis; thread from `useAppLanguage()` / `useKapsul().lang`.
2. Centralize `_content_lang_instruction(lang)` (mirror `_verify_lang_instruction` + campaign `lang_word`).
3. Split or parameterize `SOCRATIC_SYSTEM`, `PRACTICE_SYSTEM`, `REVISION_SYSTEM`, `STUDENT_MODE_PROMPTS_REDUCED`, `_cognitive_system_suffix`, suggestion/diagram prompts.
4. Pass `lang` to `_generate_mini_check_questions` in `library_chat` generator.
5. For `master_md`: either store `{ fr, en }`, or on-demand translate/synthesize when toggle changes (explicit product decision).
6. Align `useLibraryChat` thinking labels with `ChatMvp` `fr ? … : …` pattern.

---

## Key file index

| Area | Files |
|------|-------|
| Toggle / state | `src/kapsul/LanguageSwitcher.jsx`, `src/kapsul/shell.jsx`, `src/kapsul/i18n/useAppLanguage.js` |
| Primary chat client | `src/kapsul/chat-mvp/StudentLibrary.jsx`, `useLibraryChat.js`, `api.js` |
| Editor MD | `src/kapsul/i18n/legacy.js`, `EditorPanel.jsx`, `MasterMDPreview.jsx` |
| Backend chat | `server.py` (`library_chat`, `practice_chat`, `socratic_chat`, `verify_chat`, `revision_chat`, `upload`, `generate_suggestions`, `generate_diagram`) |
| Prompts | `prompts_example.py` |
| Partial lang | `schedule_intent.py`, `recommendation_engine.py`, `recommendation_copy.py` |
