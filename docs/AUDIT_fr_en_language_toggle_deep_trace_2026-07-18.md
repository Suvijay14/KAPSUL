# Deep audit: FR/EN language toggle — full stack trace

**Date:** 2026-07-18  
**Scope:** Read-only diagnostic — no code changes  
**Question:** Is `lang` a true application-wide content layer, or UI-chrome-only with partial API wiring?

**Codebase snapshot:** Commit `c6d9489` (“Wire EN content language through chat APIs…”) plus **uncommitted** `langRef` hardening in `useLibraryChat.js` (present in working tree at audit time, not yet on `main`).

---

## Executive answer (read first)

**Verdict:** The FR/EN toggle is **not** a true application-wide content layer. It is **primarily a UI locale switch** (`react-i18next`) with a **second, partial “content language” channel** wired on most (not all) Mistral endpoints on the primary `StudentLibrary` path since `c6d9489`. Stored French course data (`master_md`, RAG chunks, graph concept labels, persisted chat history) **cannot** follow the toggle without regeneration.

**Reactivity verdict:** Mid-session toggle changes **do propagate** to subsequent API calls in current code — `StudentLibrary` recomputes `chatLang` at send time with `fr` in `handleSend` deps; `useLibraryChat` reads live lang via `useAppLanguage()` and (working tree) `langRef.current` at each send. **However**, already-rendered assistant bubbles, persisted thread history, and French RAG context **do not retroactively change**, which can make a toggle back to FR look “broken” even when wiring is correct.

---

## 1. State architecture — single source of truth

### 1a) Toggle click → what updates?

| Step | Location | Behavior |
|------|----------|----------|
| Click handler | `LanguageSwitcher.jsx:30` | `onClick={() => setLang(l)}` where `l` is `'fr'` or `'en'` |
| `setLang` source | `shell.jsx:48-50` via `useKapsul()` | `void i18nInst.changeLanguage(normalizeAppLang(next))` — **only** i18next is mutated; no separate React `useState` for lang |
| Authoritative read | `shell.jsx:47` | `lang = normalizeAppLang(i18nInst.resolvedLanguage \|\| i18nInst.language)` |
| Sync mechanism | `useTranslation()` in `KapsulProvider` | Subscribes to i18next; provider re-renders when language changes |
| URL hash | `shell.jsx:61-64` | Effect writes `#${version}/${role}/${screen}/${lang}` whenever `lang` changes |
| Back/forward | `shell.jsx:67-77` | `hashchange` → `i18nInst.changeLanguage(parsed.lang)` |
| Boot | `main.jsx:11-17` | `initI18n(hashLang)` — hash segment 4 on first load, else `'fr'` |
| localStorage | — | **Not used** for lang persistence |

**Async vs sync:** `i18next.changeLanguage()` returns a Promise (`void`-ed in `setLang`). React re-render follows i18next’s language-changed event — effectively **next tick**, not synchronous in the click handler. Hash update runs in a `useEffect` after render (also not synchronous with click).

**AppHeader:** Embeds `LanguageSwitcher` (`AppHeader.jsx` imports it). Same `setLang` path — no separate header state.

---

### 1b) `StudentLibrary.jsx` at Send click

| Question | Answer |
|----------|--------|
| How is lang read? | `const { lang } = useKapsul()` (`StudentLibrary.jsx:110`); `fr = lang === 'fr'` (`:114`) |
| At send time | `handleSend` computes `const chatLang = fr ? 'fr' : 'en'` **inside** the callback (`:638`) — not at mount |
| Passed to chat APIs? | **Not directly** — `handleSend` calls `sendMessage(...)` (`:791`); lang for Mistral modes is resolved inside `useLibraryChat` |
| Passed to schedule-intent? | **Yes** — `detectScheduleIntent(text, { lang: chatLang, ... })` (`:683-684`) |
| Stale closure risk? | `handleSend` deps include `fr` (`:805`) — callback recreated when toggle changes. `chatLang` is local to each invocation |

**No `useMemo`/`useRef` captures lang at mount in `StudentLibrary`.** `enabledSourcesRef` holds sources only, not lang.

---

### 1c) `useLibraryChat.js`

