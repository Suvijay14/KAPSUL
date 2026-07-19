# Audit: Helper Mode / Guided Assistance System

**Date:** 2026-07-19  
**Scope:** Diagnostic only — no code changes  
**Symptom reported:** Onboarding completes (3 screens), but no contextual tips appear anywhere (Hub, Chat, Calendar, Subjects). Top bar shows ⏸ next to FR/EN.

---

## Executive summary

The helper mode system is **not missing**. Substantial infrastructure was built: toggle UI, React context, tip component, all seven spec tip strings, Supabase persistence for `helper_mode_enabled` and `dismissed_tips`, and trigger hooks in five screens. **Silence is expected when helper mode is OFF**, and the ⏸ icon in the header means exactly that.

The most likely root cause of “zero tips everywhere” is **`helper_mode_enabled === false`** (pause icon visible). Secondary gaps: **Hub and Subjects have no tip triggers by design**, editor/mini-check/stepper tips only fire on deeper interactions, there are **no tests or debug logs**, and post-onboarding Hub empty states give **little first-action guidance** independent of helper mode.

**Implementation estimate:** ~**75–80% of the spec is coded** — wiring exists but UX is blocked by state, gating conditions, and missing polish (Hub guidance, tests, observability).

**Recommended fix scope:** **Fix specific broken/misleading pieces** — not build from scratch. Priority: confirm onboarding → DB → toggle sync for `helper_mode_enabled`, then validate tip gating with helper ON; add Hub first-visit guidance and tests as follow-ups.

---

## 1. Is the helper mode toggle state actually being read?

### 1a. Which component renders the ⏸/▶ button?

**`AppHeader.jsx`** — student-only button next to `LanguageSwitcher`.

```74:85:src/kapsul/AppHeader.jsx
  const helperOn = profile?.helper_mode_enabled !== false;

  const toggleHelperMode = () => {
    if (!user?.id || !token) return;
    const newValue = !helperOn;
    setProfile((prev) => ({ ...prev, helper_mode_enabled: newValue }));
    patchProfile(user.id, token, { helper_mode_enabled: newValue }).then(({ ok }) => {
      if (!ok) {
        setProfile((prev) => ({ ...prev, helper_mode_enabled: !newValue }));
      }
    });
  };
```

```214:236:src/kapsul/AppHeader.jsx
      {user?.role === 'student' && (
        <button
          type="button"
          ...
          onClick={toggleHelperMode}
          title={helperOn ? tc('helperMode.tooltipOn') : tc('helperMode.tooltipOff')}
          ...
        >
          {helperOn ? (
            <Icons.Play size={14} style={{ color: '#2563EB' }} />
          ) : (
            <Icons.Pause size={14} style={{ color: '#94A3B8' }} />
          )}
        </button>
      )}
```

### 1b. What state does it toggle?

| Layer | Field | Location |
|-------|-------|----------|
| React | `profile.helper_mode_enabled` | `AuthContext` via `useAuth()` |
| Reader | `HelperTipsContext` | `helperOn = profile?.helper_mode_enabled !== false` |
| Writer (toggle) | `patchProfile(..., { helper_mode_enabled })` | `onboardingApi.js` → `PATCH /api/v1/students/{id}/profile` |
| Writer (onboarding) | `patchOnboarding(..., { helper_mode_enabled })` | `OnboardingOverlay.jsx` → `PATCH /api/v1/students/{id}/onboarding` |

There is no Zustand store, no i18next flag, and no dedicated React context for helper mode beyond `AuthContext` profile + `HelperTipsContext` consumer.

### 1c. Is state persisted?

**Yes — Supabase `kapsul_users`**, not localStorage.

| Column | Migration | Default |
|--------|-----------|---------|
| `helper_mode_enabled` | `supabase/migrations/p9_onboarding_helper_mode.sql` | `true` |
| `dismissed_tips` | same | `'{}'` |

Backend: `auth.py` — `get_student_profile`, `update_student_profile`, `update_onboarding`.  
Frontend bootstrap: `GET /api/v1/students/{id}/profile` after auth (`AuthContext.jsx:46–60`).

