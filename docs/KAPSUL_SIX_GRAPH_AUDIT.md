# Kapsul Six-Graph Status Audit

**Date:** July 4, 2026  
**Scope:** Frontend + backend + Supabase schema  
**Audience:** Internal (CEO / co-founder) — accuracy over optimism

---

## Summary ratings

| Layer | Rating |
|-------|--------|
| 1. Knowledge Graph | **PARTIAL** |
| 2. Cognitive / Mastery Graph | **PARTIAL** |
| 3. Learning Event Graph | **PARTIAL** |
| 4. Psychopedagogical Graph | **PARTIAL** |
| 5. Metacognitive Graph | **NOT BUILT** |
| 6. Career & Competency Graph | **NOT BUILT** |
| Tutor Orchestrator | **PARTIAL** |

**Legend:** **BUILT** = real data end-to-end · **PARTIAL** = some real pieces, some fake · **NOT BUILT** = stub or absent

---

## 1. Knowledge Graph

*Canonical course structure — concepts, relations, prerequisites*

| Question | Answer |
|----------|--------|
| **Postgres tables** | `concepts`, `concept_relations` (P2). Also session JSONB: `student_sessions.knowledge_map`, `sessions.knowledge_map` (LLM map, not P2) |
| **Backend** | `knowledge_graph_store.py` (`get_course_graph`, `insert_concepts`, `insert_relations`); `course_ingest.py` (`ingest_course`); `server.py` (`generate_session_knowledge_map`) |
| **API routes** | `GET /api/courses/{course_id}/knowledge-graph`, `POST /api/courses/{course_id}/ingest`, `POST /api/knowledge-graph/validate-edge`, `POST/GET /api/session/{session_id}/generate-knowledge-map`, `/knowledge-map` |
| **Live student path** | `StudentLibrary` → `loadCanonicalCourseGraph()` → `GET /api/courses/.../knowledge-graph`. Fallback: session JSONB via `getKnowledgeMap(sessionId)` |
| **Reality** | P2 tables exist, but live chat often shows per-session LLM map if P2 ingest failed. Two parallel structures, not unified. |

---

## 2. Cognitive / Mastery Graph

*Per-student overlay — what THIS student knows*

| Question | Answer |
|----------|--------|
| **Postgres tables** | `concept_mastery`, `relation_mastery`, `scheduled_reviews`, `concept_reviews` |
| **Backend** | `learning_engine.py` (`_update_concept_mastery_row`, `record_learning_event`, `compute_learning_state`, `fetch_relation_mastery`) |
| **API routes** | `POST /api/v1/learning-events`, `GET /api/v1/relation-mastery`, `GET /api/v1/learning-state`, `POST /api/session/{session_id}/concept-mastery` |
| **Live student path** | **Writes:** `StudentLibrary` → `useLibraryLearningEvents` → `POST /api/v1/learning-events`. **Reads:** `useLearningState` → `GET /api/v1/learning-state` |
| **Reality** | Mastery updates only via legacy endpoint. Every chat turn sends `correct: true`. Empty state → UI shows 71% mastery defaults. Concept IDs are text labels, not P2 UUIDs. |

---

## 3. Learning Event Graph

*Raw interaction log — answers, attempts, hints, timing*

| Question | Answer |
|----------|--------|
| **Postgres tables** | `learning_events` (+ P1 columns: `course_id`, `target_type`, `target_id`, `score`, `time_spent_sec`, `attempts`, `hints_requested`, …) |
| **Backend** | P1: `learning_event_store.py` → `insert_learning_event` (dumb insert). Legacy: `learning_engine.py` → `record_learning_event` |
| **API routes** | `POST /api/learning-events` (P1), `GET /api/learning-events`, `POST /api/v1/learning-events` (legacy) |
| **Live student path** | Live chat uses **legacy** path, not P1. P1 (`useEventTracker`) is on `ChatMvp` (not live chat) and flashcards (demo-only). |
| **Reality** | Events are logged on live chat. P1 contract never updates mastery. Rich fields (score, timing) mostly unused in UI. |

---

## 4. Psychopedagogical Graph

*Cognitive load, confusion, frustration, boredom, focus*

| Question | Answer |
|----------|--------|
| **Postgres tables** | `cognitive_load_log`, `engagement_signals`, `zpd_calibration`, `student_cognitive_profile` |
| **Backend** | `cognitive_engine.py` → `CognitiveDecisionEngine.decide`; `server.py` → `_log_v2_cognitive` |
| **API routes** | Writes on `POST /api/chat/{session_id}` and `POST /api/v1/student/chat` only. `POST /api/zpd/update` (campaign demo only). Reads via `GET /api/v1/learning-state` |
| **Live student path** | Live chat: `POST /api/library/chat/{session_id}` — **no cognitive engine, no logging**. Dashboard reads inferred load (often defaults). |
| **Reality** | Engine + tables exist. Live library chat never writes them. Students usually see default “Modérée” / 50% load bar. |

---

## 5. Metacognitive Graph

*Personal insights, recurring errors, goals, self-reflection memory*

| Question | Answer |
|----------|--------|
| **Postgres tables** | **None.** Partial hooks: `agent_interactions.metacog_phase`; unused P1 fields on `learning_events` |
| **Backend** | Metacognition is a chat mode/prompt only. No insight/goal/memory store. |
| **API routes** | None |
| **Live student path** | `metacog` mode → Mistral prompt only; nothing persisted |
| **Reality** | Dashboard always shows hardcoded `MOCK_ERRORS`. No goals/reflection memory graph. |

**Rating: NOT BUILT**

---

