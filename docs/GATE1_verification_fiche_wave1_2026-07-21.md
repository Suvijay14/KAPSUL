# Gate 1 Verification — Fiche Pédagogique Wave 1

**Date:** 2026-07-21  
**Scope:** Student-side event emissions + minimal signal UI (Wave 1)  
**Project:** Kapsul — `kwcysmfpdztrvtfwubwe.supabase.co`  
**Verdict:** **PASS** — all Gate 1 checks green; Wave 2 may proceed.

---

## Summary

| Area | Result |
|------|--------|
| Live Supabase migrations (p19–p21) | PASS |
| Event vocabulary + payload persistence | PASS |
| Idempotency (new event types) | PASS |
| Idle time cap (120s) | PASS |
| Structured `help.requested` | PASS |
| `learning_mode.used` session roll-ups | PASS |
| Backward compatibility (`fiche_signals_enabled=false`) | PASS |
| Feature-flagged student UI (4 widgets) | PASS (code) |
| Anti-seeding grep (`src/`) | PASS (0 hits) |
| Anti-vocabulary grep (fiche-facing) | PASS |
| Full test suite | PASS (261 passed) |

---

## 1. Migrations — applied to live Supabase

Verified via Supabase REST probe (`db.table(...).select(...).limit(1)`) on 2026-07-21:

| Migration | Object | Probe result |
|-----------|--------|--------------|
| `p19_fiche_signals_flag.sql` | `kapsul_users.fiche_signals_enabled` | OK |
| `p19_fiche_signals_flag.sql` | `course_pretest_state` table | OK |
| `p20_learning_events_payload.sql` | `learning_events.payload` (jsonb) | OK |
| `p21_retention_is_delayed.sql` | `retention_snapshots.is_delayed` | OK |

**Confirmation:** APPLIED TO SUPABASE BEFORE BACKEND DEPLOY.

Migration files:

- `supabase/migrations/p19_fiche_signals_flag.sql`
- `supabase/migrations/p20_learning_events_payload.sql`
- `supabase/migrations/p21_retention_is_delayed.sql`

Apply script (for re-runs): `scripts/apply_fiche_wave1_migrations.py`

---

## 2. Event types — vocabulary + payload

Seven new event types added to `learning_event_models.py` `EventType` literal:

| Event type | Emitted from |
|------------|--------------|
| `confidence.submitted` | `fiche_events.py:62` → `ChatTemplates.jsx` (practice/verify submit) |
| `mental_effort.submitted` | `fiche_events.py:96` → `ChatTemplates.jsx` (post-grade effort row) |
| `delayed_assessment.completed` | `fiche_events.py:222` → `learning_engine.py:1105` (retention snapshot, `is_delayed=true`) |
| `transfer_task.completed` | `fiche_events.py:153` → `server.py:2906` (practice grade, `transfer_level ∈ {near,intermediate,far}`) |
| `reflection.submitted` | `fiche_events.py:128` → `server.py:2289` (socratic synthesis >50 chars); `StudentLibrary.jsx` (session modal) |
| `help.requested` | `fiche_events.py:25` → `ChatTemplates.jsx:758` (hint button) |
| `learning_mode.used` | `analytics_session_modes.py:100` → `emit_session_completed_with_rollups` |

Additional (pretest baseline):

| Event type | Emitted from |
|------------|--------------|
| `assessment.completed` (`payload.baseline=true`) | `fiche_events.py:190` → `fiche_signals_api.py:282` |

**Tests:** `tests/test_fiche_wave1.py` — parametrized vocabulary guard + payload persistence for all emitters.

---

## 3. Idempotency

- Existing `learning_event_store.insert_learning_event_row` idempotency on `idempotency_key` unchanged.
- **Test:** `tests/test_fiche_wave1.py::test_help_requested_idempotency` — duplicate `help.requested` key → single row.
- **Test:** `tests/test_learning_event_idempotency.py` — legacy idempotency still green.

---

## 4. Idle time cap (Doc 2 §7.3)

- **Module:** `analytics_time.py` — `active_time_between()`, version tag `active-time-cap-120s`
- **Consumer:** `cognitive_engine.py:133` — `capped_gap_seconds(inter_event_gap_s)`
- **Test:** `tests/test_fiche_wave1.py::test_active_time_between_caps_long_gap`
  - 4 events with one 25-minute gap → contribution for that gap = 120s (not 1500s)

Documented in `docs/ANALYTICS_TECHNICAL_FILE.md` § Cognitive load.

---

## 5. Structured `help.requested`

