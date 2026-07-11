# Platform Test Walkthrough — 7-Day Plan (Jul 6–13, 2026)

A click-by-click guide for testing the live Kapsul student platform. Written for someone who does not know the codebase. Every label below was taken from the actual UI (`StudentDashboard.jsx`, `StudentLibrary.jsx`, `ModePicker`, `OrchestratorRecommendationCard.jsx`, `DemoModeToggle.jsx`, `LoginModal.jsx`).

**Test student (persistent, pre-seeded):** `monday-demo@kapsul.local` / `monday-demo-2026`  
**Target concept:** Risque de change  
**Course:** finance-internationale

---

## Part A — Get the platform running (assume nothing)

### Option 1 — Local (recommended for full control)

**1. Prerequisites (one-time)**

- Node.js + npm installed
- Python 3 with project dependencies
- A `.env.local` file in the project root (copy from `.env.example`) with at least:
  - `MISTRAL_API_KEY=...`
  - `SUPABASE_URL=...`
  - `SUPABASE_SERVICE_KEY=...` (service_role key)

**2. Start the backend API**

Open a terminal in the project folder and run:

```bash
npm run dev:api
```

- This runs `scripts/dev-api.sh`, which creates/repairs `.venv`, installs `requirements.txt`, and starts Uvicorn.
- **URL:** `http://127.0.0.1:8000`
- **Know it's up:** in another terminal:

```bash
curl http://127.0.0.1:8000/api/health
```

Expect JSON with `"mistral": true` and `"supabase_configured": true`. First start can take up to ~30 s (login form says so too).

**3. Start the frontend**

In a **second** terminal:

```bash
npm run dev
```

- **URL:** `http://localhost:5173` (Vite default; no custom port in `vite.config.js`)
- Vite proxies `/api/*` to `http://localhost:8000` automatically.

**4. Open the student app**

In the browser go to:

```
http://localhost:5173/app
```

The app uses hash routing. After login you should land near:

```
http://localhost:5173/app#v1/student/dashboard/fr
```

**5. Pre-seed the demo student (do this before testing Days 5–7)**

In a **third** terminal (backend can stay running):

```bash
python3 scripts/demo_sequence_monday.py --reset
```

This creates/logs in `monday-demo@kapsul.local`, runs the 4-turn chain, and leaves real Supabase rows. Expect terminal output ending with `Monday demo rehearsable end-to-end today: YES`.

To check state without re-running chat:

```bash
python3 scripts/demo_sequence_monday.py --state-only
```

**6. Log in**

1. On the landing/auth screen, in the white **Connexion** card, click the **Étudiant** tab (should already be selected).
2. Email field (placeholder `Email institutionnel`): type `monday-demo@kapsul.local`
3. Password field (placeholder `Mot de passe`): type `monday-demo-2026`
4. Click **Se connecter**
5. You should arrive on **Kapsul Hub** (sidebar item **Kapsul Hub** is active).

**7. Critical setting — Demo toggle OFF (real mode)**

- On **Kapsul Hub**, look at the **top header bar** (title **Kapsul Hub**). On the right you should see a small pill button labelled **`Demo`** (not **`Demo ON`**).
- Grey dot + muted styling = OFF = **real Supabase data**.
- If it says **`Demo ON`** (green styling): click it once to turn OFF.
- **You must NOT see** the yellow banner **`DEMO MODE`** with text *« Données fictives pour démo — ne pas utiliser comme profil étudiant réel »*. That banner only appears when Demo is ON.

On **Chat IA**, the same **`Demo`** toggle appears in the chat header (top right, compact).

---

### Option 2 — Deployed (Vercel + Render)

Use this if local setup is not available. Frontend auto-deploys from `main` on Vercel; API runs on Render.

1. Open your **Vercel deployment URL** (project-specific; from your Vercel dashboard).
2. Append `/app` — e.g. `https://your-project.vercel.app/app`
3. Run pre-seed from your laptop (still needs `.env.local` with Supabase keys):

   ```bash
   python3 scripts/demo_sequence_monday.py --reset
   ```

4. Log in same as step 6 above.
5. Confirm **`Demo`** toggle is OFF (same rules).

**API health (deployed):**

```bash
curl https://kapsul.onrender.com/api/health
```

Vercel rewrites `/api/*` to Render (`vercel.json`); you do not need `VITE_API_BASE` on Vercel for normal use.

---

## Part B — Walkthrough by plan day

---

**Day 1 — Chat answers get judged (not always “correct”)**

