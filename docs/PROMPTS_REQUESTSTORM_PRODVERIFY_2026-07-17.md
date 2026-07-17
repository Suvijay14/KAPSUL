# Prompts, request storm & prod verification

**Date:** 2026-07-17  
**Related:** [MODE_ROUTING_CHAT_PANEL_2026-07-17.md](./MODE_ROUTING_CHAT_PANEL_2026-07-17.md)

---

## 1. PROMPTS — generic answers root cause

### 1a. Is `prompts.py` in `.gitignore`?

**Yes.**

```21:22:.gitignore
# Secrets and prompts — never commit
prompts.py
```

Also gitignored: `secrets.py`, `*_secret*`, `.env*`.  
`prompts.py` is **not** tracked (`git ls-files prompts.py` → empty).

---

### 1b. What does Render load in production?

Import chain in `server.py`:

```133:172:server.py
try:
    from prompts import ( ... )
    PROMPTS_SOURCE = "prompts"
except ImportError:
    from prompts_example import ( ... )
    PROMPTS_SOURCE = "prompts_example"
```

| Environment | `prompts.py` on disk? | Module loaded |
|-------------|----------------------|---------------|
| **Render (prod)** | No (not in repo) | **`prompts_example`** unless `KAPSUL_*` env vars override individual constants |
| **Local dev** | Yes (gitignored copy) | **`prompts`** (rich prompts) |

Render `render.yaml` build is only `pip install -r requirements.txt` — no step copies `prompts.py`.

**Evidence prod uses fallback:** editing `prompts_example.py` (Socratic JSON schema) changed prod Socratic behaviour; editing local-only `prompts.py` would not affect Render.

**Health check (after deploy with `prompts_source` field):**

```bash
curl -s https://kapsul.onrender.com/api/health | jq .prompts_source
# → "prompts_example"
```

---

### 1c. Diff — structured mode system prompts

Lengths (characters) and quality:

| Constant | `prompts.py` (local) | `prompts_example.py` (Render default) | Gap |
|----------|----------------------|----------------------------------------|-----|
| **SOCRATIC_SYSTEM** | ~1 900 — full JSON contract, Q1→Q3 progression, hint/reformulation rules | ~900 — JSON contract added in recent commit; usable | Medium (was worse) |
| **PRACTICE_SYSTEM** | ~813 — full JSON schema + “données du cours” rules | **57** — `"Training mode: respond in JSON with structured exercises."` | **Critical** |
| **VERIFY_SYSTEM** | ~650 — 5-question schema + rules | ~650 — similar JSON schema | Low |
| **REVISION_SYSTEM** | ~680 — 4-card schema + category rules | **42** — `"Revision mode: respond in JSON with flashcards."` | **Critical** |

**Additional prod trap — Practice hardcoded fallback in `server.py`:**

When Mistral returns non-JSON for Practice, `practice_chat` returns a **fixed break-even exercise** (100 000€ CA, coûts fixes/variables, seuil de rentabilité) — not course content:

```2450:2470:server.py
    except json.JSONDecodeError:
        return JSONResponse({
            "context": "Une entreprise réalise un CA de 100 000€ ...",
            "questions": ["Calculez la marge sur coûts variables.", ...],
```

Prod verification **before prompt fix** returned this payload **byte-for-byte** for PPP — confirming weak prompt → parse fail → generic fallback.

**Stream / Explication path:** uses `STUDENT_MODE_PROMPTS` from the same module. Fallback `STUDENT_MODE_PROMPTS` in `prompts_example.py` are one-line English stubs vs rich French prompts in `prompts.py` (~400+ chars per mode with RAG grounding).

---

### 1d. Verdict (one line)

**Yes — prod has run `prompts_example` fallbacks for every mode since deploy; structured Practice/Revision were effectively one-liners, and Practice often never reached the model’s answer because the server returned the hardcoded break-even JSON fallback on parse failure.**

---

### 1e. Fix options (pick based on IP / ops constraints)

