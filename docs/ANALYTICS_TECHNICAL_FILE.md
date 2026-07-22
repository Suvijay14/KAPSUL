# Kapsul Analytics — Technical File (AI Act Table 25)

**Version:** 1.0  
**Date:** 2026-07-20  
**Status:** Pilot baseline — factual record of deployed formulas and limits

---

## Mastery engine

- **Implementation:** EMA on classification targets (`learning_engine.py:1085-1184`)
- **Metric version:** `mastery-ema-1.0`
- **Deviation from Doc 1 §6.1:** Uses `masteryEvidenceWeight = difficulty × independence × recency` **not** implemented. Current: uncertainty-weighted EMA on interpretation classifications.
- **Legal note:** Doc 1 formula approved pending legal review for waiver documentation.

## Cognitive load

- **v1 (student-facing):** CLT intrinsic/extraneous/germane heuristics (`cognitive_engine.py:32-65`), version `cl-1.0`
- **v2 (teacher-facing):** Doc 1 §6.2 weighted contributors (`compute_v2`), version `cl-2.0`
- **Deviation from Doc 1 §6.2:** v1 remains for legacy student consumers; teacher APIs read v2 only.
- **Idle cap:** Max 120s counted as active time per inter-event gap — shared helper `analytics_time.active_time_between()` (version tag `active-time-cap-120s`); used in `cognitive_engine.compute_v2` and fiche dimension computers (Wave 2+)
- **Frustration/rage-click signals:** Excluded from teacher-facing metrics per Doc 2 §12.3

## Retention scheduling

- **J-intervals:** `[2, 7, 30]` days for concept-level `scheduled_reviews` (`RETENTION_INTERVALS_DAYS`)
- **Coexistence:** SM-2 micro-intervals (`server.py:6512+`) continue for flashcard deck mechanics
- **Snapshots:** `retention_snapshots` written on delayed review completion; `item_equivalent=false` until parallel items exist
- **Default recall_rate 0.74:** Removed from user-facing API paths; displays `Rétention non mesurée` when no delayed measure

## Guidance mapping

- **Version:** `guidance-mapping-0.1`
- 0 hints → level 0; 1 → 3; ≥2 → 4 (provisional)

## Status rules

- **Version:** `status-rules-1.0` (`analytics_status.py`)
- Thresholds: mastery high 0.65, low 0.45, retention J+7 min 0.65, min obs 3

### Fiche tab — 4 statuses (Victor Sheet 3)

- **Version:** `status-fiche-1.0` (`analytics_status.py::compute_fiche_statut`)
- Vocabulary: `developpe`, `intermediaire`, `a_consolider`, `donnees_insuffisantes` — distinct from Doc 2 §6.4 (5 statuses on Tableau pédagogique)
- Mapping comment in `analytics_status.py` — Fiche statuses are score/confidence-based; Doc 2 statuses remain on cohort/individual pedagogical table
- Thresholds: n < 3 or confidence < 0.5 or score missing → `donnees_insuffisantes`; score ≥ 75 and confidence ≥ 0.75 → `developpe`; score < 50 → `a_consolider`; else `intermediaire`

## Fiche pédagogique (Wave 2)

### Dimension computers

- **Module:** `analytics_fiche.py` — 11 dimensions in Victor Sheet 3 order (`ficheReadings.FICHE_DIMENSION_ORDER`)
- Each dimension writes `analytics_explanations` via `write_explanation()` with version tags:
  - `niveau-initial-1.0`, `progression-1.0`, `maitrise-1.0`, `retention-1.0`, `transfert-1.0`, `reponse-aide-1.0`, `cl-2.0`, `metacog-1.0`, `autoreg-1.0`, `productivite-1.0`, `recherche-aide-1.0`
- **Niveau initial:** prefers `assessment.completed` where `payload.baseline is True` (pretest); fallback = mean of first 3 `answer_submitted` when no baseline exists
- **Compte rendu:** `assemble_compte_rendu()` — paragraph assembler (Wave 2.6); disclaimer always appended

### Pretest baseline contract

- Emitter: `fiche_events.emit_assessment_completed_baseline()` → `assessment.completed` with `payload.baseline=true`, `payload.concept_id`, `payload.question_index`
- API: `POST /api/v1/fiche-signals/pretest` (`fiche_signals_api.py`)
- **Niveau initial filter:** only events with `payload.baseline is True` (strict) — non-baseline `assessment.completed` events are excluded when baseline pretest exists

### Configuration rules A–F

- **Module:** `analytics_configurations.py` — version `config-rules-1.0`
- Pure evaluators `evaluate_config_a` … `evaluate_config_f`; persisted in `fiche_configurations` (migration `p22_fiche_configurations.sql`)
- Reevaluation cadence: A/D +14 days from `period_end`; B/C/E/F +7 days

### Fiche API endpoints

- `GET /api/v1/admin/students/{user_id}/fiche` — orchestrated by `fiche_service.build_fiche()`; audit action `fiche_viewed`
- `POST /api/v1/admin/fiche-configurations/{id}/validate` — teacher validation (`accepted`|`modified`|`rejected`); audit action `fiche_configuration_validated`

### Non-fiche vocabulary note (Victor/legal review)

- `src/campaign/coursePreviews.js` (lines ~272, ~337) contains marketing segmentation glossary copy referencing **personnalité** / **personality** — outside Fiche pédagogique surface and admin analytics modules; flagged for Victor/legal review, **not blocking** Wave 2 deploy

## Known limits (not deployed in pilot)

- Transfer engine — not deployed
- Help-response engine (full before/after/next) — not deployed
- Metacognition engine — not deployed
- Self-regulation engine — not deployed
- Parallel review items — not implemented
- Dynamic §4 psychological profiles — omitted from v1 UI

## §7.3 enforced thresholds

- Trend/pente: minimum 3 comparable observations
- Retention display: requires delayed measurement
- Transfer: always `Non établi`
- Cross-group comparison: deferred; comparability flag required when enabled
- Low-confidence recommendations: `suppress_action=true`

## Access & scoping

- **Cohort scoping deferred — admin sees all.** Institution/class ACL and RLS redesign flagged before multi-institution deployment.

## Data retention policy

See `data_retention.py` — deletion jobs deferred to V1; policy declared only.

## Audit journal

`analytics_audit_log` records: teacher validation, individual profile reads, cohort recommendation fetches, contestations.
