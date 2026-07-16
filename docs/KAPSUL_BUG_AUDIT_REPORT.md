# Kapsul Audit Report — July 16, 2026

Read-only code audit locating files behind five reported issues. No fixes proposed.

**Stack:** React 19 + Vite + Tailwind + Zustand (shell) · FastAPI + Python + Mistral + Supabase  
**Live chat surface:** `StudentLibrary` → `StudentChatPanel` (mode tabs + Knowledge Map panel)

---

## Repo map

```
/Users/suvijay/KAPSUL STARTING/kapsul
├── DEPLOY.md
├── KAPSUL DESIGN FILES/
├── README.md
├── auth.py, cognitive_engine.py, course_ingest.py
├── db.py, db_library.py
├── design-reference/student-kit/
├── docs/
├── interpretation_layer.py
├── knowledge_graph_*.py
├── learning_engine.py, learning_event_*.py
├── mode_intent_classifier.py, orchestrator.py
├── prompts_example.py          ← VERIFY_SYSTEM fallback (no prompts.py in repo)
├── rag_pipeline.py, recommendation_*.py
├── schedule_intent.py
├── scripts/
├── server.py                   ← verify_chat, library chat, learning-events
├── src/
│   ├── App.jsx                 ← chat route → StudentLibrary
│   ├── campaign/
│   ├── demo/
│   └── kapsul/
│       ├── chat-mvp/           ← live student chat (all .jsx/.js, no .ts)
│       ├── i18n/
│       ├── student/
│       └── shell.jsx           ← lang state, MasteryStrip sidebar
├── supabase/migrations/
├── tests/
└── tmp/
```

**Live route:** `App.jsx` → `StudentLibrary` → `StudentChatPanel` + `ModePicker` + `KnowledgeMap`

---

## Cluster 1 — Quiz body (HIGHEST PRIORITY)

**Symptom:** Verification mode shows quiz chrome (“Vérification”, “0/5 réponses”, disabled CTA) but zero question bodies. Count knows 5; no question elements render.

### Frontend renderer

| Item | Path |
|------|------|
| Quiz card component | `src/kapsul/chat-mvp/ChatTemplates.jsx:768-899` (`TemplateVerify`) |
| Mount point | `src/kapsul/chat-mvp/StudentChatPanel.jsx:601-618` (when `m.verifyData`) |
| Alternate mount | `src/kapsul/chat-mvp/ChatMessage.jsx:622-625` |

**Question list JSX** (`ChatTemplates.jsx:811-862`):

```jsx
{(data.questions || []).map((q, qi) => {
  ...
  {q.text}
  ...
  {q.options.map((opt, oi) => {
```

### Expected type

**NOT FOUND** — no TypeScript interface in repo (`src/kapsul/chat-mvp/` is `.jsx`/`.js` only).

Implicit shape inferred from `TemplateVerify`:

| Field | Usage | Lines |
|-------|-------|-------|
| `data.questions` | Array to `.map()` | 773, 811 |
| `q.text` | Question body **rendered** | 822 |
| `q.question` | Fallback in submit handler only | 789 |
| `q.options` | Required array for choices | 825 |
| `q.correctIndex` | Scoring / reveal | 776, 813-814, 827 |
| `q.explanation` | Post-submit feedback | 854 |

**Count logic** (`ChatTemplates.jsx:772-773`):

```javascript
const answered = Object.keys(answers).length;
const total = data.questions?.length || 5;
```

If `questions` is missing or `[]`, `total` still becomes **5** via `|| 5`. The map uses `(data.questions || [])` → renders nothing.

### Data entry path (frontend)

1. `StudentLibrary.jsx:519-601` — `handleSend` → `sendMessage(text, apiMode, …)`
2. `useLibraryChat.js:253-255` — verify branch: `verifyChat(...)` → stores as `verifyData`
3. `api.js:433-440` — `POST /api/verify/${sessionId}` with `{ message }`
4. **No Zustand slice** — messages in React `useState` (`useLibraryChat.js:64`)

Mode mapping: UI tab `check` → API `verification` (`studentChatModes.js:157`).

### Backend builder

| Item | Path |
|------|------|
| Endpoint | `server.py:2311-2347` (`verify_chat`) |
| Route | `POST /api/verify/{session_id}` |
| System prompt | `prompts_example.py:182-184` (via `server.py:149-169`) |

**Prompt (no JSON schema):**

```python
VERIFY_SYSTEM = os.environ.get("KAPSUL_VERIFY_PROMPT") or (
    "Verification mode: respond in JSON with a 5-question quiz."
)
```

**Success path** (`server.py:2320-2327`): parse Mistral JSON → return as-is.

**JSONDecodeError fallback** (`server.py:2329-2344`):