| Option | How | Pros | Cons | Fits when |
|--------|-----|------|------|-----------|
| **A. Render env vars** | Set `KAPSUL_PRACTICE_PROMPT`, `KAPSUL_REVISION_PROMPT`, `KAPSUL_SOCRATIC_PROMPT`, etc. in Render dashboard (multiline). Already documented in `.env.example` L54–67. | No IP in git; per-env tuning; no code deploy for prompt tweaks | Manual sync; size limits; easy to drift from local `prompts.py` | **Public repo + IP-sensitive prompts** (current setup) |
| **B. Enrich committed `prompts_example.py`** | Copy production-quality structured prompts (JSON schemas + course rules) into the tracked template file — **not** full campaign/RAG prose. | Single deploy fixes all Render instances; matches how Socratic was fixed | Structured schemas become public; still not full `prompts.py` | **Acceptable to open-source JSON mode contracts** |
| **C. Private repo / submodule** | `prompts/` private submodule or Render deploy from private fork with `prompts.py` committed. | Full `prompts.py` on prod, same as local | Submodule/second-repo ops overhead | **Team OK with private deploy source** |
| **D. Render Secret File at build** | `render.yaml` buildCommand writes `/etc/secrets/prompts.py` or Render “Secret File” mounted as `prompts.py`. | IP stays off GitHub; full file on prod | Render-specific; must document mount path | **IP-sensitive + want file-based prompts on Render** |

**Recommended for this repo today:** **B + A** — commit rich structured JSON prompts to `prompts_example.py` (done in this pass for Practice/Revision); keep full campaign/RAG prose in gitignored `prompts.py` or **A** for anything still too sensitive. Add `prompts_source` to `/api/health` (done) to verify.

**Not recommended:** committing full `prompts.py` to the public GitHub repo (explicitly discouraged in `prompts_example.py` header).

---

## 2. REQUEST STORM — status of three fixes

Question referred to unstaged WIP in `api.js` / `StudentLibrary.jsx` at conversation start. That WIP was **schedule-intent / classify logging** — committed in **`1d3408c`**, not the storm fixes.

| Fix | Description | Status | Commit |
|-----|-------------|--------|--------|
| **`openExistingSession` unblocked from fan-out** | Graph load + `notifyLearningUpdated('thread_open')` moved to `void (async () => { ... })()` so session open returns after one GET | **Committed** | `11477d7` |
| **Duplicate `getLibrarySession` removed** | `stashLibrarySessionPayload` in `openExistingSession`; `useLibraryChat` consumes via `consumeLibrarySessionPayload` instead of second GET | **Committed** | `11477d7` + `sessionPayloadBridge.js` |
| **`streamLibraryChat` AbortController wired** | Returns `{ abort }`; `userAborted` flag; `apiFetch` preserves caller `AbortError`; `StudentLibrary` calls `abortStream()` on new chat | **Committed** | `11477d7` |

**Tests:** `tests/frontend/useLibraryChat.sessionPayload.test.js`, `tests/frontend/streamLibraryChat.abort.test.js`, `tests/frontend/learningNotify.test.js`.

**Neither `1d3408c` nor `54cce03` reverted these** — they only touched schedule send ordering, mode routing, and overlap.

**Uncommitted / never written:** no separate in-flight guard on `openExistingSession` beyond the above; no additional storm fixes sitting in working tree (verified `git status` clean on chat files post-`54cce03`).

---

## 3. PROD VERIFICATION — French five-mode suite

**Script:** `scripts/verify_prod_mode_suite.py`  
**API:** `https://kapsul.onrender.com`  
**Concept:** `la parité des taux d'intérêt (PPP)`  
**Docs:** International Finance TD4/IF5 PPP  
**Full JSON:** `tmp/prod-mode-suite-before-prompts.json`

### Before prompt fix (2026-07-17 run)

| Mode | Endpoint | Concept-specific? | Notes |
|------|----------|-------------------|-------|
| **Explication** | `/api/library/chat/{id}` SSE | ✅ Yes | IRP/PPP explanation from course docs |
| **Socratique** | `/api/socratic/{id}` | ✅ Yes | LOP/PPP arbitrage question, 1/3 |
| **Entraînement** | `/api/practice/{id}` | ❌ **No** | **Hardcoded break-even fallback** (100k€ CA, seuil de rentabilité) |
| **Vérification** | `/api/verify/{id}` | ✅ Yes | 5 PPP questions with options |
| **Révision** | `/api/revision/{id}` | ❌ **No** | Flashcards: charge cognitive + seuil de rentabilité (generic) |

