# Kapsul Analytics 3-Way Gap Audit — 2026-07-20

**Scope:** READ-ONLY diagnostic. Inputs: Doc 1 (`Kapsul_Documentation_Technique_Analytics_CTO.docx`), Doc 2 (`Cahier_technique_Dashboard_pedagogique_Kapsul 1.docx`), admin design kit (`/Users/suvijay/Downloads/ui_kits 5/admin/`), codebase (`src/kapsul/`, `server.py`, `supabase/migrations/`).

---

## Executive summary (≤400 words)

**Doc 1 backend spec implemented: ~18%** (weighted: 7 engines + 16-table model + LearningEvent contract + canonical event vocabulary). Partial implementations exist for mastery (EMA, not spec formula), cognitive load (different contributors), memory (SM-2/heuristic intervals, not J+2/J+7/J+30 + parallel items), and help-response (rule-based next action, not before/after/next-task engine). Transfer, metacognition, and self-regulation engines are **missing**. None of Doc 1 §10 table names exist verbatim; closest analogues cover ~4/16 tables partially.

**Doc 2 pedagogical spec covered by design kit: ~72%**. `ViewsPedagogie.jsx`, `ProfilApprenant.jsx`, and `primitives.jsx` implement §6.4 status labels, §6.5 seven-field recommendation cards, and §6.2 cohort doctrine. Gaps: operational views use stigmatizing language (“Critique”, student ranking sidebars); `ViewsProfesseurs.jsx` / `ProfWorkspace.jsx` are orphan routes; no governance/AI Act documentation surfaces.

**Design wireable to real endpoints today: ~6%**. Only `LearningPulse.jsx` (`/api/v1/admin/learning-pulse`, heatmap, top docs) connects to live APIs. The 22-item admin kit is **100% demo-seeded**. Existing professor surfaces (`ProfessorClasses.jsx`, `ProfessorAnalytics.jsx`) reuse design-kit placeholder arrays, not analytics engines.

**Top 5 P0 gaps blocking a teacher-facing pilot**

| # | Gap | Severity |
|---|-----|----------|
| 1 | Canonical `LearningEvent` + `eventType` taxonomy + idempotency (Doc 1 §5) | P0 |
| 2 | Doc 2 §6.4 status labels + §6.5 seven-field teacher recommendation cards in **code** | P0 |
| 3 | Snapshot tables (`retention_snapshots`, `analytics_explanations`, `recommendation_outcomes`) | P0 |
| 4 | Teacher cohort view without nominative ranking (Doc 2 §6.2) — **greenfield UI + APIs** | P0 |
| 5 | Regulatory governance artifacts (risk register, AIPD, retention policy, human-validation journal) | P0 |

**Top 3 regulatory / anti-pattern risks**

| # | Risk | Location |
|---|------|----------|
| 1 | `frustration_score` / rage clicks used as psychometric proxies | `cognitive_engine.py:207-209`, `server.py:1099-1101` |
| 2 | Forbidden vocabulary in production UI (“Faible”, “Liens faibles”, “notion faible”) | `primitives.jsx:340`, `KnowledgeMap.jsx:21`, `SubjectDetailPanel.jsx:433` |
| 3 | Unauthenticated admin panel + no professor role gate on analytics APIs | `AdminPanel.jsx:76`, `App.jsx:54-57`, `server.py:5907+` |

**8-week ship verdict:** **CONDITIONAL NO** — Doc 1 Week 1 foundation (event taxonomy, task metadata, idempotency) is incomplete; Week 5–6 dashboard cannot be fed by current engines. A **scoped pilot** (design port of `ViewsPedagogie` + `ProfilApprenant` on existing mastery/weakness data + regulatory hardening) is feasible in 8 weeks; full Doc 1 loop is not.

---

## Section 1 — Spec → Code (engines)

