# Monday Demo Runbook (Day 7)

**Date:** Sun Jul 12, 2026  
**Concept:** Risque de change (`2d0b0c4e-b2a3-424f-acac-eddf4e6b5b79`)  
**Course:** `finance-internationale`  
**Demo student (REAL mode — demo toggle OFF):**

| Field | Value |
|-------|-------|
| Email | `monday-demo@kapsul.local` |
| Password | `monday-demo-2026` |
| Session ID | `monday-demo-session` |

---

## Before the room

1. **Pre-seed (recommended — fallback if live chat is slow):**
   ```bash
   python3 scripts/demo_sequence_monday.py --reset
   ```
   This runs the 4-turn scripted sequence and leaves graph rows in Supabase.

2. **Verify state without re-running chat:**
   ```bash
   python3 scripts/demo_sequence_monday.py --state-only
   ```
   Expect: `source: computed`, orchestrator `suggest_socratic_mode` on Risque de change.

3. **Browser:** log in as demo student. Confirm **Demo toggle is OFF** (no yellow DEMO MODE banner).

---

## Live click path (rehearsal)

### A — Dashboard (show orchestrator card)

1. Open **Hub** (student dashboard).
2. Point to **Prochaine action recommandée** card (right column, above reminders).
3. Card should read: *« Risque de change semble difficile — essayer le mode Socratique »* with purple **Mode Socratique suggéré** chip.
4. Confirm **no** auto mode switch — chip is informational only.
5. Show mastery ring / cognitive load as **computed** (pill « Calculé »), not 71% / Modérée placeholders.

### B — Live chat sequence (optional live re-run)

1. **Chat IA** → select **Finance Internationale** library document(s).
2. Run these turns in **verification** mode (student picks mode manually each time):

| # | Mode | Message (FR) |
|---|------|----------------|
| 1 | explication | `Explique-moi Risque de change` |
| 2 | verification | `WRONG_MARKER: mauvaise réponse sur Risque de change` |
| 3 | verification | `WRONG_MARKER: encore une erreur sur Risque de change` |
| 4 | verification | `CORRECT_MARKER: Risque de change découle de la volatilité des taux de change` |

> **Note:** Live chat uses real Mistral — classifications may vary. For a guaranteed pass, use the pre-seed script (deterministic mock via TestClient).

3. Return to **Hub** → refresh or wait for `kapsul:learning-updated` → orchestrator card updates.

### C — Mode selection honesty

1. Open chat → mode picker still defaults to student choice (explication).
2. Selecting **Socratique** uses normal `ChatInputMvp` / `onModeChange` — orchestrator does **not** auto-switch.

---

## Expected dashboard state (after pre-seed)

| Signal | Expected |
|--------|----------|
| `learning_state.source` | `computed` |
| `overall_mastery` | ~0.49 (not 0.71 default) |
| `cognitive_load` | `low` / `moderate` from real log (not default moderate pill alone) |
| `concept_mastery` (Risque de change) | `mastery_score` ~0.48, `event_count` ≥ 3 |
| `cognitive_load_log` | ≥ 4 rows on `monday-demo-session` |
| Orchestrator JSON | `suggest_socratic_mode`, `concept_id` = Risque de change UUID, `suggested_mode` = `socratique` |

---

## Fallback plan

If live Mistral is slow or misclassifies in the room:

1. Run `python3 scripts/demo_sequence_monday.py --reset` backstage before demo.
2. Show **Hub only** with pre-seeded state — still proves the full chain (events → mastery → load → orchestrator).
3. Use **Demo toggle ON** only for the separate pitch screenshot (fake 71% data) — never during the “real chain” narrative.

---

## Out of scope (post-Monday)

- ZPD persistence gaps
- `cognitive_load_log.course_id` column
- Telemetry richness
- Adaptive orchestrator