| Question | Answer |
|----------|--------|
| Lang source | `useAppLanguage()` → `useTranslation()` (`useLibraryChat.js:89`, `useAppLanguage.js:14-15`) |
| Passed as param to APIs? | **No external param** — read inside hook, passed to `streamLibraryChat`, `socraticChat`, etc. |
| Reactive to i18next? | **Yes** — `useTranslation()` triggers re-render on language change |
| Send-time read (committed `c6d9489`) | `chatLang = fr ? 'fr' : 'en'`; `sendMessage` deps include `lang, fr, chatLang` |
| Send-time read (working tree) | `langRef.current = lang` each render; `chatLangAtSend()` / `frAtSend()` read ref at API call time (`:91-94, :421-422`) — **immune to stale `useCallback` identity** |

Lang is **not** a hook parameter or session-persisted value.

---

### 1d) `chatLang` at `StudentLibrary.jsx:638`

- `fr` comes from `lang === 'fr'` where `lang` is `useKapsul().lang` (reactive).
- Toggle after mount → `KapsulProvider` re-renders → `StudentLibrary` re-renders → new `fr` → new `handleSend` (because `fr` ∈ deps).
- Used **only** for schedule-intent and schedule UI strings in `handleSend`, **not** for explanation/practice/socratic/verify/revision (those use `useLibraryChat`’s lang).

---

### 1e) URL hash sync

| Event | Behavior |
|-------|----------|
| Toggle click | i18next updates → `KapsulProvider` re-renders → `lang` changes → effect sets hash (`shell.jsx:61-64`) |
| Timing | Hash updates **after render**, same tick as other lang-dependent UI |
| Reload | `main.jsx` reads hash segment → `initI18n(hashLang)`; `KapsulProvider` boot effect may call `changeLanguage` again if mismatch (`shell.jsx:53-57`) |
| Conflict sources | Hash (boot) + i18next internal state. **No localStorage lang.** Hash and i18next are kept in sync by effects; conflict only possible briefly during boot or if hash manually edited |

---

## 2. Per-endpoint lang audit — exact status

Legend: **Live toggle** = value read at send/fetch time from current i18next lang, not hardcoded.

### a) Explanation stream — `POST /api/library/chat/{session}`

| Layer | Detail |
|-------|--------|
| Frontend call | `useLibraryChat.js:423-482` → `streamLibraryChat(..., outboundLang)` |
| Body field | `lang: 'en' \| 'fr'` (`api.js:904`) |
| Value | Live toggle via `chatLangAtSend()` (working tree) / `chatLang` (committed) |
| Backend read | `content_lang = _normalize_content_lang(body.lang)` (`server.py:3910`) |
| Prompt injection | `_content_lang_instruction(content_lang)` (`server.py:3991`, `:4021`); `_source_lang_disclaimer(content_lang)` on RAG (`:3979`, `:4011`); `_resolve_mode_prompt(..., lang=content_lang)` (`:3985-3987`); `_cognitive_system_suffix(..., lang=content_lang)` (`:3933-3937`) |
| `_content_lang_instruction` | **Yes** |
| Net Mistral instruction | **Yes** — but base `STUDENT_MODE_PROMPTS` (non-reduced) are **English prose**; French output relies on appended instruction + model compliance. RAG chunk **text stays French** in context. |
| **Net result** | Lang wired end-to-end; output language **best-effort**, not guaranteed |

---

### b) Practice — `POST /api/practice/{session}`

| Layer | Detail |
|-------|--------|
| Frontend call | `useLibraryChat.js:346-356` → `practiceChat(..., { lang: chatLangAtSend() })` |
| Body field | `lang` (`api.js:512`) |
| Backend read | `_normalize_content_lang(body.get("lang"))` (`server.py:2894`) |
| Prompt | `_wrap_french_prompt(PRACTICE_SYSTEM, lang) + _content_lang_instruction(lang)` (`:2909`); `_source_lang_disclaimer(lang)` (`:2907`); French `master_md` in `_practice_context_block` |
| `_content_lang_instruction` | **Yes** (`:2909`) |
| **Net result** | Wired; French course context may dominate EN output |

---

### c) Socratic — `POST /api/socratic/{session}`

| Layer | Detail |
|-------|--------|
| Frontend call | `useLibraryChat.js:284`, `:209` → `socraticChat(..., chatLangAtSend())` |
| Body field | `lang` (`api.js:424`) |
| Backend read | `_normalize_content_lang(body.get("lang"))` (`server.py:2162`) |
| Prompt | `_wrap_french_prompt(SOCRATIC_SYSTEM, lang) + _content_lang_instruction(lang)` (`:2169`); synthesis via `_socratic_synthesis_instruction(lang)` (`:2183`) |
| `_content_lang_instruction` | **Yes** |
| **Net result** | Wired |