**localStorage keys related to onboarding:** only `kapsul_pending_onboarding` (`onboardingStorage.js`) — legacy gate flag, **not** helper mode.

### 1d. Does anything read this state and conditionally render a tip?

**Yes.** `HelperTipsContext.showTip()` gates on three conditions:

```16:24:src/kapsul/onboarding/HelperTipsContext.jsx
  const showTip = useCallback((tipId) => {
    if (!onboardingDone) return;
    if (!helperOn) return;
    if (dismissed.includes(tipId)) return;
    setActiveTip((current) => {
      if (current) return current;
      return tipId;
    });
  }, [onboardingDone, helperOn, dismissed]);
```

When `activeTip` is set, `HelperTip` renders as a fixed bottom-right card (`HelperTip.jsx`, `zIndex: 9000`).

**Provider placement:** `HelperTipsProvider` wraps all student screens inside `App.jsx:287–299`. `AppHeader` sits **outside** the provider but reads the same `profile` from `AuthContext` — toggle and tips stay in sync.

---

## 2. Was any tip component ever built?

### 2a. Component search

| Name searched | Found? | File |
|---------------|--------|------|
| `HelperTip` | ✅ | `src/kapsul/onboarding/HelperTip.jsx` |
| `HelperTipsContext` / `HelperTipsProvider` | ✅ | `src/kapsul/onboarding/HelperTipsContext.jsx` |
| `TipCard`, `GuideTip`, `HelperCard`, `ContextualTip` | ❌ | — |

**Not the same system:** `GuidedActionCard.jsx` = post-response recommendation card (rule engine), not onboarding helper tips.

### 2b. Spec copy strings

All seven strings exist in **`src/kapsul/i18n/locales/en/common.json`** under `helperTip.*` (and FR equivalents):

| Tip ID | EN copy (truncated) |
|--------|---------------------|
| `tip_chat_first_open` | "Try Socratic mode — instead of giving you the answer…" |
| `tip_practice_mode` | "Practice mode gives you a real exercise…" |
| `tip_mini_check` | "These 3 questions check if you really understood…" |
| `tip_editor_diagram` | "You can generate a diagram from any section…" |
| `tip_calendar_open` | "Your revision sessions are planned automatically…" |
| `tip_live_data_toggle` | "With this ON, Kapsul adds real live data…" |
| `tip_learning_path_stepper` | "This shows your 4-step path for this concept…" |

Mapped in `HelperTip.jsx:15–23` via `TIP_KEYS`.

### 2c. Where rendered / what triggers

| Tip ID | Trigger file | Trigger condition |
|--------|--------------|-------------------|
| `tip_chat_first_open` | `StudentChatPanel.jsx:465–467` | `useEffect` on mount |
| `tip_practice_mode` | `StudentChatPanel.jsx:469–473` | `mode === 'practice'` |
| `tip_live_data_toggle` | `StudentChatPanel.jsx:475–481` | First enable of a RAG source |
| `tip_mini_check` | `MiniCheckQuiz.jsx:15–19` | `questions.length > 0` |
| `tip_editor_diagram` | `EditorPanel.jsx:246–248` | `useEffect` on mount |
| `tip_calendar_open` | `StudentCalendarScreen.jsx:525–527` | `useEffect` on mount |
| `tip_learning_path_stepper` | `LearningPathStepper.jsx:236–240` | `data?.stages?.length` after fetch |

**Tip content was added.** This is not a copy gap.

---

## 3. Was any trigger logic built?

**Yes — all seven spec triggers have `showTip(...)` calls.**

| Spec event | Built? | Caveat |
|------------|--------|--------|
| First Chat visit | ✅ | Only when **`StudentChatPanel` mounts** — requires `chatActive === true` in `StudentLibrary.jsx`. Document-picker phase (no session) does **not** mount the panel. |
| First Practice tab | ✅ | Fires on mode switch to `practice`. |
| First mini-check | ✅ | Requires server-generated mini-check questions on an assistant turn. |
| First Editor open | ✅ | **`EditorPanel` only mounts when `editorOpen`** (`StudentLibrary.jsx:1224–1249`). Collapsed “Doc” strip does not trigger. |
| First Calendar open | ✅ | Fires on `StudentCalendarScreen` mount. |
| First live-data toggle | ✅ | Fires when a source goes from disabled → enabled. |
| First LearningPathStepper | ✅ | Requires concept with fetched learning-path stages. |

