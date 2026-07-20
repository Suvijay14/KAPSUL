# Admin Analytics Pilot — Build Report

**Date:** 2026-07-20  
**Scope:** Scoped pilot per [AUDIT_admin_analytics_3way_gap_2026-07-20.md](./AUDIT_admin_analytics_3way_gap_2026-07-20.md)  
**Status:** Pilot build complete — deploy requires Supabase migrations first

---

## ⚠️ APPLY TO SUPABASE BEFORE BACKEND DEPLOY

Migrations were named `p13_*`–`p18_*` because `p10`–`p12` were already taken by chat-history / bilingual work.

| Migration | Purpose |
|-----------|---------|
| `supabase/migrations/p13_analytics_idempotency.sql` | `learning_events.idempotency_key` + unique partial index |
| `supabase/migrations/p14_action_recommendations_validation.sql` | Teacher validation columns on `action_recommendations` |
| `supabase/migrations/p15_learning_events_v2.sql` | v2 contract columns (`event_type`, `guidance_level`, etc.) |
| `supabase/migrations/p16_analytics_snapshots.sql` | `retention_snapshots`, `recommendation_outcomes`, `analytics_explanations` |
| `supabase/migrations/p17_profile_contestations.sql` | `profile_contestations` |
| `supabase/migrations/p18_analytics_audit_log.sql` | `analytics_audit_log` |

---

## Phase completion summary

| Phase | Status | Notes |
|-------|--------|-------|
| 0 — Cleanup + quick wins | ✅ | Idempotency, seeding removal, auth gate, vocab, pedagoStatus, validation cols, funnel events, technical file |
| 1 — LearningEvent v2 + 10 emissions | ✅ | Schema, models, emissions wired; `session_completed` emitted on revision deck completion (substitution per spec) |
| 2 — Snapshots + retention + CL v2 | ✅ | Tables, J+2/7/30, `compute_v2`, explanation writer discipline |
| 3 — Teacher read/write APIs | ✅ | Cohort + student endpoints, 7-field recos, validation, contestations |
| 4 — Admin shell + 2 flagship views | ✅ | `/admin/*` layout, Tableau pédagogique, Utilisateurs + ProfilApprenant modal |
| 5 — Regulatory hardening | ✅ | Audit log, risk register, retention policy config, seeding CI script |

---

## Admin login companion

- Admin tab signup sets `role='admin'` via `LoginModal` → `AuthContext.register(..., role)`.
- Post-login: admin/professor → `/admin/*`; student → `/app` (403 on admin routes).
- **Cohort scoping deferred** — admin/professor sees all students (documented in `docs/ANALYTICS_TECHNICAL_FILE.md`).

---

## Event emissions (10/10)

| Event | Location | Idempotency key pattern |
|-------|----------|-------------------------|
| `answer_submitted` (practice) | `server.py` practice grade | `{session_id}:practice:{concept_id}:{turn_id}` |
| `answer_submitted` (verify) | `server.py` verify complete | `{session_id}:verify:{turn_id}` |
| `flashcard_reviewed` | `server.py` revision complete | `{session_id}:flash:{card_id}:{attempt}` |
| `free_recall_completed` | `server.py` revision (recall mode) | `{session_id}:recall:{concept_id}:{turn_id}` |
| `mode_changed` | `StudentLibrary.jsx` handleModeChange | `{session_id}:mode:{minute}` |
| `session_scheduled` | `server.py` scheduled review create | `{user_id}:sched:{review_id}` |
| `session_rescheduled` | `server.py` scheduled review patch | `{user_id}:resched:{review_id}:{new_date}` |
| `session_completed` | `server.py` revision deck complete | `{session_id}:completed` (substitution — no dedicated session-end hook) |
| `recommendation_displayed` | `GuidedActionCard.jsx` | `rec-displayed-{reco_id}-{turn_id}` |
| `recommendation_accepted` | `GuidedActionCard.jsx` primary action | `rec-accepted-{reco_id}-{turn_id}` |

Practice grade creates **two** `learning_events` rows (legacy interpreted + v2 analytics) — intentional additive behavior.

---

## New / modified backend modules

- `learning_event_store.py` — idempotent insert
- `learning_event_models.py` — v2 fields + `LEGACY_EVENT_TYPE_MAP`
- `analytics_emit.py`, `analytics_status.py`, `analytics_explanations.py`, `analytics_audit.py`
- `teacher_analytics.py`, `teacher_recommendations.py`, `teacher_api.py`
- `auth_roles.py` — `require_teacher_or_admin`
- `data_retention.py` — policy constants
- `cognitive_engine.py` — `compute_v2`
- `learning_engine.py` — `RETENTION_INTERVALS_DAYS`, retention snapshots

