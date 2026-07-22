# Gate 2 Verification — Fiche Pédagogique Wave 2

**Date:** 2026-07-21  
**Scope:** Measurement engines, configuration rules, fiche API (Wave 2)  
**Project:** Kapsul — `kwcysmfpdztrvtfwubwe.supabase.co`  
**Verdict:** **PASS (code)** — Wave 3 may proceed after **p22 applied to live Supabase** (deploy prerequisite).

---

## Summary

| Area | Result |
|------|--------|
| W2.1 Statut vocabulary (`compute_fiche_statut`, 4 statuses) | PASS |
| W2.2 Lecture concrète (`ficheReadings.py` + `.js`) | PASS |
| W2.3 Migration `p22_fiche_configurations` | **PENDING** (not yet on live Supabase) |
| W2.4 Dimension computers (11, Victor order, version tags, explanations) | PASS |
| W2.5 Configuration rules A–F (pure functions) | PASS |
| W2.6 Compte rendu paragraph assembler | PASS |
| W2.7 Fiche endpoint `GET …/students/{user_id}/fiche` | PASS (code) |
| W2.8 Validation endpoint `POST …/fiche-configurations/{id}/validate` | PASS (code) |
| Baseline pretest filter (`payload.baseline=true`) | PASS |
| Anti-seeding grep (`src/`) | PASS (0 hits) |
| Anti-vocabulary grep (fiche modules) | PASS |
| `ANALYTICS_TECHNICAL_FILE.md` updates | PASS |
| Full test suite | PASS (283 passed) |

---

## 1. Migration p22 — `fiche_configurations`

**Live probe (2026-07-21):** Supabase REST `db.table("fiche_configurations").select("id").limit(1)` → **PGRST205** (table not in schema cache).

| Migration | Object | Probe result |
|-----------|--------|--------------|
| `p22_fiche_configurations.sql` | `fiche_configurations` table | **NOT APPLIED** |

**Action required before backend deploy:**

```bash
# Set SUPABASE_DB_URL or SUPABASE_DB_PASSWORD, then:
python3 scripts/apply_fiche_wave2_migrations.py
```

Migration file: `supabase/migrations/p22_fiche_configurations.sql`

---

## 2. W2.1 — Fiche statut vocabulary

- **Module:** `analytics_status.py`
- **Function:** `compute_fiche_statut(score, confidence, n_obs)`
- **Version:** `status-fiche-1.0` (`FICHE_STATUS_RULES_VERSION`)
- **4 statuses:** `developpe`, `intermediaire`, `a_consolider`, `donnees_insuffisantes`
- **Doc 2 mapping comment:** present (5 Doc 2 statuses ↔ 4 Fiche statuses)

**Tests:** `tests/test_fiche_wave2.py::test_compute_fiche_statut` (parametrized thresholds)

---

## 3. W2.2 — Lecture concrète

| File | Role |
|------|------|
| `ficheReadings.py` | Backend readings indexed by dimension × statut |
| `src/kapsul/admin/analytics/ficheReadings.js` | Frontend mirror for Wave 3 UI |

11 dimensions in Victor Sheet 3 order (`FICHE_DIMENSION_ORDER`).

---

## 4. W2.4 — Dimension computers

- **Module:** `analytics_fiche.py`
- **Order:** matches `FICHE_DIMENSION_ORDER` via `DIMENSION_COMPUTERS` list
- **Each dimension:** writes `analytics_explanations` through `_build_result()` → `write_explanation()`
- **Version tags:** `niveau-initial-1.0`, `progression-1.0`, `maitrise-1.0`, `retention-1.0`, `transfert-1.0`, `reponse-aide-1.0`, `cl-2.0`, `metacog-1.0`, `autoreg-1.0`, `productivite-1.0`, `recherche-aide-1.0`

**Honest insufficient-data behaviour:** empty event set → all 11 dimensions `donnees_insuffisantes` (`test_empty_student_all_dimensions_insufficient`).

**Practice-only path:** 6+ `answer_submitted` events → Maîtrise + Progression return real scores (`test_practice_only_student_maitrise_and_progression`).

---

## 5. W2.5 — Configuration rules A–F

- **Module:** `analytics_configurations.py`
- **Version:** `config-rules-1.0`
- **Functions:** `evaluate_config_a` … `evaluate_config_f`, orchestrated by `evaluate_all_configurations()`
- **Victor semantics:** labels, meanings, actions, audit chips in `CONFIG_META`
- **Reevaluation cadence:** A/D +14 days; B/C/E/F +7 days from `period_end`

**Tests:** compatible-path unit tests for each rule + insufficient-data shape test.

---

## 6. W2.6 — Compte rendu assembler