**Hub and Subjects:** no `showTip` calls anywhere — **not in the seven-trigger spec**.

**Demo mode:** `StudentLibrary.jsx:1053–1058` renders `DemoChatPreview` instead of `StudentChatPanel` — **no helper tips in demo chat**.

---

## 4. Dismissal / once-only persistence

**Built end-to-end.**

| Piece | Location |
|-------|----------|
| DB column | `dismissed_tips text[]` (`p9_onboarding_helper_mode.sql`) |
| Read | `profile.dismissed_tips` in `HelperTipsContext` |
| Write on dismiss | `HelperTip.jsx:40–53` → `patchProfile({ dismissed_tips: [...] })` |
| API | `PATCH /api/v1/students/{id}/profile` (`server.py:4566–4581`, `auth.py:363–384`) |
| Gate | `if (dismissed.includes(tipId)) return` in `showTip` |

**Single active tip:** only one `activeTip` at a time; concurrent `showTip` calls queue behind the first non-dismissed tip until dismiss.

**No localStorage** for dismissed tips — server is source of truth.

---

## 5. Did onboarding store the helper mode choice?

### Where stored

**Screen 3** of `OnboardingOverlay.jsx` — user picks Yes (`helperMode = true`) or No (`false`), then `saveOnboarding()`:

```150:165:src/kapsul/onboarding/OnboardingOverlay.jsx
      const { ok, data } = await patchOnboarding(user.id, token, {
        onboarding_goal: goal,
        onboarding_level: level,
        helper_mode_enabled: helperMode,
        skipped: false,
      });
      ...
      setProfile((prev) => ({
        ...
        helper_mode_enabled: helperMode,
      }));
```

Persisted to `kapsul_users.helper_mode_enabled` via `auth.py:update_onboarding`.

### Does the toggle reflect onboarding on first render?

**It should**, via the same `profile.helper_mode_enabled` field loaded from:

1. `auth/me` → `_attach_profile()` (`auth.py:212–224`)
2. `GET /api/v1/students/{id}/profile` (`AuthContext` on login)

**Default when missing:** `true` (`!== false` normalization in `profileFromUser`, `_onboarding_defaults`, DB default).

### If user chose “Yes, guide me” but sees ⏸ (OFF)

That indicates **`helper_mode_enabled` is `false` in client profile** — either:

- User selected “I'll explore on my own” (No),
- User toggled OFF after onboarding,
- Onboarding PATCH failed (UI shows `onboarding.saveError`; overlay stays),
- **Migration `p9` not applied** would cause onboarding PATCH to fail entirely (not silent success),
- Stale profile unlikely on same session (local `setProfile` updates immediately on save).

**The pause icon alone explains zero tips** without any other wiring bug.

---

## 6. Debug signals

### 6a. Console logs / warnings

**None.** No `console.log/warn/error` mentioning helper mode, tips, or guidance in `src/`.

### 6b. React DevTools component names

Search for: `HelperTipsProvider`, `HelperTip`, `HelperTipsContext`.  
Tip card exposes `data-tip-id="{tipId}"` on the DOM node.

### 6c. localStorage keys (from code)

| Key | Purpose | Helper-related? |
|-----|---------|-----------------|
| `kapsul_token` | Auth session | No |
| `kapsul_pending_onboarding` | Legacy pending flag | No |
| `kapsul-demo-mode` | Demo toggle | Indirect (demo chat skips tips) |
| Library/session cache keys | Chat persist | No |

**No** `kapsul_helper_mode`, `kapsul_dismissed_tips`, or `kapsul_onboarding_completed` in frontend storage.

### 6d. Cookies

No helper-specific cookies in codebase; auth is Bearer token in localStorage.

### Recommended manual checks (DevTools)

