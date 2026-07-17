# Library chat — mode routing, stale cards & overlap

**Date:** 2026-07-17  
**Scope:** Student chat panel (`StudentLibrary` → `StudentChatPanel` → `useLibraryChat`)  
**Prod:** https://kapsul-one.vercel.app/app · API https://kapsul.onrender.com  
**Commits:** `1d3408c` (stale structured + schedule race) · `54cce03` (routing normalization + overlap)

---

## 1. Mode routing chain (end to end)

| Step | File | Input | Output |
|------|------|-------|--------|
| 1. Tab UI | `StudentLibrary.jsx` | User clicks tab | `mode` = UI id (`explain`, `socratic`, `practice`, `check`, `recall`) |
| 2. Send | `StudentChatPanel.jsx` | Submit | `onSend(text, mode, sources)` |
| 3. API key | `StudentLibrary.jsx` `handleSend` | `modeId` | `currentApiMode = MODE_TO_API[modeId]` |
| 4. Router | `useLibraryChat.js` `sendMessage` | `activeMode` (API key) | Branch: socratic / practice / verify / revision / stream |
| 5. HTTP | `api.js` | session + message | Endpoint (see table below) |
| 6. Message | `structuredMessages.js` | API JSON | Single data key on assistant message |
| 7. Render | `StudentChatPanel.jsx` | message | Template component |

### UI id → API key (`studentChatModes.js`)

| Tab (UI) | `MODE_TO_API` | Route bucket |
|----------|---------------|--------------|
| `explain` | `explication` | stream |
| `socratic` | `socratique` | `/api/socratic` |
| `practice` | `entrainement` | `/api/practice` |
| `check` | `verification` | `/api/verify` |
| `recall` | `revision` | `/api/revision` |

### `sendMessage` branches (`useLibraryChat.js`)

```
activeMode (API key or UI id, normalized)
  │
  ├─ socratic  → socraticChat()           → socraticData   → TemplateSocratic
  ├─ practice  → practiceChat()           → practiceData   → TemplatePractice
  ├─ verify    → verifyChat()             → verifyData     → TemplateVerify
  ├─ revision  → revisionChat()           → revisionData   → TemplateRevision
  └─ explain   → streamLibraryChat()      → content (+ sources) → AssistantAnswerCard
```

### `runStructured` (practice / verify / revision)

```js
// useLibraryChat.js — simplified
const runStructured = async (thinkingLabel, apiFn, dataKey) => {
  // 1. Add thinking row (socraticThinking: true)
  // 2. await apiFn()
  // 3. Remove thinking row; append createStructuredAssistantMessage(dataKey, data)
};
```

### Data keys → templates

| Data key | Template | File |
|----------|----------|------|
| `socraticData` | `TemplateSocratic` | `ChatTemplates.jsx` |
| `practiceData` | `TemplatePractice` | `ChatTemplates.jsx` |
| `verifyData` | `TemplateVerify` | `ChatTemplates.jsx` |
| `revisionData` | `TemplateRevision` | `ChatTemplates.jsx` |
| (none, `content`) | `AssistantAnswerCard` | `StudentChatPanel.jsx` |

---

## 2. Wrong-template bug — diagnosis

**Reported (prod, FR):** Practice tab selected; message *« train me sur la parité des taux d'intérêt »*; assistant showed **Socrate 1/3**, not Entraînement.

### Verdict: **(c) stale structured card — not (a), (b), or (d) alone**

| Hypothesis | Verdict | Why |
|------------|---------|-----|
| **(a)** Practice calls `/api/socratic` | **No** | `isPracticeMode` → `practiceChat()` → `POST /api/practice/{sessionId}` |
| **(b)** Response written to wrong key | **No** | `runStructured(..., 'practiceData')` → `createStructuredAssistantMessage('practiceData', …)` |
| **(c)** Stale `socraticData` / wrong template pick | **Yes (primary)** | Previous Socratic turn stayed visible and interactive; user read it as the Practice reply. Dual-key messages would also pick Socratic first (fixed). |
| **(d)** Tab changed but `sendMessage` read wrong mode | **No for API call** | `handleSend` always passes `MODE_TO_API[modeId]` from the highlighted tab at submit time |