- **Function:** `assemble_compte_rendu()` in `analytics_fiche.py`
- **Output:** `{ paragraph, sentences_used, disclaimer }`
- **Empty student:** intro + disclaimer only (`test_compte_rendu_empty_student_has_intro_and_disclaimer_only`)

---

## 7. W2.7 — Fiche endpoint

```
GET /api/v1/admin/students/{user_id}/fiche
  ?competency_id=&period_start=&period_end=
```

- **Registration:** `analytics_admin_api.py`
- **Orchestration:** `fiche_service.build_fiche()`
- **Auth:** `require_teacher_or_admin`
- **Side effects:** upserts `fiche_configurations` (when table exists), audit `fiche_viewed`
- **Response shape:** `header`, `dimensions` (11), `configurations` (6), `compte_rendu`, `audit`

Auxiliary: `GET /api/v1/admin/students/{user_id}/fiche/competencies`

---

## 8. W2.8 — Configuration validation endpoint

```
POST /api/v1/admin/fiche-configurations/{config_id}/validate
Body: { "decision": "accepted"|"modified"|"rejected", "note": "..." }
```

- **Handler:** `fiche_service.validate_fiche_configuration()`
- **Persists:** `teacher_validation`, `validated_by`, `validated_at`, `validation_note`
- **Outcomes:** inserts `recommendation_outcomes` row (best-effort)
- **Audit:** `fiche_configuration_validated`

**Test:** `test_validate_fiche_configuration_persists_decision`

---

## 9. Gate 1 clarification — baseline pretest contract

| Check | Result |
|-------|--------|
| `emit_assessment_completed_baseline()` sets `payload.baseline=True` | PASS (`fiche_events.py:202`, `test_emit_assessment_completed_baseline_sets_payload_flag`) |
| Niveau initial uses only baseline events when present | PASS (`test_niveau_initial_prefers_baseline_over_non_baseline`, `test_niveau_initial_ignores_non_baseline_when_baseline_present`) |
| Non-baseline `assessment.completed` excluded from baseline path | PASS |
| Fallback without baseline: first 3 `answer_submitted` | PASS (`test_niveau_initial_fallback_first_three_answers_without_baseline`) |

Documented in `docs/ANALYTICS_TECHNICAL_FILE.md` § Pretest baseline contract.

---

## 10. Anti-seeding grep (`src/`)

| Pattern | Hits in `src/` |
|---------|----------------|
| `ETU-001` | 0 |
| Victor Sheet 3 demo scores (42, 81, 78, 67, 49, 86, 56, 64, 61, 72, 58) in fiche modules | 0 |
| Hardcoded configuration forces (75, 56, 37) | 0 |

---

## 11. Anti-vocabulary grep (fiche-facing surface)

| Forbidden term | Hits in fiche modules |
|----------------|----------------------|
| `personnalité` / `personality` | 0 |
| `psychologie` | 0 |
| `type d'apprenant` | 0 |

**Non-blocking note (documented in `ANALYTICS_TECHNICAL_FILE.md`):**  
`src/campaign/coursePreviews.js` (~272, ~337) contains marketing segmentation glossary copy with **personnalité** / **personality** — outside fiche surface; flagged for Victor/legal review.

---

## 12. Test suite

```text
283 passed in ~6s
```

Key Wave 2 tests:

- `tests/test_fiche_wave2.py` (22 tests)
- Wave 1 tests unchanged green

Full suite: `python3 -m pytest`

---

## Gate checklist (explicit)

- [x] W2.1 `compute_fiche_statut` — 4 statuses, version `status-fiche-1.0`
- [x] W2.2 Lecture concrète backend + frontend mirror
- [ ] **p22 migration applied to live Supabase** ← deploy blocker
- [x] W2.4 All 11 dimension computers in Victor order with explanation writes
- [x] W2.5 Configuration rules A–F (pure functions, `config-rules-1.0`)
- [x] W2.6 Compte rendu assembler with disclaimer
- [x] W2.7 Fiche GET endpoint registered + orchestration service
- [x] W2.8 Validation POST endpoint + audit persistence
- [x] Baseline vs non-baseline Niveau initial filter tested
- [x] `ANALYTICS_TECHNICAL_FILE.md` updated (fiche statuts, baseline, coursePreviews note)
- [x] Anti-seeding / anti-vocabulary greps clean
- [x] All tests green (283)

---

## Next step

**Apply p22 to Supabase**, then **Wave 3** — Admin UI Fiche tab in `ProfilApprenantModal.jsx` (Situation actuelle | Fiche pédagogique | Trajectoire | Recommandations).

Do **not** start Wave 3 UI until p22 is confirmed on live Supabase (configuration upserts and validation persistence depend on the table).