---

### d) Verification — `POST /api/verify/{session}`

| Layer | Detail |
|-------|--------|
| Frontend call | `useLibraryChat.js:362-363` → `verifyChat(..., chatLangAtSend())` |
| Body field | `lang` (`api.js:538`) |
| Backend read | `_normalize_content_lang(body.get("lang", "fr"))` (`server.py:2927`) |
| Prompt | `VERIFY_SYSTEM + _verify_lang_instruction(lang) + _source_lang_disclaimer(lang)` (`:2938-2940`) |
| `_content_lang_instruction` | **Via `_verify_lang_instruction`** (extends base instruction, `content_lang.py:36-47`) |
| **Net result** | **First endpoint historically wired** (pre-`c6d9489`); still subject to French `master_md` context |

---

### e) Revision / flashcards — `POST /api/revision/{session}`

| Layer | Detail |
|-------|--------|
| Frontend call | `useLibraryChat.js:375-379` → `revisionChat(..., chatLangAtSend())` |
| Body field | `lang` (`api.js:549`) |
| Backend read | `_normalize_content_lang(body.get("lang"))` (`server.py:2971`) |
| Prompt | `_wrap_french_prompt(REVISION_SYSTEM, lang) + _content_lang_instruction(lang) + _source_lang_disclaimer(lang)` (`:2973-2976`) |
| `_content_lang_instruction` | **Yes** |
| **Net result** | Wired (`c6d9489`) |

---

### f) Mini-check — `_generate_mini_check_questions` in `library_chat`

| Layer | Detail |
|-------|--------|
| Trigger | `library_chat` generator after explanation stream (`server.py:4089-4090`) |
| Lang source | `content_lang` from request body (same as explanation) |
| Prompt | `_wrap_french_prompt(MINI_CHECK_SYSTEM, locale) + _content_lang_instruction(locale)` (`:2641-2642`) |
| Frontend | No separate call — SSE `mini_check` event |
| `_content_lang_instruction` | **Yes** |
| **Net result** | Wired (`c6d9489`); tied to explanation request’s `lang` |

---

### g) Suggestions — `POST /api/session/{session}/suggestions`

| Layer | Detail |
|-------|--------|
| Frontend call | `EditorPanel.jsx:277` → `fetchSuggestions(sessionId, lang)` |
| Body field | `lang` (`api.js:1011`) |
| Refetch on toggle | **Yes** — `useEffect` resets on `[lang]` (`EditorPanel.jsx:266-270`, `:284`) |
| Backend read | `_normalize_content_lang(body.get("lang"))` (`server.py:1523`) |
| Mistral | `_editor_suggestion_prompt(heading, content_preview, lang)` (`:1557`) — language in **user** prompt, not `_content_lang_instruction` |
| `_content_lang_instruction` | **No** (prompt template is bilingual by locale) |
| **Net result** | Wired (`c6d9489`); reactive refetch on toggle |

---

### h) Diagram — `POST /api/diagram/{session}`

| Layer | Detail |
|-------|--------|
| Frontend call | `EditorPanel.jsx:609` → `generateDiagram(..., lang)` |
| Body field | `lang` (`api.js:1055`) |
| Refetch on toggle | Diagrams generated on user action, not auto-refetched |
| Backend read | `_normalize_content_lang(body.get("lang"))` (`server.py:4760`) |
| Prompt | `get_student_diagram_system_prompt(lang) + _content_lang_instruction(lang)` (`:4768`) |
| `_content_lang_instruction` | **Yes** |
| **Net result** | Wired at generation time; existing diagrams unchanged on toggle |

---

### i) GuidedActionCard — `POST /api/chat/recommend-next-action`

| Layer | Detail |
|-------|--------|
| Frontend call | `GuidedActionCard.jsx:171-175` → `fetchNextActionRecommendation({ lang })` |
| Body field | `lang` (`api.js:1532`) |
| Refetch on toggle | **Yes** — effect deps `[turnId, conceptId, lang]` (`:191`) |
| Backend read | `lang = body.lang or "fr"` (`server.py:1746`) |
| Mistral | `generate_recommendation_copy(..., lang=lang)` (`:1753-1760`); static fallback also localized |
| `_content_lang_instruction` | **No** — custom copy prompt in `recommendation_copy.py` |
| **Net result** | Wired **pre-`c6d9489`**; reactive |

---

### j) LearningPathStepper — `GET /api/v1/concepts/{id}/learning-path?lang=`

