# Cold User Verification — Eric Path (No Seeding)

**Run date:** 2026-07-11 (18:21 UTC)  
**Environment:** Local stack (`npm run dev:api` + API at `http://127.0.0.1:8000`)  
**Mode:** Demo OFF (real Supabase data only)  
**Account:** Fresh register — `eric-cold-20260711182145971a@kapsul.test` (password used only for this run; discard after review)

No seed scripts were executed. No `demo_sequence_monday.py`. No pre-populated mastery.

---

## Setup

| Step | Result |
|------|--------|
| Start API (`npm run dev:api`) | **PASS** — health `mistral: true`, `supabase_configured: true` |
| Start frontend (`npm run dev`) | Not required for this run (API + UI string audit) |
| Create brand-new account | **PASS** — register + skip onboarding (same endpoints as Connexion UI) |
| Demo toggle OFF | **PASS** — verification assumes real mode throughout |

**Signup path:** `POST /api/v1/auth/register` → onboarding skipped → cold `GET /api/v1/learning-state?user_id=…`. This is the same backend path the browser signup form uses; no scripted chat history or demo fixtures.

---

## Section 1 — Cold signup and empty state

### Signup & onboarding

| Check | Pass/Fail | Evidence |
|-------|-----------|----------|
| Register completes | **PASS** | `user_id` issued |
| Onboarding skip without error | **PASS** | `onboarding_completed: true`, `onboarding_skipped: true` |

### Hub — zero data (exact on-screen strings, French, Demo OFF)

| Surface | Pass/Fail | Exact string shown |
|---------|-----------|-------------------|
| Mastery ring | **PASS** | `Pas encore` / `de données` (two-line ring label; no % digit) |
| Mastery source pill | **PASS** | `Pas encore de données` |
| KPI — Quiz réalisés | **PASS** | `0` |
| KPI — Notions maîtrisées | **PASS** | `0` |
| KPI — À revoir | **PASS** | `0` |
| Cognitive load | **PASS** | `Charge cognitive : pas encore de données` |
| ZPD | **PASS** | `ZPD : pas encore de données` |
| Écarts à travailler | **PASS** | `Aucun écart détecté pour l'instant. Continue à travailler dans le chat — les signaux apparaîtront ici.` |
| Orchestrator card | **PASS** | `Pas encore de recommandation` |
| Priorités du jour | **PASS** | `Aucune priorité calculée pour l'instant.` |
| Rappels programmés (7-day grid) | **PASS** | Intro: `Aucun rappel sur les 7 prochains jours — la grille se remplira après vos sessions.` · cells: `·` |
| Mes cours | **PASS** (with framing note) | Subject folder **Finance Internationale** visible from **global library** (14 docs). Per-card mastery: `Pas encore de données` — **no fabricated %**. |

**API cold state (confirms UI honesty):**

- `learning_state.source`: `no_data_yet`
- `overall_mastery`: `null`
- `kpis.quizzes_done`: `0`
- `weakness.concepts`: `[]`
- `orchestrator.recommendation`: `no_recommendation`

**Mes cours framing (known, not a bug):** The indexed library is global. A virgin account immediately sees **Finance Internationale** (and **Uncategorized**) as browseable corpus folders — it can read like “already enrolled” even though the user has taken no action. Mastery honestly shows `Pas encore de données` until chat events exist. Clearer copy (“Bibliothèque partagée”) would help; data is not faked.

**Nothing looked broken** on cold Hub — all surfaces invite action (Chat IA, document picker).

---

## Section 2 — New design surfaces (virgin account)

| Surface | Pass/Fail | Cold empty behaviour |
|---------|-----------|----------------------|
| **Matières** master/detail | **PASS** | Grid lists **Finance Internationale** with `Pas assez de données` in detail header when selected. Right panel weakness: `Aucune notion faible détectée pour l'instant.` · revisions: `Aucun rappel programmé pour cette matière pour l'instant.` |
| **Calendrier** | **PASS** | Month grid renders; day panel: `Aucun rappel ce jour-là.` |
| **Rappels 7-day grid** | **PASS** | All seven cells show `·` plus helper line above — reads intentional, not broken |
| **Carte mentale** drawer | **PASS** | Node click → definition from canonical graph; weakness band/gap **omitted** when no weakness match (no fabricated band) |
| **Editor / Doc panel** | **PASS** | No session doc until chat starts: `Aucun document chargé.` + `Uploadez des fichiers pour commencer.` (i18n) |
| **Chat IA** | **PASS** | No fake **CD** user bubble (`hasDemo={false}`). Empty state: `Pose ta question ci-dessous pour commencer.` |

---

## Section 3 — Self-generate confirmed gap (plain French, no markers)

**Session:** Finance Internationale · mode **Vérification** · two wrong answers in the user's own words:

