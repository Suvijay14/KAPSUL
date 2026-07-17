# Session work summary — 2026-07-17

What was diagnosed, fixed, deployed, and verified during this session.  
Covers: **chat mode routing**, **stale structured cards / overlap**, **prod prompts**, **request storm**, and **prod five-mode verification**.

**Prod:** https://kapsul-one.vercel.app/app · API https://kapsul.onrender.com

---

## Commits pushed to `main`

| Commit | Summary |
|--------|---------|
| `54cce03` | Fix library chat mode routing and structured card layout |
| `faf18ca` | Enrich prod structured prompts + `prompts_source` health probe |
| `cb423a8` | Document prod mode suite results after prompt enrichment |

Prior related commits (same week, already on `main` before this session’s routing pass):

| Commit | Summary |
|--------|---------|
| `1d3408c` | Stale structured cards, schedule-intent await, stream patch guard |
| `11477d7` | Thread-open request storm, session payload bridge, SSE abort |

---

## 1. Chat mode routing & UI bugs

### Problem (prod, French)

- Practice tab selected; user sent *« train me sur la parité des taux d'intérêt »* → **Socrate 1/3** card appeared instead of Entraînement.
- Previous turn stuck on **« En attente… »**.
- Structured card overlapped by sources bar and input.

### Diagnosis

**Wrong template → (c) stale structured card**, not wrong endpoint:

- Practice **does** call `POST /api/practice/{sessionId}` → writes `practiceData` → `TemplatePractice`.
- Root cause: prior Socratic card stayed visible/interactive; `resolveStructuredTemplate` checked `socraticData` before `practiceData` if dual keys existed.
- **« En attente… »** set by `TemplateSocratic` when `!submitted && isLatest && !superseded`; stuck when mode switched without superseding.

Full chain documented in [MODE_ROUTING_CHAT_PANEL_2026-07-17.md](./MODE_ROUTING_CHAT_PANEL_2026-07-17.md).

### Fixes (`54cce03` + prior `1d3408c`)

| Area | Change |
|------|--------|
| `structuredMessages.js` | `normalizeModeRoute`, `toLibraryStreamMode`, `structuredTemplate` tag; reject dual-payload messages |
| `useLibraryChat.js` | Route via normalized mode; supersede prior structured cards on send; `cancelStructured()` on mode switch; gen-token invalidation for in-flight Socratic |
| `StudentLibrary.jsx` | `await sendMessage()`; classifier mode switch resets pin; schedule-intent awaited before send (`1d3408c`) |
| `StudentChatPanel.jsx` | `resolveStructuredTemplate` for rendering; scroll `paddingBottom: 280`; sticky input `zIndex: 10` |
| `ChatTemplates.jsx` | `TemplateSocratic` `superseded` prop hides « En attente… » on abandoned cards (`1d3408c`) |

### Tests added / passing

- `tests/frontend/structuredMessages.test.js` — route normalization, dual-payload rejection
- `tests/frontend/useLibraryChat.structuredRouting.test.js` — cancel Socratic in-flight → Practice applies
- `npm run test:js` → **39/39 pass**
- GitHub CI green on `54cce03` and `faf18ca`

---

## 2. Prod prompts — generic answers

### Problem

Structured modes (especially **Entraînement**, **Révision**) returned generic content unrelated to the concept asked (e.g. seuil de rentabilité, charge cognitive instead of PPP).

### Diagnosis

| Finding | Detail |
|---------|--------|
| `prompts.py` gitignored | `.gitignore` line 22 — not in repo |
| Render loads | **`prompts_example`** via `except ImportError` in `server.py` |
| Practice fallback prompt | Was **57 chars**: `"Training mode: respond in JSON..."` |
| Revision fallback prompt | Was **42 chars**: `"Revision mode: respond in JSON..."` |
| Extra trap | `practice_chat` `JSONDecodeError` handler returns **hardcoded break-even exercise** (100k€ CA, coûts fixes) — prod returned this byte-for-byte before prompt fix |