- **In one sentence:** The system can tell whether a student answer is right, wrong, or not applicable — it no longer treats every chat line as a perfect answer.
- **Where to look:** **Chat IA** → after a **Vérification** turn; then **Kapsul Hub**.
- **Do this:**
  1. Click **Chat IA** in the left sidebar (under section **Apprentissage**).
  2. On the document picker, find the folder whose name matches your Finance subject (library `subject` field — often **finance internationale** or similar; click **Cliquer pour chat sur toute la matière →** on that folder, or select document(s) and click **Commencer le chat →**).
  3. Wait until the chat panel loads (header **Chat IA**).
  4. In the mode tabs, click **Vérification** (not the all-caps `VÉRIFICATION` from other screens — here the tab label is **Vérification**).
  5. In the text area (placeholder starts with `Mode Vérification — pose ta question…`), type a deliberately wrong answer, e.g. `Le risque de change n'a rien à voir avec les devises`
  6. Click **Demander à Kapsul**
  7. Wait for the streamed reply to finish.
  8. Click **Kapsul Hub** in the sidebar.
- **You should see:** On the hub, the mastery ring shows a **computed** percentage (e.g. **49%** after pre-seed), **not** exactly **71%**. Pill next to the date reads **Calculé** (green), not **Valeurs par défaut**.
- **If it's broken:** Mastery ring stuck at **71%** with **Valeurs par défaut** after wrong answers → classification/mastery chain not working.
- **Backstage proof (optional):**

  ```bash
  python3 scripts/verify_interpretation_layer.py
  ```

  Expect `PASS` and classifications `not_applicable` / `correct` / `incorrect`.

---

**Day 2 — Interpretation layer on live library chat**

- **In one sentence:** Each **Chat IA** message is interpreted server-side (concept match + classification) before the tutor replies — not via a separate hidden API.
- **Where to look:** **Chat IA** (live path) + **Kapsul Hub** after turns.
- **Do this:**
  1. Stay logged in as `monday-demo@kapsul.local`, Demo OFF.
  2. **Chat IA** → open Finance library session (same as Day 1).
  3. Click mode tab **Explication**.
  4. Type: `Explique-moi Risque de change`
  5. Click **Demander à Kapsul**; wait for reply.
  6. Switch mode tab to **Vérification**.
  7. Type: `WRONG_MARKER: mauvaise réponse sur Risque de change` (pre-seed script uses this exact pattern for deterministic wrong answers in tests; live Mistral may classify differently without markers).
  8. Click **Demander à Kapsul**.
  9. Go to **Kapsul Hub**.
- **You should see:** **Mes cours** section lists a course folder with a mastery bar (not *« Pas encore de données de maîtrise »* for the pre-seeded student). **Priorités du jour** may list **Risque de change** or related notion with error count ≥ 1.
- **If it's broken:** Hub still says *« Lance une session de chat pour commencer à construire ton profil d'apprentissage »* and ring shows *« Pas encore de données »* after multiple graded turns → interpretation/events not writing.
- **Backstage proof (optional):** Pre-seed output shows `learning_events` with `graph_source: p2` and varied `classification` values:

  ```bash
  python3 scripts/demo_sequence_monday.py --state-only
  ```

---

**Day 3 — Per-concept mastery (Graph 2) moves after chat**

- **In one sentence:** When the student gets things wrong or right on a concept, that concept’s mastery score updates in the database.
- **Where to look:** **Kapsul Hub** — mastery ring + **Mes cours** + **Priorités du jour**.
- **Do this:**
  1. Ensure pre-seed has run (`python3 scripts/demo_sequence_monday.py --reset`).
  2. Open **Kapsul Hub** only (no need to chat again if pre-seeded).
  3. Look at the large **ScoreRing** on the left of the top card.
  4. Scroll to **Mes cours** and **Priorités du jour**.
- **You should see:**
  - Mastery ring ≈ **49%** (not **71%**, not empty *« Pas encore de données »*).
  - Pill **Calculé**.
  - **Priorités du jour** includes a notion name (e.g. **Risque de change**) with error count and priority badge.
- **If it's broken:** Ring at **71%** or empty; pill **Valeurs par défaut** → mastery EMA not connected.
- **Backstage proof (optional):** `--state-only` shows `concept_mastery_target.mastery_score` ≈ `0.486`, `event_count` ≥ 3.

---

**Day 4 — Cognitive logging + honest dashboard (no fake 71% / Modérée / Optimal)**

- **In one sentence:** Chat turns write cognitive load rows in the database, and the hub shows honest empty labels instead of fake “moderate load” and “71% mastery” placeholders for new users.
- **Where to look:** **Kapsul Hub** for honesty; backstage for cognitive rows.
- **Do this (honesty — UI):**
  1. Log in as `monday-demo@kapsul.local`, Demo OFF, after pre-seed.
  2. Open **Kapsul Hub**.
  3. Under **Bonjour, …**, read the two small status lines below the greeting.