```python
{
    "totalQuestions": 5,
    "questions": [
        {
            "id": 1,
            "text": "Le seuil de rentabilité est atteint quand ?",
            "options": ["CA > Coûts fixes", "CA = Coûts totaux", ...],
            "correctIndex": 1,
            "explanation": "..."
        }
    ]  # only ONE question in fallback despite totalQuestions: 5
}
```

No `lang` parameter is passed to `verify_chat`. No language instruction in `VERIFY_SYSTEM`.

### SHAPE MISMATCH VERDICT

**Primary mismatch — count source vs render source:**

| Backend may send | Frontend uses for count | Frontend uses for list |
|------------------|---------------------------|------------------------|
| `totalQuestions: 5` (top-level) | **ignored** | N/A |
| missing / empty `questions` | `questions?.length \|\| 5` → **5** | `(questions \|\| [])` → **empty** |

**Secondary mismatches:**

| Issue | Demo / backend | Live `TemplateVerify` |
|-------|----------------|----------------------|
| Question text | `q` (`ChatTemplates.jsx:1157-1162`) | `text` (render), `question` (submit only) |
| Options | `opts` (demo) | `options` |
| Correct index | `correct` (demo) | `correctIndex` |
| Count field | `totalQuestions` (backend) | `questions.length \|\| 5` (ignores `totalQuestions`) |

**Most likely code-path explanation for “0/5 réponses” + empty list:** Response has `totalQuestions: 5` (or nothing) and no usable `questions[]`, while line 773 hardcodes 5.

### Suspect guards

| Location | Guard | Effect |
|----------|-------|--------|
| `ChatTemplates.jsx:773` | `data.questions?.length \|\| 5` | Count = 5 when `questions` absent |
| `ChatTemplates.jsx:811` | `(data.questions \|\| []).map(...)` | Empty array → zero DOM nodes |
| `ChatTemplates.jsx:822` | `{q.text}` only | Blank body if LLM returns `question` not `text` |
| `ChatTemplates.jsx:825` | `q.options.map(...)` | Missing `options` throws (if array non-empty) |
| `useLibraryChat.js:235-238` | No response normalization | Raw API JSON → `verifyData` |

---

## Cluster 2 — Tab overflow

**Symptom:** Leftmost tab clipped mid-word (“…tion”, likely “Explication”). Tab strip overflows; left portion inaccessible.

### Tab bar component

| Item | Path |
|------|------|
| Live tab bar | `ModePicker` in `src/kapsul/chat-mvp/ChatTemplates.jsx:89-130` |
| Used by | `StudentChatPanel.jsx:487` |

**Scroll container** (`ChatTemplates.jsx:103-115`):

```javascript
style={{
  display: 'flex', gap: 8, ...
  overflowX: 'auto', overflowY: 'hidden',
  flex: 1, minWidth: 0, touchAction: 'pan-x',
  scrollbarWidth: 'thin',
}}
className="kp-mode-picker-scroll"  // no global CSS rules found elsewhere
```

**Scroll-into-view on select** (`ChatTemplates.jsx:94-99`):

```javascript
useEffect(() => {
  const tab = el.querySelector(`[data-mode-id="${mode}"]`);
  if (tab) tab.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}, [mode]);
```

| Feature | Status |
|---------|--------|
| `overflowX: 'auto'` | Present |
| `scroll-snap` | **NOT FOUND** |
| `scrollIntoView` on tab select | Present (`inline: 'center'`) |
| Reset scroll to 0 on mount | **NOT FOUND** |

**Legacy (not live path):** `ChatInputMvp.jsx:246-258` — `overflowX: 'auto'`, no `scrollIntoView`. Used by `ChatMvp.jsx`, not `StudentLibrary`.

### Git history

Commit `5c06200` (Jul 11, 2026):

- **Before:** 5 primary tabs + “More” overflow dropdown (`MODE_PRIMARY` / `MODE_OVERFLOW`)
- **After:** All 11 modes in one horizontal scroller + `scrollIntoView`

**Not reverted.** Regression vector: selecting a right-side tab centers it and pushes left tabs (e.g. “Explication”) off-screen. Truncation to “…tion” matches left-edge clip of “Explicati**on**”.

---

## Cluster 3 — FR/EN language bleed

**Symptom:** UI toggle EN, but French appears in quiz header, CTA, “Ajouter au document”, and mixed sidebar plan.

### i18n infrastructure

| Item | Path |
|------|------|
| i18n setup | `src/kapsul/i18n/setup.js` (`FALLBACK_LNG = 'fr'`) |
| Locale files | `src/kapsul/i18n/locales/{fr,en}/common.json`, `hub.json`, … |
| Language state | `src/kapsul/shell.jsx:28-29,47-49` — React `useState` (`lang`, `setLang`), **not Zustand** |
| Legacy `t` helper | `src/kapsul/i18n/legacy.js` via `createLegacyT` |

