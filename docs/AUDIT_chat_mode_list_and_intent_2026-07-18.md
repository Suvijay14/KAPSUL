# Audit: Chat mode overflow menu vs mode intent / labeling

**Date:** 2026-07-18  
**Scope:** Read-only audit of (1) hiding overflow modes from the “Plus/More” dropdown, and (2) mis-routing / mis-labeling when users free-type requests such as “fais moi un quizz…”.  
**Verdict preview:** Issue #1 is **UI configuration**, largely independent. Issues #2 and #3 share the **StudentLibrary send pipeline** but are **three distinct failure modes**, not one bug.

---

## Executive summary

| Issue | What users see | Root cause class | Related to #1? |
|-------|----------------|------------------|----------------|
| **#1** Overflow modes visible in demo | 6 extra modes in “Plus” dropdown | No `hidden` flag; `MODE_OVERFLOW` drives the menu | — |
| **#2a** Quiz answered in **Révision** | Flashcard UI or révision-labeled output | Active tab + `revisionChat` path; pin / classifier fail-open | No |
| **#2b** Quiz answered in **Explication** | Streamed prose, not MCQ quiz | Active tab wins at send time; classifier runs **after** generation | No |
| **#2c** Classifier inconsistency | Same phrase → different modes across sessions | LLM classifier (`mistral-small-latest`), high-confidence gate, 1.5s client timeout | No |
| **#3** **Vérification** badge on explanation + Mini-check | Label says Verification; body is explication schema | Badge uses **current tab**, not message generation mode; post-send `setMode` retro-labels | Partially (same tab state) |

**Are #1 and #2/#3 the same bug?** **No.** Hiding overflow entries is a localized UI config change in `studentChatModes.js` / `ModePicker`. Misclassification and mislabeling live in `StudentLibrary.jsx` → `useLibraryChat.js` → backend prompts/APIs, plus a separate UI labeling bug in `AssistantAnswerCard`.

**Are #2 and #3 one root cause?** **No — three mechanisms:**

1. **Send-time routing** — generation uses the tab active when Send is pressed; classifier does not gate the current turn.
2. **Classifier quality / timing** — LLM intent, strict `high`-only switch, short timeout, empty history, fail-open to current mode.
3. **Label/content decoupling** — streamed replies are badged from global `mode` state, not from the mode actually passed to the API; late tab switches rewrite badges on past bubbles.

---

## 1. Mode list / overflow menu (#1)

### 1.1 Where primary vs overflow modes are defined

The student library chat (production path: `StudentLibrary` → `StudentChatPanel` → `ModePicker`) uses two explicit arrays plus a full metadata list:

```1:5:src/kapsul/chat-mvp/studentChatModes.js
/** First five modes — always visible in the tab row. */
export const MODE_PRIMARY = ['explain', 'socratic', 'practice', 'check', 'recall'];

/** Less-frequent modes — grouped in the overflow menu. */
export const MODE_OVERFLOW = ['teach_back', 'metacog', 'rappel_libre', 'correction', 'entrelace', 'debat'];
```

All 11 modes share one `STUDENT_MODES` array (labels, colors, demo prompts, suggestions) at `studentChatModes.js:7-151`.

`ModePicker` builds the tab row from `MODE_PRIMARY` and the dropdown from `MODE_OVERFLOW`:

```128:135:src/kapsul/chat-mvp/ChatTemplates.jsx
  const primaryModes = MODE_PRIMARY.map((id) => localizeMode(
    STUDENT_MODES.find((m) => m.id === id),
    fr,
  ));
  const overflowModes = MODE_OVERFLOW.map((id) => localizeMode(
    STUDENT_MODES.find((m) => m.id === id),
    fr,
  ));
```

Overflow button renders `overflowModes.map(...)` at `ChatTemplates.jsx:214-228`.

### 1.2 Is there a `hidden` / `enabled: false` flag?

**No.** Nothing in `STUDENT_MODES` entries or `ModePicker` props filters by `hidden`, `enabled`, or feature flags. The only split is **array membership** in `MODE_PRIMARY` vs `MODE_OVERFLOW`.

**To hide the six overflow modes for a demo without deleting backend logic:**

| Approach | Effect |
|----------|--------|
| Set `MODE_OVERFLOW = []` (or a demo-specific export) | Removes “Plus” dropdown entries; primary 5 unchanged |
| Pass a filtered list into `ModePicker` (not implemented today) | Would need a new prop, e.g. `overflowModeIds` |
| Remove entries from `STUDENT_MODES` | Breaks `getModeById`, slash menu, API mapping for those ids |