---

## Frontend surfaces

- `src/kapsul/admin/AdminAnalyticsApp.jsx` — auth-gated entry
- `src/kapsul/admin/analytics/*` — layout, Tableau pédagogique, Utilisateurs, ProfilApprenant modal
- `src/kapsul/analytics/pedagoStatus.js` — shared §6.4 status enum
- Vocabulary R2 fixes across student/professor UI
- `ProfessorClasses.jsx` — real API fetch (no fake roster)
- `professor-data.js` — emptied of seeded analytics arrays (R1)

---

## Tests

| Suite | Result | New analytics tests |
|-------|--------|---------------------|
| pytest (full) | ✅ pass | `test_learning_event_idempotency.py` (3), `test_analytics_status.py` (8), `test_analytics_emit.py` (6) |
| Vitest (full) | ✅ 105 pass | `GuidedActionCard.test.jsx` updated for `useAuth` mock |

**Built:** `tests/test_teacher_admin_auth_matrix.py` — 41 parametrized cases (10 teacher routes × 4 auth checks + coverage guard). Auto-discovers `/api/v1/teacher/*` routes; fails if a registered route lacks matrix coverage.

---

## Phase 0 verification

| Check | Result |
|-------|--------|
| Seeding grep (R1 patterns) | ✅ `npm run check:seeding` passes |
| Forbidden learner label "Faible" in teacher admin | ✅ none in `src/kapsul/admin/` |
| `#admin` unauthenticated | ✅ redirects to `/admin` with login gate |
| Duplicate idempotency_key | ✅ tested in `test_learning_event_idempotency.py` |
| Full test suites | ✅ pytest + vitest green |

---

## Honest empty states (pilot data-collection agenda)

Surfaces currently showing empty / insufficient-data copy:

**Tableau pédagogique (`TableauPedagogique.jsx`)**
- Competence cards — "Aucune compétence mesurée…"
- Transfert column — "Non établi" (engine not deployed)
- Besoins collectifs — "Pas encore de besoins collectifs…"
- Évolution — "Aucune évolution comparée disponible…"
- Qualité des données — "Aucune ligne…"
- Plan d'action — "Aucune recommandation agrégée…"

**Profil apprenant (`ProfilApprenantModal.jsx`)**
- Profile shell — "Données insuffisantes…"
- Concepts — "Aucune compétence avec observations suffisantes"
- Per-field aggregates — "Non établi"
- Calibration — omitted when API returns none
- Prochaine étape — null when no pending reco

**Professor legacy surfaces (emptied)**
- ProfessorStudio / ProfessorRadar — "Aucune donnée pour l'instant"

---

## Deferred register (verbatim)

- Transfer engine
- Help-response engine (full)
- Metacognition engine
- Self-regulation engine
- Parallel review items
- Charts 4–6 as standalone pages
- Remaining view ports (ViewsIA, ViewsContenus, ViewsAdministration, ViewsPilotage, ProfWorkspace)
- RLS redesign
- Deletion jobs (retention policy declared only)
- Student-side contestability
- Dynamic §4 psychological profiles
- DPIA/AIPD (legal owner)
- ViewsProfesseurs/ProfWorkspace full port
- Institution/cohort ACL before multi-tenant deployment

---

## Open product / legal questions (Suvijay + Victor)

1. Retention durations sign-off (`data_retention.py` values)
2. Teacher role model — professor vs admin long-term separation
3. CL formula waiver (v1 vs Doc 1 §6.2 v2)
4. Cohort aggregation level for SKEMA pilot
5. Pilot scope Doc 1 vs Doc 2 prioritization post-pilot
6. Student contestability timeline
7. AIPD trigger conditions

---

## Compliance artifacts

- [docs/ANALYTICS_TECHNICAL_FILE.md](./ANALYTICS_TECHNICAL_FILE.md)
- [docs/ANALYTICS_RISK_REGISTER.md](./ANALYTICS_RISK_REGISTER.md)
- `scripts/check-seeding.sh` + `npm run check:seeding`

---

## Deployment checklist

1. Apply migrations p13–p18 to live Supabase
2. Deploy backend (`server.py` + new Python modules)
3. Deploy frontend (Vite build)
4. Smoke: admin signup → `/admin/pedagogie` → empty or real blocks
5. Smoke: student practice + flashcard → verify `learning_events` rows with `event_type` + `idempotency_key`
6. After delayed review: verify `retention_snapshots` + `analytics_explanations`