- Hint button in `TemplatePractice` (`ChatTemplates.jsx:758`) calls `POST /api/v1/fiche-signals/help-requested`
- Payload shape: `{ help_type, help_level, before_score, concept_id }`
- Does **not** require `fiche_signals_enabled` (backend instrumentation always on)

---

## 6. `learning_mode.used` session roll-ups

- **Module:** `analytics_session_modes.py`
- Called from `emit_session_completed_with_rollups` on:
  - Flashcard deck completion (`server.py:3130`)
  - Library session end (`POST /api/library/{session_id}/complete`, triggered from `StudentLibrary.jsx`)
- One event per mode per session; idempotency key `{session_id}:mode_used:{mode}`
- Payload: `{ mode, active_time, result, concept_ids, n_turns }`

---

## 7. Retention `is_delayed`

- Column added by p21; set in `learning_engine.py:1056` when `delay_days >= 2`
- Triggers `delayed_assessment.completed` emission when snapshot written with `is_delayed=true`

---

## 8. Backward compatibility

| Condition | Behaviour |
|-----------|-----------|
| `fiche_signals_enabled=false` (default for students) | No confidence/effort/reflection/pretest UI; existing chat flows unchanged |
| `fiche_signals_enabled=true` | Signal widgets appear per W1.10–W1.13 |
| Backend events (help, socratic reflection, transfer, delayed assessment) | Emit regardless of flag (data collection) |

Auth exposure: `auth.py` `_PROFILE_SELECT`, `AuthContext.jsx`, `onboardingApi.js`.

---

## 9. Feature-flagged student UI

| Widget | File | Gate |
|--------|------|------|
| Confidence slider (practice/verify, before submit) | `FicheSignalWidgets.jsx:29`, `ChatTemplates.jsx:911/1113` | W1.10 |
| Effort rating (after grade) | `FicheSignalWidgets.jsx:65`, `ChatTemplates.jsx:874/1150` | W1.11 |
| Reflection modal (session end) | `FicheSignalWidgets.jsx:118`, `StudentLibrary.jsx` | W1.12 |
| Pretest dialog (first course open) | `FicheSignalWidgets.jsx:201`, `StudentLibrary.jsx` | W1.13 |

Skip persistence: `ficheSignalStorage.js` (localStorage per session).

---

## 10. Anti-seeding grep (`src/`)

Command: search for Victor Sheet 3 demo literals.

| Pattern | Hits in `src/` |
|---------|----------------|
| `ETU-001` | 0 |
| `Construire un budget prévisionnel` | 0 |
| `Contrôle de gestion` (as fake demo score context) | 0 in fiche code* |
| Hardcoded Sheet 3 scores (42, 81, 78, 67, 49, 86, 56, 64, 61, 72, 58) | 0 |
| Hardcoded confidences (0.9, 0.88, 0.86) | 0 |
| Hardcoded forces (75, 56, 37) | 0 |

\*Course name strings exist in demo/onboarding fixtures (`demo/`, flashcard examples) — not fiche analytics literals.

---

## 11. Anti-vocabulary grep (fiche-facing surface)

| Forbidden term | Hits in fiche modules (`fiche/`, `fiche_events.py`, `analytics_fiche*`) |
|----------------|---------------------------------------------------------------------------|
| `personnalité` / `personality` | 0 |
| `psychologie` | 0 |
| `type d'apprenant` | 0 |
| `profil psychologique` | 0 |

Note: unrelated marketing copy in `src/campaign/coursePreviews.js` contains "personnalité"/"personality" in a segmentation glossary — outside fiche surface.

---

## 12. Test suite

```text
261 passed in ~6s
```

Key Wave 1 tests:

- `tests/test_fiche_wave1.py` (24 tests)
- `tests/test_analytics_emit.py`
- `tests/test_learning_event_idempotency.py`

Full suite: `python3 -m pytest`

---

## Gate checklist (explicit)

- [x] Migrations p19, p20, p21 applied to live Supabase
- [x] All 7 new event types can be inserted; payload persisted
- [x] Idempotency still enforced across new event types
- [x] Idle time cap unit test passes
- [x] Structured `help.requested` emitted on hint use
- [x] `learning_mode.used` emitted per mode at session end
- [x] Existing student flows unchanged with `fiche_signals_enabled=false`
- [x] With flag ON: confidence, effort, reflection, pretest UI wired + dismissible
- [x] Anti-seeding grep clean in `src/`
- [x] All existing tests green

---

## Next step

**Wave 2** — measurement engines + fiche backend (`analytics_fiche.py`, configurations A–F, `GET /api/v1/admin/students/{user_id}/fiche`).