**Verdict:** Prod has run `prompts_example` fallbacks for every mode since deploy; Practice often never reached a course-aware model response.

Full analysis: [PROMPTS_REQUESTSTORM_PRODVERIFY_2026-07-17.md](./PROMPTS_REQUESTSTORM_PRODVERIFY_2026-07-17.md) §1.

### Fixes (`faf18ca`)

| File | Change |
|------|--------|
| `prompts_example.py` | Full French `PRACTICE_SYSTEM` + `REVISION_SYSTEM` JSON contracts (course-aware rules, anti-generic) |
| `server.py` | `PROMPTS_SOURCE` variable; `/api/health` returns `"prompts_source": "prompts_example"` |
| `scripts/verify_prod_mode_suite.py` | Prod harness: register → session → all 5 modes on one concept |

### Recommended long-term options (documented, not all implemented)

- **A.** Render env vars (`KAPSUL_PRACTICE_PROMPT`, etc.) — best for IP-sensitive full prompts
- **B.** Enrich committed `prompts_example.py` — **done for Practice/Revision**
- **C.** Private repo / submodule with `prompts.py`
- **D.** Render Secret File mounted as `prompts.py`

Do **not** commit full `prompts.py` to public GitHub.

---

## 3. Request storm — three fixes status

Asked about unstaged WIP in `api.js` / `StudentLibrary.jsx`. That WIP was **schedule-intent ordering** → committed in **`1d3408c`**, not storm fixes.

| Fix | Status | Commit |
|-----|--------|--------|
| `openExistingSession` unblocked (async graph + learning notify) | ✅ Committed | `11477d7` |
| Duplicate `getLibrarySession` removed (`sessionPayloadBridge.js`) | ✅ Committed | `11477d7` |
| `streamLibraryChat` AbortController wired + `abortStream()` on new chat | ✅ Committed | `11477d7` |

Tests: `useLibraryChat.sessionPayload.test.js`, `streamLibraryChat.abort.test.js`, `learningNotify.test.js`.

---

## 4. Prod verification — French five-mode suite

**Script:** `python3 scripts/verify_prod_mode_suite.py`  
**Concept:** `la parité des taux d'intérêt (PPP)`  
**Docs:** International Finance TD4/IF5 PPP  
**API:** `https://kapsul.onrender.com`

### Before prompt fix (`tmp/prod-mode-suite-before-prompts.json`)

| Mode | Concept-specific? |
|------|-------------------|
| Explication | ✅ IRP/PPP stream |
| Socratique | ✅ LOP/PPP Q1/3 |
| Entraînement | ❌ Hardcoded break-even (100k€, seuil de rentabilité) |
| Vérification | ✅ 5 PPP MCQs |
| Révision | ❌ Charge cognitive + seuil de rentabilité |

### After prompt fix (`tmp/prod-mode-suite-after-prompts.json`)

| Mode | Concept-specific? |
|------|-------------------|
| Explication | ✅ IRP/PPP stream |
| Socratique | ✅ LOP/PPP Q1/3 |
| Entraînement | ✅ PPP panier 1200€/1500$, absolue + relative |
| Vérification | ✅ 5 PPP MCQs |
| Révision | ✅ 4 PPP flashcards (PPP absolu, relatif, LOP, limites) |

**Health after deploy:**
```json
{
  "ok": true,
  "prompts_source": "prompts_example"
}
```

---

## 5. Files created or modified (this session)

### Application code