## 6. Career & Competency Graph

*Skills, target jobs, skill gaps*

| Question | Answer |
|----------|--------|
| **Postgres tables** | **None** |
| **Backend** | `server.py` → `v1_prof_competencies()` returns `{"competencies": []}` |
| **API routes** | `GET /api/v1/professor/analytics/competencies` → empty stub |
| **Live student path** | Not called |
| **Reality** | `career_action` / `skill` types exist in models only — never wired. |

**Rating: NOT BUILT**

---

## Tutor Orchestrator

*Next-best-action decision layer*

| Question | Answer |
|----------|--------|
| **Postgres tables** | None (reads/writes graphs above) |
| **Backend** | `cognitive_engine.py` → `decide()` (mode pick); `learning_engine.py` → `compute_daily_priorities`, `get_interleaved_recommendation` |
| **API routes** | Mode override on `POST /api/chat/{session_id}`. Priorities on `GET /api/v1/learning-state` |
| **Live student path** | Live chat: `POST /api/library/chat/...` — student-selected mode only, no NBA scoring |
| **Reality** | Scoring logic exists but runs on upload-chat / campaign paths, not production library chat. |

---

## Where Learning Events stop flowing into Mastery

Two pipelines, both problematic for live use:

### Pipeline A — P1 (intended future)

`POST /api/learning-events` → `insert_learning_event()` in `learning_event_store.py`

> Explicitly: *“No mastery or orchestration logic.”*  
> Never calls `_update_concept_mastery_row()`. **Dead end.**

### Pipeline B — Legacy (what live chat uses)

`StudentLibrary` → `useLibraryLearningEvents.onChatTurn()` → `POST /api/v1/learning-events` → `record_learning_event()`

Does write `learning_events`, `concept_mastery`, `scheduled_reviews` — but **every chat turn hardcodes `correct: true`** in `src/kapsul/useLibraryLearningEvents.js`. Only quiz/flashcard handlers pass real correctness.

P1 fields (`target_id`, `score`) are ignored by mastery heuristics; only legacy `correct` boolean is used.

---

## Next-best-action logic in the repo

| Location | Role | Live student chat? |
|----------|------|-------------------|
| `cognitive_engine.py` → `decide()` | Pick tutor mode from load/ZPD/engagement | No — only `/api/chat` (upload flow) |
| `learning_engine.py` → `compute_daily_priorities()` | “Priorités du jour” | Partial — via learning-state; falls back to mocks |
| `learning_engine.py` → `get_interleaved_recommendation()` | Weakest edge → interleaved session | Partial — when data exists |
| `server.py` → `generate_suggestions()` | Editorial doc tips | Not tutoring NBA |
| `CampaignPage.jsx` → `/api/zpd/update` | ZPD calibration | Campaign/demo only |

---

## Hardcoded defaults shown to students (non-demo)

| UI value | Source |
|----------|--------|
| **71% overall mastery** | `learning_engine.py` `DEFAULTS`; `useLearningState.jsx` fallback |
| **Cognitive load “Modérée” / 50% bar** | `DEFAULTS["cognitive_load"]`; `LOAD_THEME.moderate.pct: 50` in `primitives.jsx` |
| **ZPD “Optimal”** | `DEFAULTS["zpd_state"]`; `ZPDStatus` default |
| **74% recall rate** | `DEFAULTS["recall_rate"] = 0.74` |
| **28 mastered concepts** | `DEFAULTS["mastered_concepts"] = 28` |
| **2 days to deadline** | `DEFAULTS["next_deadline_days"] = 2` |
| **7 concepts to review** | Fallback KPIs in `useLearningState.jsx` |
| **Default subject “Contrôle de gestion”** | `learning_engine.py` when no mastery rows |
| **MOCK_COURSES / MOCK_PRIORITIES / MOCK_ERRORS** | `StudentDashboard.jsx` when API empty; errors **always** mocked |
| **“Objectif : revoir 3 notions · 2 quiz”** | Static string in `StudentDashboard.jsx` |
| **Weekly goals 8/12, quiz 4/6** | Hardcoded in `StudentDashboard.jsx` |
| **Chat turn always `correct: true`** | `useLibraryLearningEvents.js` |

Demo mode uses `seedData.js` (Camille Durand, fixed subjects, 71%, etc.).

---

## What’s really happening end-to-end today

A signed-in student opens **Chat** (`StudentLibrary`), selects library documents, and talks to Mistral via **`POST /api/library/chat/{session_id}`** — plain RAG, no cognitive engine, no mode orchestration.

Each message also fires **`POST /api/v1/learning-events`** with **`correct: true`**, which nudges `concept_mastery` (+4% heuristic) using fuzzy concept names, not P2 UUIDs.

The sidebar and dashboard call **`GET /api/v1/learning-state`**. For most new users that returns **`source: "default"`** and the **71% / moderate load / optimal ZPD** placeholders because `concept_mastery` and `cognitive_load_log` are empty or sparse.

The canonical **P2 knowledge graph** loads when course ingest has been run; otherwise the UI falls back to a **per-session LLM JSON map** in `student_sessions.knowledge_map`.

**Psychopedagogical logging, ZPD updates, and Tutor Orchestrator mode switching** only run on **`/api/chat`** (upload-based `ChatMvp`, not live library chat) and the **campaign demo**.

**Metacognitive** and **Career & Competency** graphs have **no tables and no live data**.

---

## Bottom line

The codebase has scaffolding for all six graphs, but on the path students actually use only **legacy learning events → heuristic mastery** and **RAG chat** are wired. Everything else is partial, parallel, or placeholder.