- **You should see:**
  - **Charge cognitive : pas encore de données** (italic) — *expected* for demo student (known read-path gap; see Part D).
  - ZPD may show **Difficile** (computed label from quiz-like events) — **not** the fake default **Optimal** on an empty account.
  - Mastery ring **≠ 71%**; pill **Calculé**, not **Valeurs par défaut**.
  - **No** yellow **DEMO MODE** banner.
- **If it's broken:** Ring shows **71%** with pill **Valeurs par défaut**; or cognitive meter shows **Modérée** with 50% bar on a brand-new account with no sessions → old placeholder leak.
- **Do this (cognitive — backstage):**
  1. After pre-seed, run:

     ```bash
     python3 scripts/demo_sequence_monday.py --state-only
     ```

  2. Check `cognitive_load_latest.session_rows` ≥ 4 and `load_zone` e.g. `low_load`.
- **Backstage proof:** Day 6 harness confirms `cognitive_load_log` rows per chat turn:

  ```bash
  python3 scripts/verify_day6_e2e_chain.py
  ```

  (Uses ephemeral student + cleanup; expect all links **REAL**.)

---

**Day 5 — Orchestrator recommends next action (API)**

- **In one sentence:** A rules engine reads mastery + recent wrong answers and returns a JSON recommendation (e.g. suggest Socratic mode on a struggling concept).
- **Where to look:** No dedicated Day-5-only screen before Day 7 — use backstage JSON or the Day 7 card (below).
- **Do this:**
  1. Pre-seed demo student.
  2. Run:

     ```bash
     python3 scripts/demo_sequence_monday.py --state-only
     ```

  3. Read the `orchestrator` block in the printed JSON.
- **You should see:**

  ```json
  "recommendation": "suggest_socratic_mode",
  "concept_id": "2d0b0c4e-b2a3-424f-acac-eddf4e6b5b79",
  "suggested_mode": "socratique",
  "reason": "high_confusion"
  ```

- **If it's broken:** `"recommendation": "continue"` or `"no_recommendation"` after two incorrect events on Risque de change → orchestrator not reading events.
- **Backstage proof:**

  ```bash
  python3 scripts/verify_orchestrator_v1.py
  ```

  Prints endpoint JSON for confusion / stale / no-data cases.

---

**Day 6 — End-to-end chain (message → event → mastery → load → orchestrator)**

- **In one sentence:** One scripted chat sequence proves all five links with real Supabase rows — the same chain the Monday demo uses.
- **Where to look:** Backstage script is the proof; UI effect is the pre-seeded **Kapsul Hub** state.
- **Do this:**
  1. Run:

     ```bash
     python3 scripts/verify_day6_e2e_chain.py
     ```

     (Ephemeral student; cleans up after itself.)

  2. Or for persistent demo UI:

     ```bash
     python3 scripts/demo_sequence_monday.py --reset
     ```

  3. Open **Kapsul Hub** as `monday-demo@kapsul.local`.
- **You should see:** Terminal: `Day 6 end-to-end chain: REAL` or `Monday demo rehearsable end-to-end today: YES`. Browser: computed mastery + orchestrator card (Day 7).
- **If it's broken:** Any link marked **BROKEN** or **TRIVIAL** in Day 6 output; or orchestrator `concept_id` ≠ Risque de change UUID after confusion sequence.
- **Backstage proof:** Full per-link table in `verify_day6_e2e_chain.py` stdout.

---

**Day 7 — Orchestrator card on hub + demo rehearsal**

- **In one sentence:** The recommendation from Day 5 appears as a read-only **Prochaine action recommandée** card on the student dashboard; demo script pre-seeds state for live showing.
- **Where to look:** **Kapsul Hub** — right column, top card above **Rappels programmés**.
- **Do this:**
  1. Pre-seed: `python3 scripts/demo_sequence_monday.py --reset`
  2. Log in, Demo OFF.
  3. Click **Kapsul Hub**.
  4. Scroll to the right column (narrow column beside **Mes erreurs à revoir**).
  5. Find card titled **Prochaine action recommandée**.
- **You should see:**
  - Text: **Risque de change semble difficile — essayer le mode Socratique**
  - Purple chip: **Mode Socratique suggéré**
  - Button: **Ouvrir le chat** (opens chat; does **not** auto-switch mode)
  - Chat mode stays student-selected (**Explication** by default when you open chat).
- **If it's broken:**
  - Card missing but `--state-only` shows `suggest_socratic_mode` → UI fetch/course_id issue.
  - Card shows **Pas encore de recommandation** after pre-seed → orchestrator or `demoMode` blocking fetch.
  - **`Demo ON`** active → hub shows **DemoHubView** with **DEMO MODE** banner instead of real card (wrong mode for this test).
- **Backstage proof:**

  ```bash
  python3 scripts/demo_sequence_monday.py --state-only
  ```

  See also `docs/DEMO_RUNBOOK_MONDAY.md`.

---

## Part C — The 90-second happy path (money demo)