**Recommended demo-only approach (diagnostic):** empty or shrink `MODE_OVERFLOW`; keep `STUDENT_MODES` and `MODE_TO_API` intact so backend and classifier remain valid.

### 1.3 Other UI surfaces that still expose all 11 modes

Hiding the overflow dropdown alone does **not** hide modes everywhere:

| Surface | File:line | Behavior |
|---------|-----------|----------|
| Slash `/` mode menu | `StudentChatPanel.jsx:869-878` | Maps **all** `STUDENT_MODES`, not `MODE_OVERFLOW` |
| Mode description expand | `ChatTemplates.jsx:96` | Hard-coded “11 modes d'apprentissage” |
| Legacy upload chat (`ChatMvp`) | `ChatInputMvp.jsx:86-88` | `MODE_ORDER` lists all 11 API keys |
| Demo preview | `DemoChatPreview.jsx:106` | Full `ModePicker` (same arrays) |
| Demo seed copy | `src/demo/seedData.js:85` | Lists all mode names |

Production student library uses `StudentChatPanel`, not `ChatInputMvp` (`ChatMvp.jsx:1159` is a separate flow).

### 1.4 Backend / classifier sync if UI hides modes

Overflow modes remain fully wired on the server:

| Layer | File:line | Notes |
|-------|-----------|-------|
| Stream mode prompts (all 11) | `prompts_example.py:87-132`, `server.py:784-793` | `STUDENT_MODE_PROMPTS` |
| Mode-intent classifier allow-list | `mode_intent_classifier.py:15-27` | `VALID_MODES` frozenset |
| Classifier guide examples | `mode_intent_classifier.py:29-52` | Includes all overflow modes |
| API endpoint | `server.py:3565-3575` | `/api/library/classify-mode-intent` |
| UI → API map | `studentChatModes.js:153-165` | `MODE_TO_API` |
| Guided actions → UI mode | `studentChatModes.js:171-177` | `ACTION_TO_UI_MODE` (`test` → `check`) |

**Important:** Selecting an overflow tab in the UI does **not** call a dedicated overflow API. `useLibraryChat.js` only special-cases socratic / practice / verify / revision; all overflow ids fall through to `streamLibraryChat` with `toLibraryStreamMode`, and unknown routes default to **`explication`**:

```22:35:src/kapsul/chat-mvp/structuredMessages.js
export function normalizeModeRoute(mode) {
  return MODE_ROUTE[mode] || 'explain';
}
// ...
export function toLibraryStreamMode(mode) {
  const route = normalizeModeRoute(mode);
  // ...
  return 'explication';
}
```

So hiding overflow modes from the menu is safe for backend stability; keeping them in `STUDENT_MODES` / prompts avoids classifier drift.

---

## 2. Mode intent classification (#2)

### 2.1 Entry points

| Piece | Location |
|-------|----------|
| Frontend API wrapper | `src/kapsul/chat-mvp/api.js:524-585` |
| Send handler | `src/kapsul/chat-mvp/StudentLibrary.jsx:590-758` |
| Pin / override logic | `src/kapsul/chat-mvp/modeIntentPin.js:1-58` |
| Backend handler | `server.py:3565-3575` |
| Classifier implementation | `mode_intent_classifier.py:55-154` |

`StudentLibrary.jsx` imports `classifyModeIntent`, `warmModeIntentClassifier` (`StudentLibrary.jsx:36`, `380-382`).

### 2.2 Classifier mechanism: LLM, not regex

`classify_mode_intent` is a **Mistral LLM call** (`mistral-small-latest`, `temperature=0.1`), not a keyword engine. Signals are documented in `MODE_INTENT_GUIDE` (`mode_intent_classifier.py:29-52`).

French quiz phrasing in the guide:

```29:31:mode_intent_classifier.py
verification — student explicitly asks to be quizzed or tested on knowledge
  (e.g. "quiz me", "test me", "check what I know", "fais-moi un quiz", "vérifie ma compréhension")
```

**Gap:** Informal **“quizz”** (double z) is not listed; only **“quiz”**. Spelling variance can contribute to inconsistent LLM outputs but is not the dominant issue (see send-order bug below).

Output is accepted only if `confidence == "high"` **and** `detected_mode != current_mode` (`mode_intent_classifier.py:143-148`). Otherwise fail-open → `detected_mode: null` (stay on current tab).

### 2.3 Critical: classifier does not affect the current message

In `handleSend`, schedule intent is awaited **before** chat, but mode intent runs **in parallel** with `sendMessage`, and the tab switch happens **after** `sendMessage` completes:

```713:758:src/kapsul/chat-mvp/StudentLibrary.jsx
      console.time('[send] classifyModeIntent');
      const classifyPromise = classifyModeIntent(
        text,
        currentApiMode,
        [],
        { timeoutMs: SEND_CLASSIFIER_TIMEOUT_MS },
      ).finally(() => console.timeEnd('[send] classifyModeIntent'));

      // ...
      await sendMessage(text, currentApiMode, sources, { /* ... */ });
      // ...
      classifyPromise.then((intent) => {
        const resolved = resolveModeFromIntent({ modeId, intent, pinTurnsRemaining: modePinTurnsRef.current });
        // ...
        if (resolved.switched) {
          setMode(resolved.effectiveModeId);
          // toast "Mode basculé → …"
        }
      });
```

**Implication:** Even a **perfect** classifier only retargets the **next** send. A user in **Explication** who types “fais moi un quizz” always gets an **explication stream** for that turn if the classifier would switch to verification.

This alone explains **quiz request → Explanation content**.

### 2.4 Active tab, pin, and override

| Mechanism | File:line | Behavior |
|-----------|-----------|----------|
| Send uses tab at click | `StudentChatPanel.jsx:447-450` → `handleSend(..., modeId, ...)` | `currentApiMode = MODE_TO_API[modeId]` |
| Manual tab pin (3 sends) | `modeIntentPin.js:4`, `StudentLibrary.jsx:585-586`, `749` | Honors manual pick unless overridden |
| High-confidence contradiction | `modeIntentPin.js:22-36` | Explicit intent overrides pin — but **only for tab state**, not current send |
| Classifier history | `StudentLibrary.jsx:717` | Always `[]` — no conversational context |

### 2.5 Timeout and fail-open

| Constant | Value | File:line |
|----------|-------|-----------|
| `SEND_CLASSIFIER_TIMEOUT_MS` | **1500 ms** | `StudentLibrary.jsx:50` |
| `MODE_INTENT_TIMEOUT_MS` (API default) | 3500 ms | `api.js:515` |
| Fail-open payload | `detected_mode: null`, `reason: classifier_*` | `api.js:517-576`, `mode_intent_classifier.py:66-70` |

On timeout, HTTP error, or non-high confidence, the UI **keeps the current tab** and still sends with that mode. This explains quiz-in-wrong-mode when the user never switched tab manually.

Warm-up: `warmModeIntentClassifier()` on chat active (`StudentLibrary.jsx:380-382`) reduces cold-start timeouts but does not fix send-order.

### 2.6 Routing table for the five primary modes (what actually runs)

`useLibraryChat.js:218-352`:

| UI id | API key | Generation path |
|-------|---------|-----------------|
| `explain` (+ overflow tabs) | `explication` | SSE `streamLibraryChat` + explication prompt |
| `socratic` | `socratique` | `socraticChat` JSON |
| `practice` | `entrainement` | `practiceChat` JSON |
| `check` | `verification` | `verifyChat` → `TemplateVerify` (5 MCQ JSON) |
| `recall` | `revision` | `revisionChat` → `TemplateRevision` (flashcards JSON) |

**Quiz → Révision:** User on **Révision** tab (`recall`) when sending “fais moi un quizz…” → `revisionChat` runs (`useLibraryChat.js:349-351`), **not** verification — regardless of wording, unless they switched tab first.

**Quiz → Explication:** User on **Explication** tab; stream uses `KAPSUL_EXPLICATION_SCHEMA` (short answer, steps, example, **mini-check**) — `prompts_example.py:74-76`.

### 2.7 French keyword coverage

| Signal | In classifier guide? | In client heuristics? |
|--------|----------------------|------------------------|
| `fais-moi un quiz` | Yes (`mode_intent_classifier.py:31`) | No (LLM only) |
| `quizz` (double z) | **No** | No |
| `teste-moi` / `vérifie` | Partial (“vérifie ma compréhension”) | No |
| `session de révision` / flashcards | Yes → `revision` (`mode_intent_classifier.py:38-39`) | No |

Regression scripts exist (`scripts/verify_mode_intent_hardening.py:176-206`) but live LLM variance remains; they document expected behavior, not deterministic routing.

### 2.8 Why three different outcomes for “quizz” are expected today

| Observed outcome | Most likely mechanism | Evidence |
|------------------|----------------------|----------|
| **Révision** | Tab = `recall` at send → `revisionChat` | `useLibraryChat.js:349-351`, `TemplateRevision` badge `ChatTemplates.jsx:1064` |
| **Explication** | Tab = `explain` at send → stream; classifier null or too late | `StudentLibrary.jsx:731-737`, `prompts_example.py:74-76` |
| **Vérification label, non-quiz body** | See §3 — labeling / late tab switch, not verify API | `AssistantAnswerCard` uses global `modeObj` |

