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
- **Idle cap:** Max 120s counted as active time per inter-event gap (`ACTIVE_TIME_GAP_CAP`)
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