| Item | Doc 1 spec | Doc 2 spec | Design provides | Code provides | Gap severity | Effort |
|------|------------|------------|-----------------|---------------|--------------|--------|
| **ENGINE 1 — Mastery** | `masteryEvidenceWeight = difficultyWeight × independenceWeight × recencyWeight`; `independenceWeight` ↓ as `guidanceLevel` ↑; relation mastery only when relation mobilised | Maîtrise dimension; no ranking | Heatmap mastery % (`HeatmapAlerts.jsx`); competence cards (`ViewsPedagogie.jsx`) | **Partial:** EMA on classification targets `learning_engine.py:1085-1184`; relation delta heuristic `learning_engine.py:1205-1248`; **no** difficulty/independence/recency weights; **no** `guidanceLevel` on events | **P1** (formula mismatch) | L |
| **ENGINE 2 — Cognitive load** | `0.35×intrinsic + 0.25×errorAndHesitation + 0.20×selfReportedEffort + 0.10×abnormalTime + 0.10×helpSeeking` | Charge cognitive dimension | Contributor breakdown absent in design MVP charts | **Partial / exists but different:** CLT uses intrinsic/extraneous/germane + error/time/message heuristics `cognitive_engine.py:32-65`; weights 0.35/0.25/0.20 on different contributors; **no** `selfReportedEffort` input; stores `cognitive_load_log` not snapshots | **P1** | M |
| **ENGINE 3 — Memory / retention** | J+2, J+7, J+30; parallel items; immediate + delayed performance; interval adapt | Rétention dimension; delayed measurement required | Retention % on competence cards; revision views | **Partial:** `_schedule_review` uses 1d/3d heuristic `learning_engine.py:987-1001`; SM-2 in `server.py:6512-6533`; `scheduled_reviews` table; **no** J+2/7/30 policy; **no** parallel items; **no** `retention_snapshots` | **P0** (Doc 2 §7.3) | L |
| **ENGINE 4 — Transfer** | `transferScore = adjustedNovelPerformance / trainedPerformance`; distance enum | Transfert dimension | Transfer % on `ViewsPedagogie.jsx` competence cards | **Missing:** `server.py:6316-6318` returns empty competencies stub | **P0** | XL |
| **ENGINE 5 — Help-response** | Pre/post/next autonomy; guidance 0–5; productive vs substitution | Réponse à l'aide dimension | Not in six MVP charts | **Partial:** `recommendation_engine.py` next-action rules; **no** before/after/next-task series; **no** guidance level 0–5 capture | **P0** | L |
| **ENGINE 6 — Metacognition** | `calibrationGap = confidence − realizedPerformance` | Métacognition dimension | Calibration bars in `ProfilApprenant.jsx` | **Missing engine:** fields exist on P1 contract `learning_event_models.py:49-50` but **not consumed**; chat intervention label only `cognitive_engine.py:238-239` | **P1** | M |
| **ENGINE 7 — Self-regulation** | 4-phase profile; **never** click count / LMS duration alone | Autorégulation dimension | Strategy section in `ProfilApprenant.jsx` (demo) | **Missing engine**; **anti-pattern:** `session_duration_s`, `messages_in_session`, rage clicks feed load/engagement `cognitive_engine.py:45-56,207-209` | **P0** (Doc 2 §7.3) | L |

### Engine detail — code citations

**Mastery module:** `learning_engine.py` (EMA), `orchestrator.py` (reads `concept_mastery`). Formula at `learning_engine.py:1108-1126` uses `CLASSIFICATION_TARGETS` + uncertainty-weighted EMA — **not** Doc 1 weighted evidence formula.

**Cognitive load module:** `cognitive_engine.py:13-93` (`CognitiveLoadMonitor.compute`). Contributor mapping:

| Spec contributor | Code signal | Match |
|----------------|-------------|-------|
| intrinsicLoad | `concept_difficulty * 1.2` | Partial |
| errorAndHesitationLoad | `error_penalty` + response time | Partial |
| selfReportedEffort | — | **Missing** |
| abnormalTimeLoad | `time_fatigue` from session duration | Exists but different semantics |
| helpSeekingLoad | — | **Missing** (hints counted on events, not in CL formula) |

**Memory:** `learning_engine.py:987-1001` schedules +1/+3 days, not J+2/J+7/J+30.

**Relation mastery gate:** `learning_engine.py:1217-1225` requires `learning_event_id` but does **not** verify relation mobilisation in task metadata.

**Guidance level:** Not in `learning_event_models.py` or migrations — **missing**.

---

## Section 2 — Spec → Code (data model)

Doc 1 §10 tables vs migrations:

| Table (Doc 1) | Migration / analogue | Spec fields match? | Missing spec fields | Extra fields | Status |
|---------------|---------------------|-------------------|---------------------|--------------|--------|
| `learning_events` | `v2_learning_signals.sql:4-15` + `p1_learning_events_contract.sql` | **Partial** | `event_id` (uses UUID `id`), `schemaVersion`, `taskId`, `eventType`, `guidanceLevel`, `attemptNumber`, `occurredAt`, `ingestedAt`, `idempotencyKey` | `concept_id`, `concept_name`, `correct`, `misconception`, `classification`, `turn_id` | **Partial** |
| `task_metadata` | — | — | All | — | **Missing** |
| `mastery_states` | `concept_mastery` `v2_phase3.sql:38+`; `relation_mastery` `v2_learning_signals.sql:29` | **Partial** | Historical snapshots, `confidence` per spec, `metricVersion` | `uncertainty`, `event_count`, legacy dimension cols | **Partial** |
| `cognitive_load_snapshots` | `cognitive_load_log` `v2_phase2.sql:6` | **Partial** | `diagnosis`, snapshot versioning | `agent_mode`, raw behavioural cols | **Partial** |
| `memory_schedule` | `scheduled_reviews` `v2_learning_signals.sql:17` | **Partial** | `priority`, `status`, J+2/7/30 policy | `review_type`, `source` (p9) | **Partial** |
| `retention_snapshots` | — | — | All | — | **Missing** |
| `transfer_attempts` | — | — | All | — | **Missing** |
| `help_interactions` | — | — | All | — | **Missing** |
| `metacognition_snapshots` | — | — | All | — | **Missing** |
| `self_regulation_snapshots` | — | — | All | — | **Missing** |
| `feedback_interactions` | — | — | All | — | **Missing** |
| `orchestration_decisions` | `action_recommendations` `p8_action_recommendations.sql:6` | **Partial** | `previous_state`, `rule_version`, full audit | `turn_id`, `generated_by` | **Partial** |
| `recommendation_outcomes` | — | — | All | — | **Missing** |
| `analytics_explanations` | — | — | All | — | **Missing** |
| `users` / students | `kapsul_users` (app code, no migration in repo) | **Partial** | Pseudonymisation separation | `password_hash`, `institution` | **Partial** |

**Additional analytics tables in code but not Doc 1 §10:** `engagement_signals`, `zpd_calibration`, `student_cognitive_profile`, `concept_weakness_evidence`, `weakness_turn_signals`, `agent_interactions`, `concept_reviews`.

**Referenced but unmigrated:** `question_log` (`server.py:5880+`).

---

## Section 3 — Spec → Code (LearningEvent contract)

### Field mapping (Doc 1 §5.1 vs current)

| Doc 1 field | Code / DB | Status |
|-------------|-----------|--------|
| `eventId` | `learning_events.id` (UUID) | **Equivalent, different name** |
| `schemaVersion` | — | **Missing** |
| `userId` | `user_id` | **Exists** |
| `sessionId` | `session_id` | **Exists** (nullable) |
| `courseId` | `course_id` (p1) | **Exists** |
| `taskId` | — | **Missing** |
| `targetType` | `target_type` (p1) | **Exists** |
| `targetId` | `target_id` (p1) | **Exists** |
| `activityType` | `activity_type` | **Exists** (different enum) |
| `eventType` | — (uses `activity_type` + `classification`) | **Missing as first-class field** |
| `difficulty` | `difficulty` | **Exists** |
| `score` | `score` (p1) | **Exists** |
| `timeSpentSec` | `time_spent_sec` | **Exists** |
| `attemptNumber` | `attempts` | **Equivalent name** |
| `guidanceLevel` | — | **Missing** |
| `selfReportedConfidence` | `self_reported_confidence` | **Exists** (schema only; rarely populated) |
| `selfReportedEffort` | `self_reported_difficulty` | **Partial** (difficulty not effort 1–7) |
| `occurredAt` | `created_at` only | **Partial** (no client/server split) |
| `ingestedAt` | — | **Missing** |
| `idempotencyKey` | — | **Missing** — duplicates possible |

**Idempotency:** `learning_event_store.py:10-37` — plain insert, no dedup.

**Dual pipelines:** P1 dumb insert (`POST /api/learning-events`) vs legacy mastery path (`POST /api/v1/learning-events` → `record_learning_event`).

### Event families (Doc 1 Table 8 / §5.2)

| Event type | Emitted? | File:line if YES |
|------------|----------|------------------|
| `activity_started` | **NO** | — |
| `activity_completed` | **NO** | — |
| `mode_changed` | **YES** (campaign telemetry only) | `CampaignPage.jsx:1911` |
| `activity_abandoned` | **NO** | — |
| `answer_submitted` | **NO** | — |
| `answer_revised` | **NO** | — |
| `justification_submitted` | **NO** | — |
| `hint_requested` | **NO** | — |
| `help_requested` | **NO** | — |
| `solution_opened` | **NO** | — |
| `confidence_reported` | **NO** | — |
| `effort_reported` | **NO** | — |
| `clarity_reported` | **NO** | — |
| `feedback_displayed` | **NO** | — |
| `feedback_opened` | **NO** | — |
| `feedback_applied` | **NO** | — |
| `free_recall_completed` | **NO** | — |
| `flashcard_reviewed` | **NO** | — |
| `strategy_planned` | **NO** | — |
| `strategy_changed` | **NO** | — |
| `reflection_submitted` | **NO** | — |
| `session_scheduled` | **NO** | — |
| `session_rescheduled` | **NO** | — |
| `session_started` | **NO** | — |
| `session_completed` | **NO** | — |
| `recommendation_displayed` | **NO** | — |
| `recommendation_accepted` | **NO** | — |
| `recommendation_rejected` | **NO** | — |
| `recommendation_completed` | **NO** | — |