| Layer | Detail |
|-------|--------|
| Frontend call | `LearningPathStepper.jsx:190-191`, `:210` |
| Query param | `lang` (`api.js:1508`) |
| Refetch on toggle | **Yes** — effect deps `[conceptId, lang]` (`:226`) |
| Backend | `build_concept_learning_path(..., lang=lang)` (`server.py:1908-1912`) |
| Mistral | **None** — static `_STATIC_COPY[locale]` strings only (`recommendation_engine.py:687-714`) |
| `_content_lang_instruction` | N/A |
| **Net result** | UI strings switch; **concept_name from graph stays French** (stored data) |

---

### k) Schedule intent — `POST /api/v1/schedule-intent`

| Layer | Detail |
|-------|--------|
| Frontend call | `StudentLibrary.jsx:683-684` → `detectScheduleIntent(..., { lang: chatLang })` |
| Body field | `lang` (`api.js:1435`) |
| Backend read | `ScheduleIntentRequest.lang` → `detect_schedule_intent(..., lang=body.lang or "fr")` (`server.py:5363`) |
| Mistral | Bilingual templates in `schedule_intent.py` (not `_content_lang_instruction`) |
| `_content_lang_instruction` | **No** |
| **Net result** | Wired **pre-`c6d9489`**; reactive via `fr` in `handleSend` |

---

### Additional Mistral surfaces (not in section 2 list but user-visible)

| Surface | lang sent? | Backend uses? | Notes |
|---------|------------|---------------|-------|
| Legacy upload chat `POST /api/chat/{session}` (`ChatMvp`) | `language` in body (`api.js:354`) | **IGNORED** — `chat()` never reads `body.language` (`server.py:1916-2065`) | **Dead wiring** |
| `ChatMvp` structured modes | **No** `lang` on `socraticChat`/`practiceChat`/etc. (`ChatMvp.jsx:543,593,623,648,673`) | Defaults to `'fr'` in API | Legacy path broken for EN |
| Morning briefing | N/A | Hardcoded French prompt (`server.py:4248-4254`) | Always French |
| Report generation | N/A | French-only user prompt (`server.py:3082-3087`) | Always French |
| Mode-intent classifier | **No lang** | N/A | UI routing only |
| Campaign chat | `language` param | Uses bilingual template | Reference implementation (separate product surface) |

---

## 3. Reactivity test — mid-session toggle

### Scenario trace (EN → FR, explanation mode)

```
1. StudentLibrary mounted, useLibraryChat initialized
2. User clicks FR in AppHeader LanguageSwitcher
3. setLang('fr') → i18n.changeLanguage('fr')  [async Promise]
4. i18next emits languageChanged
5. KapsulProvider re-renders (useTranslation subscription)
6. StudentLibrary re-renders: fr=true, new handleSend closure
7. useLibraryChat re-renders: lang='fr', langRef.current='fr'
8. User sends next message
9. handleSend: chatLang='fr' (computed at :638)
10. sendMessage → streamLibraryChat(..., 'fr')
11. server: content_lang='fr', _content_lang_instruction → French output instruction
```

### Does step 4-7 happen?

| Component | Subscribes to i18next? | Evidence |
|-----------|------------------------|----------|
| `KapsulProvider` | Yes | `useTranslation()` (`shell.jsx:41`) |
| `StudentLibrary` | Yes (via context) | `useKapsul().lang` derived from provider value |
| `useLibraryChat` | Yes | `useAppLanguage()` → `useTranslation()` |
| `StudentChatPanel` | Partial | Receives `fr` **prop** from parent; also `useKapsul()` for `t` only |

**Re-render chain is intact.** No mount-time lang cache in primary path.

### Stale-closure analysis

| Callback | Captures lang how? | `fr`/`lang` in deps? | Risk |
|----------|-------------------|----------------------|------|
| `handleSend` | `chatLang` computed **inside** fn from `fr` | `fr` ✅ (`:805`) | **Low** — fresh each toggle |
| `sendMessage` (committed) | `chatLang` from render closure | `lang, fr, chatLang` ✅ | **Low** — recreated on toggle |
| `sendMessage` (working tree) | `chatLangAtSend()` reads `langRef.current` | lang **not** in deps | **Low** — ref updated every render |
| `handleSocraticAnswer` (working tree) | `chatLangAtSend()` at call | No lang deps | **Low** — ref pattern |

**No instance found** of `useCallback(..., [deps])` where `fr` is used inside but omitted from deps on the primary send path.