1. **Network:** after onboarding, confirm `PATCH .../onboarding` body includes `"helper_mode_enabled": true|false` and 200 response.
2. **Network:** `GET .../profile` returns matching `helper_mode_enabled` and `dismissed_tips: []`.
3. **React:** inspect `AuthProvider` → `profile.helper_mode_enabled`.
4. **DOM:** with helper ON, navigate to Calendar — look for `[data-tip-id="tip_calendar_open"]`.
5. **Toggle:** click header button — icon should swap Play ↔ Pause; `PATCH .../profile` should fire.

---

## 7. Hub empty state

**No helper tips on Hub** (not in the seven-trigger spec).

**No dedicated “first-time Hub” guided experience:**

| Element | Present? | Notes |
|---------|----------|-------|
| “Start here” CTA | ❌ | No hero first-step card |
| Highlighted first action | ❌ | |
| Onboarding follow-up card | ❌ | Overlay ends; no Hub continuation |
| Empty-state illustration + CTA | ❌ | |

**What exists instead (`StudentDashboard.jsx`):**

- Mastery ring label: `learningNoActivityYet` → “Pas encore d'activité”
- `noPrioritiesYet`, `noRemindersYet`, `noCoursesYet` (last mentions selecting docs in Chat)
- `OrchestratorRecommendationCard` with `embedded` prop **returns `null` when empty** — no “No recommendation yet” on Hub (`OrchestratorRecommendationCard.jsx:59–60`)
- i18n keys `briefingEmpty`, `kpiQuizzesDone`, `kpiConceptsMastered` exist in `hub.json` but are **unused in JSX** (dead copy)

**Post-onboarding UX gap:** 3-screen onboarding → empty Hub with passive empty strings, no directional guidance.

---

## 8. Chat empty state

When `StudentChatPanel` is active with no messages:

```728:741:src/kapsul/chat-mvp/StudentChatPanel.jsx
          {!hasDemo && visibleMessages.length === 0 && (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <p>…Ask your question below to get started.</p>
              {/* 2 suggestion chip buttons */}
            </div>
          )}
```

**Not explained in UI (even with helper OFF):**

- What each of the 5 modes does
- “Change documents” button
- “RAG · N courses” badge
- Knowledge Map panel

Helper tip `tip_chat_first_open` covers **Socratic mode only**, not the full chat chrome. It fires only if helper mode is ON and tip not dismissed.

**Document-picker phase** (before `chatActive`): no `StudentChatPanel`, no chat tip, different empty UX entirely.

---

## 9. What does the pause (⏸) icon mean?

### Code semantics (matches onboarding spec intent)

| Icon | `helper_mode_enabled` | Tooltip (EN) | Tips |
|------|----------------------|--------------|------|
| ▶ Play (blue) | `true` (ON) | “Helper mode — ON” | Allowed |
| ⏸ Pause (gray) | `false` (OFF) | “Helper mode — OFF” | **Blocked** |

Onboarding Screen 3 “Yes, guide me” button uses **Play** icon (`OnboardingOverlay.jsx:359`); “No” uses skip emoji.

### Three verification points

| Check | Expected from code |
|-------|-------------------|
| User chose “Yes” but sees ⏸ | **Bug or user chose No** — toggle should show ▶ if `helper_mode_enabled === true` |
| ⏸ visible | Helper OFF → **tips correctly suppressed** |
| Click ⏸ | **Should toggle to ▶**, PATCH profile, re-enable `showTip` (effects re-run via `showTip` dependency change) — **not cosmetic** |

If click produces no icon change and no network PATCH, investigate auth (`user.id` / `token` missing) or failed PATCH (optimistic rollback in `AppHeader.jsx:80–83`).

---

## 10. Summary

### 1. Toggle button — built and functional

Real state toggle reading/writing `profile.helper_mode_enabled` via Supabase. **Not cosmetic** when auth token is present. Icon: ▶ = ON, ⏸ = OFF.

### 2. Tip component — built

`HelperTip.jsx` + `HelperTipsContext.jsx`; all spec strings in i18n.

### 3. Trigger logic — built (with scope limits)

All 7 triggers wired; Hub/Subjects excluded; Editor/Chat tips need sub-conditions (session active, editor open, etc.).

### 4. Dismissal persistence — built

`dismissed_tips` array in Supabase; dismiss PATCH on close.

### 5. Onboarding → toggle default — built, verify at runtime