These are **not** one shared misclassification bug; they combine tab state, send-order, and labeling.

---

## 3. Mode label vs actual content (#3)

### 3.1 Streamed replies: badge = current tab, not generation mode

`StudentChatPanel` derives one `modeObj` from the **active tab**:

```406:406:src/kapsul/chat-mvp/StudentChatPanel.jsx
  const modeObj = getModeById(mode, fr);
```

Every plain assistant bubble passes that object into the card:

```800:804:src/kapsul/chat-mvp/StudentChatPanel.jsx
                      <AssistantAnswerCard
                        content={m.content}
                        streaming={isStreamingThis}
                        sources={m.sources}
                        modeObj={modeObj}
```

The badge renders `modeObj.label` (`StudentChatPanel.jsx:169-175`). **Messages do not store `mode` or `modeId` in the library path** (contrast `ChatMessage.jsx:645` which reads `msg.mode` — never set by `useLibraryChat.js`).

**Consequence:** When `classifyPromise.then` calls `setMode('check')` after an explication stream finishes (`StudentLibrary.jsx:748-750`), **already-rendered bubbles re-badge** to **Vérification** while content remains explication-shaped (steps + **Mini-check** from explication schema). This matches screenshot #3.

### 3.2 Structured modes: label tied to template, not classifier

| Template | Badge source | File:line |
|----------|--------------|-----------|
| `TemplateVerify` | Hard-coded `getModeById('check')` | `ChatTemplates.jsx:883-921` |
| `TemplateRevision` | Hard-coded “Révision” | `ChatTemplates.jsx:1061-1064` |
| Streamed `AssistantAnswerCard` | **Current tab** `modeObj` | `StudentChatPanel.jsx:804` |

True verification content should appear only via `verifyData` + `TemplateVerify` (`useLibraryChat.js:334-346`), which enforces JSON MCQ (`prompts_example.py:232-250`). A step-by-step explanation with appended Mini-check is **explication stream output**, not verify API output.

### 3.3 “Pourquoi la balance des paiements…” under a Vérification badge

Two plausible paths:

1. **Mislabel (most likely):** User sent from **Explication** (or overflow streaming as explication); body generated correctly; classifier or user then moved tab to **Vérification**; badge updated retroactively (**§3.1**).

2. **Correct tab, wrong expectation:** User on **Vérification** tab; classifier correctly returns `null` for plain “why” questions (`mode_intent_classifier.py:104-105`); `verifyChat` runs and should yield MCQ UI — would **not** match “plain explanation + Mini-check” unless the user is looking at a **stream** bubble, not `TemplateVerify`.

Plain “why” content in verification tab should **not** produce explication Mini-check sections unless the verify path failed over to stream (no such fallback exists in code reviewed).

### 3.4 Same underlying “explication-with-mini-check” labeled Explication or Vérification?

**Yes — for streamed messages only.** The generator is driven by `body.mode` on the wire (`server.py:3609-3624`, `_resolve_mode_prompt`). The **visible badge** for streams is driven by React `mode` state, so the same explication-shaped payload can show **Explication** or **Vérification** depending on tab state at render time, especially after post-send `setMode`.

---

## 4. Evidence table (file:line)