`StudentLibrary.jsx:858` remounts chat on lang change: `key={sessionId}-${lang}`.

### String classification

| French string (reported) | Class | Location |
|--------------------------|-------|----------|
| **"Vérification"** (quiz header) | **(a) Static UI** | `ChatTemplates.jsx:804` — hardcoded; `TemplateVerify` has no `fr`/`t` |
| **"0/5 réponses"** | **(a) Static UI** | `ChatTemplates.jsx:807` |
| **"Réponds aux N question(s) restante(s)"** | **(a) Static UI** | `ChatTemplates.jsx:873` |
| **"Ajouter au document"** | **(a) Static UI** | `ChatTemplates.jsx:894` (EN key exists: `en/common.json:235` `addToDocument`; `TemplatePractice` uses `{t.addToDocument}` at `:760`) |
| **"Suggested plan: explain Balance des paiements, then an exercise"** | **(a) EN template + (c) French concept label** | EN shell: `formatOrchestratorLine.js:44`; French concept from orchestrator/graph (`:24-28`) |

### Verify API / model language

| Check | Result |
|-------|--------|
| `lang` passed to `verify_chat` | **No** (`server.py:2311-2318`) |
| Language in `VERIFY_SYSTEM` | **No** (`prompts_example.py:182-184`) |
| Mode tab labels localized | Yes — `localizeMode()` `studentChatModes.js:232-239` when `fr={false}` |

---

## Cluster 4 — Knowledge Map glitching

**Symptom:** Unreadable label scale, overlapping nodes, graph doesn’t fit viewport; glitching suggests re-layout on unrelated renders.

### Component & library

| Item | Path |
|------|------|
| Map component | `src/kapsul/chat-mvp/KnowledgeMap.jsx` |
| Layout engine | `d3-force` via `src/kapsul/chat-mvp/knowledgeMapLayout.js` |
| Sidebar host | `StudentLibrary.jsx:891-899` (fixed `width: 360`) |

### Layout initialization

**Force layout** (`KnowledgeMap.jsx:706-709`):

```javascript
const nodes = useMemo(
  () => runForceLayout(layoutConcepts, edges, size.w, size.h, { expanded: fullscreen }),
  [layoutConcepts, edges, size.w, size.h, fullscreen],
);
```

**Fit-to-viewport** (`KnowledgeMap.jsx:711-714`):

```javascript
useEffect(() => {
  if (!nodes.length || !size.w || !size.h) return;
  setTransform(computeFitTransform(nodes, size.w, size.h, fullscreen ? 24 : 14));
}, [nodes, size.w, size.h, fullscreen, graph.concepts?.length]);
```

| Behavior | Detail |
|----------|--------|
| Re-runs on every parent re-render? | **No** — only when memo deps change |
| Re-runs on `fr` / lang change? | **Yes** — `layoutConcepts` deps include `fr` (`696-704`) |
| Remount on lang change? | **Yes** — `key={map-${lang}-${sessionId}}` (`StudentLibrary.jsx:899`) |
| Viewport measure | `ResizeObserver` (`KnowledgeMap.jsx:664-677`), deps `[fullscreen]` |

### Node/edge arrays

Memoized, not inline in render (`KnowledgeMap.jsx:688-704`):

- `edges` — deps `[graph.relationships]`
- `layoutConcepts` — deps `[graph.concepts, fr]`

New `graph` object identity from `setKnowledgeMap` re-triggers layout.

### Fit-to-viewport implementation

`computeFitTransform` — `knowledgeMapLayout.js:292-314`.

### Label scale

`knowledgeMapLayout.js:47` — sidebar: `fontSize = 10`, max box width 120px.

---

## Cluster 5 — Event emission (context)

**Symptom:** Sidebar shows “MASTERY — No activity yet” after chat interaction.

### Live send handler

**Path:** `StudentLibrary.jsx:519-611` (`handleSend`)

### Backend calls from `handleSend`

| Step | Function | Endpoint / notes | Lines |
|------|----------|------------------|-------|
| 1 | `ensureSession` → `startLibrarySession` | Library session create | 528, 466-469 |
| 2 | `detectScheduleIntent` | Schedule intent API | 534-538 |
| 3 | `classifyModeIntent` | Mode intent API | 578 |
| 4 | `onChatTurn(text, apiMode)` | **No HTTP** (no-op) | 597 |
| 5 | `sendMessage(...)` | See branch table below | 598-601 |

### `sendMessage` branches (`useLibraryChat.js:181-353`)