### Why screenshot may show English after switching back to FR

Even with correct wiring, these explain “toggle didn’t work”:

1. **Historical bubbles** — Assistant messages already in `messages` state are **not re-translated** on toggle. User may be reading an English reply from when toggle was EN.
2. **History bias** — `sendMessage` sends full thread history (`useLibraryChat.js:384-387`) including prior English assistant text → model may continue in English despite FR instruction.
3. **French RAG / master_md in context** — For EN mode, disclaimer asks translation; for FR mode, English user question + English mode prompts (`STUDENT_MODE_PROMPTS`) may pull model toward English.
4. **In-flight request** — Lang frozen at send click; toggle during streaming does not abort/regenerate.
5. **Model non-compliance** — Single appended `IMPORTANT: Réponds entièrement en français.` may be insufficient vs. English system prompt body.

---

## 4. Master MD / Editor — toggle behavior

### 4a) `localizeMasterMarkdown`

| Item | Detail |
|------|--------|
| Call site | `EditorPanel.jsx:307-309` — `useMemo(() => localizeMasterMarkdown(content, lang), [content, lang])` |
| Recomputes on toggle? | **Yes** — `lang` in dependency array |
| Implementation | `i18n/legacy.js:29-37` |

**Strings that swap (EN toggle only):**

| French source | English replacement |
|---------------|---------------------|
| `Référence Maître` | `Master Reference` |
| `Résumé Exécutif` | `Executive Summary` (from `en/common.json`) |
| `Concepts Clés` | `Key Concepts` |
| Table header `\| CONCEPT \| DÉFINITION \|` | `\| Concept \| Definition \|` |

**Does NOT change:** All paragraph body text, bullet content, table cell values, formulas, concept definitions — **100% stays French** (explicit comment `legacy.js:25-27`).

**Visual extras on EN:** Blue disclaimer banner (`EditorPanel.jsx:450-467`): *“Course content is in French (original source language)…”*

### 4b) Regeneration on lang change?

| Mechanism | Exists? |
|-----------|---------|
| API call on lang change for `master_md` | **No** |
| `prepareLibrarySession` / synthesis re-trigger | **No** |
| Client translate of body | **No** (only heading swap) |

**Definitive:** Body content **cannot** change on toggle without a new synthesis/Mistral translate pipeline.

**Suggestions exception:** `fetchSuggestions` **re-runs** on lang change (`EditorPanel.jsx:266-284`) — new suggestion **text** can appear in new language; does not alter `master_md` itself.

### 4c) “Kapsul analyse le document…”

| Property | Value |
|----------|-------|
| Source | **Static UI string** — `t.analyzingDocument` (`EditorPanel.jsx:480`) |
| i18n keys | FR: `"Kapsul analyse le document…"` / EN: `"Kapsul is analyzing the document…"` (`fr/common.json:270`, `en/common.json:270`) |
| Mistral? | **No** — shown while `fetchSuggestions` loading |
| Switches on toggle? | **Yes** — `t` from `useKapsul()` updates with i18next |

---

## 5. UI chrome vs generated content — three-way split

### Category A — i18next / `useKapsul().t` / `useTranslation()` (switches reliably)

**Shell & navigation:** `shell.jsx` (sidebar labels via `t`/`tn`), `AppHeader.jsx`, `LanguageSwitcher.jsx`, `SettingsScreen.jsx`, `screens-auth.jsx`, `LandingScreen.jsx`, `screens-student.jsx`, `screens-admin.jsx`

**Student hub & tools:** `StudentDashboard.jsx`, `SubjectsScreen.jsx`, `HubSubjectCard.jsx`, `OrganiserScreen.jsx`, `StudentCalendarScreen.jsx`, `StudentFlashcardsScreen.jsx`, `StudentAnalyticsScreen.jsx`, `StudentMindMapScreen.jsx`, `StudentOnboardingGate.jsx`, `OrchestratorRecommendationCard.jsx`, `MemoryTimelineGrid.jsx`, `CreativeStudio.jsx`, `useWeaknessEvidence.jsx` / `WeaknessConceptsPanel`

**Chat chrome (not LLM body):** `StudentChatPanel.jsx` (mode picker via `getModeById(id, fr)`, placeholders, buttons, “Réponse en cours…”, source labels), `ChatTemplates.jsx` (mode picker, toasts, template **chrome** buttons), `ChatInputMvp.jsx`, `StudentChatHeader.jsx`, `DiagramModal.jsx` (modal chrome via `t`), `DocumentPicker.jsx`, `LibrarySourcesModal.jsx`

