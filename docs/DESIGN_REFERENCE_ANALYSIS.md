# Design Reference Analysis — Student UI Kit Prototype

**Date:** 2026-07-11  
**Scope:** Static design prototype files supplied from `ui_kits 2/student/` (pre-Vite, `window.*` globals, hardcoded fixtures).  
**Purpose:** Extract layout, IA, visual language, and interaction patterns only. **No code ported. No data seeded.**

---

## 0. What these files are

| Property | Prototype | Live app |
|----------|-----------|----------|
| Runtime | Script-tag React + Babel, global `lucide` / `Icon` | Vite ESM, `KapsulIcons`, `src/kapsul/` |
| Data | Hardcoded literals (`COURSES_V2`, `UPCOMING_REVISIONS`, `GNODES`, etc.) | `GET /api/v1/*`, hooks, honest empty states |
| Purpose | Interactive mock (README: "interactive prototype") | Production student experience |

Evidence of fabrication: four business-school course names (Contrôle de gestion, Finance d'entreprise, Marketing stratégique, Comptabilité générale), student "Camille Durand", mastery placeholders (68%, 71%), 13 fabricated revisions, Editor "Suggestion Kapsul" cards on a fake mémoire. These are the exact values removed on Day 4 of the implementation plan.

---

## 1. Information architecture

### 1.1 Prototype sidebar (`StudentSidebar.jsx`)

Fixed **232px** left rail, background `#F1F5F9`, three labelled sections:

| Section | Label (FR) | Items (order) | Notes |
|---------|------------|---------------|-------|
| **Apprendre** | APPRENDRE | 1. Hub · 2. Chat IA · 3. **Calendrier** · 4. **Matières** · 5. **Carte mentale** | Learning core: dashboard + chat + subjects + graph + calendar together |
| **Produire** | PRODUIRE | PowerPoint · Word · Excel | Coloured letter dots per app |
| **Organiser** | ORGANISER | Agenda · Espace collaboratif | Separate from Apprendre |

**Footer stack (bottom-up):**
1. **Mastery strip** — always-visible card: "Maîtrise" %, "Charge cognitive" progress bar, next-action line (prototype: flashcard reminder)
2. Paramètres
3. User block — avatar initials, full name, programme line

**Nav item pattern:** 14px label, 16px Lucide icon (or coloured dot for Office apps), active = `#E0F2FE` bg + `#1D4ED8` text + 3px left blue border.

### 1.2 Live app sidebar (`shell.jsx` + `sidebarFeatureFlags.js`)

| Section | i18n key | Real-mode visible items |
|---------|----------|-------------------------|
| **Learning** | `learning` | Hub (`dashboard`), Chat IA (`chat`), Matières (`matieres`), Carte mentale (`mindmap`) |
| **Organiser** | `organiser` | Calendrier (`calendar`) only |
| **Creative Studio** | `creativeStudio` | Hidden (`word`, `ppt`, `excel` → `false`) |

**IA deltas vs prototype:**

| Aspect | Prototype | Live (real mode) |
|--------|-----------|------------------|
| Calendrier placement | Under **Apprendre** | Under **Organiser** |
| Matières / Carte mentale | Under Apprendre | Under Learning — **aligned** |
| Produire (Office) | Visible in nav | Hidden behind feature flag |
| Organiser extras | Agenda + Collab | Todo + Collab hidden |
| Flashcards | Not in prototype sidebar | In live nav definition but **flagged off** |
| Analytique | Not in prototype | In live nav but **flagged off** |

**Recommendation:** Keep live Organiser/Calendrier split unless user research says calendar belongs in the learning loop; prototype's grouping signals "revision schedule = learning workflow."

---

## 2. Per-screen layout (shape only — ignore fake content)

### 2.1 Hub (`Hub.jsx`)

**Page shell:** Full-height scroll, dot-grid background (`#fafafa` + radial dots), max-width **1200px** centred, vertical gap **18px**.

**Row 1 — Cockpit synthèse (Niveau 1):** Single large card (`border-radius: 20`), decorative radial blob top-right. **3-column grid:**

| Column | Content |
|--------|---------|
| Left | `ScoreRing` (SVG, ~96px) + date eyebrow + gradient greeting + primary CTA ("Lancer ma session") + secondary ("Progrès") |
| Centre | Vertical stack separated by side borders: `CognitiveLoadMeter` (4-segment bar + message) + `ZPDStatus` (3 pill states) |
| Right | 2×2 KPI mini-cards (icon, large value, micro-label) |

**Row 2 — Memory timeline:** Full-width card. Header: icon + "Révisions à venir" + "Voir le calendrier" button + inline type legend (4 event types). Body: **7-column day grid** (Hier → Dim), each cell = day label + date + stacked event chips (colour by type, urgent = solid fill). Selected event → detail strip below with "Réviser →".

**Row 3 — Matières + colonne droite:** `grid: 1fr | 260–300px`

| Left (wide) | Right (narrow stack) |
|-------------|----------------------|
| "Mes matières" — **2×2 `SubjectCard` grid** (mastery %, progress bar, recall/gaps stats, next review) | "Priorités du jour" + interleaving recommendation card + priority list + "Révisions à venir" compact list + "Cette semaine" goal bars + trend callout |

**Row 4 — Bottom pair:** 2 equal columns — "Rappels" (3 notification rows) + "Conversations récentes" (chat history list + "Nouvelle conversation").

**Hierarchy intent:** Synthèse → temporal memory → per-subject drill-down → action column → ambient reminders.

### 2.2 SubjectsView (`SubjectsView.jsx`)

**Shell:** Column flex, `#F8FAFC` bg, no page scroll on outer — inner areas scroll.

**Header bar (fixed):** Title "Mes matières" + subtitle count + **global stats row** (avg mastery, mastered/total, gap count) + **state legend** (Maîtrisé / Fragile / Confus / Non vu).

**Body:** Horizontal split:

| Left (flex 1) | Right (300px, conditional) |
|---------------|------------------------------|
| **2-column grid** of large `SubjectCard`s | `SubjectPanel` slide-in when card selected |

**SubjectCard shape:** Colour-coded subject dot, large % right-aligned, mastery label pill, progress bar, 3-stat grid (rappel libre / lacunes / prochaine), concept state mini-bar + legend, top-3 weak concepts preview.

**SubjectPanel shape:** Tinted header (subject colour), large %, stats row, scrollable "Prochaines révisions" list, concepts grouped by state, footer CTAs (Réviser / Graphe).

### 2.3 ChatPanel (`ChatPanel.jsx`)

**Shell:** Column flex, `#fefefe` bg, `minWidth: 0` for flex child.

| Zone | Layout |
|------|--------|
| Top | `ModePicker` — horizontal pill group (6 modes) + one-line mode subtitle |
| Middle | Scrollable conversation, **max-width 720px** centred, 16px vertical gap between turns |
| Bottom | Composer — rounded container (`border-radius: 22`), textarea, attachment icon, active mode pill, RAG pill, send button |

**Message layout:** User right-aligned (grey bubble + avatar); AI left-aligned (`KMark` + full-width structured template card).

**Interaction patterns (design only):**
- Demo conversation on load per mode
- Slash menu (`/`) opens mode list above composer
- Prompt coach for vague short drafts
- Toast notifications for doc/flashcard/test actions
- Mode-specific response templates (Explain, Socratic, Practice, Check, Recall, Contrast) — each a bordered card with sections, progress indicators, CTAs

### 2.4 EditorPanel (`EditorPanel.jsx`)

**Split-screen right half:** `width: 50%`, left border, column flex.

| Zone | Content |
|------|---------|
| Tab bar (52px) | Kapsul / Word / Notion tabs + "Auto-saved" + close |
| Document | Centred column max **580px**, mémoire-style typography (H1 30px, H2 20px, 14px body) |
| Inline annotations | `KapsulSuggestion` cards — cyan left border, sparkles icon, Add / Transform / Ignore actions |

**Prototype coupling:** `onAddToDoc` from ChatPanel triggers editor highlight (`outline: 2px solid #2563EB`).

### 2.5 CalendarView (`CalendarView.jsx`)

**Shell:** Column flex, `#F8FAFC`.

**Header (3 rows):**
1. Month nav (‹ ›) + "Aujourd'hui" + month stats (complétées / à venir / score moy.)
2. Subject filter pills (Toutes + per-subject)
3. Dual legend — revision **types** + subject colour keys

**Body:** Horizontal split:

| Left (flex 1) | Right (272px) |
|---------------|---------------|
| 7-column month grid, cells min-height 82px, up to 2 event chips + "+N de plus", urgent dot on day | `CalDayPanel` — day number, event list, "Lancer la révision" CTA |

**Event chip design:** Left border colour = subject; fill = revision type; done = strikethrough grey.

### 2.6 CalendarPopover (`CalendarPopover.jsx`)

Fixed panel: **380px** wide, top-right below toolbar (`top: 52`), slide-in animation. Same revision rows as calendar but **grouped by day** with sticky day headers. Subject filter + type legend + total minutes in header. Used from Hub "Voir tout" / compact revisions card.

### 2.7 CognitiveGraph (`CognitiveGraph.jsx`)

**Shell:** Column flex, `#F8FAFC`.

**Toolbar:** Subject filter pills | mastery-state legend with counts | edge-type legend (prérequis arrow vs confusable dashed) | hint text.

**Graph area:** SVG force-directed layout (900×560 viewBox), cluster ellipses per subject, draggable nodes (circle + abbreviation + label below), two edge types.

**ConceptDrawer (290px right overlay):** Subject + state pills, mastery % + 7-day sparkline, next revision, definition, RAG sources, related concepts chips, "Revoir maintenant" CTA.

---

## 3. Split-screen Chat + Editor pattern

### Prototype

`index.html` root state: `editorOpen` defaults `true`. Chat route renders:

```
flex row → ChatPanel (flex: 1) | EditorPanel (width: 50%)
```

When editor closed: narrow "Doc" reopen control. README explicitly: **"chat left, editor right"**.

### Live app

**Equivalent exists** in `src/kapsul/chat-mvp/StudentLibrary.jsx`:

```
StudentChatPanel (flex: 1) | EditorPanel (50%, minWidth 320) | OR KnowledgeMap (360px) | OR collapsed Doc button
```

**Deltas:**

| Aspect | Prototype | Live |
|--------|-----------|------|
| Core pattern | Chat left + editor right | **Same** |
| Third panel | None | Knowledge map toggle replaces or competes with editor |
| Editor tabs | Kapsul / Word / Notion | Kapsul editor with real session document content |
| Suggestions | Hardcoded `KapsulSuggestion` cards | No equivalent inline AI writing suggestions yet |
| Pre-chat | N/A in kit flow | Full-width `DocumentPicker` before session starts |

**Verdict:** Live app already implements the signature split-screen. Gaps are suggestion annotations and external editor integrations (Word/Notion tabs are decorative in prototype).

---

## 4. Persistent sidebar mastery strip

### Prototype pattern (`StudentSidebar.jsx` lines 74–88)

White card in sidebar footer area:

- Header row: "MAÎTRISE" label + **percentage** (right)
- "Charge cognitive" label (no numeric level in strip — only bar)
- **4px gradient progress bar** (width = mastery %)
- **Next-action line** in cyan (prototype: "4 flashcards ce soir · 21:00")

Always visible; does not depend on which main screen is active.

### Live equivalent (`MasteryStrip` in `shell.jsx`)

Same **position** (above settings/user footer). Shape differences:

| Element | Prototype | Live |
|---------|-----------|------|
| Scope | Global / ambiguous | **Course-scoped** via `useCourseScopedMastery` |
| Course context | None | Subject label + picker when no active session |
| Mastery % | Always shown (fake 68%) | Shown only when `hasData`; else "not enough data" |
| Cognitive load | Bar tied to mastery % (misleading) | `CognitiveLoadMeter` when computed; else unavailable message |
| Next action | Flashcard reminder line | **Omitted** — no honest next-action API for sidebar |
| Weak concepts | Not in strip | Expandable `WeaknessConceptsPanel` from `GET /api/v1/weakness` |

**Verdict:** Live strip is **more honest** but **less complete** than prototype's always-actionable feel. Do not restore fake flashcard line; wire next action from orchestrator when course context exists.

---

## 5. Design system (`primitives.jsx`)

Extract the **system**, not fixture-encoded values.

### Brand

- **KMark:** Rounded square, gradient `blue → cyan → orange`, white "K", soft blue shadow
- **Wordmark:** KMark + "Kapsul" heavy weight (~900), tight letter-spacing

### Colour palette (semantic)

| Role | Hex (prototype) | Usage |
|------|-----------------|-------|
| Primary blue | `#2563EB` / `#1D4ED8` | CTAs, active nav, links |
| Cyan accent | `#06B6D4` | Gradient mid-point, suggestion UI |
| Orange accent | `#F97316` / `#EA580C` | Warnings, practice mode, urgent |
| Green success | `#059669` / `#22C55E` | Mastery, check mode |
| Purple learning | `#7C3AED` / `#9333EA` | Socratic, sleep revision |
| Red urgent | `#DC2626` | Overload, confus state |
| Neutrals | `#F8FAFC`–`#111827` | Surfaces, text hierarchy |

Live app mirrors this in `src/kapsul/primitives.jsx` with **V1 (light)** and **V2 (dark)** tone maps.

### Pill tones

`slate | blue | green | orange | red | purple` — each: `{ bg, fg, dot }`, `border-radius: 9999`, 11px bold, optional dot.

### Button variants

`primary | secondary | ghost | danger | accent` (+ live: `dark`). Sizes `sm | md | lg`. Primary uses blue fill + shadow; accent orange.

### Card

White surface, `1px #f1f5f9` border, `border-radius: 16`, padding 24, subtle dual shadow.

### Icon

Lucide via wrapper; 16–18px in nav, 11–14px inline. Live uses `KapsulIcons` SVG components — same visual vocabulary.

### Spacing & radii

- Nav item padding: `8px 10px`, radius 8
- Section eyebrows: 10px uppercase, `letter-spacing: 0.08–0.10em`
- Cards: 16–20px radius
- Composer: 22px radius
- Grid gaps: 16–20px (hub), 4–5px (calendar cells)

### Mastery theming function

Threshold bands: ≥80 Maîtrisé (green), ≥60 Bonne base (blue), ≥40 À consolider (orange), else Urgent (red). Live `masteryTheme()` in primitives — **same system**.

### Cognitive load meter

4 segments: low / moderate / high / overload — colour per level + human-readable coaching line. Live has equivalent component.

---

## 6. Gap analysis — prototype vs live

| Prototype screen | Live equivalent | Verdict |
|------------------|-----------------|---------|
| **StudentSidebar** | `SidebarV1/V2` + `MasteryStrip` + `sidebarFeatureFlags.js` | **Live better** on data honesty; **prototype better** on IA density (calendar in Apprendre, Produire visible). Missing honest next-action in strip. |
| **Hub** | `StudentDashboard.jsx` | **Mostly aligned** on Block A cockpit. Live removed: 7-day memory timeline grid, weekly goal bars, reminders row, chat history row (no APIs). Live added: `WeaknessConceptsPanel`, `OrchestratorRecommendationCard`, honest empty states. Subject cards are list rows not 2×2 grid. |
| **SubjectsView** | `SubjectsScreen.jsx` | **Prototype richer layout** (2-col grid + detail panel). Live has real data path but flatter list/cards; demo mode still uses seed data (disabled when `demoMode` off). |
| **ChatPanel** | `StudentChatPanel.jsx` + `ChatTemplates.jsx` | **Live superset** — real streaming, RAG, 6 modes, templates wired to API. Prototype demo-on-load conversations should **not** return. |
| **EditorPanel** | `EditorPanel.jsx` in chat-mvp | **Partial** — real editor content, no Kapsul suggestion annotations, no Word/Notion tabs. |
| **CalendarView** | `StudentCalendarScreen.jsx` | **Live simpler** — month grid + day panel exist; missing subject filters, type legend, month stats, revision type taxonomy. Real data from `GET /api/v1/scheduled-reviews` (sparse until user generates reviews). |
| **CalendarPopover** | None dedicated | **Missing** — Hub has inline list only, no slide-in popover. |
| **CognitiveGraph** | `StudentMindMapScreen.jsx` + in-chat `KnowledgeMap` | **Different implementation** — live uses canonical course graph loader, not force-directed multi-subject graph. Prototype drawer (sparkline, next revision, RAG sources per node) largely **missing** on live full-screen map. Mastery overlay on nodes not wired. |

---

## 7. Screen → real data mapping

| Prototype surface | Real data source | Can show honestly today | Cannot show (empty / hidden / flag) |
|-------------------|------------------|-------------------------|-------------------------------------|
| **Sidebar — nav** | Static `KAPSUL_NAV` + `STUDENT_SIDEBAR_FLAGS` | Hub, Chat, Matières, Carte mentale, Calendrier | Flashcards, Analytique, Todo, Collab, Word/PPT/Excel — **keep flagged off** |
| **Sidebar — mastery strip** | `useCourseScopedMastery` → `GET /api/v1/learning-state?course_id=` | Subject label, mastery % (if events exist), cognitive load (if computed), weak concepts expander | Global 68% placeholder; flashcard "ce soir · 21:00" line; progress bar tied to fake % |
| **Hub — score ring** | `useLearningState` → `overall_mastery` | % when `hasMasteryData` / `source: computed` | Ring at 71% default; "Flow" engagement KPI |
| **Hub — greeting** | `useAuth` → `user.full_name` | First name from real profile | "Camille", "L3 Sciences cognitives" |
| **Hub — cognitive load / ZPD** | `learning-state` → `cognitive_load`, `zpd_state` | Meters when `isComputed` and not `defaults_used` | Hardcoded "moderate" / "optimal" |
| **Hub — KPI grid** | `learning-state.kpis` | `quizzes_done`, `mastered_concepts`, `to_review`, `next_deadline_days` (when non-null) | "74% rappel libre", "2j deadline", "28 notions", "Flow" |
| **Hub — memory timeline (7-day)** | `useLearningState` → `reviews` from `GET /api/v1/scheduled-reviews` | Simple list (live `MemoryTimeline`) when reviews exist | Full 7-column grid with event types (spaced/recall/interleave/sleep), fabricated notion labels |
| **Hub — subject cards** | `learning-state.subjects` + library docs via `buildRealCourses()` | Course names from uploads, mastery/recall/gaps when computed | Four fake business courses; badge "4 actives" |
| **Hub — priorities** | `learning-state.daily_priorities` | Up to 5 priorities when engine computes them | `PRIORITIES` fixture (écarts, seuil, coûts…) |
| **Hub — interleaving card** | `learning-state.interleaved_recommendation` | Card when backend returns `label` | "Seuil + Élasticité prix" fake session |
| **Hub — upcoming revisions compact** | `scheduled-reviews` | Filterable list when reviews scheduled | `UPCOMING_REVISIONS` / `CalendarPopover` fixtures |
| **Hub — weekly goals** | — | **Nothing** | Quiz 4/6, révisions 8/12, "+12% Finance" — **omit** (live already hidden) |
| **Hub — reminders** | Partial: `kpis.next_deadline_days`, orchestrator | Orchestrator card + weakness panel | Three fabricated notification texts |
| **Hub — chat history** | — | **Nothing** | `CHAT_HISTORY` — **omit** (live already hidden) |
| **SubjectsView — grid** | `learning-state.subjects` + per-course `fetchLearningState` | Real subject cards from library folders | `SV_COURSES` (4 courses, 20+ concepts each) |
| **SubjectsView — concept states** | `GET /api/v1/weakness?course_id=` | Bands / gap_type per concept when events exist | Per-concept %, lastSeen, state counts from `SV_STATE` |
| **SubjectsView — detail panel revisions** | `scheduled-reviews` filtered by course | Revision rows when scheduled | Per-course `revisions` arrays in fixture |
| **ChatPanel — modes** | Chat API + `studentChatModes.js` | 6 modes, streaming responses, RAG sources | Demo Q&A templates on load (`hasDemo: true` pattern) |
| **ChatPanel — suggestions** | `getModeSuggestions()` | Mode-specific prompt chips (generic, not course-specific) | Hardcoded suggestion strings tied to fake notions |
| **EditorPanel — document** | Session `masterMD` / `editorContent` | Real merged document from chat session | Fake mémoire "Charge cognitive et apprentissage profond" |
| **EditorPanel — suggestions** | — | **Nothing** | `KapsulSuggestion` cards — **do not fake** |
| **CalendarView — events** | `GET /api/v1/scheduled-reviews` | Day chips with `concept_name`, `review_type`, `scheduled_for` | `CAL_EVENTS` (46 events, scores, urgent flags, interleave/sleep types) |
| **CalendarView — subject filters** | Derived from reviews' course/subject metadata | Pills when multiple subjects exist | `CAL_SUBJ` four fake subjects |
| **CalendarView — month stats** | Aggregates on `scheduled-reviews` | Counts when data exists | `nDone`, `avgScore` from fabricated completions |
| **CalendarPopover** | Same as calendar | Could reuse reviews list grouped by day | Entire `UPCOMING_REVISIONS` fixture |
| **CognitiveGraph — nodes** | `GET /api/courses/{id}/knowledge-graph` | Concepts + relationships (canonical graph) | `GNODES` (20 nodes, mastery %, hist[], next, def, src) |
| **CognitiveGraph — edges** | Knowledge graph `relationships` | `prereq` / related types when present | `GEDGES` confusable pairs (hardcoded) |
| **CognitiveGraph — drawer** | `weakness` + `learning-state` per concept | Concept label, weakness band | Sparkline `hist[]`, "Prochaine révision: Demain", RAG `src[]` unless backed by retrieval |

### Screens with NO real data today (must not fake)

| Surface | Recommendation |
|---------|----------------|
| Editor AI suggestions | Hide until suggestion API exists; do not seed copy |
| Flashcards (sidebar + hub strip line) | Keep `flashcards: false` in `STUDENT_SIDEBAR_FLAGS` |
| Hub weekly goals / trend callouts | Keep omitted |
| Hub chat history | Keep omitted |
| Calendar revision **type** taxonomy (spaced/interleave/sleep) + completion scores | Show simple review list only; add types when `scheduled-reviews` schema supports them |
| CognitiveGraph per-node mastery sparkline / next revision | Empty state on nodes until concept-level time series exists |
| Word / PPT / Excel / Agenda / Collab | Keep feature flags `false` |

---

## 8. Prioritised recommendations (design adoption order)

All items assume **real data or honest empty state only**.

### P0 — Align without new backend

1. **Hub subject presentation** — Adopt prototype's **2-column subject card grid** on dashboard when `realCourses.length > 0`; keep list empty state when zero. Data: `useLearningState` + `buildRealCourses`.
2. **Sidebar mastery strip — orchestrator hook** — Add optional next-action line from `GET /api/v1/orchestrator/next-action?course_id=` when `activeCourse` set; empty when `no_data_yet`. Replaces fake flashcard reminder **without** flashcard system.
3. **Calendar popover from Hub** — Port **interaction shape** only: slide-in panel triggered from "Voir le calendrier" on scheduled-reviews card. Data: `useLearningState().reviews`.

### P1 — Needs only existing APIs wired to UI

4. **SubjectsView detail panel** — Master/detail split on `SubjectsScreen`: selecting a course opens right panel with `useWeaknessEvidence(courseId)` + scheduled reviews filtered. No new endpoints.
5. **CalendarView richness** — Add subject filter pills derived from review metadata; honest empty month. Extend `StudentCalendarScreen` layout toward prototype toolbar.
6. **CognitiveGraph concept drawer** — On node click in `KnowledgeMap` / mind map screen: show weakness band + definition from graph node; omit sparkline/revision until data exists.

### P2 — Larger UX parity (still no fixture data)

7. **Hub memory timeline grid** — Seven-day grid UI fed by `scheduled-reviews` dates; cells empty until reviews fall on those days.
8. **Editor suggestion annotations** — Design pattern only when LLM editor-analysis endpoint exists.
9. **IA reconsideration** — Move Calendrier under Learning section (prototype-aligned) if product agrees calendar is core learning loop.

### P3 — Keep hidden (flags)

- Flashcards nav + screens
- Analytique student dashboard
- Creative Studio (Word/PPT/Excel)
- Todo / Espace collaboratif
- Demo-on-load chat conversations

---

## 9. NEVER import — explicit denylist

Do **not** copy strings, constants, fixtures, or literals from prototype files into the live app.

### People & identity

- `Camille Durand`, initials `CD`, `L3 Sciences cognitives`
- Any fabricated student name, programme, or avatar initials

### Courses & subjects (fabricated four)

- `Contrôle de gestion` / `cdg`
- `Finance d'entreprise` / `finance`
- `Marketing stratégique` / `mktg`
- `Comptabilité générale` / `compta`
- Prototype graph subjects: `Microéco`, `Droit` (as fake enrolled courses)

### Mastery & KPI placeholders

- Sidebar **68%** mastery; Hub ring **71%**; any default % when `no_data_yet`
- KPI literals: **74%** rappel libre, **2j** deadline, **28** notions, **Flow** engagement
- Subject card percentages from `COURSES_V2`, `SV_COURSES`, `GNODES` (38%, 55%, 82%, etc.)
- Calendar **avgScore** and per-event `score: 85` etc.

### Concepts & notions (business-school fixture set)

Including but not limited to: Seuil de rentabilité, Coûts fixes/variables, Écarts sur coûts standards, Structure financière, Matrice BCG, Bilan fonctionnel, VAN/TRI, Élasticité prix, Segment marketing, etc. **as pre-populated student knowledge**

### Revision & calendar fabrications

- Entire `UPCOMING_REVISIONS` (13 items), `CAL_EVENTS` (46 items), `TIMELINE_DATA`, per-course `revisions` in `SubjectsView`
- Strings: `4 flashcards ce soir · 21:00`, `Micro-révision 21h`, `Quiz J+2`, `Dans 3j`, `Dans 5j`
- Interleave session copy: "Seuil de rentabilité + Élasticité prix", tags `Compta` / `Micro`

### Priorities & notifications

- `PRIORITIES` array (écarts, seuil, coûts fixes/variables)
- Hub reminders: quiz Contrôle de gestion, micro-révision 21h00, +12% Finance
- Weekly goals: quiz 4/6, révisions 8/12, +12% en Finance

### Chat & editor demo content

- All `demoQ` / `SUGGESTIONS` / template body text used as **initial** UI state
- `hasDemo: true` on-load conversation pattern for Eric sessions
- Editor document: "Charge cognitive et apprentissage profond" mémoire, Camille Durand byline
- `KapsulSuggestion` texts (figure page 4, split paragraph)
- Chat history `CHAT_HISTORY` (Charge cognitive, Seuil de rentabilité, etc.)

### Code patterns (do not port)

- `window.StudentSidebar`, `window.Hub`, etc.
- `window.UPCOMING_REVISIONS` / `SUBJ_META` / `REV_TYPE` globals
- Script-tag React bootstrapping from `index.html`
- Entire component files as copy-paste into `src/`

---

## 10. Confirmation

| Check | Status |
|-------|--------|
| Prototype code ported to live app | **No** |
| Database rows seeded | **No** |
| Fixture/demo data created | **No** |
| `STUDENT_SIDEBAR_FLAGS` or seeds modified | **No** |
| New API endpoints invented in this pass | **No** |

This document is **report-only**. Implementation awaits approval.

---

## Appendix — Prototype file inventory

| File | Role |
|------|------|
| `StudentSidebar.jsx` | IA + mastery strip + footer |
| `Hub.jsx` | Learning cockpit layout |
| `SubjectsView.jsx` | Master/detail matières |
| `ChatPanel.jsx` | Modes + templates + composer |
| `EditorPanel.jsx` | Split-screen document + suggestions |
| `CalendarView.jsx` | Full calendar screen |
| `CalendarPopover.jsx` | Hub toolbar popover + shared revision fixtures |
| `CognitiveGraph.jsx` | Force-directed mind map |
| `primitives.jsx` | Design tokens / components |
| `index.html` / `index v3.html` | Bundled interactive prototypes |
| `README.md` | Kit description |
| `*.d.ts` | Type stubs only |