| File | Purpose |
|------|---------|
| `src/kapsul/chat-mvp/structuredMessages.js` | Mode routing helpers, single-payload messages |
| `src/kapsul/chat-mvp/useLibraryChat.js` | Structured mode routing, supersede, cancel |
| `src/kapsul/chat-mvp/StudentLibrary.jsx` | Await send, mode pin, schedule await |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx` | Template resolution, overlap layout |
| `prompts_example.py` | Rich Practice/Revision JSON prompts for Render |
| `server.py` | `prompts_source` on `/api/health` |

### Scripts

| File | Purpose |
|------|---------|
| `scripts/verify_chat_mode_routing.mjs` | Client routing smoke + optional live API |
| `scripts/verify_prod_mode_suite.py` | Full prod five-mode verification |

### Tests

| File | Purpose |
|------|---------|
| `tests/frontend/structuredMessages.test.js` | Route + dual-payload tests |
| `tests/frontend/useLibraryChat.structuredRouting.test.js` | Socratic cancel → Practice (pre-existing, still passes) |

### Documentation

| File | Purpose |
|------|---------|
| [docs/MODE_ROUTING_CHAT_PANEL_2026-07-17.md](./MODE_ROUTING_CHAT_PANEL_2026-07-17.md) | Mode routing chain, wrong-template diagnosis, overlap, checklist |
| [docs/PROMPTS_REQUESTSTORM_PRODVERIFY_2026-07-17.md](./PROMPTS_REQUESTSTORM_PRODVERIFY_2026-07-17.md) | Prompts gitignore, Render load path, storm status, prod payloads |
| [docs/SESSION_WORK_SUMMARY_2026-07-17.md](./SESSION_WORK_SUMMARY_2026-07-17.md) | This file |

### Evidence artifacts (local, not committed)

| Path | Content |
|------|---------|
| `tmp/prod-mode-suite-before-prompts.json` | Prod payloads before prompt fix |
| `tmp/prod-mode-suite-after-prompts.json` | Prod payloads after prompt fix |

---

## 6. Deploy status

| Service | Trigger | Status |
|---------|---------|--------|
| **Render** (API) | Auto-deploy from `main` | Deployed — `prompts_source` visible on `/api/health` |
| **Vercel** (frontend) | Auto-deploy from `main` | Deployed with `54cce03` routing/overlap fixes |

Hard-refresh https://kapsul-one.vercel.app/app if CDN serves an old bundle.

---

## 7. How to re-verify

```bash
# Frontend unit tests
npm run test:js

# Client routing smoke
node scripts/verify_chat_mode_routing.mjs

# Prod five-mode suite (creates fresh test user each run)
python3 scripts/verify_prod_mode_suite.py

# Confirm prompt module on Render
curl -s https://kapsul.onrender.com/api/health | jq '{ok, prompts_source}'
```

### Manual UI checklist (French, one thread)

- [ ] **Explication** → streaming answer about concept asked
- [ ] **Socratique** → card 1/3 → answer → 2/3
- [ ] **Entraînement** → exercise on concept + grading submit box
- [ ] **Vérification** → 5-question quiz
- [ ] **Révision** → flashcards on concept
- [ ] Switch all five modes — no stale Socrate card, no « En attente… », no overlap with sources/input

---

## 8. Not done / out of scope

- Did **not** commit `prompts.py` (gitignored IP)
- Did **not** rewrite stream/RAG `STUDENT_MODE_PROMPTS` in `prompts_example` (still shorter than local `prompts.py`; Explication worked on PPP in prod anyway)
- Did **not** remove or change the hardcoded `practice_chat` JSONDecodeError fallback in `server.py` (prompt fix made it unreachable in PPP test; fallback still exists as safety net)
- Did **not** run browser UI automation on Vercel (API-level prod suite used instead)

---

## Quick links

| Topic | Doc |
|-------|-----|
| Mode routing chain + template bug | [MODE_ROUTING_CHAT_PANEL_2026-07-17.md](./MODE_ROUTING_CHAT_PANEL_2026-07-17.md) |
| Prompts + storm + prod payloads | [PROMPTS_REQUESTSTORM_PRODVERIFY_2026-07-17.md](./PROMPTS_REQUESTSTORM_PRODVERIFY_2026-07-17.md) |
| This summary | [SESSION_WORK_SUMMARY_2026-07-17.md](./SESSION_WORK_SUMMARY_2026-07-17.md) |