**Editor chrome:** `EditorPanel.jsx` (tabs, buttons, `analyzingDocument`, disclaimer banner, `t.kapsulEditor`, etc.), `MasterMDPreview.jsx` (header labels)

**Professor / admin:** `ProfessorHeader.jsx`, `ProfessorClasses.jsx`, `ProfessorRadar.jsx`, `ProfessorStudio.jsx`, `ProfessorTools.jsx`, `AdminLibrary.jsx`

**Post-response UI labels:** `GuidedActionCard.jsx` (button labels from `t`; LLM copy separate — see B), `LearningPathStepper.jsx` (stage labels from static API copy)

**Relative dates / formatting:** `i18n/relativeDates.js`, `formatSelectedCourses` (`legacy.js:39-44`)

**Approx. coverage:** All navigation, buttons, placeholders, empty states, errors wired through i18n **switch correctly**. Many `StudentChatPanel` strings use inline `fr ? '…' : '…'` rather than JSON keys — still Category A (reactive via `fr` prop).

---

### Category B — Mistral-generated (lang param + instruction; compliance varies)

| Surface | lang to API? | Notes |
|---------|--------------|-------|
| Explanation stream | ✅ | Primary path wired `c6d9489` |
| Socratic JSON | ✅ | question, hint, validationMessage |
| Practice JSON | ✅ | context, questions, hint, correction |
| Verify quiz JSON | ✅ | Pre-existing wiring |
| Revision flashcards JSON | ✅ | recto/verso/subject |
| Mini-check MCQ | ✅ | Piggybacks explanation lang |
| Editor suggestions | ✅ | Refetch on toggle |
| Diagram title/explanation/labels | ✅ | On generate only |
| GuidedActionCard rationale/prompt | ✅ | Refetch on toggle; LLM may fallback to static |
| Schedule clarifications/confirmations | ✅ | Template-based bilingual |
| Legacy `ChatMvp` chat stream | ❌ dead | Sends `language`, backend ignores |
| Legacy `ChatMvp` structured modes | ❌ | API defaults `fr` |
| Morning briefing | ❌ | Always French |
| Report JSON | ❌ | Always French |
| Campaign chat | ✅ | Separate surface |

**Thread display:** Prior assistant `content` in Category B **at generation time** — once rendered, behaves like Category C until new message.

---

### Category C — Stored / static data (cannot switch without regeneration)

| Data | Where | Toggle effect |
|------|-------|---------------|
| `master_md` body | Session DB / `chatPersist.masterMD` | Headings only (Category A overlay) |
| RAG chunk text in prompts | Server-side embeddings | Always French source; passed as evidence |
| Knowledge graph concept labels | DB / `knowledgeMap` | French SKEMA terms |
| Course document titles | Library catalog | Original language |
| Persisted chat history | `student_messages` / in-memory `messages` | Frozen at generation language |
| Saved diagram blocks | Document blocks | Frozen at generation language |
| Citation snippet previews | SSE `sources[].text` | French chunk text |
| Learning path `concept_name` | Graph data in API response | French |

---

## 6. Partial wiring problem — timeline

### a) Already wired before `c6d9489`

| Surface | Evidence |
|---------|----------|
| Verification `/api/verify` | `verifyChat` + `_verify_lang_instruction` (commit `4c96625` area: “Fix verify quiz contract, language bleed”) |
| Schedule intent | `detectScheduleIntent` + `ScheduleIntentRequest.lang` |
| GuidedActionCard | `fetchNextActionRecommendation({ lang })` |
| LearningPathStepper | `fetchLearningPath({ lang })` — static copy only |
| Campaign chat | Bilingual template (separate module) |

### b) Wired in `c6d9489` (2026-07-18)

| Surface | Change |
|---------|--------|
| `content_lang.py` | Shared `_content_lang_instruction`, `_wrap_french_prompt`, `_source_lang_disclaimer`, etc. |
| Library explanation stream | `LibraryChatRequest.lang`, frontend `streamLibraryChat` body |
| Practice, Socratic, Revision | Frontend `lang` + backend prompt wrapping |
| Mini-check | `lang=content_lang` in library_chat generator |
| Suggestions | `fetchSuggestions(sessionId, lang)` |
| Diagram | `generateDiagram(..., lang)` |
| Editor disclaimer | EN banner in `EditorPanel` |
| `useLibraryChat` thinking labels | FR/EN branch |

