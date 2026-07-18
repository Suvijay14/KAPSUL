# Audit: Feedbacks Kapsul v2 vs Current Codebase

**Date:** 2026-07-17  
**Scope:** Read-only diagnostic audit against `Feedbacks Kapsul v2.docx` (20 numbered items)  
**Method:** Traced actual code paths (UI → API → backend/DB); no assumptions from component names alone.

---

## Section 1 — UI / UX / Responsiveness

### 1. Mobile responsiveness (sidebar / off-canvas nav)

**Status: Fully implemented**

| Evidence | |
|---|---|
| `src/kapsul/kapsul-responsive.css:21-37` | Off-canvas sidebar: `position: fixed`, `translateX(-105%)` closed, `.kapsul-sidebar--open` slides in at `min(280px, 85vw)` |
| `src/kapsul/shell.jsx:45,92-114,454,583` | `mobileNavOpen` state, `MobileMenuButton` hamburger, `--open` class toggled on sidebar |
| `src/App.jsx:264-270,277-283` | Backdrop click-to-close; fallback mobile menu bar for non-chat screens |
| `src/main.jsx:6` | Responsive CSS imported at boot |

**What's there:** Mobile (≤768px) uses an off-canvas drawer + backdrop + burger; main content stays full-width; drawer closes on navigation (`shell.jsx:79-82`).  
**What's missing:** No bottom navigation bar (doc mentions it as an alternative only). Desktop sidebar remains in-flow at 232px — expected.

---

### 2. Top bar height (more vertical space for chat)

**Status: Partially wired**

| Evidence | |
|---|---|
| `src/kapsul/shell.jsx:128,143` | Theme token `headerHeight: 36` (v1/v2) |
| `src/kapsul/AppHeader.jsx:92-93` | App header uses `height: k.headerHeight \|\| 36` |
| `src/kapsul/chat-mvp/StudentChatHeader.jsx:86-87` | Chat header hard-coded `height: 36, minHeight: 36` |
| `src/kapsul/kapsul-responsive.css:65-69` | **Mobile overrides** `.kapsul-app-header` and `.kapsul-chat-header` to **44px** |

**What's there:** Fixed, theme-level header height (36px desktop).  
**What's missing:** No “compact/slim” mode or user setting; mobile CSS **increases** header to 44px for touch targets — opposite of the doc’s “decrease upper bar” recommendation.

---

### 3. RAG citation transparency (`[doc=…]` → clickable titles)

**Status: Fully implemented**