### How (c) happened

1. User completed or abandoned a **Socratic** turn (card shows **1/3**).
2. User switched to **Practice** and sent a new message.
3. Without superseding:
   - Old Socratic card could remain **`isLatest`** if the new send was blocked (`structuredInFlightRef`) or failed silently (`sendMessage` was not awaited).
   - Or old card showed **« En attente… »** when it became `!isLatest` (see §3).
4. `resolveStructuredTemplate` previously checked **`socraticData` before `practiceData`** — any message with both keys always rendered Socratic.

---

## 3. « En attente… » / « Waiting… » — diagnosis

**Source:** `TemplateSocratic` · i18n key `waiting` (`fr`: « En attente… »)

**Shown when:** input hidden and `!submitted && isLatest && !superseded`

```jsx
// ChatTemplates.jsx — footer of Socratic card
{submitted ? t.answerSent
  : isLatest && !superseded ? t.waiting
  : null}
```

| State | What user sees |
|-------|----------------|
| Latest, not submitted, not superseded | **En attente…** (waiting for user answer — misleading label) |
| Latest, submitted, waiting for API | Réponse envoyée |
| Not latest, not superseded (old turn) | **En attente…** forever ← **bug** |
| Superseded (`structuredSuperseded: true`) | Nothing (fixed) |

**Timeout / error paths**

| Path | Behavior |
|------|----------|
| `socraticChat` / `practiceChat` | `CHAT_CLIENT_TIMEOUT_MS` = 60s (`api.js`) |
| On error | Thinking row removed; `appendThreadError` adds error bubble |
| On mode switch | `cancelStructured()` bumps gen token, removes thinking rows, marks prior structured cards `structuredSuperseded` |
| On new send | All non-superseded structured cards marked superseded before routing |

---

## 4. Fixes applied

### `1d3408c` — stale structured + schedule race

- Await `detectScheduleIntent` before chat send (no quiz/stream during schedule 401).
- `cancelStructured()` on manual tab change (`handleModeChange`).
- `structuredGenRef` invalidates in-flight Socratic when mode switches.
- Supersede prior structured cards at start of each `sendMessage`.
- `patchLastPlainAssistant` — stream tokens no longer patch structured rows.
- `TemplateSocratic`: `superseded` prop hides « En attente… » on abandoned cards.

### `54cce03` — routing normalization + overlap

| Area | Change |
|------|--------|
| `structuredMessages.js` | `normalizeModeRoute`, `toLibraryStreamMode`, `structuredTemplate` tag |
| Dual payloads | `resolveStructuredTemplate` returns `null` if more than one `*Data` key |
| `createStructuredAssistantMessage` | Strips other `*Data` keys and `structuredSuperseded` |
| `useLibraryChat.js` | Mode checks use `normalizeModeRoute`; stream uses `toLibraryStreamMode` |
| `StudentLibrary.jsx` | `await sendMessage(...)`; classifier switch resets mode pin |
| `StudentChatPanel.jsx` | Scroll `paddingBottom: 280`; input `sticky` + `zIndex: 10`; structured cards `zIndex: 1` |

### Rule enforced

> **One assistant message = one structured payload.** Never `socraticData` + `practiceData` on the same row.

---

## 5. Overlap (structured card vs sources bar / input)

**Cause:** Message scroll area had `paddingBottom: 48` while input + sources bar ≈ 200–240px; input used `zIndex: 2` over content.

**Fix:** `paddingBottom: 280`, sticky footer `zIndex: 10`, light top shadow when latest message is structured.

---

## 6. Practice personalization (Mistral prompt — report only)

**Endpoint:** `POST /api/practice/{session_id}` · `server.py` `practice_chat`

**Messages sent to Mistral:**

```python
mistral_messages = [
    {
        "role": "system",
        "content": PRACTICE_SYSTEM + _socratic_course_context(session_id),
    },
    {
        "role": "user",
        "content": f"[Difficulté demandée: {difficulty}]\n{message}",
    },
]
```