### c) Still not wired

| Surface | Gap |
|---------|-----|
| Legacy `/api/chat/{session}` | `ChatRequest.language` ignored in handler |
| `ChatMvp.jsx` structured API calls | No `lang` argument passed |
| Morning briefing | French-only prompt |
| Report generation | French-only prompt |
| Mode-intent classifier | No lang (by design — routing only) |

### d) Dead wiring (sent but ignored)

| Path | Frontend | Backend |
|------|----------|---------|
| `ChatMvp` → `streamChat` | Sends `language: lang` (`api.js:354`, `ChatMvp.jsx:799`) | `chat()` never reads `body.language` (`server.py:1916-2065`) |

**Not dead:** Library chat path — field is `lang` (not `language`) and is read.

---

## 7. Consistency check — competing lang sources

### 7a) Independent readers

| Location | Source | Same? |
|----------|--------|-------|
| `StudentLibrary` | `useKapsul().lang` | i18next via provider |
| `useLibraryChat` | `useAppLanguage().lang` | i18next via `useTranslation()` |
| `StudentChatPanel` | `fr` prop + `useKapsul().t` | Prop from parent’s `lang` |
| `EditorPanel` | `useKapsul().lang` | Same i18next |
| `GuidedActionCard` | `useKapsul().lang` | Same |
| `LearningPathStepper` | `useKapsul().lang` | Same |

**No second store** (no `chatLang` Zustand, no content-lang cookie). All derive from **one i18next instance**.

### 7b) Same moment, same value?

| Variable | Scope | Can diverge? |
|----------|-------|--------------|
| `chatLang` in `handleSend` | Schedule-intent only | Same `fr` as rest of app at call time |
| `chatLangAtSend()` in `useLibraryChat` | All chat modes | Same i18next lang at send time |
| `detectScheduleIntent` lang | Pre-stream | Matches `handleSend`’s `chatLang` |
| `fetchNextActionRecommendation` lang | Post-turn card | Matches toggle when card mounts/refetches |
| `fetchLearningPath` lang | Stepper | Matches toggle; refetches on lang change |

**Possible transient divergence:** None between sources. **Semantic divergence:** schedule-intent uses `StudentLibrary`’s `chatLang`; chat modes use `useLibraryChat`’s read — both `'fr'` or `'en'` from same i18next after re-render.

### 7c) Hash staleness

Hash **follows** i18next (not the reverse) on toggle. Hash does not feed back into send path except on **full page reload** (`main.jsx`). After reload, hash and i18next aligned at boot. **No mid-session hash → lang feedback** that could stale sends.

---

## 8. Summary deliverables

### 8.1 Layer verdict

**The FR/EN toggle is NOT a true application-wide content layer.** It is a **unified UI locale** (`react-i18next`) plus a **partial content-language hint** (`lang`/`language` on many but not all Mistral calls) introduced primarily in `c6d9489`. UI chrome, static i18n strings, and several API surfaces respond correctly. LLM outputs **attempt** to follow the toggle on the primary library path, but French source material, English base prompts, conversation history, and model compliance limit reliability. Stored artifacts (`master_md` body, graph labels, old chat bubbles) **never** follow the toggle.

---

### 8.2 Reactivity verdict

**Mid-session toggle changes DO propagate to subsequent API calls** in current primary-path code:

- **Schedule path:** `StudentLibrary.jsx:638,805` — `chatLang` at call time, `fr` in deps.
- **Chat modes:** `useLibraryChat.js:91-94,421-422` (working tree `langRef`) or committed `:89-91,477` with `lang` in `sendMessage` deps.
- **Re-render trigger:** `useTranslation()` in `KapsulProvider` and `useAppLanguage`.

**Does not propagate:** Already-generated message text, in-flight streams, saved diagrams/suggestions until refetch/regenerate.

**Screenshot EN-after-FR most likely causes:** (1) reading old bubbles, (2) English history in context, (3) Mistral ignoring FR instruction — not missing frontend wiring.

---

### 8.3 Complete wiring matrix