**Closest analogues:** `activity_type` values in `learning_event_models.py:10-20`; internal buckets in `recommendation_engine.py:43-50`; `flashcard_session_completed` as synthetic type `server.py:3013`; campaign `event_type` strings in `CampaignPage.jsx`.

---

## Section 4 — Spec → Design → Code (six priority charts)

| # | Spec requires | Design provides | Code provides | Gap |
|---|---------------|-----------------|---------------|-----|
| **1 Progression on comparable tasks** | Time-series on comparable attempts; task metadata required | `ActivityLineChart` multi-series (`ActivityCharts.jsx`) — demo sessions, not progression | No progression snapshot API; `learning_events` lacks `taskId` / comparability | **Entire engine + endpoint + design rewire** |
| **2 Concept/relation mastery graph** | Heatmap/graph from `mastery_states` | `HeatmapModule` (`HeatmapAlerts.jsx`); competence cards | `concept_mastery`, `relation_mastery` populated; student Hub/KnowledgeMap only | **Backend read API for teacher + port heatmap** |
| **3 Retention curve + review scheduling** | Forgetting curve linked to `memory_schedule` | Revision views (`ViewsApprentissage.jsx`); retention % on pedagogie cards | `scheduled_reviews` + SM-2; no delayed scores | **Retention engine + chart component + API** |
| **4 Cognitive load + contributors** | 5-contributor breakdown 0–100 | No contributor chart in kit | `cognitive_load_log` stores 3 loads; student `CognitiveLoadMeter` — no breakdown | **Engine alignment + new chart + API** |
| **5 Help-response before/after/next** | Three-point mediation series | Not present | Rule engine only | **New engine + chart** |
| **6 Recommendation-effectiveness funnel** | Display → accept → complete → outcome | `FunnelChart` (`ActivityCharts.jsx`) — generic funnel demo | `action_recommendations` logs shown/selected; no outcome table | **Outcome tracking + funnel data** |

---

## Section 5 — Design → Code (admin views)

### Auth & routing baseline

| Check | Result |
|-------|--------|
| Professor/admin authenticated routes | **Partial:** hash routing `App.jsx:165-168`; roles `student` / `professor` / `admin` from `auth.py:91`, `AuthContext.jsx:37` |
| Admin design kit integrated | **NO** — kit is external reference only |
| Admin panel | `#admin` → `AdminPanel.jsx:54-57` — **no auth** (`AdminPanel.jsx:76`) |
| Professor analytics | `ProfessorAnalytics.jsx` → stub/dashboard with seed data |
| Live admin APIs | `server.py:4631-4687` — KPIs, heatmap, students (X-Admin-Key) |
| Row-level security | Service-role only on analytics tables; **no teacher-scoped RLS** |

**Verdict:** Admin design kit is **greenfield** for production shell. Closest live surface: `LearningPulse.jsx` (institutional KPIs, not pedagogical dashboard).

### Per design file

