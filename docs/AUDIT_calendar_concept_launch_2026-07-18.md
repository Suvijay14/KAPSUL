# Audit: Calendar / Subjects concept launch → Chat composer

**Date:** 2026-07-18  
**Scope:** Clicking a scheduled-review row in Calendar (or concept row in Subjects) navigates to Chat with Revision mode but leaves a garbled/truncated composer prompt and an empty thread.

---

## Summary

| Area | Finding |
|------|---------|
| Click handler | `StudentCalendarScreen.jsx:638-640` → `launchReviewFromScheduledReview` |
| Prompt source | `launchConceptChat.js:66-76` builds a fresh FR/EN revision string from `review.concept_name` |
| Intended UX | **Populate composer only** — same as `GuidedActionCard.jsx:140-141` (`onInsertPrompt`, never auto-send) |
| Root cause | Draft prompt lived only in React `seedPrompt` state; `applyLaunch` cleared `chatPersist.pendingLaunch` before the composer mounted. Remounts (`key={sessionId}`, screen navigation, StrictMode) dropped the draft while a stale partial `val` could remain |
| Fix | Persist draft in `chatPersist.pendingDraftPrompt`, apply after chat UI is ready, re-apply on panel remount via `seedPromptKey` |

---

## 1. Click path (Calendar)

**File:** `src/kapsul/student/StudentCalendarScreen.jsx`

| UI | Handler | Test id |
|----|---------|---------|
| Selected-day row arrow | `handleReviewConcept` → `launchReviewFromScheduledReview(setScreen, review, fr)` | `review-concept-{id}` |
| “Review now →” bulk | `handleReviewNow` → `launchBulkReviewFromScheduledReviews` | `calendar-review-now` |

Prompt for a single row (`launchConceptChat.js:66-76`):

```js
draftPrompt: fr
  ? `Lance une session de révision sur ${label}.`
  : `Start a revision session on ${label}.`
```

Subjects uses the richer `buildConceptLaunchPrompt` when mastery state is known (`SubjectsScreen.jsx:126-141`).

---

## 2. Prompt construction — not concatenation at source

The launch helpers always build a **fresh** string from the clicked concept’s label. There is no string concatenation with prior concepts in `launchConceptChat.js`.

Garbled fragments like `...internationales ?.` are consistent with:

1. A **full** draft being inserted, then the panel **remounting** (session id key) with `val` reset while a subsequent partial write or stale textarea state shows only the tail, or  
2. `pendingLaunch` being **consumed on first effect run** while `StudentChatPanel` is not yet mounted (`uiReady` gate or `!chatActive`), so the draft never reaches the composer.

---

## 3. Intended behavior: populate, not auto-send

| Pattern | Behavior |
|---------|----------|
| `GuidedActionCard` | `onInsertPrompt(promptText)` — user sends manually |
| Calendar / Subjects / Dashboard | `launchConceptChat` → `draftPrompt` in `chatPersist` → composer seed |
| `StudentLibrary.handleSend` | Only runs on explicit send — **not** invoked by concept launch |

**Decision:** Keep populate-only UX (matches GuidedActionCard).

---

## 4. Race / ordering

Sequence before fix:

```
Calendar click
  → chatPersist.pendingLaunch = { mode, draftPrompt, … }
  → setScreen('chat')          // StudentLibrary was unmounted on Calendar
  → dispatch kapsul:pending-launch   // often no listener yet

StudentLibrary mount
  → uiReady=false (loading shell, no StudentChatPanel)
  → useEffect applyLaunch: pendingLaunch=null, setSeedPrompt(draft)  // React state only
  → uiReady=true → StudentChatPanel key=sessionId mounts
  → sessionId may change (restore / prepare) → panel remounts, val=''
  → seedPrompt effect may not re-fire if pendingLaunch already cleared
```

**Mode switch** via `applyLaunch` → `setMode('recall')` does not clear composer (`handleModeChange` is not called). Mode visibility guard keeps `recall` visible (`studentChatModes.js:2`).

**Session prep** (`prepareSession`, `openExistingSession`) can change `sessionId` and remount `StudentChatPanel` (`StudentLibrary.jsx:1027` `key={sessionId ?? 'no-session'}`), interrupting draft application.

---

## 5. Fix (implemented)

1. **`chatPersist.pendingDraftPrompt`** — survives unmount / StrictMode double mount.  
2. **`launchConceptChat`** — writes `pendingDraftPrompt` and `mode` synchronously.  
3. **`StudentLibrary.applyLaunch`** — increments `seedPromptKey`, keeps `pendingLaunchMeta` for practice targeting until send.  
4. **Auto-prepare** — if launch arrives while `!chatActive` but docs are selected, call `prepareSession` before seeding.  
5. **`StudentChatPanel`** — apply draft when `seedPromptKey` changes; fallback read from `chatPersist.pendingDraftPrompt`; clear after insert; on `sessionId` change, re-apply pending draft or clear composer.

---

## 6. Verification

- [ ] Calendar: click several “Selected day” arrow rows → full revision prompt in composer, Revision mode, empty thread until Send.  
- [ ] Subjects: per-concept review rows → same.  
- [ ] Switch between concepts → each prompt replaces the previous cleanly (no tail fragments).  
- [ ] `npm run test:js -- tests/frontend/launchConceptChat.test.js tests/frontend/calendarReview.test.jsx tests/frontend/pendingLaunchDraft.test.jsx`

---

## Files touched

| File | Role |
|------|------|
| `src/kapsul/chat-mvp/chatPersist.js` | `pendingDraftPrompt`, `pendingLaunchMeta` |
| `src/kapsul/student/launchConceptChat.js` | Sync persist on launch |
| `src/kapsul/chat-mvp/StudentLibrary.jsx` | Robust applyLaunch + auto-prepare |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx` | Reliable insert + session remount handling |
| `tests/frontend/pendingLaunchDraft.test.jsx` | Regression tests |

**Not modified:** `handleSend` mode-routing / send-order (`modeIntentPin.js`), Learning Path Stepper, diagram generation.