Screen 3 writes `helper_mode_enabled`; toggle reads same field. **⏸ after choosing “Yes” would indicate a sync bug worth reproducing via Network tab.**

### 6. Spec implementation percentage

| Area | Status |
|------|--------|
| Toggle + persistence | ~100% |
| Tip UI + copy | ~100% |
| 7 contextual triggers | ~100% coded, ~70% reachable in typical new-user path |
| Hub / first-run guidance | ~0% |
| Tests | 0% |
| Debug observability | 0% |

**Overall: ~75–80% implemented — “complete-but-blocked” or “complete-but-conditions-not-met” rather than “not built”.**

### 7. Correct fix scope

**Do not build from scratch.** Orphaned components are **not** the issue — they are imported and wired.

**Priority fixes:**

1. **Reproduce with helper ON (▶):** confirm tips appear on Calendar mount and Chat mount (`data-tip-id` in DOM).
2. **If onboarding “Yes” → ⏸:** trace `PATCH /onboarding` + `GET /profile` for `helper_mode_enabled` mismatch.
3. **UX clarity:** pause/play semantics confuse users; consider label or invert presentation while keeping backend bool.
4. **Reachability:** consider firing `tip_chat_first_open` on Chat **screen entry** (document picker), not only active session.
5. **Hub gap (separate from helper spec):** add first-visit empty-state CTA; wire `briefingEmpty` or orchestrator embedded empty message.
6. **Quality:** add frontend tests for `HelperTipsContext` gating + one integration test per trigger.
7. **Optional:** dev-only `console.debug` when `showTip` is suppressed (reason: onboarding / helperOff / dismissed).

### Legacy note

`StudentOnboardingGate.jsx` + `OnboardingFlow.jsx` (old flow, **no helper mode**) remain in repo but are **not used** by `App.jsx` (which uses `OnboardingGate` + `OnboardingOverlay`). No dual-onboarding conflict in production path.

---

## Architecture diagram

```mermaid
flowchart TD
  subgraph onboarding [Onboarding Screen 3]
    A[User Yes/No] --> B[patchOnboarding helper_mode_enabled]
    B --> C[(kapsul_users)]
  end

  subgraph header [AppHeader]
    D[profile.helper_mode_enabled] --> E{helperOn?}
    E -->|click| F[patchProfile toggle]
    F --> C
  end

  subgraph tips [HelperTipsProvider]
    G[showTip tipId] --> H{onboardingDone?}
    H -->|no| X[suppress]
    H -->|yes| I{helperOn?}
    I -->|no| X
    I -->|yes| J{dismissed?}
    J -->|yes| X
    J -->|no| K[HelperTip render]
    K --> L[dismiss → patch dismissed_tips]
    L --> C
  end

  C --> D
  C --> G

  subgraph triggers [Screen triggers]
    T1[StudentChatPanel]
    T2[StudentCalendarScreen]
    T3[EditorPanel]
    T4[MiniCheckQuiz]
    T5[LearningPathStepper]
  end

  triggers --> G
```

---

## File index

| Path | Role |
|------|------|
| `src/kapsul/AppHeader.jsx` | Toggle UI |
| `src/kapsul/onboarding/HelperTipsContext.jsx` | Tip gating + provider |
| `src/kapsul/onboarding/HelperTip.jsx` | Tip card UI + dismiss |
| `src/kapsul/onboarding/OnboardingOverlay.jsx` | Screen 3 helper choice |
| `src/kapsul/onboarding/onboardingApi.js` | Profile/onboarding API |
| `src/kapsul/auth/AuthContext.jsx` | Profile bootstrap |
| `auth.py` | DB read/write |
| `supabase/migrations/p9_onboarding_helper_mode.sql` | Schema |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx` | Chat/practice/live-data tips |
| `src/kapsul/student/StudentCalendarScreen.jsx` | Calendar tip |
| `src/kapsul/chat-mvp/EditorPanel.jsx` | Editor tip |
| `src/kapsul/chat-mvp/MiniCheckQuiz.jsx` | Mini-check tip |
| `src/kapsul/chat-mvp/LearningPathStepper.jsx` | Stepper tip |