| Design file | Sidebar section | Demo data arrays | Actions (onClick) | Code equivalent | Real data source | Effort |
|-------------|-------------------|------------------|-------------------|-----------------|------------------|--------|
| `AdminSidebar.jsx` | Nav root | Static "Marie Aubert" | `setActiveView` | **MISSING** | — | S |
| `Header.jsx` | Global | `PAGE_META`, filter options | Filter onChange | **MISSING** | — | S |
| `primitives.jsx` | Shared | `PEDAGO_STATUS`, `ICON_PATHS` | Button handlers | Partial (`src/kapsul/primitives.jsx` — student, different badges) | — | S |
| `Dashboard.jsx` | PILOTAGE › overview | Composes child demos | `onCreateRule` | **MISSING** | Partial KPIs via `LearningPulse` | L |
| `KPISection.jsx` | overview | `KPI_DATA` (284 users, 12 480 IA…) | Hover only | **MISSING** | `/api/v1/admin/learning-pulse` (different KPIs) | M |
| `ActivityCharts.jsx` | overview | `DAYS`, `SERIES`, `DONUT_SEGS`, `FUNNEL_STEPS` | None | **MISSING** | Endpoint would need to be built | L |
| `HeatmapAlerts.jsx` | overview | `NOTIONS`, `GROUPS`, `HEAT_DATA`, `ALERTS` | `onCreateRule` partial | **MISSING** | `/api/v1/admin/activity/heatmap` (activity not mastery) | L |
| `AgentsModule.jsx` | overview, ai-courses | `COURSES`, insight card 58%/7% | `onActivateRule` | **MISSING** | Agent mode aggregates — not built | M |
| `AIControlModule.jsx` | overview, ai-control | `RULES`, `AGENTS` | RuleModal, `onCreateRule` | **MISSING** | — | L |
| `ViewsPilotage.jsx` | alerts, reports | `ALL_ALERTS`, `REPORT_TEMPLATES` | Filters; stubs | **MISSING** | — | L |
| `ViewsPedagogie.jsx` | pedagogie | `COMPETENCES`, `RECOS`, `QUALITE` | Reco accept/modify/refuse | **MISSING** | Weakness + mastery APIs partial | XL |
| `ProfilApprenant.jsx` | users modal | `STUDENT_PROFILES` | Modal, contestability | **MISSING** | `/api/v1/learning-state` partial | XL |
| `ViewsApprenants.jsx` | users, classes, groups | `USERS`, `CLASSES_DATA`, `GROUPS_DATA` | Profil modal | Partial seed: `ProfessorClasses.jsx:7-17` | Admin students API | L |
| `ViewsApprentissage.jsx` | progress, revisions, evals | `NOTIONS_PROG`, `LATE`, `EVALS` | Stubs | **MISSING** | `scheduled_reviews` partial | L |
| `ViewsIA.jsx` | ai-activity, ai-rules | `IA_BY_CLASS`, `GLOBAL_AGENTS` | `onCreateRule` | **MISSING** | Campaign/mode telemetry partial | L |
| `ViewsContenus.jsx` | docs, resources, supports | `DOCS_DATA`, `RESSOURCES`, `SUPPORTS` | Stubs | Partial `AdminLibrary` | Library ingest APIs | M |
| `ViewsAdministration.jsx` | roles, integrations, params | `ROLES`, `PERM_MATRIX`, `INTEGRATIONS` | Stubs | **MISSING** | — | L |
| `ViewsProfesseurs.jsx` | **ORPHAN** | `PROFS`, `HEATMAP_PROFS` | `onStudio` | Partial professor tools | — | L |
| `ProfWorkspace.jsx` | **ORPHAN** prof-studio | `AI_CONVERSATIONS`, `DOC_SECTIONS_INIT` | Mode tabs | Partial `ProfessorStudio.jsx` | Chat API | M |
| `README.md` | Doctrine | §6.2–§6.5 notes | — | Not in repo | — | — |

---

## Section 6 — Doc 2 regulatory requirements

### §6.4 Status labels

| Status | Code | Design | Verdict |
|--------|------|--------|---------|
| Maîtrisé et maintenu | **MISSING** | `primitives.jsx:158-159`, `ViewsPedagogie.jsx` | Design only |
| En consolidation | **MISSING** | Design | Design only |
| À étayer | **MISSING** | Design | Design only |
| À observer davantage | **MISSING** | Design | Design only |
| Données insuffisantes | **Partial** — "Pas assez de données" student copy | Design | **P0** — not in code as §6.4 enum |

### §12.3 Forbidden vocabulary (grep)

| Term | Hits (compliance risk) | Notes |
|------|------------------------|-------|
| slow learner / fast learner | `docs/CHAT_WEAKNESS_DETECTION_DESIGN.md:434` (design doc only) | Clean in app UI |
| faible | **Multiple** — `primitives.jsx:340` (priority label), `KnowledgeMap.jsx:21,244`, `SubjectDetailPanel.jsx:433`, `LearningPulse.jsx:347`, `WeaknessConceptsPanel.jsx:6` | **P0** — Doc 2 forbids "Faible" for learners |
| non motivé / unmotivated | None in app | Clean |
| potentiel (student sense) | `ChatTemplates.jsx:1499` "plage d'activité" OK; `coursePreviews.js:177` marketing hedge context | Low risk |
| dépendant | Quiz option text only (`ChatTemplates.jsx:1360`) | Low |
| gifted / doué | None | Clean |
| stress / frustration / humeur | **Multiple** — `cognitive_engine.py` frustration zone; `CampaignPage.jsx:3636` marketing; onboarding "sans stress" | **P0** for analytics labels; marketing exempt |

### §7.3 Non-calculation rules