| Input | Included? |
|-------|-----------|
| User concept (e.g. parité des taux d'intérêt) | **Yes** — in `user.content` after difficulty tag |
| RAG / course context | **Yes** — `_socratic_course_context` appends `master_md[:2000]` to system |
| Full RAG chunks | **No** — only session `master_md` slice, not per-chunk retrieval |

**Prompt quality note:** Rich prompt lives in `prompts.py` (`PRACTICE_SYSTEM`). Fallback in `prompts_example.py` is generic. If Render deploys without `prompts.py`, exercises may ignore the asked concept despite it being in the user message.

**Not changed in this ticket** (per request): prompt text.

---

## 7. Test evidence

### Unit / integration (local)

```bash
npm run test:js
# Test Files  9 passed (9)
# Tests       39 passed (39)
```

Key files:

- `tests/frontend/structuredMessages.test.js` — route normalization, dual-payload rejection
- `tests/frontend/useLibraryChat.structuredRouting.test.js` — cancel Socratic in-flight → Practice applies `practiceData` only

### Routing smoke script

```bash
node scripts/verify_chat_mode_routing.mjs
# practice → route=practice stream=entrainement
# dual-payload template=null
# practice msg template=practice
```

With auth:

```bash
KAPSUL_TOKEN=<jwt> node scripts/verify_chat_mode_routing.mjs
# Hits /api/socratic, /api/practice, /api/verify, /api/revision for one session
```

### CI & deploy

| Check | Result |
|-------|--------|
| GitHub Actions `29574258593` | ✅ success |
| `main` HEAD | `54cce03` |
| Render `/api/health` | ✅ `mistral`, `supabase_configured`, `library_db` true |

### Manual prod checklist (FR)

After hard refresh on https://kapsul-one.vercel.app/app:

- [ ] **Explication** → streaming markdown answer  
- [ ] **Socratique** → card 1/3 → reply → 2/3  
- [ ] **Entraînement** → exercise on asked concept + grading submit box  
- [ ] **Vérification** → QCM quiz  
- [ ] **Révision** → flashcards  
- [ ] Switch all five in one thread → no stale Socrate card, no stuck « En attente… », no overlap with sources/input  

---

## 8. Key file index

| File | Role |
|------|------|
| `src/kapsul/chat-mvp/studentChatModes.js` | Tab ids, `MODE_TO_API`, suggestions |
| `src/kapsul/chat-mvp/StudentLibrary.jsx` | `handleSend`, `handleModeChange`, session |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx` | Message list, templates, input/sources chrome |
| `src/kapsul/chat-mvp/useLibraryChat.js` | `sendMessage`, `runStructured`, `cancelStructured` |
| `src/kapsul/chat-mvp/structuredMessages.js` | Payload helpers, `resolveStructuredTemplate` |
| `src/kapsul/chat-mvp/api.js` | `socraticChat`, `practiceChat`, `verifyChat`, `revisionChat`, `streamLibraryChat` |
| `src/kapsul/chat-mvp/ChatTemplates.jsx` | `TemplateSocratic`, `TemplatePractice`, … |
| `server.py` | `/api/practice`, `/api/socratic`, … |
| `scripts/verify_chat_mode_routing.mjs` | Post-deploy smoke |

---

## 9. Flow diagram

```mermaid
sequenceDiagram
  participant U as User
  participant P as StudentChatPanel
  participant L as StudentLibrary
  participant H as useLibraryChat
  participant A as api.js
  participant R as Render API

  U->>P: Submit (mode=practice)
  P->>L: handleSend(text, practice)
  L->>L: MODE_TO_API → entrainement
  L->>H: sendMessage(text, entrainement)
  H->>H: supersede prior structured cards
  H->>H: isPracticeMode → runStructured
  H->>A: practiceChat(session, text)
  A->>R: POST /api/practice/{id}
  R-->>A: JSON exercise
  A-->>H: data
  H->>H: createStructuredAssistantMessage(practiceData)
  H-->>P: messages with practiceData
  P->>P: resolveStructuredTemplate → TemplatePractice
```