| Evidence | |
|---|---|
| `src/kapsul/chat-mvp/citationUtils.js:16-109,136-177` | Regex for `[doc=FILENAME chunk=N]` → opaque `｢CITE:N｣` placeholders; `findSourceForCitation()` fuzzy-matches SSE sources |
| `src/kapsul/chat-mvp/CitationRef.jsx:8-71` | Renders `<button>` (not `<a>`) with `sourceDisplayTitle()` and hover tooltip from chunk text |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx:21-28,153` | `rewriteCitationTagsToLinks()` before markdown render; `CitationRef` wired into ReactMarkdown children |

**What's there:** Custom parser transforms raw tags into inline citation chips showing real document titles (from SSE `sources[]`); unresolved tags are stripped, not shown raw.  
**What's missing:** Fallback label `Source N` still appears when source metadata lacks title/filename (`citationUtils.js:35-37`) — not a raw `[doc=…]` leak.

---

### 4. i18n / pluralization technical debt

**Status: Partially wired**

| Evidence | |
|---|---|
| `package.json:20-22,27` | `i18next`, `i18next-icu`, `react-i18next` installed |
| `src/kapsul/i18n/setup.js:1-3` | ICU plugin initialized |
| `src/kapsul/i18n/locales/fr/hub.json:2` | `{count, plural, one {# cours actif} other {# cours actifs}}` |
| `src/kapsul/student/StudentDashboard.jsx:324` | Hub uses `th('activeCourses', { count })` — correct ICU path |
| `src/kapsul/student/SubjectsScreen.jsx:18-29,51,248` | Subjects still uses legacy `KAPSUL_I18N` + manual `plural(n, one, other)` helper |
| `tests/frontend/subjectsNormalize.test.js:113-117` | Tests assert FR “1 cours actif” (singular fix verified for hub keys) |

**What's there:** Modern i18next + ICU plurals on Hub and several newer screens; the reported “1 cours actifs” bug is fixed on `hub:activeCourses`.  
**What's missing:** Subjects screen (`SubjectsScreen.jsx`) and demo views still bypass react-i18next (`KAPSUL_I18N`, hardcoded demo strings at `SubjectsScreen.jsx:342-343`); legacy `createLegacyT` path remains for sidebar strings.

---

### 5. Settings / GDPR (export, deletion, subscription, security)

**Status: Partially wired** (page exists; compliance features absent)

| Feature | Status | Evidence |
|---|---|---|
| Settings page | ✅ UI only | `src/kapsul/SettingsScreen.jsx:5-56` — language section only |
| Data export | ❌ Absent | No route/component/handler found |
| Account deletion (self-service) | ❌ Absent | Only admin delete: `server.py:3981-3986` |
| Subscription management | ❌ Absent | Static “free plan” label in sidebar (`shell.jsx:443-444`) |
| Password / security settings | ❌ Absent | Password only in auth modal (`LoginModal.jsx:116-118`) |

**What's there:** Navigable Settings screen with language switcher.  
**What's missing:** All GDPR/compliance actions requested in the doc — no student-facing export, delete-my-data, billing, or password-change flows.

---

### 6. Subjects tab detail (drill-down, chunks, progress)

**Status: Fully implemented**

| Evidence | |
|---|---|
| `src/kapsul/student/SubjectsScreen.jsx:286-319` | Click `SubjectCard` → opens `SubjectPanel` side sheet (desktop) / full-screen (mobile CSS) |
| `src/kapsul/student/SubjectPanel.jsx:30-59,211-223,236-279` | Fetches knowledge graph + builds concept rows grouped by mastery state |
| `src/kapsul/student/SubjectPanel.jsx:30-127` (`CourseContentBrowser`) | Loads chunks via `getLibraryChunks(docIds)`, expandable doc → section previews |
| `src/kapsul/student/SubjectDetailPanel.jsx:193` | Alternate panel exists but **not imported anywhere** — dead code |

**What's there:** Live subjects grid with mastery KPIs, concept state legend, detail panel with progress, concept list, and chunk browser.  
**What's missing:** `SubjectDetailPanel.jsx` is unused duplicate; chunk view shows text previews, not full reader navigation.

---

## Section 2 — Educational Interactivity

### 7. Interactive / artifact-style chat rendering

**Status: Partially wired**

| Evidence | |
|---|---|
| `src/kapsul/chat-mvp/StudentChatPanel.jsx:695-740` | Mode-specific structured templates: `TemplatePractice`, `TemplateVerify`, `TemplateRevision` |
| `src/kapsul/chat-mvp/ChatTemplates.jsx:674,878,1034` | Interactive widgets (inputs, submit handlers, flashcard review) |
| `src/kapsul/chat-mvp/structuredMessages.js:40` | `hasStructuredPayload()` gates template vs plain markdown |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx:781-800` | Default assistant path = markdown `AssistantAnswerCard` |

**What's there:** Structured, interactive UI for practice / verify / revision modes when backend returns structured payloads.  
**What's missing:** General “Claude artifacts” panel — most responses (especially explain mode) are markdown text blocks only; no inline embed sandbox for arbitrary content types.

---

## Section 3 — Dashboard & Calendar

### 8. Calendar drag & drop for revision sessions

**Status: Fully implemented**

| Evidence | |
|---|---|
| `package.json:17-33` | No `react-dnd` / `@dnd-kit` — uses native HTML5 DnD |
| `src/kapsul/student/StudentCalendarScreen.jsx:624-631` | Review chips `draggable={!!r.id}` + `onDragStart` sets `text/review-id` |
| `src/kapsul/student/StudentCalendarScreen.jsx:597-607` | Day cells `onDragOver` / `onDrop` → `handleDropOnDay` |
| `src/kapsul/student/StudentCalendarScreen.jsx:360-374` | `handleDropOnDay` calls `updateScheduledReview(reviewId, { scheduledFor })` + `notifyLearningUpdated()` |

**What's there:** Working native drag-and-drop rescheduling persisted via API.  
**What's missing:** Nothing critical — no third-party DnD library, but behavior is wired end-to-end.

---

### 9. AI / calendar integration (“add a session tomorrow”)

**Status: Fully implemented**

| Evidence | |
|---|---|
| `schedule_intent.py:18-35,404+` | Verb/noun regexes, relative date parsing, topic → graph concept matching |
| `server.py:4852-4858` | `POST /api/v1/schedule-intent` — detect + optionally create `scheduled_reviews` row |
| `src/kapsul/chat-mvp/StudentLibrary.jsx:641-692` | Chat send path calls `detectScheduleIntent(..., create: true)` **before** LLM reply; short-circuits with confirmation or clarifying question |
| `src/kapsul/chat-mvp/api.js:1308+` | Frontend API wrapper for schedule intent |

**What's there:** Backend temporal/concept extraction and calendar write; chat intercepts schedule intents and creates blocks (or asks to clarify).  
**What's missing:** Fail-open on classifier timeout (`StudentLibrary.jsx:695-708`) — chat continues without scheduling if intent detection times out.

---

### 10. Proactive onboarding / revision plan on login

**Status: Partially wired**

| Evidence | |
|---|---|
| `src/kapsul/student/StudentOnboardingGate.jsx:27` | Gates first-run onboarding tour |
| `src/kapsul/student/OnboardingFlow.jsx:71-80` | Goal/mode preference wizard (not a full revision plan) |
| `src/kapsul/student/StudentDashboard.jsx:41-46,272-294` | `morning-briefing` fetch + “Start revision session” CTA |
| `src/kapsul/student/OrchestratorRecommendationCard.jsx:18-80` | Dashboard card with next-action suggestion → launches chat |
| `src/kapsul/student/StudentDashboard.jsx:365-373` | Orchestrator recommendation rendered on hub load |

**What's there:** Onboarding wizard, optional AI briefing, orchestrator card, daily priorities, interleaved session suggestion.  
**What's missing:** Doc’s explicit login flow (“explain → exercise → offer spaced repetition scheduling”) as a single guided sequence; dashboard still mostly passive cards/CTAs unless user clicks.

---

### 11. Real-time sync (Hub, Subjects, Cognitive Load after chat)

**Status: Partially wired**

| Evidence | |
|---|---|
| `src/kapsul/chat-mvp/api.js:1069-1106` | SSE `subscribeLearningUpdates()` on `/api/v1/learning-updates/stream` |
| `src/kapsul/student/useLearningState.jsx:96-120` | Listens to `kapsul:learning-updated` + SSE reconnect loop |
| `src/kapsul/learningNotify.js:12-27` | Debounced cache invalidation + `CustomEvent('kapsul:learning-updated')` |
| `src/kapsul/student/useCourseScopedMastery.js:54-58` | Sidebar cognitive-load strip refreshes on same event |
| `src/kapsul/chat-mvp/api.js:873-877` | Chat SSE also calls `notifyLearningUpdated` on `learning_event` |

**What's there:** Server-Sent Events (not WebSockets) + in-app event bus; Hub, Subjects (`useLearningState`), and sidebar `MasteryStrip` refetch without full page reload.  
**What's missing:** Doc asked for WebSockets/SSE broadly — implementation is SSE-only, reconnect-polling fallback (`useLearningState.jsx:118-120`); no sync if user is logged out or SSE stream fails silently.

---

### 12. Session progress persistence across relaunch

**Status: Fully implemented**

| Evidence | |
|---|---|
| `learning_engine.py:556-573` | `hydrate_learning_progress()` reads DB `concept_mastery` + `learning_events` on relaunch |
| `src/kapsul/student/useLearningState.jsx:57-72` | App mount fetches `fetchLearningState(user.id)` from backend |
| `learning_engine.py:1302-1309` | Mastery EMA update tied to persisted `learning_events` rows |
| `tests/test_session_relaunch_persistence.py:1-6,16-20` | Automated test: evidence → relaunch → mastery intact |

**What's there:** Progress/mastery stored in Supabase via learning events; client re-hydrates from API on load — not React-only memory.  
**What's missing:** Ephemeral chat UI state (draft input, unsent messages) is not persisted; mastery itself should survive relaunch when authenticated.

---

## Section 4 — Guided Learning Actions

### 13. “Recommended next action” after chat responses (label + why + time)

**Status: Fully implemented** (conditional on backend metadata)

| Evidence | |
|---|---|
| `src/kapsul/chat-mvp/StudentChatPanel.jsx:801-809` | Renders `GuidedActionCard` when assistant message has `turn_id` + `concept_id` |
| `src/kapsul/chat-mvp/GuidedActionCard.jsx:254-291` | Shows advice title, rationale, “Why?”, recommended action label, estimated minutes |
| `server.py:1680-1688` | `POST /api/chat/recommend-next-action` — rule engine + optional LLM copy |

**What's there:** Matches doc example structure (advice, why, recommended action, time estimate); inserts prompt into input on click (no auto-send).  
**What's missing:** Card hidden if `turn_id`/`concept_id` absent or API fails (`GuidedActionCard.jsx:190-191` returns null on failure) — not every response gets a CTA.

---

### 14. Five action types (Understand / Apply / Test / Memorize / Continue)

**Status: Fully implemented**

| Evidence | |
|---|---|
| `recommendation_engine.py:366-402` | Action enum + labels in EN/FR |
| `src/kapsul/chat-mvp/GuidedActionCard.jsx:9-14,339-343` | UI maps all five actions; alternates list |
| `src/kapsul/chat-mvp/studentChatModes.js:168` | `ACTION_TO_UI_MODE` maps actions → chat modes |
| `server.py:1746-1759` | Returns primary + `other_actions` for all alternate action types |

**What's there:** Distinct, selectable five-action model on frontend and backend.  
**What's missing:** Nothing structural — actions exist as first-class concepts.

---

### 15. Dynamic “next suggested prompt” generation

**Status: Partially wired**

| Evidence | |
|---|---|
| `recommendation_engine.py:226-299` | Rule engine uses concept, `recent_events`, mastery evidence flags, exam relevance |
| `server.py:1716-1744` | Loads concept graph context, events, mastery; optional LLM copy via `generate_recommendation_copy` |
| `recommendation_copy.py:4-21` | LLM may phrase copy but **must not override** action selection |
| `server.py:1732-1734` | `continue` action resolves `_next_concept_name()` from graph |

**What's there:** Evidence-driven action selection + dynamic prompts per action/reason; next-concept name for Continue.  
**What's missing:** Full course-sequence personalization (position-in-course, revision stage weighting) is simplified — `revision_stage` passed as static `"learning"` (`server.py:1725`); not all doc inputs (course structure depth, prior answer text) feed the engine.

---

### 16. Fallback: “Check your understanding with three progressive questions”

**Status: Fully implemented**

| Evidence | |
|---|---|
| `recommendation_engine.py:378,393` | EN fallback strings include exact “three progressive questions” phrasing |
| `recommendation_engine.py:353` | FR equivalent for continue-gate downgrade |
| `tests/test_recommendation_llm_copy.py:267` | Test asserts fallback copy contains “three progressive questions” |
| `recommendation_engine.py:218-223` | `_no_evidence_result()` default action = `understand` when no evidence |

**What's there:** Static + rule-engine fallback paths include the doc’s default test prompt pattern.  
**What's missing:** Fallback triggers on specific reason codes — not a universal catch-all for all LLM failures.

---

### 17. Progress / mastery only on evidence of learning (+ `correct: true` bug)

**Status: Partially wired**

| Evidence | |
|---|---|
| `learning_engine.py:1302-1309` | EMA mastery update **skipped** when `classification == "not_applicable"` |
| `interpretation_layer.py:253,528` | Pure questions default to `not_applicable` |
| `src/kapsul/useLibraryLearningEvents.js:41,58,112-115` | Frontend emits `correct: Boolean(correct)` default **false**; chat turns delegated to backend; socratic explicitly skips bogus events |
| `recommendation_engine.py:243-246` | Recommendations ignore legacy scores without `has_real_evidence` |
| `tests/test_mastery_requires_event.py:5-6` | Regression test documents removed hardcoded `correct:true` bug |

**What's there:** Hardcoded `correct: true` on every chat turn is **removed**; mastery EMA requires gradeable classification; reading explanations (`not_applicable`) records an event row but does **not** bump mastery; guided-action clicks only log selection (`server.py:1813`), not mastery.  
**What's missing:** `learning_events` rows may still be inserted for non-gradeable turns (audit trail only); quiz/practice paths must complete grading pipeline for mastery — socratic path still has no server-side grading (`useLibraryLearningEvents.js:113`).

---

## Section 5 — Kapsul Editor

### 18. Table of Contents (auto H1/H2 sidebar nav)

**Status: Not started**

| Evidence | |
|---|---|
| `src/kapsul/chat-mvp/EditorPanel.jsx:105-120` | Splits markdown by `#` headings for **inline suggestions only** — no ToC nav |
| Repo search | No `tableOfContents`, `ToC`, or heading-nav component in app code |

**What's there:** Headings rendered as markdown in editor body.  
**What's missing:** Clickable side ToC extracted from H1/H2 for long documents — entirely absent.

---

### 19. “Upload new document” button in chat

**Status: Partially wired** (visible, non-functional)

| Evidence | |
|---|---|
| `src/kapsul/chat-mvp/StudentChatPanel.jsx:927-931` | Upload `<button>` with icon — **no `onClick` handler** |
| `src/kapsul/chat-mvp/api.js:189` | `addFilesToSession()` exists and works elsewhere |
| `src/kapsul/chat-mvp/ChatMvp.jsx:420` | File add wired in admin/legacy chat path, not student panel button |

**What's there:** Button visible in chat composer UI.  
**What's missing:** Handler/API wiring; doc recommends hide until stable — currently **visible but broken**.

---

### 20. Diagram generation (Mermaid)

**Status: Partially wired**

| Evidence | |
|---|---|
| `package.json:17-33` | **No** `mermaid` npm dependency |
| `src/kapsul/chat-mvp/DiagramModal.jsx:5-39,56-68` | Loads Mermaid **from CDN** at runtime; calls `generateDiagram` API; renders SVG |
| `src/kapsul/chat-mvp/EditorPanel.jsx:7-8,78-88,402-407,478-501` | “Transform to diagram” suggestion UI + insert via `addDocumentBlock` |
| `server.py:4314,6315` | Backend diagram generation endpoints |

**What's there:** End-to-end suggestion → API → Mermaid render → insert block path in Editor.  
**What's missing:** CDN dependency (offline/CSP failures possible); not bundled in `package.json`; user-facing failures show error string in modal (`DiagramModal.jsx:68`) — doc’s “remove broken suggestion UI” alternative not taken.

---

## Summary Table

| # | Item | Status | Effort |
|---:|---|---|---|
| 1 | Mobile off-canvas sidebar | **Fully implemented** | Quick fix (polish) |
| 2 | Reduce top bar height | **Partially wired** | Quick fix |
| 3 | RAG citation transparency | **Fully implemented** | Quick fix |
| 4 | i18n / pluralization | **Partially wired** | Medium |
| 5 | Settings / GDPR | **Partially wired** | Structural rebuild |
| 6 | Subjects detail drill-down | **Fully implemented** | Medium |
| 7 | Interactive / artifact chat UI | **Partially wired** | Structural rebuild |
| 8 | Calendar drag & drop | **Fully implemented** | Quick fix |
| 9 | AI → calendar integration | **Fully implemented** | Medium |
| 10 | Proactive onboarding / revision plan | **Partially wired** | Medium |
| 11 | Real-time Hub/Subjects/CogLoad sync | **Partially wired** | Medium |
| 12 | Progress persistence on relaunch | **Fully implemented** | Quick fix |
| 13 | Recommended next action card | **Fully implemented** | Medium |
| 14 | Five guided action types | **Fully implemented** | Medium |
| 15 | Dynamic prompt personalization | **Partially wired** | Medium |
| 16 | “Three progressive questions” fallback | **Fully implemented** | Quick fix |
| 17 | Evidence-gated mastery | **Partially wired** | Medium |
| 18 | Editor Table of Contents | **Not started** | Medium |
| 19 | Chat upload document button | **Partially wired** | Quick fix |
| 20 | Mermaid diagram generation | **Partially wired** | Medium |

---

## Overall Assessment

**Strongest areas (fully traced):** mobile nav, RAG citation UX, subjects drill-down, calendar DnD, chat→calendar intent, guided-action card + five-action model, mastery persistence to DB.

**Largest gaps vs doc:** GDPR/settings compliance, editor ToC, chat upload button (broken visible), full artifact-style interactivity, unified proactive login revision orchestration, complete migration off legacy i18n strings.

**Effort shorthand:** *Quick fix* = days; *Medium* = 1–2 sprints; *Structural rebuild* = multi-sprint product/engineering initiative.