| Rule | Status | Evidence |
|------|--------|----------|
| Trend < 3 comparable observations | **Anti-pattern risk** | Mastery EMA updates on single events `learning_engine.py:1128`; no min-N gate for trends |
| Retention without delayed measurement | **Violation** | Default `recall_rate: 0.74` when empty `learning_engine.py:31`; schedules without delayed verify |
| Transfer on identical tasks | **Clean** (not computed) | Transfer engine missing |
| Idle time counted as work | **Anti-pattern** | `session_duration_s` in CL `cognitive_engine.py:54-55`; campaign session span `server.py:7607-7630` |
| Cross-group without calibration | **Anti-pattern risk** | `ProfessorClasses.jsx` group progress without difficulty calibration |
| Recommendations from suspect data | **Partial** | Mastery display gate `DISPLAY_MIN_MASTERY_EVENTS=11`; no contradiction check |

### §9 AI Act + GDPR (Table 25)

| Requirement | Status |
|-------------|--------|
| Registre des risques | **MISSING** |
| Data governance documentation | **MISSING** |
| Technical documentation (models, limits) | **PARTIAL** — scattered docs, no unified register |
| Journalisation (recommendations + human validation) | **PARTIAL** — `action_recommendations`; no teacher accept/modify/reject persistence |
| Transparency (accessible explanations) | **PARTIAL** — `GuidedActionCard` rationale; not teacher 7-field |
| Human supervision (accept/modify/reject) | **PARTIAL** — design only; student-side card has no teacher gate |
| Accuracy + robustness (tests, drift) | **PARTIAL** — unit tests on recommendation engine; no drift detection |
| Cybersecurity | **PARTIAL** — TLS assumed; admin panel unauthenticated |

### §9.4 Red lines

| Red line | Status |
|----------|--------|
| Biometric emotion recognition | **Clean** — 0 implementation hits |
| Personality/psychology scoring | **Clean** in code |
| Fully automated decision without override | **At-risk** — orchestrator auto-suggests mode; no teacher gate on cohort actions |
| Public student ranking | **At-risk** — `LearningPulse.jsx:386` ranks documents; `ProfessorClasses.jsx` lists students with progress; `ProgressionView` design ranks students |
| Indefinite retention policy | **At-risk** — no per-family retention in migrations |
| Definitive failure prediction | **Clean** — `dropout_risk` in schema but not surfaced as binary will-fail |

### §6.5 Recommendation card (7 fields)

| Field | Design (`ViewsPedagogie` / `ProfilApprenant`) | Code (`recommendation_engine` / `GuidedActionCard`) |
|-------|-----------------------------------------------|------------------------------------------------------|
| 1 Constat | **Exists** (`interpretation` / `constat`) | **Partial** — `rationale_text` only |
| 2 Éléments utilisés | **Exists** (`elements`) | **Missing** |
| 3 Confiance | **Exists** | **Missing** |
| 4 Autre explication | **Exists** (`alternative`) | **Missing** |
| 5 Action suggérée | **Exists** | **Exists** — `recommended_action`, `action_label` |
| 6 Objectif | **Exists** (`objectif`) | **Missing** |
| 7 Date réévaluation | **Exists** (`reeval`) | **Missing** |

Code enforces 7 **different** fields: `recommended_action`, `reason_code`, `estimated_time_minutes`, `rationale_text`, `why_text`, `prompt_text`, `action_label` (`tests/test_recommend_next_action.py:36-45`).

---

## Section 7 — 11-dimension measurement referential (Doc 2 §3)

| Dimension | Measurement code | Storage code | Viz design | Viz code | Dashboard-ready |
|-----------|------------------|--------------|------------|----------|-----------------|
| 1 Niveau initial | NO | NO | Partial (`ViewsPedagogie` baseline) | NO | NO |
| 2 Progression | PARTIAL (EMA delta) | PARTIAL (`concept_mastery`) | YES | NO | NO |
| 3 Maîtrise | YES | YES | YES | PARTIAL (student Hub) | PARTIAL |
| 4 Rétention | PARTIAL (schedule only) | PARTIAL | YES | NO | NO |
| 5 Transfert | NO | NO | YES | NO | NO |
| 6 Réponse à l'aide | PARTIAL | NO | Partial | NO | NO |
| 7 Charge cognitive | PARTIAL | YES (`cognitive_load_log`) | NO | PARTIAL (student meter) | NO |
| 8 Métacognition | NO | PARTIAL (fields unused) | YES | NO | NO |
| 9 Autorégulation | NO | NO | YES | NO | NO |
| 10 Utilisation feedback | NO | NO | Partial | NO | NO |
| 11 Recherche d'aide | PARTIAL (`hints_requested`) | PARTIAL | NO | NO | NO |

---

## Section 8 — Teacher role + access model