Rehearse this order. Demo toggle **OFF** entire time.

1. **Terminal (before opening browser):** `python3 scripts/demo_sequence_monday.py --reset`
2. **Browser:** open `http://localhost:5173/app` (or your Vercel URL + `/app`)
3. **Connexion** card → **Étudiant** → email `monday-demo@kapsul.local` → password `monday-demo-2026` → **Se connecter**
4. **Header:** confirm button says **`Demo`**, not **`Demo ON`**; no **DEMO MODE** banner
5. **Kapsul Hub:** point at mastery ring ≈ **49%** and pill **Calculé**
6. **Same screen:** read **Charge cognitive : pas encore de données** (say nothing about “live load meter” — see Part D)
7. **Right column:** card **Prochaine action recommandée** → **Risque de change semble difficile — essayer le mode Socratique** + chip **Mode Socratique suggéré**
8. **Optional 10 s:** click **Priorités du jour** entry for **Risque de change** (proves same concept struggled)
9. **Optional 15 s:** click **Chat IA** → confirm mode tab is **Explication** (or student’s choice) — **not** forced to **Socratique** (proves no auto-switch)
10. **Done.** One concept (**Risque de change**), mastery moved, orchestrator names that concept.

---

## Part D — Honest gaps to know before showing anyone

| What you might see | What it means |
|--------------------|---------------|
| **Charge cognitive : pas encore de données** on hub, even after chat | **Known gap.** `cognitive_load_log` rows ARE written per chat turn, but `learning_state.cognitive_load` stays null on the read path. Do **not** claim “live load sensing” from the hub meter. Orchestrator still works via `learning_events`. |
| ZPD shows **Difficile** | Real computed value from verification-style events, **not** from ZPD calibration persistence on library chat. |
| **Prochaine action recommandée** missing when **Demo ON** | **Expected.** Real card only renders on real-data **StudentDashboard**; Demo ON swaps in **DemoHubView** with fake seed data. |
| Live chat without pre-seed may not match script classifications | Real Mistral classifies freely. Pre-seed (`demo_sequence_monday.py`) uses deterministic test doubles. For guaranteed demo, pre-seed backstage. |
| **Mes erreurs à revoir** always says *« Aucune erreur enregistrée pour l'instant »* | **Expected.** Metacognitive error graph (Graph 5) not built; string comes from `dashboardNoErrors` — not proof of broken interpretation. |
| `cognitive_load_log` has no `course_id` column | Known schema gap; does not block orchestrator. |
| ZPD persistence on library chat | Out of scope; dashboard ZPD may infer from events only. |
| Graphs 5 (metacognitive) and 6 (career) | **Not built** — no UI data. |

---

## Part E — Final green checklist

Tick in the browser (or backstage where noted):

- [ ] **Day 1:** Wrong **Vérification** answer → hub mastery **≠ 71%**, pill **Calculé**
- [ ] **Day 2:** **Chat IA** turns produce computed hub state (courses / priorities), not empty profile message only
- [ ] **Day 3:** Mastery ring shows real % (~49% pre-seed); **Priorités du jour** lists struggled notion
- [ ] **Day 4:** No **71%** / **Modérée** / **Optimal** placeholders on demo student; cognitive rows exist in `--state-only` output
- [ ] **Day 5:** `--state-only` orchestrator JSON = `suggest_socratic_mode` on Risque de change UUID (**backstage**)
- [ ] **Day 6:** `verify_day6_e2e_chain.py` prints **REAL** all links OR `demo_sequence_monday.py --reset` prints **YES** (**backstage**)
- [ ] **Day 7:** Hub card **Prochaine action recommandée** visible in real mode with **Mode Socratique suggéré**; chat mode not auto-switched

If all seven are tickable, the week’s work is real on the live platform.

---

## Quick reference

| Item | Value |
|------|--------|
| Backend local | `npm run dev:api` → `http://127.0.0.1:8000` |
| Frontend local | `npm run dev` → `http://localhost:5173/app` |
| API health | `curl http://127.0.0.1:8000/api/health` |
| Pre-seed | `python3 scripts/demo_sequence_monday.py --reset` |
| State check | `python3 scripts/demo_sequence_monday.py --state-only` |
| Demo login | `monday-demo@kapsul.local` / `monday-demo-2026` |
| Real mode | **`Demo`** toggle OFF, no **DEMO MODE** banner |
| Hub screen label | `data-screen-label="02 Hub"` |
| Orchestrator card title | **Prochaine action recommandée** |
| Chat sidebar label | **Chat IA** |
| Verification mode tab | **Vérification** |
| Send button | **Demander à Kapsul** |

Further detail: `docs/DEMO_RUNBOOK_MONDAY.md`, `docs/KAPSUL_SIX_GRAPH_AUDIT.md`.