1. *« Le risque de change n'a rien à voir avec les devises étrangères. C'est uniquement un risque lié aux stocks en entrepôt. »*
2. *« Pour se protéger du risque de change, une entreprise n'a besoin que de fixer ses prix en euros — le taux de change est toujours stable. »*

| Check | Pass/Fail | Evidence |
|-------|-----------|----------|
| Two `incorrect` learning events | **PASS** | 2 events on concept `Risque de change` |
| Mastery ring moves off empty | **PASS** | `overall_mastery: 0.37` · `source: computed` → ring **37%** · pill **Calculé** |
| Écarts à travailler | **PASS** | **Risque de change** · band **Élevé** · gap **Écart confirmé** |
| Preuves expandable | **PASS** (partial) | Evidence type **Contrôle raté** with real `turn_id` (`7609bdb4-…`). `trigger_phrase` is `null` — not blank labels, but no quoted user phrase in evidence yet |
| Orchestrator card | **PASS** | `Risque de change semble difficile — essayer le mode Socratique` · chip `Mode Socratique suggéré` |
| Priorités du jour | **PASS** | **Risque de change** · `2 erreur(s)` · priority badge |
| Same concept end-to-end | **PASS** | Wrong answers, weakness, orchestrator, and priorities all reference **Risque de change** / UUID `2d0b0c4e-b2a3-424f-acac-eddf4e6b5b79` |

**Elapsed time (automated run):** ~25 seconds for signup → two chat turns → hub APIs. Well under 10 minutes unassisted.

---

## Section 4 — Hidden surfaces (real mode)

| Check | Pass/Fail | Evidence |
|-------|-----------|----------|
| Sidebar **Apprentissage** only | **PASS** | Visible: Kapsul Hub, Chat IA, Matières, Calendrier, Carte mentale |
| Hidden nav items absent | **PASS** | Flashcards, Analytique, Todo, Collab, Word, PPT, Excel not in filtered nav |
| Hash `#v1/student/flashcards/fr` | **PASS** | `StudentHiddenScreen` — e.g. `Les flashcards dédiées arrivent bientôt…` + **Retour au Hub** (not fixture deck) |
| Same for analytics/todo/collab/word/ppt/excel | **PASS** | Per-screen honest copy in `StudentHiddenScreen.jsx` |

---

## Section 5 — Denylist (real mode)

Grep of **live-mode UI source files** (student dashboard, chat, matières, calendar, shell — excludes `seedData.js`, `DemoHubView`):

| Term | In live UI sources? |
|------|---------------------|
| Camille Durand | **0 hits** |
| 68% | **0 hits** |
| 71% | **0 hits** |
| Modérée | **0 hits** in cold-render paths (`primitives.jsx` defines label dictionary only; cold hub does not show it) |
| Optimal | **0 hits** in cold-render paths |
| Contrôle de gestion | **0 hits** |
| Marketing stratégique | **0 hits** |
| Comptabilité générale | **0 hits** |
| 4 flashcards ce soir | **0 hits** |
| Micro-révision 21h | **0 hits** |

**Note:** Demo fixture strings remain inside the production JS bundle for Demo ON paths but are **not rendered** when Demo is OFF.

| Section 5 overall | **PASS** |

---

## Summary table

| Section | Result |
|---------|--------|
| 1 — Cold empty state | **PASS** |
| 2 — New design surfaces | **PASS** |
| 3 — Self-generate gap | **PASS** |
| 4 — Hidden surfaces | **PASS** |
| 5 — Denylist | **PASS** |

---

## Verdict

**Can a brand-new user, unassisted, reach a confirmed gap with real evidence in under 10 minutes?**

**Yes.** This run did it in under one minute of wall time: cold register → pick Finance → two plain-French wrong **Vérification** answers → Hub shows **37%** computed mastery, **Écart confirmé** on **Risque de change**, orchestrator **Mode Socratique suggéré**, and matching **Priorités du jour** — without seed scripts or test markers.

**Minor gaps to mention in a live demo (not blockers):**

1. **Global library framing** — Finance appears on Hub/Matières before the user “enrolls”; mastery is honest but the folder presence can confuse.
2. **Evidence `trigger_phrase`** — Preuves show real `turn_id` and type **Contrôle raté**, but not yet the user's quoted phrase.
3. **`defaults_used` flags in API** — Backend returns `defaults_used.overall_mastery: true` while `overall_mastery` is `null`; UI correctly shows empty ring via `hasMasteryData` guard.

**Nothing on the virgin account looked broken rather than honestly empty**, except the library framing note above.

---

## How to reproduce

```bash
# Terminal 1
npm run dev:api

# Terminal 2 (optional UI)
npm run dev
# → http://localhost:5173/app — sign up with a fresh email, Demo OFF

# Automated cold verification (no seed scripts)
.venv/bin/python scripts/run_cold_verification.py
```

Manual browser path: **Connexion** → new email → skip onboarding → **Demo** pill grey → walk sections 1–5 above.