| Check | Finding |
|-------|---------|
| Role concept | **YES** — `kapsul_users.role`; default `student` `auth.py:91` |
| Supported values | `student`, `professor`, `admin` (UI routing `App.jsx:165-168`) |
| Routes gated on non-student | Professor: `studio`, `classes`, `analytics`, `radar`, tools; Admin: `pulse`, `license`, `store`, `apikeys`, `rag` |
| RLS by role | **NO** — service_role policies only on analytics tables |
| Teacher sees individual student data | **Partial** — admin API can list students; no cohort pedagogical API; professor endpoints weakly authenticated |
| Teacher cohort without ranking | **MISSING** — Doc 2 §6.2 requires this; closest is seeded `ProfessorClasses.jsx` |

**Verdict:** Teacher/admin **UI shell exists**; pedagogical analytics layer is **greenfield**.

---

## Section 9 — Anti-seeding verification

Searched entire repo for design-kit demo strings.

| Seed string | Hits | Severity |
|-------------|------|----------|
| Thomas Lebrun | `ProfessorClasses.jsx:15`, design reference folders | **Medium** — production professor UI |
| Lucas Bernard | `ProfessorClasses.jsx:17`, design folders | **Medium** |
| Camille Durand | `seedData.js:6`, demo/student design files | **Low** — demo mode only |
| Marie Aubert / Charlotte Petit | Design kit only | **Clean** in `src/kapsul/` |
| L3 Sciences Cognitives / Statistiques L3 / Charge cognitive CM3 | `ProfessorClasses.jsx:7+`, professor design files | **Medium** |
| 284 active / 12 480 / 12.5k / +12 pts / +18% / 58% Explication / 62% des étudiants | `CampaignPage.jsx:3156` (`12 480`); professor design refs | **Low–Medium** |
| Charge intrinsèque / Effet de génération / Courbe de l'oubli / Évaluation dynamique | `ChatTemplates.jsx`, `professor-data.js` (pedagogical concepts, not admin KPIs) | **Low** — domain terms |
| KPI_DATA, HEAT_DATA, ALERTS, RULES, etc. | Design kit only | **Clean** in production `src/` |

**Baseline:** Admin kit arrays **not copy-pasted** into `src/kapsul/admin/` (except institutional overlap in `ProfessorClasses.jsx` and campaign marketing numbers). **ProfessorClasses.jsx is a seeding leak** relative to anti-seeding policy.

---

## Section 10 — Contradictions + ambiguities

| Topic | Doc 1 | Doc 2 | Resolution needed |
|-------|-------|-------|-------------------|
| Engine formulas | Explicit weighted formulas §6 | Qualitative dimensions §3.1 | Doc 1 wins for implementation; Doc 2 for interpretation copy |
| Event vocabulary | `eventType` + `activityType` | Minimal pedagogical event §7.1 | Align on Doc 1 envelope; map Doc 2 fields into it |
| Rules vs ML | Rules first, calibrate later §2.3 | ML only after construct stability §8.1 | **Doc 2 stricter** — follow Doc 2 gates |
| Roadmap | 8-week linear (Week 1 events → Week 6 dashboard) | MVP 1–4 gates (mastery before ML personalization) | Doc 1 timeline optimistic; Doc 2 MVP 1 aligns with Weeks 1–6 if scope cut |
| Dashboard scope | 6 technical charts §15.1 | 5 cohort blocks §6.2 (competence, collective needs, evolution, data quality, action plan) | **Different scope** — design kit follows Doc 2; Doc 1 charts are backend contracts to feed Doc 2 blocks |
| Cognitive load model | 5 contributors incl. self-report | Expertise-aware worked examples §2.4 | Reconcile germane vs selfReportedEffort |
| Status colors | Not specified | Never permanent red §6.4 | Design kit uses amber/grey; **ProgressionView** uses red "Critique" — violates Doc 2 |

---

## Recommended build sequence (8 weeks + V1)

Reconciled with existing assets. Design files to port noted.