| Surface | lang sent to API? | Backend uses it? | Mistral instruction present? | Reactive mid-session toggle? | User sees correct language after toggle? | Priority |
|---------|-------------------|------------------|------------------------------|------------------------------|------------------------------------------|----------|
| Explanation stream | ✅ `lang` | ✅ | ✅ `_content_lang_instruction` | ✅ | ⚠️ Best-effort (new msgs only) | P2 |
| Practice | ✅ | ✅ | ✅ | ✅ | ⚠️ Best-effort | P2 |
| Socratic | ✅ | ✅ | ✅ | ✅ | ⚠️ Best-effort | P2 |
| Verification | ✅ | ✅ | ✅ `_verify_lang_instruction` | ✅ | ⚠️ Best-effort | P2 |
| Revision/flashcards | ✅ | ✅ | ✅ | ✅ | ⚠️ Best-effort | P2 |
| Mini-check | ✅ (via explanation) | ✅ | ✅ | ✅ (with next explanation) | ⚠️ Best-effort | P2 |
| Suggestions | ✅ | ✅ | ✅ (prompt template) | ✅ refetch | ✅ new suggestions | P3 |
| Diagram | ✅ | ✅ | ✅ | ⚠️ on regenerate only | ⚠️ old diagrams unchanged | P2 |
| GuidedActionCard | ✅ | ✅ | ✅ (copy prompt) | ✅ refetch | ⚠️ LLM/fallback | P2 |
| LearningPathStepper | ✅ query | ✅ static copy | N/A (no LLM) | ✅ refetch | ✅ UI strings; ❌ concept names | P2 |
| Schedule intent | ✅ | ✅ | ✅ templates | ✅ | ✅ new schedule msgs | P3 |
| master_md body (Editor) | ❌ | N/A | N/A | ✅ headings only | ❌ body stays French | P0 (user expectation gap) |
| master_md headings | N/A client | N/A | N/A | ✅ `useMemo` | ✅ | P3 |
| Chat thread history | ❌ | N/A | N/A | ❌ | ❌ old bubbles frozen | P0 ( perceived bug) |
| RAG citations in stream | ❌ | N/A | N/A | ❌ | ❌ French snippets | P2 |
| Legacy ChatMvp stream | ⚠️ `language` dead | ❌ | ❌ | N/A | ❌ | P0 on legacy path |
| Legacy ChatMvp structured | ❌ | defaults fr | partial | N/A | ❌ EN broken | P0 on legacy path |
| Morning briefing | ❌ | ❌ | ❌ French-only | ❌ | ❌ always FR | P1 |
| Mode-intent classifier | ❌ | N/A | N/A | N/A | N/A | — |

**Priority legend:**

- **P0:** Wrong language regardless of toggle (or user expects switch, structurally impossible)
- **P1:** Initial lang ignored or stale-closure class bugs (largely fixed on primary path; legacy remains)
- **P2:** Wired but partial (structure/compliance/context limits)
- **P3:** Working as designed

---

### 8.4 Gap ranking (user-visible impact)

1. **P0 — master_md body stays French on EN toggle** — Only headings swap; user may believe toggle “does nothing” in Editor.
2. **P0 — Prior chat bubbles don’t re-translate** — Toggle back to FR still shows English **history**; looks like toggle failed.
3. **P0 — Legacy `ChatMvp` path** — Dead `language` field; not primary (`App.jsx` → `StudentLibrary`).
4. **P2 — Explanation EN→FR compliance** — Wiring present; English thread history + English mode prompts fight FR instruction.
5. **P2 — RAG/citation text** — Always French source regardless of toggle.
6. **P2 — Concept names in graph/stepper** — Stored French data.
7. **P3 — Schedule, suggestions, learning-path UI, thinking labels** — Reactive and generally correct.

---

## Key file index

| Area | Files |
|------|-------|
| Toggle & state | `LanguageSwitcher.jsx`, `shell.jsx`, `useAppLanguage.js`, `i18n/setup.js`, `main.jsx` |
| Primary chat client | `StudentLibrary.jsx`, `useLibraryChat.js`, `api.js`, `StudentChatPanel.jsx` |
| Content lang helpers | `content_lang.py` |
| Backend handlers | `server.py` (`library_chat`, `practice_chat`, `socratic_chat`, `verify_chat`, `revision_chat`, `generate_suggestions`, `generate_diagram`, `v1_schedule_intent`, `recommend_next_action_route`, `v1_concept_learning_path`) |
| Editor | `EditorPanel.jsx`, `i18n/legacy.js` |
| Post-turn UI | `GuidedActionCard.jsx`, `LearningPathStepper.jsx` |
| Legacy (unwired) | `ChatMvp.jsx`, `server.py` `chat()` |
| Prior audit | `docs/AUDIT_fr_en_language_toggle_llm_content_2026-07-18.md` (pre-`c6d9489` baseline) |

---

*End of audit — diagnostic only, no code modified.*