| Mode | Function | Endpoint |
|------|----------|----------|
| Socratic | `socraticChat` | `POST /api/socratic/{session_id}` |
| Practice | `practiceChat` | `POST /api/practice/{session_id}` |
| **Verification (quiz gen)** | **`verifyChat`** | **`POST /api/verify/{session_id}`** |
| Revision | `revisionChat` | `POST /api/revision/{session_id}` |
| Default | `streamLibraryChat` | `POST /api/library/chat/{session_id}` (SSE) |

### `record_learning_event()` — verification path

| Question | Answer | Evidence |
|----------|--------|----------|
| Called from verify quiz **generation**? | **No** | `verify_chat` (`server.py:2311-2347`) — Mistral only |
| Called from `onChatTurn`? | **No** | `useLibraryLearningEvents.js:71-74` — `return Promise.resolve(null)` |
| Called from library chat stream? | **Yes** | `server.py:3182-3257` → `record_interpreted_learning_event` |
| Called on quiz **submit**? | **Yes** | `StudentLibrary.jsx:618-621` → `onQuizAnswer` → `POST /api/v1/learning-events` |

### `record_learning_event()` definition

**Path:** `learning_engine.py:1335-1354`

**Payload:** `user_id`, `concept_id` / `concept_name`, **`correct`** (bool → `classification: "correct"|"incorrect"`), `session_id`, `activity_type`.

**HTTP:** `server.py:4536-4558` — `POST /api/v1/learning-events`

### Frontend learning-event construction

| Location | `correct` | Notes |
|----------|-----------|-------|
| `useLibraryLearningEvents.js:38-51` | `Boolean(correct)`, default `false` | Derived when caller passes |
| `useLibraryLearningEvents.js:76-82` | From `onQuizAnswer(questionText, correct)` | Quiz submit |
| `useLibraryLearningEvents.js:85-90` | `correct: knewIt` | Flashcard |
| `useLibraryLearningEvents.js:71-74` | N/A | `onChatTurn` emits nothing |
| `useEventTracker.js:58-71` | **No `correct` field** | P1 tracker uses `score` |
| `ChatTemplates.jsx:790` | `answers[i] === q.correctIndex` | Derived on quiz submit |

### Sidebar mastery panel

**Component:** `shell.jsx:226-335` (`MasteryStrip`)

| Aspect | Detail |
|--------|--------|
| Data source | Real API — `useCourseScopedMastery()` → `fetchLearningState` |
| “No activity yet” | `t.learningNoActivityYet` when `!hasData` (`shell.jsx:332-335`) |
| `hasData` condition | `overall_mastery != null` (`useCourseScopedMastery.js:160-161`) |
| Display gate | `DISPLAY_MIN_MASTERY_EVENTS = 11` (`learning_engine.py:46,92,569-577`) |

Not a mock/placeholder — reads live learning state; may show “No activity yet” until enough gated events exist.

---

## Files to open for fixes (ranked)

1. **`src/kapsul/chat-mvp/ChatTemplates.jsx`** — Quiz empty-body (`|| 5` vs empty `questions`); French hardcodes in `TemplateVerify`; field name alignment.
2. **`server.py`** + **`prompts_example.py`** — `verify_chat` schema, prompt, optional normalization; language param.
3. **`src/kapsul/chat-mvp/useLibraryChat.js`** — Adapter/normalizer before storing `verifyData`.
4. **`src/kapsul/chat-mvp/ChatTemplates.jsx`** (`ModePicker`) — Tab clipping / scroll when 11 tabs + `scrollIntoView({ inline: 'center' })`.
5. **`src/kapsul/chat-mvp/KnowledgeMap.jsx`** + **`knowledgeMapLayout.js`** — Re-layout on `fr`; 360px sidebar sizing; fit transform deps.
6. **`src/kapsul/useLibraryLearningEvents.js`** — `onChatTurn` no-op vs sidebar expectations.
7. **`learning_engine.py`** — `DISPLAY_MIN_MASTERY_EVENTS` vs “No activity yet” UX.
8. **`src/kapsul/student/formatOrchestratorLine.js`** — Mixed EN/French orchestrator line.

---

## Open questions (need runtime evidence)

1. **Actual Mistral JSON** from `POST /api/verify/{session_id}` for “generate me a quiz” — confirm whether `questions` is missing, empty, or uses alternate keys (`question`, `opts`, `choices`).
2. Whether production uses a **`prompts.py`** (not in repo) with richer `VERIFY_SYSTEM` than `prompts_example.py:182-184`.
3. Whether tab clip occurs **on initial load** or **after selecting a right-side mode** (scrollIntoView side effect).
4. Whether mastery stays “No activity yet” due to **event count < 11**, **course scoping** on `fetchLearningState`, or **verify mode skipping** `/api/library/chat` interpretation — requires live DB/network check.

---

*Generated from read-only codebase audit. No files were modified during investigation.*