| Week | Focus | Justification |
|------|-------|---------------|
| **1** | LearningEvent v2 migration: `eventType`, `schemaVersion`, `idempotencyKey`, `guidanceLevel`, `taskId`, `occurredAt`/`ingestedAt`; emit 10 highest-value events from chat/calendar | Doc 1 Week 1 + dependency order §15.2 |
| **2** | `task_metadata` table + P1 collector idempotency; ban duplicate inserts; document processingTraceId | Unblocks comparability |
| **3** | Align cognitive load formula OR document approved deviation; populate `selfReportedEffort`; snapshot writer | Chart 4 prerequisite |
| **4** | Retention policy J+2/J+7/J+30 + `retention_snapshots`; parallel item IDs | Doc 2 MVP 2 + P0 |
| **5** | Port `ViewsPedagogie.jsx` + `primitives.jsx` PedagoStatusBadge; wire to mastery/weakness APIs; remove seed from `ProfessorClasses.jsx` | Teacher pilot UI |
| **6** | Port `ProfilApprenant.jsx` modal; 7-field recommendation API extending `recommendation_engine`; teacher accept/modify/reject persistence | Doc 2 §6.5 P0 |
| **7** | Charts 1–3 endpoints + port `HeatmapAlerts` / retention curve component | Six-chart MVP half |
| **8** | Security: auth-gate `#admin`, professor role checks, forbidden vocab sweep, risk register draft | Regulatory gate |
| **V1 (9–12)** | Transfer + help-response engines; charts 5–6; `analytics_explanations`; `ViewsPilotage` alerts queue | Doc 1 V1 relational |
| **V2** | Statistical calibration | Doc 1 V2 / Doc 2 MVP 4 |

---

## Regulatory blockers (before SKEMA pilot)

| Requirement | Status | Blocker for pilot? | Owner | Effort |
|-------------|--------|--------------------|-------|--------|
| §6.4 status labels in code | Missing | **Y** | Product + Eng | S |
| §6.5 7-field teacher recommendation | Missing in code | **Y** | Product + Eng | M |
| §12.3 vocab ban ("Faible", frustration in analytics) | Violations | **Y** | Product + Legal | S |
| §7.3 non-calculation enforcement | Partial violations | **Y** | Eng | M |
| Risk register / AIPD | Missing | **Y** | Legal + DPO | M |
| Human validation journal | Missing | **Y** | Eng | M |
| Retention/deletion policy | Missing | **Y** | Legal | M |
| Admin auth hardening | Violation | **Y** | Eng | S |
| AI Act technical documentation | Partial | **Y** | Product | L |

---

## Top 10 quick wins (<1 day each)

1. Add `idempotency_key` column + unique index on `learning_events` — unblocks dedup.
2. Rename student-facing "Faible" priority to "Priorité basse" / Doc 2-safe copy — `primitives.jsx:340`, `hub.json`.
3. Gate `#admin` behind `require_admin` or remove public hash route — `App.jsx:54-57`.
4. Export `PEDAGO_STATUS` constants from a shared module (prep for §6.4) — port from design `primitives.jsx:157-165`.
5. Log `recommendation_displayed` when `GuidedActionCard` mounts — starts funnel.
6. Remove hardcoded `Thomas Lebrun` / `Lucas Bernard` from `ProfessorClasses.jsx` — anti-seeding.
7. Add `teacher_validation` column to `action_recommendations` — accept/modify/reject stub.
8. Surface "Données insuffisantes" when `event_count < DISPLAY_MIN_MASTERY_EVENTS` in subject cards — partial §6.4.
9. Document cognitive load formula deviation in `docs/` for AI Act technical file — compliance artifact.
10. Wire `LearningPulse` document ranking copy to remove "Classement" stigmatizing language — `LearningPulse.jsx:386`.

---

## Anti-seeding baseline confirmation

- **Admin kit demo arrays:** Not present in `src/kapsul/admin/` (greenfield).
- **Named fake students in production paths:** **HIT** — `ProfessorClasses.jsx:15-17`.
- **Fake class names in production paths:** **HIT** — `ProfessorClasses.jsx:7`.
- **Campaign marketing constant `12 480`:** **HIT** — `CampaignPage.jsx:3156` (not admin dashboard).
- **Design-only paths:** `KAPSUL DESIGN FILES/`, `Downloads/ui_kits 5/admin/` — acceptable reference.

---

## Open questions (product / legal — not engineering)

1. **Retention policy per data family** — learning events vs chat vs campaign telemetry; Doc 1 §12 vs Doc 2 §9.3.
2. **Teacher role model** — single professor, department admin, or school tenant? Affects RLS design.
3. **Doc 1 vs Doc 2 on cognitive load formula** — adopt spec weights or formally waive with legal sign-off?
4. **Cohort view aggregation level** — anonymous deciles vs named drill-down only on teacher action?
5. **Which Doc 2 forbidden terms apply to domain concepts** ("charge intrinsèque" is OK; "faible" is not)?
6. **SKEMA pilot scope** — Doc 1 six charts vs Doc 2 MVP 1 cards only?
7. **Accept/modify/reject** — teacher-only or also student contestability (Doc 2 §6.3)?
8. **AIPD trigger** — does pilot population size require formal DPIA before build?

---

*Audit performed read-only. Spec sources read from `/Users/suvijay/Downloads/` docx files. No application code, migrations, or dependencies were modified.*