| ID | Finding | File:line |
|----|---------|-----------|
| E1 | Primary bar = `MODE_PRIMARY` (5 ids) | `studentChatModes.js:2` |
| E2 | Overflow menu = `MODE_OVERFLOW` (6 ids) | `studentChatModes.js:5` |
| E3 | No `hidden` / `enabled` flag on modes | `studentChatModes.js:7-151`, `ChatTemplates.jsx:117-243` |
| E4 | Overflow dropdown maps `MODE_OVERFLOW` only | `ChatTemplates.jsx:132-135, 214-228` |
| E5 | Slash menu lists all `STUDENT_MODES` (11) | `StudentChatPanel.jsx:869-878` |
| E6 | Backend prompts for all 11 modes | `prompts_example.py:87-132` |
| E7 | Classifier `VALID_MODES` = 11 API keys | `mode_intent_classifier.py:15-27` |
| E8 | Classifier = LLM + `MODE_INTENT_GUIDE` | `mode_intent_classifier.py:55-127` |
| E9 | High confidence only; else null | `mode_intent_classifier.py:143-148` |
| E10 | `classifyModeIntent` fail-open | `api.js:517-576` |
| E11 | Client classify timeout **1500 ms** on send | `StudentLibrary.jsx:50, 718` |
| E12 | **`sendMessage` awaited before tab switch** | `StudentLibrary.jsx:731-758` |
| E13 | Classifier gets **empty history** | `StudentLibrary.jsx:717` |
| E14 | Mode pin = 3 sends | `modeIntentPin.js:4, 39-48` |
| E15 | Pin override on high-confidence intent | `modeIntentPin.js:22-36` |
| E16 | Verify path → structured quiz JSON | `useLibraryChat.js:334-346`, `prompts_example.py:232-250` |
| E17 | Revision path → flashcards JSON | `useLibraryChat.js:349-351`, `prompts_example.py:252-277` |
| E18 | Explication schema includes Mini-check | `prompts_example.py:74-76` |
| E19 | Stream badge uses **global** `modeObj` | `StudentChatPanel.jsx:406, 804, 169-175` |
| E20 | Library messages **do not set** `msg.mode` | `useLibraryChat.js` (no `mode` field on patch) |
| E21 | Overflow UI tabs stream as **`explication`** | `structuredMessages.js:22-35` |
| E22 | API classify endpoint | `server.py:3565-3575` |
| E23 | Demo chat uses same `ModePicker` arrays | `DemoChatPreview.jsx:106` |

---

## 5. Recommended fix sequence (diagnostic only — not implemented)

### Phase A — Demo ask (issue #1, low risk)

1. Introduce a demo-safe overflow list (e.g. `MODE_OVERFLOW_DEMO = []` or env flag) consumed by `ModePicker`, **or** temporarily clear `MODE_OVERFLOW` for demo builds.
2. Optionally filter slash menu (`StudentChatPanel.jsx:869`) and “11 modes” copy (`ChatTemplates.jsx:96`) for demo parity.
3. **Do not** remove modes from `STUDENT_MODE_PROMPTS` / `VALID_MODES` if backend logic should remain.

### Phase B — Correct routing for free-typed intent (issue #2, high impact)

1. **Await** `classifyModeIntent` (with reasonable timeout) **before** `sendMessage`, or cancel/restart send if mode changes — mirror schedule-intent ordering (`StudentLibrary.jsx:625-668` comment pattern).
2. Pass resolved `effectiveModeId` into `sendMessage`, not only `currentApiMode`.
3. Pass recent chat `history` into classify call (currently `[]`).
4. Align client timeout with API (≥3500 ms) or prefetch via `warmModeIntentClassifier` + cache.
5. Add explicit guide examples for **`quizz`**, **`teste-moi`**, **`fais-moi un quizz`** in `MODE_INTENT_GUIDE`.
6. Add integration tests for send-order (frontend), not only classifier unit tests in `scripts/verify_mode_intent_hardening.py`.

### Phase C — Label/content integrity (issue #3, medium impact)

1. Stamp each assistant message with `generationModeId` (UI id) or `apiMode` at send time in `useLibraryChat.js` / `patchLastAssistant`.
2. Render badges from **message** metadata in `AssistantAnswerCard`, not from parent `mode` prop.
3. When post-send tab switch is kept for UX, show toast only — **do not** rewrite prior message badges.
4. For structured templates, continue using template-local labels (`TemplateVerify`, `TemplateRevision`).

### Phase D — Overflow mode fidelity (optional, separate from demo hide)

1. Extend `MODE_ROUTE` / `toLibraryStreamMode` for overflow ids, or block overflow tabs until dedicated APIs exist — today they silently use explication prompts (**E21**).

---

## 6. Final verdicts

| Question | Answer |
|----------|--------|
| Are overflow visibility (#1) and mis-routing (#2) the same bug? | **No.** Independent config vs send/classifier pipeline. |
| Are misclassification and mislabeling (#2 vs #3) the same bug? | **No.** Three mechanisms: send-order, classifier/pin/timeout, and UI badge coupling. |
| One root cause, three symptoms? | **No** — combine tab-at-send, post-send classifier, and global badge state. |
| Can hiding overflow modes fix quiz routing? | **No.** |

---

## 7. Related tests and scripts (for fix validation)

| Asset | Purpose |
|-------|---------|
| `scripts/verify_mode_intent_hardening.py` | Classifier + pin simulation |
| `scripts/verify_mode_intent_live.py` | Live LLM phrasing table |
| `tests/test_route_ordering.py:112-121` | Classify route not shadowed |
| `tests/frontend/launchConceptChat.test.js` | Concept launch prompts (`check` vs `recall`) |

---

*End of audit — no application code was modified.*