#### Sample payloads (abbreviated)

**Socratique — OK**
```json
{
  "question": "Si un bien coûte 100 USD aux États-Unis et 90 EUR en Europe...",
  "questionNumber": 1,
  "totalQuestions": 3
}
```

**Entraînement — WRONG (server fallback)**
```json
{
  "context": "Une entreprise réalise un CA de 100 000€ avec des coûts variables de 60 000€ et des coûts fixes de 25 000€.",
  "questions": ["Calculez la marge sur coûts variables.", "Calculez le taux de marge.", "Calculez le seuil de rentabilité."]
}
```

**Vérification — OK**
```json
{
  "questions": [
    { "text": "Selon la théorie de la Parité des Pouvoirs d'Achat (PPP) absolue...", "options": [...] }
  ],
  "totalQuestions": 5
}
```

**Révision — WRONG (generic)**
```json
{
  "cards": [
    { "recto": "Charge cognitive", "verso": "Quantité d'information traitée..." },
    { "recto": "Seuil de rentabilité", "verso": "Niveau de CA où les recettes couvrent..." }
  ]
}
```

### After prompt fix (`faf18ca` — 2026-07-17 re-run)

**Health:** `"prompts_source": "prompts_example"` (enriched Practice/Revision in committed file)  
**Full JSON:** `tmp/prod-mode-suite-after-prompts.json`

| Mode | Endpoint | Concept-specific? | Notes |
|------|----------|-------------------|-------|
| **Explication** | `/api/library/chat/{id}` SSE | ✅ Yes | IRP/PPP from course docs |
| **Socratique** | `/api/socratic/{id}` | ✅ Yes | LOP/PPP question, 1/3 |
| **Entraînement** | `/api/practice/{id}` | ✅ **Yes** | PPP absolue/relative exercise (1200€ vs 1500$ panier) |
| **Vérification** | `/api/verify/{id}` | ✅ Yes | 5 PPP questions |
| **Révision** | `/api/revision/{id}` | ✅ **Yes** | 4 PPP flashcards (PPP absolu, PPP relatif, LOP, limites) |

#### Entraînement — FIXED (after)
```json
{
  "context": "En 2023, le prix d'un panier de biens en France était de 1 200 €... PPP absolue...",
  "questions": [
    "Calculez le taux de change d'équilibre selon la PPP absolue.",
    "Comparez ce taux d'équilibre avec le taux de change spot observé...",
    "Si l'inflation en France est de 3 % et aux États-Unis de 5 %..."
  ]
}
```

#### Révision — FIXED (after)
```json
{
  "subject": "International Finance IF5 - PPP",
  "cards": [
    { "recto": "Purchasing Power Parity (PPP) Absolu", "verso": "Théorie stipulant que le taux de change..." },
    { "recto": "PPP Relatif", "verso": "Version de la PPP basée sur les taux d'inflation..." }
  ]
}
```

### Checklist (completed 2026-07-17 post-`faf18ca`)

- [x] Explication → concept-specific stream (IRP/PPP)
- [x] Socratique → PPP/LOP question 1/3
- [x] Entraînement → PPP exercise (not break-even fallback)
- [x] Vérification → PPP quiz (5 questions)
- [x] Révision → PPP flashcards (not cognitive load / SR)
- [x] `prompts_source` = `prompts_example` with enriched Practice/Revision

---

## Files changed (prompt fix pass)

| File | Change |
|------|--------|
| `prompts_example.py` | Full `PRACTICE_SYSTEM` + `REVISION_SYSTEM` JSON contracts |
| `server.py` | `PROMPTS_SOURCE` + `prompts_source` in `/api/health` |
| `scripts/verify_prod_mode_suite.py` | Prod five-mode harness |
